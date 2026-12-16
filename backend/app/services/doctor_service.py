import logging
import uuid
from datetime import date, datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy import String, func, or_
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.doctor_note import DoctorNote
from app.models.device_reading import DeviceReading
from app.models.entities import Alert, Appointment, DoctorPatientAssignment, DoctorProfile, PatientProfile, User
from app.models.entities import DoctorPostpartumAssignment, PostpartumProfile
from app.models.enums import AlertSeverity, DeviceStatus, UserRole
from app.models.prescription import Prescription
from app.models.patient_care import DietSuggestion
from app.schemas.doctor import (
    AppointmentCreateRequest,
    DietSuggestionCreateRequest,
    DoctorCreatePatientRequest,
    CreateDoctorNoteRequest,
    CreatePrescriptionRequest,
    DoctorCompleteProfileRequest,
)
from app.services.notification_service import NotificationService
from app.utils.user_unique_id import generate_unique_user_code

logger = logging.getLogger(__name__)


class DoctorService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def complete_profile(self, user: User, payload: DoctorCompleteProfileRequest) -> DoctorProfile:
        if user.role != UserRole.doctor:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only doctor can complete profile")
        user.full_name = payload.full_name
        user.profile_completed = True

        profile = self.db.query(DoctorProfile).filter(DoctorProfile.user_id == user.id).first()
        if not profile:
            profile = DoctorProfile(user_id=user.id)
            self.db.add(profile)
        for key, value in payload.model_dump(exclude={"full_name"}).items():
            setattr(profile, key, value)
        self.db.commit()
        self.db.refresh(profile)
        return profile

    def get_doctor_me(self, user: User) -> dict:
        profile = self.db.query(DoctorProfile).filter(DoctorProfile.user_id == user.id).first()
        if not profile:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")
        return {
            "doctor": {
                "id": str(user.id),
                "full_name": user.full_name,
                "phone_number": user.phone_number,
                "unique_id": user.unique_id,
                "specialization": profile.specialization,
                "license_number": profile.license_number,
                "hospital_name": profile.hospital_name,
                "experience_years": profile.experience_years,
            }
        }

    def create_patient_account(self, doctor_user: User, payload: DoctorCreatePatientRequest) -> dict:
        if payload.password != payload.confirm_password:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Passwords do not match")
        existing = self.db.query(User).filter(User.phone_number == payload.phone_number).first()
        if existing:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Phone number already registered")

        user = User(
            full_name=payload.full_name.strip(),
            phone_number=payload.phone_number,
            unique_id=generate_unique_user_code(self.db, UserRole.patient, payload.full_name),
            password_hash=hash_password(payload.password),
            role=UserRole.patient,
            is_active=True,
            is_verified=True,
            profile_completed=True,
        )
        self.db.add(user)
        self.db.flush()

        patient = PatientProfile(
            user_id=user.id,
            patient_code=user.unique_id or f"PAT-{str(user.id)[:8].upper()}",
            pregnancy_week=payload.pregnancy_week,
            address=payload.address,
            assigned_doctor_id=doctor_user.id,
        )
        self.db.add(patient)
        self.db.flush()
        self.db.add(DoctorPatientAssignment(doctor_id=doctor_user.id, patient_id=patient.id))

        NotificationService(self.db).create_in_app(
            user_id=doctor_user.id,
            alert_id=None,
            title="New patient linked",
            message=f"{user.full_name} was added and linked to your dashboard.",
        )
        self.db.commit()
        return {
            "message": "Patient account created",
            "patient_id": str(patient.id),
            "patient_code": patient.patient_code,
            "name": user.full_name,
            "unique_id": user.unique_id,
        }

    def assign_patient(self, doctor_user: User, patient_code: str) -> dict:
        patient = self.db.query(PatientProfile).filter(PatientProfile.patient_code == patient_code).first()
        if not patient:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")
        patient.assigned_doctor_id = doctor_user.id
        assignment = DoctorPatientAssignment(doctor_id=doctor_user.id, patient_id=patient.id)
        self.db.add(assignment)
        self.db.commit()
        return {"message": "Patient assigned successfully", "patient_code": patient.patient_code}

    def link_patient_by_id(self, doctor_user: User, patient_identifier: str) -> dict:
        entered_id = patient_identifier or ""
        search_id = entered_id.strip().upper()
        logger.info("doctor link request entered_id=%s normalized_id=%s doctor_id=%s", entered_id, search_id, doctor_user.id)

        matched_user = (
            self.db.query(User)
            .filter(
                func.upper(User.unique_id) == search_id,
                func.lower(User.role.cast(String)).in_(["patient", "postpartum"]),
            )
            .first()
        )
        logger.info(
            "doctor link matched unique_id=%s matched_role=%s",
            matched_user.unique_id if matched_user else None,
            matched_user.role.value if matched_user else None,
        )
        if not matched_user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient ID does not exist")

        if matched_user.role == UserRole.patient:
            patient = self.db.query(PatientProfile).filter(PatientProfile.user_id == matched_user.id).first()
            if not patient:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient ID does not exist")
            if patient.assigned_doctor_id == doctor_user.id:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Patient already linked")
            already = (
                self.db.query(DoctorPatientAssignment)
                .filter(DoctorPatientAssignment.doctor_id == doctor_user.id, DoctorPatientAssignment.patient_id == patient.id)
                .first()
            )
            if already:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Patient already linked")
            patient.assigned_doctor_id = doctor_user.id
            self.db.add(DoctorPatientAssignment(doctor_id=doctor_user.id, patient_id=patient.id))
            linked_ref = patient.patient_code
        else:
            postpartum = self.db.query(PostpartumProfile).filter(PostpartumProfile.user_id == matched_user.id).first()
            if not postpartum:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient ID does not exist")
            if postpartum.assigned_doctor_id == doctor_user.id:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Patient already linked")
            already = (
                self.db.query(DoctorPostpartumAssignment)
                .filter(
                    DoctorPostpartumAssignment.doctor_id == doctor_user.id,
                    DoctorPostpartumAssignment.postpartum_id == postpartum.id,
                )
                .first()
            )
            if already:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Patient already linked")
            postpartum.assigned_doctor_id = doctor_user.id
            self.db.add(DoctorPostpartumAssignment(doctor_id=doctor_user.id, postpartum_id=postpartum.id))
            linked_ref = matched_user.unique_id
        NotificationService(self.db).create_in_app(
            user_id=doctor_user.id,
            alert_id=None,
            title="Patient linked",
            message=f"{linked_ref} linked successfully.",
        )
        self.db.commit()
        return {"message": "Patient linked successfully", "patient_code": linked_ref, "patient_name": matched_user.full_name}

    def link_postpartum_by_unique_id(self, doctor_user: User, postpartum_identifier: str) -> dict:
        entered_id = postpartum_identifier or ""
        search_id = entered_id.strip().upper()
        logger.info("doctor link postpartum entered_id=%s normalized_id=%s doctor_id=%s", entered_id, search_id, doctor_user.id)

        matched_user = (
            self.db.query(User)
            .filter(
                func.upper(User.unique_id) == search_id,
                func.lower(User.role.cast(String)) == "postpartum",
            )
            .first()
        )
        if not matched_user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Postpartum ID does not exist")

        postpartum = self.db.query(PostpartumProfile).filter(PostpartumProfile.user_id == matched_user.id).first()
        if not postpartum:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Postpartum ID does not exist")
        if postpartum.assigned_doctor_id == doctor_user.id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Patient already linked")
        already = (
            self.db.query(DoctorPostpartumAssignment)
            .filter(
                DoctorPostpartumAssignment.doctor_id == doctor_user.id,
                DoctorPostpartumAssignment.postpartum_id == postpartum.id,
            )
            .first()
        )
        if already:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Patient already linked")
        postpartum.assigned_doctor_id = doctor_user.id
        self.db.add(DoctorPostpartumAssignment(doctor_id=doctor_user.id, postpartum_id=postpartum.id))
        linked_ref = matched_user.unique_id
        NotificationService(self.db).create_in_app(
            user_id=doctor_user.id,
            alert_id=None,
            title="Patient linked",
            message=f"{linked_ref} linked successfully.",
        )
        self.db.commit()
        return {"message": "Patient linked successfully", "patient_code": linked_ref, "patient_name": matched_user.full_name}

    def remove_patient_link(self, doctor_user: User, patient_user_id: uuid.UUID) -> dict:
        patient = self.db.query(PatientProfile).filter(PatientProfile.user_id == patient_user_id).first()
        if patient:
            if patient.assigned_doctor_id != doctor_user.id:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not linked to this doctor")
            (
                self.db.query(DoctorPatientAssignment)
                .filter(DoctorPatientAssignment.doctor_id == doctor_user.id, DoctorPatientAssignment.patient_id == patient.id)
                .delete(synchronize_session=False)
            )
            patient.assigned_doctor_id = None
            self.db.commit()
            return {"message": "Patient removed successfully"}

        postpartum = self.db.query(PostpartumProfile).filter(PostpartumProfile.user_id == patient_user_id).first()
        if not postpartum:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")
        if postpartum.assigned_doctor_id != doctor_user.id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not linked to this doctor")
        (
            self.db.query(DoctorPostpartumAssignment)
            .filter(
                DoctorPostpartumAssignment.doctor_id == doctor_user.id,
                DoctorPostpartumAssignment.postpartum_id == postpartum.id,
            )
            .delete(synchronize_session=False)
        )
        postpartum.assigned_doctor_id = None
        self.db.commit()
        return {"message": "Patient removed successfully"}

    def doctor_patients(self, doctor_user: User, risk: str | None, district: str | None, search: str | None) -> list[dict]:
        query = self.db.query(PatientProfile, User).join(User, PatientProfile.user_id == User.id).filter(
            PatientProfile.assigned_doctor_id == doctor_user.id
        )
        if district:
            query = query.filter(PatientProfile.district.ilike(f"%{district}%"))
        if search:
            search_q = f"%{search}%"
            query = query.filter(
                or_(
                    PatientProfile.patient_code.ilike(search_q),
                    User.full_name.ilike(search_q),
                    PatientProfile.village.ilike(search_q),
                    PatientProfile.district.ilike(search_q),
                )
            )
        results = []
        for profile, user in query.order_by(PatientProfile.created_at.desc()).all():
            derived_risk = "high" if (profile.pregnancy_week or 0) >= 34 else "medium" if (profile.pregnancy_week or 0) >= 28 else "low"
            if risk and derived_risk != risk.lower():
                continue
            results.append(
                {
                    "patient_id": str(profile.id),
                    "patient_user_id": str(user.id),
                    "patient_code": profile.patient_code,
                    "name": user.full_name,
                    "pregnancy_week": profile.pregnancy_week,
                    "district": profile.district,
                    "village": profile.village,
                    "risk": derived_risk,
                }
            )
        postpartum_query = (
            self.db.query(PostpartumProfile, User)
            .join(User, PostpartumProfile.user_id == User.id)
            .filter(PostpartumProfile.assigned_doctor_id == doctor_user.id)
        )
        if search:
            search_q = f"%{search}%"
            postpartum_query = postpartum_query.filter(or_(User.full_name.ilike(search_q), User.unique_id.ilike(search_q)))
        for profile, user in postpartum_query.order_by(PostpartumProfile.created_at.desc()).all():
            severity = (profile.recovery_status or "").lower()
            derived_risk = "high" if "critical" in severity or "poor" in severity else "medium" if severity else "low"
            if risk and derived_risk != risk.lower():
                continue
            results.append(
                {
                    "patient_id": str(profile.id),
                    "patient_user_id": str(user.id),
                    "patient_code": user.unique_id,
                    "name": user.full_name,
                    "pregnancy_week": None,
                    "district": None,
                    "village": None,
                    "risk": derived_risk,
                    "is_postpartum": True,
                    "days_postpartum": profile.days_after_delivery,
                    "recovery_status": profile.recovery_status,
                }
            )
        return results

    def patient_detail(self, doctor_user: User, patient_id: uuid.UUID) -> dict:
        profile = self.db.query(PatientProfile).filter(PatientProfile.user_id == patient_id).first()
        if not profile:
            profile = self.db.get(PatientProfile, patient_id)
        if not profile:
            postpartum = self.db.query(PostpartumProfile).filter(PostpartumProfile.user_id == patient_id).first()
            if not postpartum:
                postpartum = self.db.get(PostpartumProfile, patient_id)
            if not postpartum:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")
            if postpartum.assigned_doctor_id != doctor_user.id:
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Patient not assigned to this doctor")
            user = self.db.get(User, postpartum.user_id)
            doctor = self.db.get(User, postpartum.assigned_doctor_id) if postpartum.assigned_doctor_id else None
            return {
                "name": user.full_name if user else None,
                "unique_id": user.unique_id if user else None,
                "phone": user.phone_number if user else None,
                "age": None,
                "pregnancy_week": None,
                "risk_level": "medium",
                "last_active": "Just now",
                "heart_rate": None,
                "spo2": None,
                "temperature": None,
                "bp": None,
                "weight": None,
                "doctor_name": doctor.full_name if doctor else None,
                "delivery_date": postpartum.delivery_date.isoformat() if postpartum.delivery_date else None,
                "days_postpartum": postpartum.days_after_delivery,
                "recovery_status": postpartum.recovery_status,
            }
        if profile.assigned_doctor_id != doctor_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Patient not assigned to this doctor")
        user = self.db.get(User, profile.user_id)
        latest_reading = (
            self.db.query(DeviceReading)
            .filter(DeviceReading.patient_id == profile.id)
            .order_by(DeviceReading.recorded_at.desc())
            .first()
        )
        notes = (
            self.db.query(DoctorNote)
            .filter(DoctorNote.patient_id == profile.id, DoctorNote.doctor_id == doctor_user.id)
            .order_by(DoctorNote.created_at.desc())
            .all()
        )
        prescriptions = (
            self.db.query(Prescription)
            .filter(Prescription.patient_id == profile.id, Prescription.doctor_id == doctor_user.id)
            .order_by(Prescription.created_at.desc())
            .all()
        )
        doctor = self.db.get(User, profile.assigned_doctor_id) if profile.assigned_doctor_id else None
        week = profile.pregnancy_week or 0
        risk_level = "high" if week >= 34 else "medium" if week >= 28 else "low"
        return {
            "name": user.full_name if user else None,
            "unique_id": user.unique_id if user else profile.patient_code,
            "phone": user.phone_number if user else None,
            "age": None,
            "pregnancy_week": profile.pregnancy_week,
            "risk_level": risk_level,
            "last_active": "Just now",
            "heart_rate": latest_reading.heart_rate if latest_reading else None,
            "spo2": latest_reading.spo2 if latest_reading else None,
            "temperature": latest_reading.temperature if latest_reading else None,
            "bp": (
                f"{latest_reading.systolic_bp}/{latest_reading.diastolic_bp}"
                if latest_reading and latest_reading.systolic_bp and latest_reading.diastolic_bp
                else None
            ),
            "weight": None,
            "doctor_name": doctor.full_name if doctor else None,
        }

    def create_note(self, doctor_user: User, payload: CreateDoctorNoteRequest) -> DoctorNote:
        profile = self.db.get(PatientProfile, payload.patient_id)
        if not profile:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")
        if profile.assigned_doctor_id != doctor_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Patient not assigned to this doctor")
        note = DoctorNote(
            patient_id=payload.patient_id,
            doctor_id=doctor_user.id,
            note=payload.note,
            is_private=payload.is_private,
        )
        self.db.add(note)
        self.db.commit()
        self.db.refresh(note)
        return note

    def create_prescription(self, doctor_user: User, payload: CreatePrescriptionRequest) -> Prescription:
        profile = self.db.get(PatientProfile, payload.patient_id)
        if not profile:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")
        if profile.assigned_doctor_id != doctor_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Patient not assigned to this doctor")
        prescription = Prescription(
            patient_id=payload.patient_id,
            doctor_id=doctor_user.id,
            title=payload.title,
            medications=payload.medications,
            instructions=payload.instructions,
        )
        self.db.add(prescription)
        self.db.commit()
        self.db.refresh(prescription)
        return prescription

    def dashboard_summary(self, doctor_user: User) -> dict:
        assigned_patient_ids = [
            patient_id
            for (patient_id,) in self.db.query(PatientProfile.id).filter(PatientProfile.assigned_doctor_id == doctor_user.id).all()
        ]
        assigned_postpartum_profiles = self.db.query(PostpartumProfile).filter(PostpartumProfile.assigned_doctor_id == doctor_user.id).all()
        total_patients = len(assigned_patient_ids) + len(assigned_postpartum_profiles)
        high_risk_today = (
            self.db.query(func.count(PatientProfile.id))
            .filter(PatientProfile.assigned_doctor_id == doctor_user.id, PatientProfile.pregnancy_week >= 34)
            .scalar()
            or 0
        )
        postpartum_high_risk = sum(
            1
            for profile in assigned_postpartum_profiles
            if profile.recovery_status and any(key in profile.recovery_status.lower() for key in ["critical", "poor", "slow"])
        )
        high_risk_today += postpartum_high_risk
        pending_alerts = (
            self.db.query(func.count(Alert.id))
            .filter(Alert.patient_id.in_(assigned_patient_ids), Alert.is_resolved.is_(False))
            .scalar()
            if assigned_patient_ids
            else 0
        )
        today = date.today()
        appointments_today = (
            self.db.query(func.count(Appointment.id))
            .filter(Appointment.doctor_id == doctor_user.id, func.date(Appointment.scheduled_at) == today)
            .scalar()
            or 0
        )
        upcoming_rows: list[tuple[Appointment, str, str]] = []
        for appt, pat_prof, user in (
            self.db.query(Appointment, PatientProfile, User)
            .join(PatientProfile, Appointment.patient_id == PatientProfile.id)
            .join(User, PatientProfile.user_id == User.id)
            .filter(
                Appointment.doctor_id == doctor_user.id,
                Appointment.scheduled_at >= datetime.now(tz=timezone.utc),
                Appointment.patient_id.isnot(None),
            )
            .order_by(Appointment.scheduled_at.asc())
            .all()
        ):
            upcoming_rows.append((appt, user.full_name, pat_prof.patient_code))
        for appt, pp, user in (
            self.db.query(Appointment, PostpartumProfile, User)
            .join(PostpartumProfile, Appointment.postpartum_profile_id == PostpartumProfile.id)
            .join(User, PostpartumProfile.user_id == User.id)
            .filter(
                Appointment.doctor_id == doctor_user.id,
                Appointment.scheduled_at >= datetime.now(tz=timezone.utc),
                Appointment.postpartum_profile_id.isnot(None),
            )
            .order_by(Appointment.scheduled_at.asc())
            .all()
        ):
            upcoming_rows.append((appt, user.full_name, user.unique_id or ""))
        upcoming_rows.sort(key=lambda row: row[0].scheduled_at)
        upcoming_appointments = upcoming_rows[:5]
        recent_alerts = (
            self.db.query(Alert, PatientProfile, User)
            .join(PatientProfile, Alert.patient_id == PatientProfile.id)
            .join(User, PatientProfile.user_id == User.id)
            .filter(PatientProfile.assigned_doctor_id == doctor_user.id)
            .order_by(Alert.created_at.desc())
            .limit(5)
            .all()
        )
        recovery_summaries = [
            {
                "patient_name": self.db.get(User, p.user_id).full_name if self.db.get(User, p.user_id) else "Unknown",
                "unique_id": self.db.get(User, p.user_id).unique_id if self.db.get(User, p.user_id) else None,
                "delivery_date": p.delivery_date.isoformat() if p.delivery_date else None,
                "days_postpartum": p.days_after_delivery,
                "recovery_status": p.recovery_status or "Needs assessment",
            }
            for p in assigned_postpartum_profiles[:5]
        ]
        return {
            "total_patients": total_patients,
            "high_risk_today": high_risk_today,
            "pending_alerts": pending_alerts,
            "appointments_today": appointments_today,
            "recent_alerts": [
                {
                    "id": str(alert.id),
                    "message": alert.message,
                    "severity": alert.severity.value if hasattr(alert.severity, "value") else str(alert.severity),
                    "patient_name": user.full_name,
                    "created_at": alert.created_at.isoformat() if alert.created_at else None,
                }
                for alert, _, user in recent_alerts
            ],
            "upcoming_appointments": [
                {
                    "id": str(appt.id),
                    "patient_name": name,
                    "patient_code": code,
                    "scheduled_at": appt.scheduled_at.isoformat(),
                    "status": appt.status,
                }
                for appt, name, code in upcoming_appointments
            ],
            "recovery_summaries": recovery_summaries,
        }

    def vitals_summary(self, doctor_user: User) -> list[dict]:
        patient_ids = [pid for (pid,) in self.db.query(PatientProfile.id).filter(PatientProfile.assigned_doctor_id == doctor_user.id).all()]
        if not patient_ids:
            return []

        since = datetime.now(tz=timezone.utc) - timedelta(days=7)
        rows = (
            self.db.query(
                func.date(DeviceReading.recorded_at).label("day"),
                func.avg(DeviceReading.heart_rate).label("heart"),
                func.avg(DeviceReading.spo2).label("spo2"),
            )
            .filter(DeviceReading.patient_id.in_(patient_ids), DeviceReading.recorded_at >= since)
            .group_by(func.date(DeviceReading.recorded_at))
            .order_by(func.date(DeviceReading.recorded_at))
            .all()
        )
        return [{"name": str(day), "heart": round(float(heart or 0), 1), "spo2": round(float(spo2 or 0), 1)} for day, heart, spo2 in rows]

    def risk_distribution(self, doctor_user: User) -> dict:
        profiles = self.db.query(PatientProfile).filter(PatientProfile.assigned_doctor_id == doctor_user.id).all()
        counts = {"low": 0, "medium": 0, "high": 0}
        for p in profiles:
            week = p.pregnancy_week or 0
            if week >= 34:
                counts["high"] += 1
            elif week >= 28:
                counts["medium"] += 1
            else:
                counts["low"] += 1
        return counts

    def doctor_appointments(self, doctor_user: User) -> list[dict]:
        rows: list[dict] = []
        for appointment, patient_profile, patient_user in (
            self.db.query(Appointment, PatientProfile, User)
            .join(PatientProfile, Appointment.patient_id == PatientProfile.id)
            .join(User, PatientProfile.user_id == User.id)
            .filter(Appointment.doctor_id == doctor_user.id, Appointment.patient_id.isnot(None))
            .order_by(Appointment.scheduled_at.asc())
            .all()
        ):
            rows.append(
                {
                    "id": str(appointment.id),
                    "patient_name": patient_user.full_name,
                    "patient_code": patient_profile.patient_code,
                    "patient_user_id": str(patient_user.id),
                    "scheduled_at": appointment.scheduled_at,
                    "status": appointment.status,
                    "notes": appointment.notes,
                    "is_postpartum": False,
                }
            )
        for appointment, pp, user in (
            self.db.query(Appointment, PostpartumProfile, User)
            .join(PostpartumProfile, Appointment.postpartum_profile_id == PostpartumProfile.id)
            .join(User, PostpartumProfile.user_id == User.id)
            .filter(Appointment.doctor_id == doctor_user.id, Appointment.postpartum_profile_id.isnot(None))
            .order_by(Appointment.scheduled_at.asc())
            .all()
        ):
            rows.append(
                {
                    "id": str(appointment.id),
                    "patient_name": user.full_name,
                    "patient_code": user.unique_id or "",
                    "patient_user_id": str(user.id),
                    "scheduled_at": appointment.scheduled_at,
                    "status": appointment.status,
                    "notes": appointment.notes,
                    "is_postpartum": True,
                }
            )
        rows.sort(key=lambda r: r["scheduled_at"])
        return rows

    def create_appointment(self, doctor_user: User, payload: AppointmentCreateRequest) -> dict:
        patient_user_id = payload.patient_user_id
        scheduled_at = payload.scheduled_at
        if scheduled_at.tzinfo is None:
            scheduled_at = scheduled_at.replace(tzinfo=timezone.utc)

        patient = self.db.query(PatientProfile).filter(PatientProfile.user_id == patient_user_id).first()
        if patient and patient.assigned_doctor_id == doctor_user.id:
            appt = Appointment(
                patient_id=patient.id,
                postpartum_profile_id=None,
                doctor_id=doctor_user.id,
                scheduled_at=scheduled_at,
                status="scheduled",
                notes=payload.notes,
            )
            self.db.add(appt)
            self.db.commit()
            return {"message": "Appointment fixed successfully"}

        postpartum = self.db.query(PostpartumProfile).filter(PostpartumProfile.user_id == patient_user_id).first()
        if not postpartum or postpartum.assigned_doctor_id != doctor_user.id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Linked patient not found")
        appt = Appointment(
            patient_id=None,
            postpartum_profile_id=postpartum.id,
            doctor_id=doctor_user.id,
            scheduled_at=scheduled_at,
            status="scheduled",
            notes=payload.notes,
        )
        self.db.add(appt)
        self.db.commit()
        return {"message": "Appointment fixed successfully"}

    def add_diet_suggestion(self, doctor_user: User, payload: DietSuggestionCreateRequest) -> dict:
        patient_user_id = payload.patient_user_id
        patient = self.db.query(PatientProfile).filter(PatientProfile.user_id == patient_user_id).first()
        if not patient or patient.assigned_doctor_id != doctor_user.id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Linked patient not found")
        suggestion = DietSuggestion(
            patient_user_id=patient_user_id,
            doctor_user_id=doctor_user.id,
            diet_text=payload.diet_text,
            meal_plan=payload.meal_plan,
            restrictions=payload.restrictions,
            notes=payload.notes,
        )
        self.db.add(suggestion)
        self.db.commit()
        return {"message": "Diet suggestion saved"}
