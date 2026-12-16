import uuid
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    create_refresh_token,
    create_signup_verify_token,
    decode_signup_verify_token,
    decode_token,
    generate_otp_code,
    hash_otp,
    hash_password,
    hash_value,
    verify_otp,
    verify_password,
)
from app.models.entities import (
    AdminProfile,
    DoctorProfile,
    PatientProfile,
    PHCProfile,
    PostpartumProfile,
    User,
)
from app.models.enums import UserRole
from app.models.otp import OTPVerification
from app.models.session import UserSession
from app.schemas.auth import AuthUserInfo, RefreshTokenResponse, SignupRequest, VerifyOTPResponse
from app.services.twilio_service import TwilioService
from app.utils.user_unique_id import ensure_user_unique_id, generate_unique_user_code

settings = get_settings()


class AuthService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.twilio = TwilioService()

    def _check_otp_rate_limit(self, phone_number: str) -> None:
        window_start = datetime.now(tz=timezone.utc) - timedelta(minutes=10)
        count = (
            self.db.query(OTPVerification)
            .filter(OTPVerification.phone_number == phone_number, OTPVerification.created_at >= window_start)
            .count()
        )
        if count >= 3:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many OTP requests. Try again later.",
            )

    def send_otp(self, phone_number: str, purpose: str = "login") -> None:
        self._check_otp_rate_limit(phone_number)
        if purpose == "signup":
            existing = self.db.query(User).filter(User.phone_number == phone_number).first()
            if existing:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Phone number already registered")
        if purpose == "password_reset":
            user = self.db.query(User).filter(User.phone_number == phone_number).first()
            if not user:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

        otp_code = generate_otp_code()
        hashed_otp = hash_otp(otp_code)
        expires_at = datetime.now(tz=timezone.utc) + timedelta(minutes=settings.otp_expire_minutes)

        otp_record = OTPVerification(
            phone_number=phone_number,
            otp_code=hashed_otp,
            purpose=purpose,
            expires_at=expires_at,
            is_used=False,
            attempt_count=0,
        )
        self.db.add(otp_record)
        self.db.commit()
        try:
            self.twilio.send_otp(phone_number, otp_code)
        except HTTPException:
            self.db.query(OTPVerification).filter(OTPVerification.id == otp_record.id).delete(synchronize_session=False)
            self.db.commit()
            raise

    def _get_latest_valid_otp(self, phone_number: str, purpose: str) -> OTPVerification:
        otp_record = (
            self.db.query(OTPVerification)
            .filter(
                OTPVerification.phone_number == phone_number,
                OTPVerification.purpose == purpose,
                OTPVerification.is_used.is_(False),
            )
            .order_by(OTPVerification.created_at.desc())
            .first()
        )
        if not otp_record:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="OTP not found")
        return otp_record

    def _validate_otp_record(self, otp_record: OTPVerification, otp: str) -> None:
        now = datetime.now(tz=timezone.utc)
        if otp_record.expires_at < now:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="OTP expired")
        if otp_record.attempt_count >= 5:
            raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Too many attempts. Try later.")
        if not verify_otp(otp, otp_record.otp_code):
            otp_record.attempt_count += 1
            self.db.commit()
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid OTP")

    def verify_otp(self, phone_number: str, otp: str, purpose: str, device_info: str | None, ip_address: str | None) -> VerifyOTPResponse | dict:
        if purpose == "password_reset":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Use POST /api/auth/reset-password with OTP and new password",
            )
        if purpose == "signup":
            otp_record = self._get_latest_valid_otp(phone_number, "signup")
            self._validate_otp_record(otp_record, otp)
            otp_record.is_used = True
            self.db.commit()
            token = create_signup_verify_token(phone_number)
            return {"verification_token": token, "token_type": "signup_verify"}

        # login (OTP) — legacy JWT login
        otp_record = self._get_latest_valid_otp(phone_number, "login")
        self._validate_otp_record(otp_record, otp)
        otp_record.is_used = True
        self.db.commit()

        user = self.db.query(User).filter(User.phone_number == phone_number).first()
        is_new_user = False
        if not user:
            is_new_user = True
            user = User(
                full_name="New MORA User",
                phone_number=phone_number,
                unique_id=generate_unique_user_code(self.db, UserRole.patient, "New MORA User"),
                password_hash=None,
                role=UserRole.patient,
                is_verified=True,
                is_active=True,
                profile_completed=False,
            )
            self.db.add(user)
            self.db.commit()
            self.db.refresh(user)
        else:
            user.is_verified = True
            self.db.commit()

        return self._issue_tokens(user, device_info=device_info, ip_address=ip_address, is_new_user=is_new_user)

    def signup(self, payload: SignupRequest, device_info: str | None, ip_address: str | None) -> VerifyOTPResponse:
        phone = decode_signup_verify_token(payload.verification_token)
        existing = self.db.query(User).filter(User.phone_number == phone).first()
        if existing:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Account already exists")

        role_enum = UserRole(payload.role)
        user = User(
            full_name=payload.full_name.strip(),
            phone_number=phone,
            unique_id=generate_unique_user_code(self.db, role_enum, payload.full_name.strip()),
            password_hash=hash_password(payload.password),
            role=role_enum,
            is_verified=True,
            is_active=True,
            profile_completed=False,
        )
        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)

        self._create_role_profile(user, role_enum)

        return self._issue_tokens(user, device_info=device_info, ip_address=ip_address, is_new_user=True)

    def _create_role_profile(self, user: User, role: UserRole) -> None:
        if role == UserRole.patient:
            code = self._generate_patient_code()
            self.db.add(PatientProfile(user_id=user.id, patient_code=code))
        elif role == UserRole.doctor:
            self.db.add(DoctorProfile(user_id=user.id))
        elif role == UserRole.postpartum:
            self.db.add(PostpartumProfile(user_id=user.id))
        elif role == UserRole.admin:
            self.db.add(AdminProfile(user_id=user.id))
        elif role == UserRole.phc:
            self.db.add(PHCProfile(user_id=user.id))
        self.db.commit()

    def _generate_patient_code(self) -> str:
        latest = self.db.query(PatientProfile.patient_code).order_by(PatientProfile.created_at.desc()).first()
        if not latest:
            return "MC1001"
        last_code = latest[0]
        last_num = int(last_code.replace("MC", "")) if last_code.startswith("MC") else 1000
        return f"MC{last_num + 1}"

    def login_password(self, phone_number: str, password: str, role: str | None, device_info: str | None, ip_address: str | None) -> VerifyOTPResponse:
        user = self.db.query(User).filter(User.phone_number == phone_number).first()
        if not user or not user.is_active:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid phone or password")
        if not verify_password(password, user.password_hash):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid phone or password")
        if role and user.role.value != role:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Role does not match this account")
        return self._issue_tokens(user, device_info=device_info, ip_address=ip_address, is_new_user=False)

    def reset_password(self, phone_number: str, otp: str, new_password: str) -> dict[str, str]:
        otp_record = self._get_latest_valid_otp(phone_number, "password_reset")
        self._validate_otp_record(otp_record, otp)
        user = self.db.query(User).filter(User.phone_number == phone_number).first()
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
        otp_record.is_used = True
        user.password_hash = hash_password(new_password)
        self.db.commit()
        return {"message": "Password updated successfully"}

    def _issue_tokens(self, user: User, device_info: str | None, ip_address: str | None, is_new_user: bool) -> VerifyOTPResponse:
        ensure_user_unique_id(self.db, user)
        now = datetime.now(tz=timezone.utc)
        payload = {"sub": str(user.id), "role": user.role.value, "phone": user.phone_number}
        session_id = str(uuid.uuid4())
        access_token = create_access_token(payload)
        refresh_token = create_refresh_token(payload, session_id=session_id)

        session = UserSession(
            user_id=user.id,
            refresh_token_hash=hash_value(refresh_token),
            device_info=device_info,
            ip_address=ip_address,
            is_active=True,
            expires_at=now + timedelta(days=settings.refresh_token_expire_days),
        )
        self.db.add(session)
        self.db.commit()

        return VerifyOTPResponse(
            access_token=access_token,
            refresh_token=refresh_token,
            user=AuthUserInfo(
                id=user.id,
                full_name=user.full_name,
                role=user.role.value,
                unique_id=user.unique_id,
                is_new_user=is_new_user,
            ),
        )

    def refresh_access_token(self, refresh_token: str) -> RefreshTokenResponse:
        payload = decode_token(refresh_token)
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token type")

        token_hash = hash_value(refresh_token)
        session = (
            self.db.query(UserSession)
            .filter(UserSession.refresh_token_hash == token_hash, UserSession.is_active.is_(True))
            .first()
        )
        if not session:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token revoked")
        if session.expires_at < datetime.now(tz=timezone.utc):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token expired")

        user = self.db.get(User, session.user_id)
        if not user or not user.is_active:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User unavailable")

        access_token = create_access_token({"sub": str(user.id), "role": user.role.value, "phone": user.phone_number})
        return RefreshTokenResponse(access_token=access_token)

    def logout(self, refresh_token: str) -> None:
        token_hash = hash_value(refresh_token)
        session = (
            self.db.query(UserSession)
            .filter(UserSession.refresh_token_hash == token_hash, UserSession.is_active.is_(True))
            .first()
        )
        if session:
            session.is_active = False
            self.db.commit()
