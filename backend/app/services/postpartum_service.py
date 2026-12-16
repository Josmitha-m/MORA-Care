from datetime import date, datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.entities import Appointment, PostpartumProfile, User
from app.models.enums import UserRole
from app.models.patient_care import AlertLog


def _format_next_checkup_display(dt: datetime) -> str:
    return dt.strftime("%d %b %Y, %I:%M %p")


def _resolved_days_postpartum(profile: PostpartumProfile) -> int | None:
    if profile.days_after_delivery is not None:
        return int(profile.days_after_delivery)
    if profile.delivery_date:
        return max((date.today() - profile.delivery_date).days, 0)
    return None


class PostpartumService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def _profile(self, user: User) -> PostpartumProfile:
        if user.role != UserRole.postpartum:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only postpartum users can access this endpoint")
        profile = self.db.query(PostpartumProfile).filter(PostpartumProfile.user_id == user.id).first()
        if not profile:
            profile = PostpartumProfile(user_id=user.id)
            self.db.add(profile)
            self.db.commit()
            self.db.refresh(profile)
        return profile

    def _next_appointment_for_user(self, profile: PostpartumProfile) -> Appointment | None:
        # Match by postpartum profile only (same row the doctor links and books against).
        # Do not require doctor_id == assigned_doctor_id — those can drift; doctor list still
        # only shows appointments for that doctor via doctor_service filters.
        # Use DB time for scheduled_at comparison to avoid Python vs session TZ skew.
        return (
            self.db.query(Appointment)
            .filter(
                Appointment.postpartum_profile_id == profile.id,
                Appointment.scheduled_at >= func.now(),
            )
            .order_by(Appointment.scheduled_at.asc())
            .first()
        )

    def dashboard(self, user: User) -> dict:
        profile = self._profile(user)
        days_val = _resolved_days_postpartum(profile)

        doctor_name = None
        if profile.assigned_doctor_id:
            doctor = self.db.get(User, profile.assigned_doctor_id)
            doctor_name = doctor.full_name if doctor else None

        next_appt = self._next_appointment_for_user(profile)
        next_checkup_iso = None
        next_checkup_display = "No appointment scheduled"
        if next_appt and next_appt.scheduled_at:
            when = next_appt.scheduled_at
            if when.tzinfo is None:
                when = when.replace(tzinfo=timezone.utc)
            next_checkup_iso = when.isoformat()
            next_checkup_display = _format_next_checkup_display(when)

        alerts_count = self.db.query(AlertLog).filter(AlertLog.patient_user_id == user.id).count()

        return {
            "mother_name": user.full_name,
            "unique_id": user.unique_id,
            "linked_doctor_name": doctor_name,
            "delivery_date": profile.delivery_date.isoformat() if profile.delivery_date else None,
            "days_postpartum": days_val if days_val is not None else None,
            "recovery_status": profile.recovery_status or "Needs assessment",
            "next_checkup": next_checkup_iso,
            "next_checkup_display": next_checkup_display,
            "alerts_count": alerts_count,
        }

    def get_profile(self, user: User) -> dict:
        profile = self._profile(user)
        doctor_name = None
        if profile.assigned_doctor_id:
            doctor = self.db.get(User, profile.assigned_doctor_id)
            doctor_name = doctor.full_name if doctor else None
        return {
            "name": user.full_name,
            "phone": user.phone_number,
            "unique_id": user.unique_id,
            "role": user.role.value,
            "join_date": user.created_at.isoformat() if user.created_at else None,
            "email": user.email,
            "linked_doctor": doctor_name,
            "delivery_date": profile.delivery_date.isoformat() if profile.delivery_date else None,
            "days_postpartum": _resolved_days_postpartum(profile),
            "recovery_status": profile.recovery_status,
        }

    def update_days_postpartum(self, user: User, days: int) -> dict:
        if not isinstance(days, int) or days < 1:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="days_postpartum must be a positive integer",
            )
        profile = self._profile(user)
        profile.days_after_delivery = days
        self.db.commit()
        self.db.refresh(profile)
        return {"message": "Days postpartum updated", "days_postpartum": days}

    def update_profile(self, user: User, payload: dict) -> dict:
        profile = self._profile(user)
        phone = payload.get("phone")
        email = payload.get("email")
        if phone and phone != user.phone_number:
            exists_phone = self.db.query(User).filter(User.phone_number == phone, User.id != user.id).first()
            if exists_phone:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Phone number already in use")
            user.phone_number = phone
        if email != user.email:
            if email:
                exists_email = self.db.query(User).filter(User.email == email, User.id != user.id).first()
                if exists_email:
                    raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email already in use")
            user.email = email
        if "delivery_date" in payload and payload.get("delivery_date"):
            profile.delivery_date = date.fromisoformat(payload["delivery_date"])
            profile.days_after_delivery = max((date.today() - profile.delivery_date).days, 0)
        if "recovery_status" in payload:
            profile.recovery_status = payload.get("recovery_status")
        self.db.commit()
        return self.get_profile(user)
