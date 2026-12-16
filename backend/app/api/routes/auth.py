from typing import Any

from fastapi import APIRouter, Depends, Request
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.entities import User
from app.schemas.auth import (
    ForgotPasswordRequest,
    LoginRequest,
    LogoutRequest,
    MeResponse,
    RefreshTokenRequest,
    RefreshTokenResponse,
    ResetPasswordRequest,
    SendOTPRequest,
    SignupRequest,
    VerifyOTPRequest,
    VerifyOTPResponse,
)
from app.services.auth_service import AuthService
from app.utils.user_unique_id import ensure_user_unique_id

limiter = Limiter(key_func=get_remote_address)
router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/send-otp")
@limiter.limit("3/10minutes")
def send_otp(request: Request, payload: SendOTPRequest, db: Session = Depends(get_db)) -> dict[str, str]:
    service = AuthService(db)
    service.send_otp(phone_number=payload.phone_number, purpose=payload.purpose)
    return {"message": "OTP sent successfully"}


@router.post("/verify-otp")
def verify_otp(request: Request, payload: VerifyOTPRequest, db: Session = Depends(get_db)) -> dict[str, Any] | VerifyOTPResponse:
    service = AuthService(db)
    device_info = request.headers.get("user-agent")
    ip_address = request.client.host if request.client else None
    result = service.verify_otp(
        payload.phone_number,
        payload.otp,
        purpose=payload.purpose,
        device_info=device_info,
        ip_address=ip_address,
    )
    if isinstance(result, dict):
        return result
    return result


@router.post("/signup", response_model=VerifyOTPResponse)
def signup(request: Request, payload: SignupRequest, db: Session = Depends(get_db)) -> VerifyOTPResponse:
    service = AuthService(db)
    device_info = request.headers.get("user-agent")
    ip_address = request.client.host if request.client else None
    return service.signup(payload, device_info=device_info, ip_address=ip_address)


@router.post("/login", response_model=VerifyOTPResponse)
def login(request: Request, payload: LoginRequest, db: Session = Depends(get_db)) -> VerifyOTPResponse:
    service = AuthService(db)
    device_info = request.headers.get("user-agent")
    ip_address = request.client.host if request.client else None
    return service.login_password(
        payload.phone_number,
        payload.password,
        payload.role,
        device_info=device_info,
        ip_address=ip_address,
    )


@router.post("/forgot-password")
@limiter.limit("3/10minutes")
def forgot_password(request: Request, payload: ForgotPasswordRequest, db: Session = Depends(get_db)) -> dict[str, str]:
    service = AuthService(db)
    service.send_otp(phone_number=payload.phone_number, purpose="password_reset")
    return {"message": "OTP sent successfully"}


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)) -> dict[str, str]:
    service = AuthService(db)
    return service.reset_password(payload.phone_number, payload.otp, payload.new_password)


@router.post("/refresh-token", response_model=RefreshTokenResponse)
def refresh_token(payload: RefreshTokenRequest, db: Session = Depends(get_db)) -> RefreshTokenResponse:
    service = AuthService(db)
    return service.refresh_access_token(payload.refresh_token)


@router.post("/logout")
def logout(payload: LogoutRequest, db: Session = Depends(get_db)) -> dict[str, str]:
    service = AuthService(db)
    service.logout(payload.refresh_token)
    return {"message": "Logged out successfully"}


@router.get("/me", response_model=MeResponse)
def get_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> MeResponse:
    ensure_user_unique_id(db, current_user)
    return MeResponse(
        id=current_user.id,
        full_name=current_user.full_name,
        phone_number=current_user.phone_number,
        email=current_user.email,
        role=current_user.role.value,
        unique_id=current_user.unique_id,
        is_active=current_user.is_active,
        is_verified=current_user.is_verified,
        created_at=current_user.created_at.isoformat() if current_user.created_at else None,
    )
