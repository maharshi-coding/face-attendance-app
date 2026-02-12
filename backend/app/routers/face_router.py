"""Face registration and recognition."""
import io
from datetime import date
import logging
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import User, Student, FaceEmbedding
from ..schemas import RecognizeResponse
from ..auth import get_current_user, require_role
from ..config import settings
from ..services.face_service import (
    image_bytes_to_rgb,
    get_face_embeddings,
    embedding_to_string,
    string_to_embedding,
    match_embedding,
    check_liveness_blink,
)

router = APIRouter(prefix="/face", tags=["face"])
DependsAuth = Depends(require_role("admin", "teacher"))
logger = logging.getLogger(__name__)


def _load_all_embeddings(db: Session, user: User) -> list[tuple[str, list]]:
    """Return list of (student_id_str, list of embedding arrays) for all students with embeddings.

    Teachers see only their own students; admins see all embeddings.
    """
    q = db.query(Student, FaceEmbedding).join(FaceEmbedding, Student.id == FaceEmbedding.student_id)
    if user.role == "teacher":
        q = q.filter(Student.teacher_id == user.id)
    rows = q.all()
    by_student: dict[str, list] = {}
    for student, fe in rows:
        sid = student.student_id
        if sid not in by_student:
            by_student[sid] = []
        by_student[sid].append(string_to_embedding(fe.embedding_data))
    return [(sid, embs) for sid, embs in by_student.items()]


@router.post("/register-face")
def register_face(
    db: Session = Depends(get_db),
    user: User = DependsAuth,
    student_id: str = Form(...),
    image: UploadFile = File(...),
):
    try:
        content = image.file.read()
        rgb = image_bytes_to_rgb(content)
        encodings = get_face_embeddings(rgb)
        q = db.query(Student).filter(Student.student_id == student_id)
        if user.role == "teacher":
            q = q.filter(Student.teacher_id == user.id)
        student = q.first()
        if not student:
            raise HTTPException(status_code=404, detail="Student not found")
        embedding = FaceEmbedding(
            student_id=student.id,
            embedding_data=embedding_to_string(encodings[0]),
        )
        db.add(embedding)
        db.commit()
        return {"student_id": student_id, "message": "Face registered"}
    except ValueError as e:
        err = str(e)
        if err == "no_face":
            raise HTTPException(status_code=400, detail="No face detected")
        if err == "multiple_faces":
            raise HTTPException(status_code=400, detail="Multiple faces detected; please use a single face")
        raise HTTPException(status_code=400, detail="Face quality too low")
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Failed to register face")
        raise HTTPException(status_code=500, detail="Internal server error during face registration")


@router.post("/recognize-face", response_model=RecognizeResponse)
def recognize_face(
    db: Session = Depends(get_db),
    user: User = DependsAuth,
    image: UploadFile = File(...),
    liveness_frames: list[UploadFile] = File(default=[]),
    expected_student_id: str | None = Form(None),
):
    content = image.file.read()
    try:
        rgb = image_bytes_to_rgb(content)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid image")
    # Liveness: require blink (8 frames over ~1s). Rejects photo/screen.
    if liveness_frames:
        if len(liveness_frames) < 7:
            raise HTTPException(
                status_code=400,
                detail="Liveness requires 8 frames (1 main + 7 extra). Please use the Capture flow that records a short sequence.",
            )
        frames_rgb = [rgb]
        for i, uf in enumerate(liveness_frames[:7]):
            try:
                frames_rgb.append(image_bytes_to_rgb(uf.file.read()))
            except Exception:
                raise HTTPException(status_code=400, detail=f"Invalid liveness frame {i + 2}")
        if not check_liveness_blink(frames_rgb):
            raise HTTPException(
                status_code=400,
                detail="Blink not detected. Please look at the camera and blink naturally during capture (do not use a photo or screen).",
            )
    try:
        encodings = get_face_embeddings(rgb)
    except ValueError as e:
        err = str(e)
        if err == "no_face":
            raise HTTPException(status_code=400, detail="No face detected")
        if err == "multiple_faces":
            raise HTTPException(status_code=400, detail="Multiple faces detected")
        raise HTTPException(status_code=400, detail="Face quality too low")
    probe = encodings[0]
    # Build list (student_id, embedding) — use first embedding per student for comparison
    stored: list[tuple[str, list]] = _load_all_embeddings(db, user)
    flat: list[tuple[str, list]] = []
    for sid, embs in stored:
        for e in embs:
            flat.append((sid, e))
    if not flat:
        raise HTTPException(status_code=404, detail="No registered faces")
    # Use threshold from config (distance threshold; face_recognition uses 0.6 as default)
    # Our face_distance is L2; face_recognition uses 0.6 as "match" threshold for L2
    threshold = settings.face_match_threshold
    # Build (student_id, embedding) for single-embedding comparison
    stored_single = [(sid, emb) for sid, emb in flat]
    result = match_embedding(probe, stored_single, threshold)
    if not result:
        raise HTTPException(status_code=404, detail="No match (low confidence)")
    student_id, confidence = result
    if expected_student_id and student_id != expected_student_id:
        raise HTTPException(status_code=400, detail="Face does not match the selected student.")
    # Resolve student within the current user's scope to avoid cross-teacher conflicts
    q = db.query(Student).filter(Student.student_id == student_id)
    if user.role == "teacher":
        q = q.filter(Student.teacher_id == user.id)
    student = q.first()
    if not student:
        # This should not happen if embeddings were loaded correctly, but guard anyway
        raise HTTPException(status_code=404, detail="Matched student not found for this teacher")
    return RecognizeResponse(
        student_id=student_id,
        full_name=student.full_name,
        confidence=round(confidence, 4),
    )
