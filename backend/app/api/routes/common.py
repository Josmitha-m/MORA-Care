from fastapi import APIRouter, Depends, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.entities import PatientProfile, User
from app.models.enums import UserRole

router = APIRouter(prefix="/common", tags=["module6-common"])


@router.get("/roles")
def get_roles(_: User = Depends(get_current_user)) -> dict:
    return {"roles": [role.value for role in UserRole]}


@router.get("/districts")
def get_districts(_: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    rows = (
        db.query(PatientProfile.district)
        .filter(PatientProfile.district.isnot(None))
        .distinct()
        .order_by(PatientProfile.district.asc())
        .all()
    )
    return {"districts": [row[0] for row in rows]}


@router.get("/search-users")
def search_users(
    q: str = Query(..., min_length=1),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    like = f"%{q}%"
    rows = (
        db.query(User)
        .filter(
            or_(
                User.full_name.ilike(like),
                User.phone_number.ilike(like),
            )
        )
        .order_by(User.created_at.desc())
        .limit(25)
        .all()
    )
    return {
        "items": [
            {"id": str(user.id), "full_name": user.full_name, "phone_number": user.phone_number, "role": user.role.value}
            for user in rows
        ]
    }
