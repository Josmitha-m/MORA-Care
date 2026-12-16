import random
import re

from sqlalchemy.orm import Session

from app.models.entities import User
from app.models.enums import UserRole

ROLE_PREFIX = {
    UserRole.doctor: "DOC",
    UserRole.patient: "PAT",
    UserRole.postpartum: "POS",
    UserRole.phc: "PHC",
    UserRole.admin: "ADM",
}


def _first_name_seed(full_name: str) -> str:
    first = (full_name or "").strip().split(" ")[0] if full_name else "USER"
    cleaned = re.sub(r"[^A-Za-z0-9]", "", first).upper()
    return cleaned[:12] or "USER"


def generate_unique_user_code(db: Session, role: UserRole, full_name: str) -> str:
    prefix = ROLE_PREFIX.get(role, "USR")
    name_seed = _first_name_seed(full_name)
    for _ in range(50):
        code = f"{prefix}-{name_seed}-{random.randint(1000, 9999)}"
        exists = db.query(User.id).filter(User.unique_id == code).first()
        if not exists:
            return code
    raise RuntimeError("Unable to generate unique user code")


def ensure_user_unique_id(db: Session, user: User) -> str:
    if user.unique_id:
        return user.unique_id
    user.unique_id = generate_unique_user_code(db, user.role, user.full_name)
    db.commit()
    db.refresh(user)
    return user.unique_id
