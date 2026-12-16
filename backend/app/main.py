from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from app.api.routes.auth import limiter as auth_limiter
from app.api.routes import api_router
from app.core.config import get_settings

settings = get_settings()

app = FastAPI(title="MORA Care API", version="0.1.0")
app.state.limiter = auth_limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)
app.add_middleware(GZipMiddleware, minimum_size=500)

configured_origins = [origin.strip() for origin in settings.allowed_origins.split(",") if origin.strip()]
default_local_origins = [
    "http://localhost:5179",
    "http://localhost:5173",
    "http://127.0.0.1:5179",
    "http://127.0.0.1:5173",
]
origins = list(dict.fromkeys(configured_origins + default_local_origins))

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins if origins else [settings.frontend_url],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept", "Origin", "X-Requested-With"],
)

app.include_router(api_router)


@app.exception_handler(HTTPException)
async def http_exception_handler(_: Request, exc: HTTPException) -> JSONResponse:
    return JSONResponse(status_code=exc.status_code, content={"success": False, "message": exc.detail})


@app.exception_handler(Exception)
async def generic_exception_handler(_: Request, exc: Exception) -> JSONResponse:
    if settings.environment == "development":
        message = str(exc)
    else:
        message = "Internal server error"
    return JSONResponse(status_code=500, content={"success": False, "message": message})
