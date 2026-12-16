import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.entities import PatientProfile
from app.schemas.patient import PatientProfileCreate, PatientProfileRead, PatientProfileUpdate

router = APIRouter(prefix="/patients", tags=["patients"])


@router.get("", response_model=list[PatientProfileRead])
def list_patients(db: Session = Depends(get_db)) -> list[PatientProfile]:
    return db.query(PatientProfile).order_by(PatientProfile.created_at.desc()).all()


@router.post("", response_model=PatientProfileRead, status_code=status.HTTP_201_CREATED)
def create_patient(payload: PatientProfileCreate, db: Session = Depends(get_db)) -> PatientProfile:
    patient = PatientProfile(**payload.model_dump())
    db.add(patient)
    db.commit()
    db.refresh(patient)
    return patient


@router.get("/{patient_id}", response_model=PatientProfileRead)
def get_patient(patient_id: uuid.UUID, db: Session = Depends(get_db)) -> PatientProfile:
    patient = db.get(PatientProfile, patient_id)
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient profile not found")
    return patient


@router.patch("/{patient_id}", response_model=PatientProfileRead)
def update_patient(patient_id: uuid.UUID, payload: PatientProfileUpdate, db: Session = Depends(get_db)) -> PatientProfile:
    patient = db.get(PatientProfile, patient_id)
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient profile not found")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(patient, key, value)
    db.commit()
    db.refresh(patient)
    return patient
