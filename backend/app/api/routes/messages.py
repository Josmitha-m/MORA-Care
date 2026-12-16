import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.entities import PatientProfile, User
from app.models.enums import UserRole
from app.models.message import Message
from app.schemas.message import MessageItem, MessageListResponse, SendMessageRequest, SendMessageResponse
from app.services.notification_service import NotificationService

router = APIRouter(prefix="/messages", tags=["messages"])


def _resolve_chat_pair(current_user: User, patient_user_id: uuid.UUID, db: Session) -> tuple[uuid.UUID, uuid.UUID]:
    patient_profile = db.query(PatientProfile).filter(PatientProfile.user_id == patient_user_id).first()
    if not patient_profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")

    if current_user.role == UserRole.doctor:
        if patient_profile.assigned_doctor_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Patient not linked to doctor")
        return current_user.id, patient_user_id

    if current_user.role == UserRole.patient:
        if current_user.id != patient_user_id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Patient access denied")
        if not patient_profile.assigned_doctor_id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No doctor linked")
        return patient_profile.assigned_doctor_id, patient_user_id

    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Unsupported role")


@router.get("/threads")
def list_threads(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    if current_user.role == UserRole.doctor:
        rows = (
            db.query(PatientProfile, User)
            .join(User, User.id == PatientProfile.user_id)
            .filter(PatientProfile.assigned_doctor_id == current_user.id)
            .all()
        )
        return {
            "items": [
                {"patient_user_id": user.id, "patient_name": user.full_name, "patient_code": profile.patient_code}
                for profile, user in rows
            ]
        }
    if current_user.role == UserRole.patient:
        return {"items": [{"patient_user_id": current_user.id}]}
    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Unsupported role")


@router.get("/{patient_user_id}", response_model=MessageListResponse)
def list_messages(patient_user_id: uuid.UUID, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> MessageListResponse:
    doctor_id, patient_id = _resolve_chat_pair(current_user, patient_user_id, db)
    items = (
        db.query(Message)
        .filter(Message.doctor_id == doctor_id, Message.patient_id == patient_id)
        .order_by(Message.created_at.asc())
        .all()
    )
    return MessageListResponse(items=[MessageItem.model_validate(item) for item in items])


@router.post("/{patient_user_id}")
def send_message(
    patient_user_id: uuid.UUID,
    payload: SendMessageRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SendMessageResponse:
    doctor_id, patient_id = _resolve_chat_pair(current_user, patient_user_id, db)
    msg = Message(doctor_id=doctor_id, patient_id=patient_id, sender_id=current_user.id, body=payload.body.strip())
    db.add(msg)

    target_user_id = patient_id if current_user.role == UserRole.doctor else doctor_id
    NotificationService(db).create_in_app(
        user_id=target_user_id,
        alert_id=None,
        title="New chat message",
        message=f"You have a new message from {current_user.full_name}.",
    )
    db.commit()
    db.refresh(msg)
    return SendMessageResponse(message="Sent", item=MessageItem.model_validate(msg))


@router.delete("/{patient_user_id}")
def clear_messages(
    patient_user_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    doctor_id, patient_id = _resolve_chat_pair(current_user, patient_user_id, db)
    (
        db.query(Message)
        .filter(Message.doctor_id == doctor_id, Message.patient_id == patient_id)
        .delete(synchronize_session=False)
    )
    db.commit()
    return {"message": "Chat cleared successfully"}
