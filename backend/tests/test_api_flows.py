"""End-to-end API flow tests using a temporary SQLite database.

These cover the core, dlib-free behaviour of the attendance system:
authentication (happy path + failures), auth enforcement, per-teacher data
isolation, and duplicate-attendance prevention. The face register/recognize
endpoints are intentionally excluded because they require the native
dlib/face_recognition stack, which is not available in this environment.
"""
import os

os.environ.setdefault("DATABASE_URL", "sqlite:///./test_attendance.db")
os.environ.setdefault("SECRET_KEY", "test-secret-key")

from fastapi.testclient import TestClient  # noqa: E402

from app.database import Base, engine  # noqa: E402
from app.main import app  # noqa: E402

Base.metadata.create_all(bind=engine)
client = TestClient(app)

_counter = 0


def _register_and_login(role: str = "teacher") -> dict:
    """Register a fresh user and return an Authorization header for it."""
    global _counter
    _counter += 1
    email = f"user{_counter}@example.com"
    password = "Password123!"
    reg = client.post(
        "/auth/register",
        json={"email": email, "password": password, "full_name": f"User {_counter}", "role": role},
    )
    assert reg.status_code == 200, reg.text
    login = client.post("/auth/login", json={"email": email, "password": password})
    assert login.status_code == 200, login.text
    return {"Authorization": f"Bearer {login.json()['access_token']}"}


def test_health():
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}


def test_register_and_login_happy_path():
    headers = _register_and_login()
    assert headers["Authorization"].startswith("Bearer ")


def test_login_wrong_password_rejected():
    global _counter
    _counter += 1
    email = f"user{_counter}@example.com"
    client.post(
        "/auth/register",
        json={"email": email, "password": "Password123!", "full_name": "U", "role": "teacher"},
    )
    resp = client.post("/auth/login", json={"email": email, "password": "wrong-password"})
    assert resp.status_code == 401


def test_duplicate_email_rejected():
    global _counter
    _counter += 1
    body = {
        "email": f"dup{_counter}@example.com",
        "password": "Password123!",
        "full_name": "U",
        "role": "teacher",
    }
    assert client.post("/auth/register", json=body).status_code == 200
    assert client.post("/auth/register", json=body).status_code == 400


def test_protected_endpoint_requires_auth():
    resp = client.get("/students")
    assert resp.status_code in (401, 403)


def test_duplicate_attendance_is_idempotent():
    headers = _register_and_login()
    created = client.post(
        "/students", json={"student_id": "S100", "full_name": "Alice"}, headers=headers
    )
    assert created.status_code == 200, created.text

    first = client.post("/attendance/mark", json={"student_id": "S100"}, headers=headers)
    assert first.status_code == 200, first.text
    assert first.json()["already_marked"] is False

    second = client.post("/attendance/mark", json={"student_id": "S100"}, headers=headers)
    assert second.status_code == 200, second.text
    assert second.json()["already_marked"] is True
    # Same underlying record, not a new one.
    assert second.json()["attendance_id"] == first.json()["attendance_id"]


def test_mark_attendance_unknown_student_404():
    headers = _register_and_login()
    resp = client.post("/attendance/mark", json={"student_id": "DOES-NOT-EXIST"}, headers=headers)
    assert resp.status_code == 404


def test_teacher_data_isolation():
    teacher_a = _register_and_login()
    teacher_b = _register_and_login()

    # Teacher A creates a student.
    assert (
        client.post(
            "/students", json={"student_id": "SA1", "full_name": "Only A"}, headers=teacher_a
        ).status_code
        == 200
    )

    # Teacher B cannot see it...
    listing = client.get("/students", headers=teacher_b)
    assert listing.status_code == 200, listing.text
    assert "SA1" not in [s["student_id"] for s in listing.json()["items"]]

    # ...and cannot mark attendance for it.
    cross = client.post("/attendance/mark", json={"student_id": "SA1"}, headers=teacher_b)
    assert cross.status_code == 404
