"""Database models: User, Student, FaceEmbedding, Attendance."""
from datetime import datetime, date, timezone
from sqlalchemy import Column, Integer, String, DateTime, Date, ForeignKey, UniqueConstraint, Text
from sqlalchemy.orm import relationship
from .database import Base
import enum


class UserRole(str, enum.Enum):
    admin = "admin"
    teacher = "teacher"


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False, default=UserRole.teacher.value)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    # Each teacher/admin can own subjects and students; admins may see across all teachers.
    subjects = relationship("Subject", back_populates="teacher", cascade="all, delete-orphan")
    students = relationship("Student", back_populates="teacher", cascade="all, delete-orphan")


class Subject(Base):
    __tablename__ = "subjects"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    code = Column(String(64), nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    teacher_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    teacher = relationship("User", back_populates="subjects")

    students = relationship("Student", back_populates="subject")


class Student(Base):
    __tablename__ = "students"

    id = Column(Integer, primary_key=True, index=True)
    # Student identifier (e.g. roll number). Unique per teacher, not globally.
    student_id = Column(String(64), index=True, nullable=False)
    full_name = Column(String(255), nullable=False)
    email = Column(String(255), nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    # Owner teacher – used to scope data so each teacher sees only their students.
    teacher_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    subject_id = Column(Integer, ForeignKey("subjects.id", ondelete="SET NULL"), nullable=True)

    teacher = relationship("User", back_populates="students")
    subject = relationship("Subject", back_populates="students")

    face_embeddings = relationship("FaceEmbedding", back_populates="student", cascade="all, delete-orphan")
    attendances = relationship("Attendance", back_populates="student", cascade="all, delete-orphan")

    __table_args__ = (
        # Enforce uniqueness of student_id within a teacher's scope.
        UniqueConstraint("teacher_id", "student_id", name="uq_student_teacher_studentid"),
    )


class FaceEmbedding(Base):
    __tablename__ = "face_embeddings"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False)
    # Store as comma-separated floats; never raw image
    embedding_data = Column(Text, nullable=False)  # JSON or comma-separated 128-dim floats
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    student = relationship("Student", back_populates="face_embeddings")


class Attendance(Base):
    __tablename__ = "attendance"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False)
    marked_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    attendance_date = Column(Date, nullable=False)  # for unique per day
    session_id = Column(String(64), nullable=False, default="default")  # e.g. "default" or period id
    status = Column(String(20), default="present")

    student = relationship("Student", back_populates="attendances")

    __table_args__ = (
        UniqueConstraint("student_id", "attendance_date", "session_id", name="uq_attendance_student_date_session"),
    )
