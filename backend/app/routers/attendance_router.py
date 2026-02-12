"""Mark attendance (and prevent duplicate per day/session)."""
from datetime import datetime, date, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import User, Student, Attendance
from ..schemas import MarkAttendanceRequest, MarkAttendanceResponse
from ..auth import get_current_user, require_role

router = APIRouter(prefix="/attendance", tags=["attendance"])
DependsAuth = Depends(require_role("admin", "teacher"))


@router.post("/mark", response_model=MarkAttendanceResponse)
def mark_attendance(
    data: MarkAttendanceRequest,
    db: Session = Depends(get_db),
    user: User = DependsAuth,
):
    q = db.query(Student).filter(Student.student_id == data.student_id)
    # Teachers can only mark attendance for their own students.
    if user.role == "teacher":
        q = q.filter(Student.teacher_id == user.id)
    student = q.first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    session_id = data.session_id or "default"
    now = datetime.now(timezone.utc)
    today = now.date()
    existing = (
        db.query(Attendance)
        .filter(
            Attendance.student_id == student.id,
            Attendance.attendance_date == today,
            Attendance.session_id == session_id,
        )
        .first()
    )
    if existing:
        return MarkAttendanceResponse(
            attendance_id=existing.id,
            student_id=student.student_id,
            marked_at=existing.marked_at,
            status=existing.status,
            already_marked=True,
        )
    att = Attendance(
        student_id=student.id,
        marked_at=now,
        attendance_date=today,
        session_id=session_id,
        status="present",
    )
    db.add(att)
    db.commit()
    db.refresh(att)
    return MarkAttendanceResponse(
        attendance_id=att.id,
        student_id=student.student_id,
        marked_at=att.marked_at,
        status=att.status,
        already_marked=False,
    )
