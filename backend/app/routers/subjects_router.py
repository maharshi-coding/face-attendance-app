"""Subjects CRUD (per teacher)."""
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import User, Subject
from ..schemas import SubjectCreate, SubjectUpdate, SubjectResponse, SubjectListResponse
from ..auth import require_role

router = APIRouter(prefix="/subjects", tags=["subjects"])
DependsAuth = Depends(require_role("admin", "teacher"))


@router.get("", response_model=SubjectListResponse)
def list_subjects(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    search: str | None = Query(None),
    db: Session = Depends(get_db),
    user: User = DependsAuth,
):
    q = db.query(Subject).filter(Subject.teacher_id == user.id)
    if search:
        like = f"%{search}%"
        q = q.filter((Subject.name.ilike(like)) | (Subject.code.ilike(like)))
    total = q.count()
    items = q.order_by(Subject.name.asc()).offset(skip).limit(limit).all()
    return SubjectListResponse(items=[SubjectResponse.model_validate(s) for s in items], total=total)


@router.post("", response_model=SubjectResponse)
def create_subject(
    data: SubjectCreate,
    db: Session = Depends(get_db),
    user: User = DependsAuth,
):
    # Prevent duplicate (name, code) per teacher
    q = db.query(Subject).filter(Subject.teacher_id == user.id, Subject.name == data.name)
    if data.code:
        q = q.filter(Subject.code == data.code)
    if q.first():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Subject already exists")
    subject = Subject(name=data.name, code=data.code, teacher_id=user.id)
    db.add(subject)
    db.commit()
    db.refresh(subject)
    return SubjectResponse.model_validate(subject)


@router.put("/{id}", response_model=SubjectResponse)
def update_subject(
    id: int,
    data: SubjectUpdate,
    db: Session = Depends(get_db),
    user: User = DependsAuth,
):
    subject = db.query(Subject).filter(Subject.id == id, Subject.teacher_id == user.id).first()
    if not subject:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subject not found")
    if data.name is not None:
        subject.name = data.name
    if data.code is not None:
        subject.code = data.code
    db.commit()
    db.refresh(subject)
    return SubjectResponse.model_validate(subject)


@router.delete("/{id}", status_code=204)
def delete_subject(
    id: int,
    db: Session = Depends(get_db),
    user: User = DependsAuth,
):
    subject = db.query(Subject).filter(Subject.id == id, Subject.teacher_id == user.id).first()
    if not subject:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subject not found")
    db.delete(subject)
    db.commit()

