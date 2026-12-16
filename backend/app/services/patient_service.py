from datetime import date

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.entities import DoctorProfile, PatientProfile, Report, User
from app.models.enums import UserRole
from app.schemas.patient import PatientCompleteProfileRequest


class PatientService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def _generate_patient_code(self) -> str:
        latest = self.db.query(PatientProfile.patient_code).order_by(PatientProfile.created_at.desc()).first()
        if not latest:
            return "MC1001"
        last_code = latest[0]
        last_num = int(last_code.replace("MC", "")) if last_code.startswith("MC") else 1000
        return f"MC{last_num + 1}"

    def complete_profile(self, user: User, payload: PatientCompleteProfileRequest) -> PatientProfile:
        if user.role != UserRole.patient:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only patient can complete profile")
        if payload.due_date <= date.today():
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="due_date must be in future")

        user.full_name = payload.full_name
        user.profile_completed = True

        profile = self.db.query(PatientProfile).filter(PatientProfile.user_id == user.id).first()
        if not profile:
            profile = PatientProfile(
                user_id=user.id,
                patient_code=self._generate_patient_code(),
            )
            self.db.add(profile)

        for key, value in payload.model_dump(exclude={"full_name"}).items():
            setattr(profile, key, value)

        self.db.commit()
        self.db.refresh(profile)
        return profile

    def get_me(self, user: User) -> dict:
        profile = self.db.query(PatientProfile).filter(PatientProfile.user_id == user.id).first()
        if not profile:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient profile not found")

        assigned_doctor = None
        if profile.assigned_doctor_id:
            doctor_user = self.db.get(User, profile.assigned_doctor_id)
            doctor_profile = self.db.query(DoctorProfile).filter(DoctorProfile.user_id == profile.assigned_doctor_id).first()
            if doctor_user:
                assigned_doctor = {
                    "id": str(doctor_user.id),
                    "full_name": doctor_user.full_name,
                    "specialization": doctor_profile.specialization if doctor_profile else None,
                }

        return {
            "patient": {
                "id": str(profile.id),
                "patient_code": profile.patient_code,
                "full_name": user.full_name,
                "date_of_birth": profile.date_of_birth,
                "blood_group": profile.blood_group,
                "pregnancy_week": profile.pregnancy_week,
                "due_date": profile.due_date,
                "district": profile.district,
                "village": profile.village,
            },
            "assigned_doctor": assigned_doctor,
        }

    def update_me(self, user: User, payload: dict) -> PatientProfile:
        profile = self.db.query(PatientProfile).filter(PatientProfile.user_id == user.id).first()
        if not profile:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient profile not found")
        if "full_name" in payload:
            user.full_name = payload.pop("full_name")
        for key, value in payload.items():
            if hasattr(profile, key):
                setattr(profile, key, value)
        self.db.commit()
        self.db.refresh(profile)
        return profile

    def reports_summary(self, user: User) -> dict:
        profile = self.db.query(PatientProfile).filter(PatientProfile.user_id == user.id).first()
        if not profile:
            return {"total_reports": 0, "weekly_reports": 0, "latest_report_date": None}

        total_reports = self.db.query(func.count(Report.id)).filter(Report.patient_id == profile.id).scalar() or 0
        weekly_reports = (
            self.db.query(func.count(Report.id))
            .filter(Report.patient_id == profile.id, Report.report_type == "weekly")
            .scalar()
            or 0
        )
        latest_report = (
            self.db.query(Report)
            .filter(Report.patient_id == profile.id)
            .order_by(Report.generated_at.desc())
            .first()
        )
        return {
            "total_reports": total_reports,
            "weekly_reports": weekly_reports,
            "latest_report_date": latest_report.generated_at if latest_report else None,
        }
