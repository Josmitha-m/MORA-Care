from fastapi import APIRouter

from app.api.routes.admin import router as admin_module_router
from app.api.routes.alerts import router as alerts_router
from app.api.routes.analytics import router as analytics_router
from app.api.routes.auth import router as auth_router
from app.api.routes.appointments import router as appointments_router
from app.api.routes.common import router as common_router
from app.api.routes.diet_suggestions import router as diet_suggestions_router
from app.api.routes.device import router as device_module_router
from app.api.routes.devices import router as devices_router
from app.api.routes.doctor import router as doctor_module_router
from app.api.routes.doctors import router as doctors_router
from app.api.routes.health import router as health_router
from app.api.routes.monitoring import router as monitoring_router
from app.api.routes.messages import router as messages_router
from app.api.routes.notifications import router as notifications_router
from app.api.routes.patient import router as patient_module_router
from app.api.routes.patient_portal import router as patient_portal_router
from app.api.routes.postpartum import router as postpartum_router
from app.api.routes.patients import router as patients_router
from app.api.routes.reports import router as reports_router
from app.api.routes.sos import router as sos_router
from app.api.routes.users import router as users_router

api_router = APIRouter(prefix="/api")
api_router.include_router(health_router)
api_router.include_router(auth_router)
api_router.include_router(appointments_router)
api_router.include_router(diet_suggestions_router)
api_router.include_router(users_router)
api_router.include_router(patients_router)
api_router.include_router(doctors_router)
api_router.include_router(devices_router)
api_router.include_router(alerts_router)
api_router.include_router(sos_router)
api_router.include_router(notifications_router)
api_router.include_router(device_module_router)
api_router.include_router(monitoring_router)
api_router.include_router(messages_router)
api_router.include_router(reports_router)
api_router.include_router(analytics_router)
api_router.include_router(patient_module_router)
api_router.include_router(patient_portal_router)
api_router.include_router(postpartum_router)
api_router.include_router(doctor_module_router)
api_router.include_router(admin_module_router)
api_router.include_router(common_router)
