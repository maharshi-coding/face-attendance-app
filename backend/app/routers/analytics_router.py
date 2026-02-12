"""Attendance analytics, history, and export."""
from datetime import date, datetime, timedelta
from io import BytesIO
from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import func
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import User, Student, Attendance
from ..schemas import StatsResponse, DailyStat, AttendanceHistoryResponse, AttendanceRecord
from ..auth import require_role
import csv

router = APIRouter(prefix="/attendance", tags=["analytics"])
DependsAuth = Depends(require_role("admin", "teacher"))


@router.get("/stats", response_model=StatsResponse)
def get_stats(
    from_date: date | None = Query(None, alias="from"),
    to_date: date | None = Query(None, alias="to"),
    db: Session = Depends(get_db),
    user: User = DependsAuth,
):
    to_date = to_date or date.today()
    from_date = from_date or (to_date - timedelta(days=30))
    # Daily counts: distinct students per day
    daily_q = (
        db.query(Attendance.attendance_date, func.count(Attendance.id).label("present"))
        .join(Student, Attendance.student_id == Student.id)
        .filter(Attendance.attendance_date >= from_date, Attendance.attendance_date <= to_date)
        .group_by(Attendance.attendance_date)
    )
    if user.role == "teacher":
        daily_q = daily_q.filter(Student.teacher_id == user.id)
    daily_rows = daily_q.all()
    total_students_q = db.query(Student)
    if user.role == "teacher":
        total_students_q = total_students_q.filter(Student.teacher_id == user.id)
    total_students = total_students_q.count()
    daily = [
        DailyStat(date=str(d), present=p, total=total_students)
        for d, p in daily_rows
    ]
    total_present = sum(p for _, p in daily_rows)
    return StatsResponse(
        daily=daily,
        summary={"total_present": total_present, "total_sessions": len(daily_rows), "total_students": total_students},
    )


@router.get("/history", response_model=AttendanceHistoryResponse)
def get_history(
    from_date: date | None = Query(None, alias="from"),
    to_date: date | None = Query(None, alias="to"),
    student_id: str | None = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    user: User = DependsAuth,
):
    to_date = to_date or date.today()
    from_date = from_date or (to_date - timedelta(days=30))
    q = (
        db.query(Attendance, Student)
        .join(Student, Attendance.student_id == Student.id)
        .filter(
            Attendance.attendance_date >= from_date,
            Attendance.attendance_date <= to_date,
        )
    )
    if user.role == "teacher":
        q = q.filter(Student.teacher_id == user.id)
    if student_id:
        q = q.filter(Student.student_id == student_id)
    total = q.count()
    rows = q.order_by(Attendance.marked_at.desc()).offset(skip).limit(limit).all()
    items = [
        AttendanceRecord(
            id=a.id,
            student_id=s.student_id,
            full_name=s.full_name,
            marked_at=a.marked_at,
            status=a.status,
        )
        for a, s in rows
    ]
    return AttendanceHistoryResponse(items=items, total=total)


@router.get("/export")
def export_attendance(
    from_date: date | None = Query(None, alias="from"),
    to_date: date | None = Query(None, alias="to"),
    format: str = Query("csv", regex="^(csv|excel)$"),
    db: Session = Depends(get_db),
    user: User = DependsAuth,
):
    to_date = to_date or date.today()
    from_date = from_date or (to_date - timedelta(days=30))
    q = (
        db.query(Attendance, Student)
        .join(Student, Attendance.student_id == Student.id)
        .filter(
            Attendance.attendance_date >= from_date,
            Attendance.attendance_date <= to_date,
        )
        .order_by(Attendance.marked_at.desc())
    )
    if user.role == "teacher":
        q = q.filter(Student.teacher_id == user.id)
    rows = q.all()
    if format == "csv":
        buf = BytesIO()
        w = csv.writer(buf)
        w.writerow(["id", "student_id", "full_name", "marked_at", "attendance_date", "status"])
        for a, s in rows:
            w.writerow([a.id, s.student_id, s.full_name, a.marked_at.isoformat(), str(a.attendance_date), a.status])
        buf.seek(0)
        return StreamingResponse(
            buf,
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename=attendance_{from_date}_{to_date}.csv"},
        )
    # Excel
    try:
        import openpyxl
        from openpyxl import Workbook
    except ImportError:
        from fastapi import HTTPException
        raise HTTPException(status_code=500, detail="Excel export requires openpyxl")
    wb = Workbook()
    ws = wb.active
    ws.title = "Attendance"
    ws.append(["id", "student_id", "full_name", "marked_at", "attendance_date", "status"])
    for a, s in rows:
        ws.append([a.id, s.student_id, s.full_name, a.marked_at.isoformat(), str(a.attendance_date), a.status])
    buf = BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename=attendance_{from_date}_{to_date}.xlsx"},
    )
