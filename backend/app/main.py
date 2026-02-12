"""FastAPI application entrypoint."""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .database import engine, Base
from . import models  # noqa: F401 - register models with Base.metadata
from .routers import auth_router, students_router, face_router, attendance_router, analytics_router, subjects_router

app = FastAPI(title="Face Recognition Attendance API", version="1.0.0")

_origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(subjects_router.router)
app.include_router(students_router.router)
app.include_router(face_router.router)
app.include_router(attendance_router.router)
app.include_router(analytics_router.router)


@app.on_event("startup")
def startup():
    Base.metadata.create_all(bind=engine)


@app.get("/health")
def health():
    return {"status": "ok"}
