import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_role
from app.models.entities import User
from app.models.enums import UserRole
from app.schemas.doctor import (
    AppointmentCreateRequest,
    AssignPatientRequest,
    DietSuggestionCreateRequest,
    DoctorCreatePatientRequest,
    LinkPatientByIdRequest,
    LinkPostpartumRequest,
    CreateDoctorNoteRequest,
    CreatePrescriptionRequest,
    DoctorCompleteProfileRequest,
)
from app.services.doctor_service import DoctorService

router = APIRouter(prefix="/doctor", tags=["module6-doctor"])


@router.post("/complete-profile")
def complete_profile(
    payload: DoctorCompleteProfileRequest,
    current_user: User = Depends(require_role(UserRole.doctor)),
    db: Session = Depends(get_db),
) -> dict:
    service = DoctorService(db)
    profile = service.complete_profile(current_user, payload)
    return {"message": "Doctor profile completed", "doctor_profile_id": str(profile.id)}


@router.get("/me")
def get_me(current_user: User = Depends(require_role(UserRole.doctor)), db: Session = Depends(get_db)) -> dict:
    service = DoctorService(db)
    return service.get_doctor_me(current_user)


@router.get("/patients")
def get_patients(
    risk: str | None = Query(default=None),
    district: str | None = Query(default=None),
    search: str | None = Query(default=None),
    current_user: User = Depends(require_role(UserRole.doctor)),
    db: Session = Depends(get_db),
) -> dict:
    service = DoctorService(db)
    data = service.doctor_patients(current_user, risk=risk, district=district, search=search)
    return {"items": data, "count": len(data)}


@router.post("/patients")
def create_patient(
    payload: DoctorCreatePatientRequest,
    current_user: User = Depends(require_role(UserRole.doctor)),
    db: Session = Depends(get_db),
) -> dict:
    service = DoctorService(db)
    return service.create_patient_account(current_user, payload)


@router.delete("/patients/{patient_user_id}")
def remove_patient(
    patient_user_id: uuid.UUID,
    current_user: User = Depends(require_role(UserRole.doctor)),
    db: Session = Depends(get_db),
) -> dict:
    service = DoctorService(db)
    return service.remove_patient_link(current_user, patient_user_id)


@router.get("/patient/{patient_id}")
def get_patient_detail(
    patient_id: uuid.UUID,
    current_user: User = Depends(require_role(UserRole.doctor)),
    db: Session = Depends(get_db),
) -> dict:
    service = DoctorService(db)
    return service.patient_detail(current_user, patient_id)


@router.post("/assign-patient")
def assign_patient(
    payload: AssignPatientRequest,
    current_user: User = Depends(require_role(UserRole.doctor)),
    db: Session = Depends(get_db),
) -> dict:
    service = DoctorService(db)
    return service.assign_patient(current_user, payload.patient_code)


@router.post("/link-patient")
def link_patient_by_id(
    payload: LinkPatientByIdRequest,
    current_user: User = Depends(require_role(UserRole.doctor)),
    db: Session = Depends(get_db),
) -> dict:
    service = DoctorService(db)
    return service.link_patient_by_id(current_user, payload.patient_id)


@router.post("/link-postpartum")
def link_postpartum_by_id(
    payload: LinkPostpartumRequest,
    current_user: User = Depends(require_role(UserRole.doctor)),
    db: Session = Depends(get_db),
) -> dict:
    service = DoctorService(db)
    return service.link_postpartum_by_unique_id(current_user, payload.postpartum_id)


@router.post("/notes")
def create_note(
    payload: CreateDoctorNoteRequest,
    current_user: User = Depends(require_role(UserRole.doctor)),
    db: Session = Depends(get_db),
) -> dict:
    service = DoctorService(db)
    note = service.create_note(current_user, payload)
    return {"message": "Note created", "note_id": str(note.id)}


@router.post("/prescriptions")
def create_prescription(
    payload: CreatePrescriptionRequest,
    current_user: User = Depends(require_role(UserRole.doctor)),
    db: Session = Depends(get_db),
) -> dict:
    service = DoctorService(db)
    prescription = service.create_prescription(current_user, payload)
    return {"message": "Prescription created", "prescription_id": str(prescription.id)}


@router.get("/dashboard-summary")
def dashboard_summary(
    current_user: User = Depends(require_role(UserRole.doctor)),
    db: Session = Depends(get_db),
) -> dict:
    service = DoctorService(db)
    return service.dashboard_summary(current_user)


@router.get("/appointments")
def doctor_appointments(
    current_user: User = Depends(require_role(UserRole.doctor)),
    db: Session = Depends(get_db),
) -> dict:
    service = DoctorService(db)
    items = service.doctor_appointments(current_user)
    return {"items": items, "count": len(items)}


@router.post("/fix-appointments")
def create_appointment(
    payload: AppointmentCreateRequest,
    current_user: User = Depends(require_role(UserRole.doctor)),
    db: Session = Depends(get_db),
) -> dict:
    return DoctorService(db).create_appointment(current_user, payload)


@router.post("/diet-suggestions")
def add_diet_suggestion(
    payload: DietSuggestionCreateRequest,
    current_user: User = Depends(require_role(UserRole.doctor)),
    db: Session = Depends(get_db),
) -> dict:
    return DoctorService(db).add_diet_suggestion(current_user, payload)


@router.get("/vitals-summary")
def vitals_summary(
    current_user: User = Depends(require_role(UserRole.doctor)),
    db: Session = Depends(get_db),
) -> dict:
    service = DoctorService(db)
    return {"items": service.vitals_summary(current_user)}


@router.get("/risk-distribution")
def risk_distribution(
    current_user: User = Depends(require_role(UserRole.doctor)),
    db: Session = Depends(get_db),
) -> dict:
    service = DoctorService(db)
    return service.risk_distribution(current_user)
