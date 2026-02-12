"""Pydantic schemas for API request/response."""
from datetime import datetime, date
from typing import Optional, List
from pydantic import BaseModel, EmailStr


# Auth
class LoginRequest(BaseModel):
    email: str
    password: str


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    role: str = "teacher"  # admin | teacher


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: Optional[str] = None
    token_type: str = "bearer"
    user: dict


class UserResponse(BaseModel):
    id: int
    email: str
    full_name: str
    role: str

    class Config:
        from_attributes = True


# Subjects
class SubjectCreate(BaseModel):
    name: str
    code: Optional[str] = None


class SubjectUpdate(BaseModel):
    name: Optional[str] = None
    code: Optional[str] = None


class SubjectResponse(BaseModel):
    id: int
    name: str
    code: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class SubjectListResponse(BaseModel):
    items: List[SubjectResponse]
    total: int


# Students
class StudentCreate(BaseModel):
    student_id: str
    full_name: str
    email: Optional[str] = None
    subject_id: Optional[int] = None


class StudentUpdate(BaseModel):
    student_id: Optional[str] = None
    full_name: Optional[str] = None
    email: Optional[str] = None
    subject_id: Optional[int] = None


class StudentResponse(BaseModel):
    id: int
    student_id: str
    full_name: str
    email: Optional[str] = None
    subject_id: Optional[int] = None
    created_at: datetime

    class Config:
        from_attributes = True


class StudentListResponse(BaseModel):
    items: List[StudentResponse]
    total: int


# Face / Attendance
class RecognizeResponse(BaseModel):
    student_id: str
    full_name: str
    confidence: float


class MarkAttendanceRequest(BaseModel):
    student_id: str
    session_id: Optional[str] = "default"


class MarkAttendanceResponse(BaseModel):
    attendance_id: int
    student_id: str
    marked_at: datetime
    status: str = "present"
    already_marked: bool = False


# Analytics
class DailyStat(BaseModel):
    date: str
    present: int
    total: int


class StatsResponse(BaseModel):
    daily: List[DailyStat]
    summary: dict


class AttendanceRecord(BaseModel):
    id: int
    student_id: str
    full_name: str
    marked_at: datetime
    status: str

    class Config:
        from_attributes = True


class AttendanceHistoryResponse(BaseModel):
    items: List[AttendanceRecord]
    total: int
