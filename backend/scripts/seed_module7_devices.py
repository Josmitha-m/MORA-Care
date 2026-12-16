from app.core.database import SessionLocal
from app.models.entities import Device
from app.models.enums import DeviceStatus


def run() -> None:
    db = SessionLocal()
    try:
        device_codes = ["MC-BELT-1001", "MC-BELT-1002", "MC-BELT-1003"]
        for code in device_codes:
            existing = db.query(Device).filter(Device.device_code == code).first()
            if existing:
                continue
            db.add(
                Device(
                    device_code=code,
                    firmware_version="v2.0.0",
                    battery_level=100,
                    status=DeviceStatus.active,
                    device_secret_key=f"seed-{code.lower()}-secret",
                )
            )
        db.commit()
        print("Module 7 device seed complete.")
    finally:
        db.close()


if __name__ == "__main__":
    run()
