"""Students CRUD."""
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import User, Student, Subject
from ..schemas import StudentCreate, StudentUpdate, StudentResponse, StudentListResponse
from ..auth import get_current_user, require_role

router = APIRouter(prefix="/students", tags=["students"])
DependsAuth = Depends(require_role("admin", "teacher"))


@router.get("", response_model=StudentListResponse)
def list_students(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    search: str | None = Query(None),
    subject_id: int | None = Query(None),
    db: Session = Depends(get_db),
    user: User = DependsAuth,
):
    # Teachers see only their own students; admins can see everyone.
    q = db.query(Student)
    if user.role == "teacher":
        q = q.filter(Student.teacher_id == user.id)
    if subject_id is not None:
        q = q.filter(Student.subject_id == subject_id)
    if search:
        q = q.filter(
            Student.student_id.ilike(f"%{search}%") |
            Student.full_name.ilike(f"%{search}%") |
            (Student.email.isnot(None) & Student.email.ilike(f"%{search}%"))
        )
    total = q.count()
    items = q.offset(skip).limit(limit).all()
    return StudentListResponse(items=[StudentResponse.model_validate(s) for s in items], total=total)


@router.get("/{id}", response_model=StudentResponse)
def get_student(
    id: int,
    db: Session = Depends(get_db),
    user: User = DependsAuth,
):
    q = db.query(Student).filter(Student.id == id)
    if user.role == "teacher":
        q = q.filter(Student.teacher_id == user.id)
    student = q.first()
    if not student:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found")
    return StudentResponse.model_validate(student)


@router.post("", response_model=StudentResponse)
def create_student(
    data: StudentCreate,
    db: Session = Depends(get_db),
    user: User = DependsAuth,
):
    # Enforce uniqueness of student_id per teacher in application logic.
    if (
        db.query(Student)
        .filter(Student.student_id == data.student_id, Student.teacher_id == user.id)
        .first()
    ):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Student ID already exists")
    # Optional subject ownership check
    subject_id = data.subject_id
    if subject_id is not None:
        subject = db.query(Subject).filter(Subject.id == subject_id, Subject.teacher_id == user.id).first()
        if not subject:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid subject for this teacher")

    student = Student(
        student_id=data.student_id,
        full_name=data.full_name,
        email=data.email,
        teacher_id=user.id,
        subject_id=subject_id,
    )
    db.add(student)
    db.commit()
    db.refresh(student)
    return StudentResponse.model_validate(student)


@router.put("/{id}", response_model=StudentResponse)
def update_student(
    id: int,
    data: StudentUpdate,
    db: Session = Depends(get_db),
    user: User = DependsAuth,
):
    q = db.query(Student).filter(Student.id == id)
    if user.role == "teacher":
        q = q.filter(Student.teacher_id == user.id)
    student = q.first()
    if not student:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found")
    if data.student_id is not None:
        other = (
            db.query(Student)
            .filter(
                Student.student_id == data.student_id,
                Student.id != id,
                Student.teacher_id == user.id,
            )
            .first()
        )
        if other:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Student ID already exists")
        student.student_id = data.student_id
    if data.full_name is not None:
        student.full_name = data.full_name
    if data.email is not None:
        student.email = data.email
    if data.subject_id is not None:
        # Allow clearing subject or reassigning to another subject owned by this teacher
        if data.subject_id == 0:
            student.subject_id = None
        else:
            subject = db.query(Subject).filter(Subject.id == data.subject_id, Subject.teacher_id == user.id).first()
            if not subject:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid subject for this teacher")
            student.subject_id = data.subject_id
    db.commit()
    db.refresh(student)
    return StudentResponse.model_validate(student)


@router.delete("/{id}", status_code=204)
def delete_student(
    id: int,
    db: Session = Depends(get_db),
    user: User = DependsAuth,
):
    student = db.query(Student).filter(Student.id == id).first()
    if not student:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found")
    db.delete(student)
    db.commit()
