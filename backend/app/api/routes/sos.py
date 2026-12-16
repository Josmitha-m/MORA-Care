from pydantic import BaseModel
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_roles
from app.models.entities import User
from app.models.enums import UserRole
from app.services.sos_service import SOSService

router = APIRouter(prefix="/sos", tags=["sos"])


class SOSTriggerRequest(BaseModel):
    message: str


@router.post("/trigger")
def trigger_sos(
    payload: SOSTriggerRequest,
    current_user: User = Depends(require_roles([UserRole.patient, UserRole.postpartum])),
    db: Session = Depends(get_db),
) -> dict:
    service = SOSService(db)
    try:
        alert = service.trigger(current_user, payload.message)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    return {"message": "SOS alert triggered", "alert_id": str(alert.id)}


@router.get("/history")
def sos_history(
    current_user: User = Depends(require_roles([UserRole.patient, UserRole.postpartum, UserRole.admin])),
    db: Session = Depends(get_db),
) -> dict:
    service = SOSService(db)
    items = service.history(current_user)
    return {"items": items, "count": len(items)}
