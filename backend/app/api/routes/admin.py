import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import cast, func, or_, String
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_role
from app.models.entities import (
    AdminProfile,
    Alert,
    Device,
    DoctorPatientAssignment,
    DoctorPostpartumAssignment,
    DoctorProfile,
    PatientProfile,
    PostpartumProfile,
    User,
)
from app.models.enums import AlertSeverity, DeviceStatus, UserRole
from app.models.patient_care import AlertLog
from app.schemas.admin import AdminCreateDoctorRequest, DoctorStatusUpdateRequest

router = APIRouter(prefix="/admin", tags=["module6-admin"])


def _admin_hospital_name(db: Session, user_id: uuid.UUID) -> str | None:
    profile = db.query(AdminProfile).filter(AdminProfile.user_id == user_id).first()
    return profile.hospital_name if profile else None


def _linked_doctor_ids(db: Session, hospital_name: str | None) -> list[uuid.UUID]:
    if not hospital_name:
        return []
    rows = (
        db.query(User.id)
        .join(DoctorProfile, DoctorProfile.user_id == User.id)
        .filter(User.role == UserRole.doctor, DoctorProfile.hospital_name == hospital_name)
        .all()
    )
    return [doctor_id for (doctor_id,) in rows]


@router.post("/create-doctor")
def create_doctor(
    payload: AdminCreateDoctorRequest,
    _: User = Depends(require_role(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    existing = db.query(User).filter(User.phone_number == payload.phone_number).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Phone number already exists")
    user = User(
        full_name=payload.full_name,
        phone_number=payload.phone_number,
        role=UserRole.doctor,
        is_active=True,
        is_verified=False,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"message": "Doctor user created", "doctor_user_id": str(user.id)}


@router.get("/doctors")
def list_doctors(
    search: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    current_user: User = Depends(require_role(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    hospital_name = _admin_hospital_name(db, current_user.id)
    query = (
        db.query(User, DoctorProfile)
        .outerjoin(DoctorProfile, DoctorProfile.user_id == User.id)
        .filter(User.role == UserRole.doctor)
    )
    if hospital_name:
        query = query.filter(DoctorProfile.hospital_name == hospital_name)
    if search:
        q = f"%{search}%"
        query = query.filter(or_(User.full_name.ilike(q), User.phone_number.ilike(q), User.unique_id.ilike(q)))
    if status_filter:
        if status_filter.lower() == "active":
            query = query.filter(User.is_active.is_(True))
        elif status_filter.lower() == "inactive":
            query = query.filter(User.is_active.is_(False))

    rows = query.order_by(User.created_at.desc()).all()
    items = []
    for user, profile in rows:
        linked_patients = (
            db.query(func.count(PatientProfile.id)).filter(PatientProfile.assigned_doctor_id == user.id).scalar() or 0
        )
        linked_postpartum = (
            db.query(func.count(PostpartumProfile.id)).filter(PostpartumProfile.assigned_doctor_id == user.id).scalar() or 0
        )
        items.append(
            {
                "id": str(user.id),
                "doctor_id": user.unique_id or str(user.id),
                "full_name": user.full_name,
                "phone_number": user.phone_number,
                "is_active": user.is_active,
                "status": "Active" if user.is_active else "Inactive",
                "specialization": profile.specialization if profile else None,
                "hospital_name": profile.hospital_name if profile else None,
                "linked_patients_count": linked_patients + linked_postpartum,
            }
        )
    return {"items": items, "count": len(items)}


@router.post("/doctors/link")
def link_existing_doctor(
    payload: dict,
    current_user: User = Depends(require_role(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    raw_doctor_id = str(payload.get("doctor_id") or "").strip().upper()
    if not raw_doctor_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Doctor ID is required")

    doctor_user = (
        db.query(User)
        .filter(
            User.role == UserRole.doctor,
            func.upper(User.unique_id) == raw_doctor_id,
        )
        .first()
    )
    if not doctor_user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor ID not found")

    profile = db.query(DoctorProfile).filter(DoctorProfile.user_id == doctor_user.id).first()
    if not profile:
        profile = DoctorProfile(user_id=doctor_user.id)
        db.add(profile)

    admin_profile = db.query(AdminProfile).filter(AdminProfile.user_id == current_user.id).first()
    if admin_profile and admin_profile.hospital_name:
        profile.hospital_name = admin_profile.hospital_name

    db.commit()
    return {
        "message": "Doctor linked successfully",
        "doctor": {
            "id": str(doctor_user.id),
            "doctor_id": doctor_user.unique_id,
            "full_name": doctor_user.full_name,
        },
    }


@router.delete("/doctors/{doctor_user_id}/link")
def unlink_doctor(
    doctor_user_id: uuid.UUID,
    current_user: User = Depends(require_role(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    doctor_user = db.get(User, doctor_user_id)
    if not doctor_user or doctor_user.role != UserRole.doctor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor not found")

    profile = db.query(DoctorProfile).filter(DoctorProfile.user_id == doctor_user.id).first()
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found")

    hospital_name = _admin_hospital_name(db, current_user.id)
    if hospital_name and profile.hospital_name != hospital_name:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor not linked to this hospital")

    linked_patients_removed = (
        db.query(func.count(PatientProfile.id)).filter(PatientProfile.assigned_doctor_id == doctor_user.id).scalar() or 0
    )
    linked_postpartum_removed = (
        db.query(func.count(PostpartumProfile.id)).filter(PostpartumProfile.assigned_doctor_id == doctor_user.id).scalar() or 0
    )
    profile.hospital_name = None
    db.commit()
    return {
        "message": "Doctor unlinked successfully",
        "linked_patients_removed": linked_patients_removed + linked_postpartum_removed,
        "linked_pregnancy_removed": linked_patients_removed,
        "linked_postpartum_removed": linked_postpartum_removed,
    }


@router.put("/doctors/{doctor_id}/status")
def update_doctor_status(
    doctor_id: uuid.UUID,
    payload: DoctorStatusUpdateRequest,
    _: User = Depends(require_role(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    user = db.get(User, doctor_id)
    if not user or user.role != UserRole.doctor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor not found")
    user.is_active = payload.is_active
    db.commit()
    return {"message": "Doctor status updated", "is_active": user.is_active}


@router.get("/patients")
def list_patients(
    district: str | None = Query(default=None),
    search: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    doctor_id: uuid.UUID | None = Query(default=None),
    current_user: User = Depends(require_role(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    hospital_name = _admin_hospital_name(db, current_user.id)
    linked_doctor_ids = _linked_doctor_ids(db, hospital_name)

    query = db.query(PatientProfile, User).join(User, PatientProfile.user_id == User.id)
    if hospital_name:
        if not linked_doctor_ids:
            return {"items": [], "count": 0}
        query = query.filter(PatientProfile.assigned_doctor_id.in_(linked_doctor_ids))
    if district:
        query = query.filter(PatientProfile.district.ilike(f"%{district}%"))
    if search:
        q = f"%{search}%"
        query = query.filter(
            or_(
                PatientProfile.patient_code.ilike(q),
                User.full_name.ilike(q),
                User.phone_number.ilike(q),
                PatientProfile.village.ilike(q),
                PatientProfile.district.ilike(q),
            )
        )
    if doctor_id:
        query = query.filter(PatientProfile.assigned_doctor_id == doctor_id)
    if status_filter and status_filter.lower() == "high-risk":
        query = query.filter(PatientProfile.pregnancy_week >= 34)
    rows = query.order_by(PatientProfile.created_at.desc()).all()
    items = []
    for profile, user in rows:
        unresolved = (
            db.query(func.count(Alert.id))
            .filter(Alert.patient_id == profile.id, Alert.is_resolved.is_(False), Alert.severity.in_([AlertSeverity.high, AlertSeverity.critical]))
            .scalar()
            or 0
        )
        risk_level = "High" if unresolved > 0 or ((profile.pregnancy_week or 0) >= 34) else "Low"
        device = (
            db.query(Device.last_sync_at)
            .filter(Device.assigned_patient_id == profile.id)
            .order_by(Device.last_sync_at.desc().nullslast())
            .first()
        )
        items.append(
            {
                "patient_id": str(profile.id),
                "patient_code": profile.patient_code,
                "full_name": user.full_name,
                "district": profile.district,
                "village": profile.village,
                "period_label": f"Week {profile.pregnancy_week}" if profile.pregnancy_week else "--",
                "risk_level": risk_level,
                "last_sync": device[0].isoformat() if device and device[0] else None,
                "type": "patient",
                "doctor_id": str(profile.assigned_doctor_id) if profile.assigned_doctor_id else None,
            }
        )

    postpartum_rows = []
    if not district:
        postpartum_query = db.query(PostpartumProfile, User).join(User, PostpartumProfile.user_id == User.id)
        if hospital_name:
            if not linked_doctor_ids:
                postpartum_rows = []
            else:
                postpartum_query = postpartum_query.filter(PostpartumProfile.assigned_doctor_id.in_(linked_doctor_ids))
        if search:
            q = f"%{search}%"
            postpartum_query = postpartum_query.filter(
                or_(User.full_name.ilike(q), User.phone_number.ilike(q), User.unique_id.ilike(q))
            )
        if doctor_id:
            postpartum_query = postpartum_query.filter(PostpartumProfile.assigned_doctor_id == doctor_id)
        postpartum_rows = postpartum_query.order_by(PostpartumProfile.created_at.desc()).all()
    for profile, user in postpartum_rows:
        unresolved = (
            db.query(func.count(AlertLog.id))
            .filter(AlertLog.patient_user_id == user.id, cast(AlertLog.level, String).ilike("%high%"))
            .scalar()
            or 0
        )
        risk_level = "High" if unresolved > 0 else "Low"
        items.append(
            {
                "patient_id": str(profile.id),
                "patient_code": user.unique_id or str(profile.id),
                "full_name": user.full_name,
                "district": None,
                "village": None,
                "period_label": f"Day {profile.days_after_delivery}" if profile.days_after_delivery is not None else "--",
                "risk_level": risk_level,
                "last_sync": None,
                "type": "postpartum",
                "doctor_id": str(profile.assigned_doctor_id) if profile.assigned_doctor_id else None,
            }
        )
    return {"items": items, "count": len(items)}


@router.post("/patients/unlink")
def unlink_patient(
    payload: dict,
    current_user: User = Depends(require_role(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    patient_id_raw = str(payload.get("patient_id") or "").strip()
    patient_type = str(payload.get("type") or "patient").strip().lower()
    if not patient_id_raw:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="patient_id is required")
    try:
        patient_profile_id = uuid.UUID(patient_id_raw)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid patient_id") from exc

    hospital_name = _admin_hospital_name(db, current_user.id)
    linked_doctor_ids = _linked_doctor_ids(db, hospital_name)

    if patient_type == "postpartum":
        profile = db.get(PostpartumProfile, patient_profile_id)
        if not profile:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")
        if hospital_name and (not profile.assigned_doctor_id or profile.assigned_doctor_id not in linked_doctor_ids):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not linked to this hospital")
        if profile.assigned_doctor_id:
            (
                db.query(DoctorPostpartumAssignment)
                .filter(
                    DoctorPostpartumAssignment.doctor_id == profile.assigned_doctor_id,
                    DoctorPostpartumAssignment.postpartum_id == profile.id,
                )
                .delete(synchronize_session=False)
            )
        profile.assigned_doctor_id = None
        db.commit()
        return {"message": "Patient unlinked successfully"}

    profile = db.get(PatientProfile, patient_profile_id)
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")
    if hospital_name and (not profile.assigned_doctor_id or profile.assigned_doctor_id not in linked_doctor_ids):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not linked to this hospital")
    if profile.assigned_doctor_id:
        (
            db.query(DoctorPatientAssignment)
            .filter(
                DoctorPatientAssignment.doctor_id == profile.assigned_doctor_id,
                DoctorPatientAssignment.patient_id == profile.id,
            )
            .delete(synchronize_session=False)
        )
    profile.assigned_doctor_id = None
    db.commit()
    return {"message": "Patient unlinked successfully"}


@router.get("/dashboard-summary")
def dashboard_summary(
    current_user: User = Depends(require_role(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    hospital_name = _admin_hospital_name(db, current_user.id)
    linked_doctor_ids = _linked_doctor_ids(db, hospital_name)

    if hospital_name:
        total_doctors = len(linked_doctor_ids)
        patient_count = (
            db.query(func.count(PatientProfile.id)).filter(PatientProfile.assigned_doctor_id.in_(linked_doctor_ids)).scalar() or 0
        ) if linked_doctor_ids else 0
        postpartum_count = (
            db.query(func.count(PostpartumProfile.id))
            .filter(PostpartumProfile.assigned_doctor_id.in_(linked_doctor_ids))
            .scalar()
            or 0
        ) if linked_doctor_ids else 0
        total_patients = patient_count + postpartum_count
        high_risk_cases = (
            db.query(func.count(Alert.id))
            .join(PatientProfile, Alert.patient_id == PatientProfile.id)
            .filter(
                PatientProfile.assigned_doctor_id.in_(linked_doctor_ids),
                Alert.severity.in_([AlertSeverity.high, AlertSeverity.critical]),
                Alert.is_resolved.is_(False),
            )
            .scalar()
            or 0
        ) if linked_doctor_ids else 0
    else:
        total_doctors = db.query(func.count(User.id)).filter(User.role == UserRole.doctor).scalar() or 0
        total_patients = (
            (db.query(func.count(User.id)).filter(User.role == UserRole.patient).scalar() or 0)
            + (db.query(func.count(User.id)).filter(User.role == UserRole.postpartum).scalar() or 0)
        )
        high_risk_cases = (
            db.query(func.count(Alert.id))
            .filter(Alert.severity.in_([AlertSeverity.high, AlertSeverity.critical]), Alert.is_resolved.is_(False))
            .scalar()
            or 0
        )

    active_devices = db.query(func.count(Device.id)).filter(Device.status.in_([DeviceStatus.active, DeviceStatus.assigned])).scalar() or 0
    assigned_devices = db.query(func.count(Device.id)).filter(Device.assigned_patient_id.isnot(None)).scalar() or 0
    unassigned_devices = db.query(func.count(Device.id)).filter(Device.assigned_patient_id.is_(None)).scalar() or 0
    low_battery = db.query(func.count(Device.id)).filter(Device.battery_level.isnot(None), Device.battery_level < 20).scalar() or 0
    faulty_devices = db.query(func.count(Device.id)).filter(Device.status == DeviceStatus.faulty).scalar() or 0
    plan_status = (
        db.query(AdminProfile.designation)
        .order_by(AdminProfile.created_at.desc())
        .limit(1)
        .scalar()
    )
    return {
        "total_doctors": total_doctors,
        "total_patients": total_patients,
        "active_devices": active_devices,
        "high_risk_cases": high_risk_cases,
        "assigned_devices": assigned_devices,
        "unassigned_devices": unassigned_devices,
        "low_battery_devices": low_battery,
        "faulty_devices": faulty_devices,
        "plan_status": plan_status,
        "revenue_total": None,
        "revenue_currency": "INR",
    }


@router.get("/alerts")
def list_alerts(
    limit: int = Query(default=20, ge=1, le=100),
    _: User = Depends(require_role(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    rows = db.query(Alert).order_by(Alert.created_at.desc()).limit(limit).all()
    priority_map = {
        AlertSeverity.critical: "danger",
        AlertSeverity.high: "warning",
        AlertSeverity.medium: "warning",
        AlertSeverity.low: "success",
    }
    items = [
        {
            "id": str(a.id),
            "message": a.message,
            "priority": priority_map.get(a.severity, "success"),
            "severity": a.severity.value,
            "time": a.created_at.isoformat() if a.created_at else None,
        }
        for a in rows
    ]
    return {"items": items, "count": len(items)}


@router.get("/devices")
def admin_devices(
    search: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    _: User = Depends(require_role(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    query = db.query(Device)
    if search:
        q = f"%{search}%"
        query = query.filter(Device.device_code.ilike(q))
    if status_filter:
        query = query.filter(cast(Device.status, String).ilike(f"%{status_filter.lower()}%"))
    rows = query.order_by(Device.created_at.desc()).all()
    assigned = sum(1 for d in rows if d.assigned_patient_id is not None)
    unassigned = sum(1 for d in rows if d.assigned_patient_id is None)
    low_battery = sum(1 for d in rows if d.battery_level is not None and d.battery_level < 20)
    faulty = sum(1 for d in rows if d.status == DeviceStatus.faulty)
    return {
        "assigned_devices": assigned,
        "unassigned_devices": unassigned,
        "low_battery_devices": low_battery,
        "faulty_devices": faulty,
        "items": [
            {
                "id": str(d.id),
                "device_code": d.device_code,
                "firmware_version": d.firmware_version,
                "assigned_patient_id": str(d.assigned_patient_id) if d.assigned_patient_id else None,
                "battery_level": d.battery_level,
                "status": d.status.value,
                "last_sync_at": d.last_sync_at.isoformat() if d.last_sync_at else None,
            }
            for d in rows
        ],
        "count": len(rows),
    }


@router.get("/analytics")
def admin_analytics(
    _: User = Depends(require_role(UserRole.admin)),
    db: Session = Depends(get_db),
) -> dict:
    district_rows = (
        db.query(PatientProfile.district, func.count(PatientProfile.id))
        .group_by(PatientProfile.district)
        .order_by(func.count(PatientProfile.id).desc())
        .all()
    )
    district_counts = [{"name": (district or "Unknown"), "patients": count} for district, count in district_rows if count > 0]
    return {
        "regional_patient_counts": district_counts,
        "revenue_trend": [],
        "has_location_data": len(district_counts) > 0,
        "has_revenue_data": False,
    }
