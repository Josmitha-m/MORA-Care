from app.core.database import SessionLocal
from app.models.entities import DoctorProfile, PatientProfile, User
from app.models.enums import UserRole


def run() -> None:
    db = SessionLocal()
    try:
        admin = db.query(User).filter(User.phone_number == "+919900000001").first()
        if not admin:
            admin = User(
                full_name="MORA Admin",
                phone_number="+919900000001",
                role=UserRole.admin,
                is_active=True,
                is_verified=True,
                profile_completed=True,
            )
            db.add(admin)
            db.flush()

        doctors_payload = [
            ("Dr. Sharma", "+919900000011", "OBG"),
            ("Dr. Priya", "+919900000012", "Maternal Medicine"),
        ]
        doctor_users = []
        for name, phone, spec in doctors_payload:
            user = db.query(User).filter(User.phone_number == phone).first()
            if not user:
                user = User(
                    full_name=name,
                    phone_number=phone,
                    role=UserRole.doctor,
                    is_active=True,
                    is_verified=True,
                    profile_completed=True,
                )
                db.add(user)
                db.flush()
                db.add(
                    DoctorProfile(
                        user_id=user.id,
                        specialization=spec,
                        license_number=f"LIC-{phone[-4:]}",
                        hospital_name="MORA General",
                        experience_years=8,
                        is_available=True,
                    )
                )
            doctor_users.append(user)

        for idx in range(1, 6):
            phone = f"+91990000010{idx}"
            patient = db.query(User).filter(User.phone_number == phone).first()
            if not patient:
                patient = User(
                    full_name=f"Patient {idx}",
                    phone_number=phone,
                    role=UserRole.patient,
                    is_active=True,
                    is_verified=True,
                    profile_completed=True,
                )
                db.add(patient)
                db.flush()
                db.add(
                    PatientProfile(
                        user_id=patient.id,
                        patient_code=f"MC10{idx:02d}",
                        pregnancy_week=24 + idx,
                        district="Hyderabad",
                        village=f"Village {idx}",
                        assigned_doctor_id=doctor_users[idx % 2].id,
                        emergency_contact_name=f"Contact {idx}",
                        emergency_contact_phone=f"+91981111010{idx}",
                        address=f"Street {idx}",
                    )
                )

        db.commit()
        print("Module 6 seed completed.")
    finally:
        db.close()


if __name__ == "__main__":
    run()
