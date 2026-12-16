import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.entities import DoctorProfile
from app.schemas.doctor import DoctorProfileCreate, DoctorProfileRead, DoctorProfileUpdate

router = APIRouter(prefix="/doctors", tags=["doctors"])


@router.get("", response_model=list[DoctorProfileRead])
def list_doctors(db: Session = Depends(get_db)) -> list[DoctorProfile]:
    return db.query(DoctorProfile).order_by(DoctorProfile.created_at.desc()).all()


@router.post("", response_model=DoctorProfileRead, status_code=status.HTTP_201_CREATED)
def create_doctor(payload: DoctorProfileCreate, db: Session = Depends(get_db)) -> DoctorProfile:
    doctor = DoctorProfile(**payload.model_dump())
    db.add(doctor)
    db.commit()
    db.refresh(doctor)
    return doctor


@router.get("/{doctor_id}", response_model=DoctorProfileRead)
def get_doctor(doctor_id: uuid.UUID, db: Session = Depends(get_db)) -> DoctorProfile:
    doctor = db.get(DoctorProfile, doctor_id)
    if not doctor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")
    return doctor


@router.patch("/{doctor_id}", response_model=DoctorProfileRead)
def update_doctor(doctor_id: uuid.UUID, payload: DoctorProfileUpdate, db: Session = Depends(get_db)) -> DoctorProfile:
    doctor = db.get(DoctorProfile, doctor_id)
    if not doctor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(doctor, key, value)
    db.commit()
    db.refresh(doctor)
    return doctor
