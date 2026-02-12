"""Face detection, embedding extraction, and matching using face_recognition + OpenCV."""
import io
import numpy as np
from typing import List, Tuple, Optional, Sequence

# Lazy imports to avoid heavy load when not used
def _get_face_recognition():
    import face_recognition
    return face_recognition


def _get_cv2():
    import cv2
    return cv2


# MediaPipe Face Mesh eye indices for EAR (P1..P6). Left eye / right eye in camera view.
# See e.g. learnopencv.com driver drowsiness detection.
_EAR_LEFT_EYE_IDX = [362, 385, 387, 263, 373, 380]   # P1, P2, P3, P4, P5, P6
_EAR_RIGHT_EYE_IDX = [33, 160, 158, 133, 153, 144]
_EAR_CLOSED_THRESH = 0.21   # below = eye closed
_EAR_OPEN_THRESH = 0.25     # above = eye open (hysteresis for blink)


def image_bytes_to_rgb(data: bytes) -> np.ndarray:
    """Decode image bytes (JPEG/PNG) to RGB numpy array."""
    cv2 = _get_cv2()
    arr = np.frombuffer(data, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Invalid image")
    return cv2.cvtColor(img, cv2.COLOR_BGR2RGB)


def get_face_embeddings(rgb_image: np.ndarray, num_jitters: int = 1) -> List[np.ndarray]:
    """Detect faces and return 128-d embeddings. Raises if no face or multiple faces (for registration/recognition)."""
    fr = _get_face_recognition()
    face_locations = fr.face_locations(rgb_image, model="hog")
    if len(face_locations) == 0:
        raise ValueError("no_face")
    if len(face_locations) > 1:
        raise ValueError("multiple_faces")
    encodings = fr.face_encodings(rgb_image, face_locations, num_jitters=num_jitters)
    if not encodings:
        raise ValueError("low_quality")
    return encodings


def embedding_to_string(embedding: np.ndarray) -> str:
    """Serialize embedding for DB storage (comma-separated floats)."""
    return ",".join(str(x) for x in embedding.tolist())


def string_to_embedding(s: str) -> np.ndarray:
    """Deserialize embedding from DB."""
    return np.array([float(x) for x in s.split(",")], dtype=np.float64)


def face_distance(embedding1: np.ndarray, embedding2: np.ndarray) -> float:
    """Euclidean distance between two face embeddings (lower = more similar)."""
    return float(np.linalg.norm(embedding1 - embedding2))


def get_face_region(rgb_image: np.ndarray) -> Optional[Tuple[int, int, int, int]]:
    """Get (top, right, bottom, left) of first face, or None if no face."""
    fr = _get_face_recognition()
    face_locations = fr.face_locations(rgb_image, model="hog")
    if len(face_locations) == 0:
        return None
    # face_locations are (top, right, bottom, left)
    return tuple(face_locations[0])  # type: ignore


def check_liveness(
    rgb1: np.ndarray,
    rgb2: np.ndarray,
    min_diff: float = 3.0,
    crop_size: int = 64,
) -> bool:
    """
    Require that the same face region differs between two frames (reject static photo).
    Uses the face bbox from the first image to crop both; compares normalized crops.
    Returns True if diff >= min_diff (live), False if likely a photo/screen.
    """
    cv2 = _get_cv2()
    bbox = get_face_region(rgb1)
    if bbox is None:
        return False
    top, right, bottom, left = bbox
    # Expand slightly and clamp to image bounds
    h, w = rgb1.shape[:2]
    pad = int(0.1 * max(bottom - top, right - left))
    top = max(0, top - pad)
    left = max(0, left - pad)
    bottom = min(h, bottom + pad)
    right = min(w, right + pad)
    if bottom <= top or right <= left:
        return False
    # Crop same region from both images (same scene at two times)
    crop1 = rgb1[top:bottom, left:right]
    crop2 = rgb2[top:bottom, left:right]
    if crop1.size == 0 or crop2.size == 0:
        return False
    # Resize to fixed size and convert to grayscale
    crop1_small = cv2.resize(crop1, (crop_size, crop_size))
    crop2_small = cv2.resize(crop2, (crop_size, crop_size))
    gray1 = cv2.cvtColor(crop1_small, cv2.COLOR_RGB2GRAY)
    gray2 = cv2.cvtColor(crop2_small, cv2.COLOR_RGB2GRAY)
    # Mean absolute difference (0-255 scale). Static photo -> ~0; live -> higher
    diff = float(np.abs(gray1.astype(np.float32) - gray2.astype(np.float32)).mean())
    return diff >= min_diff


def _ear_for_eye(landmarks: Sequence, idxs: Sequence[int], w: int, h: int) -> float:
    """Eye Aspect Ratio for one eye. landmarks from MediaPipe, idxs = [P1..P6]."""
    try:
        pts = []
        for i in idxs:
            lm = landmarks[i]
            x = lm.x * w
            y = lm.y * h
            pts.append((x, y))
        # EAR = (||P2-P6|| + ||P3-P5||) / (2 * ||P1-P4||)
        def dist(a: Tuple[float, float], b: Tuple[float, float]) -> float:
            return float(np.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2))
        p2_p6 = dist(pts[1], pts[5])
        p3_p5 = dist(pts[2], pts[4])
        p1_p4 = dist(pts[0], pts[3])
        if p1_p4 < 1e-6:
            return 0.0
        return (p2_p6 + p3_p5) / (2.0 * p1_p4)
    except (IndexError, KeyError):
        return 0.0


def _avg_ear(landmarks, w: int, h: int) -> float:
    """Average EAR for both eyes."""
    left = _ear_for_eye(landmarks, _EAR_LEFT_EYE_IDX, w, h)
    right = _ear_for_eye(landmarks, _EAR_RIGHT_EYE_IDX, w, h)
    return (left + right) / 2.0


def check_liveness_blink(
    frames: List[np.ndarray],
    ear_closed: float = _EAR_CLOSED_THRESH,
    ear_open: float = _EAR_OPEN_THRESH,
) -> bool:
    """
    Require a blink in the sequence (EAR drops then rises). Rejects static photo/screen.
    Returns True if a blink was detected, False otherwise.
    Needs at least 5–8 frames over ~1 second; use 8 frames at ~150ms interval.
    """
    import mediapipe as mp
    if len(frames) < 5:
        return False
    h, w = frames[0].shape[:2]
    ear_values: List[float] = []
    with mp.solutions.face_mesh.FaceMesh(
        static_image_mode=True,
        max_num_faces=1,
        refine_landmarks=True,
        min_detection_confidence=0.5,
    ) as face_mesh:
        for rgb in frames:
            # MediaPipe expects RGB
            results = face_mesh.process(np.ascontiguousarray(rgb))
            if not results.multi_face_landmarks:
                ear_values.append(0.0)
                continue
            landmarks = results.multi_face_landmarks[0].landmark
            ear_values.append(_avg_ear(landmarks, w, h))
    # Detect one blink: EAR goes below ear_closed then above ear_open
    seen_closed = False
    for ear in ear_values:
        if ear < ear_closed:
            seen_closed = True
        if seen_closed and ear >= ear_open:
            return True
    return False


def match_embedding(
    probe: np.ndarray,
    stored_embeddings: List[Tuple[str, np.ndarray]],
    threshold: float,
) -> Optional[Tuple[str, float]]:
    """
    Find best match from stored (student_id, embedding) list.
    Returns (student_id, confidence) or None. Confidence = 1 - normalized_distance (capped 0-1).
    """
    if not stored_embeddings:
        return None
    best_id = None
    best_dist = float("inf")
    for sid, emb in stored_embeddings:
        d = face_distance(probe, emb)
        if d < best_dist:
            best_dist = d
            best_id = sid
    if best_id is None or best_dist > threshold:
        return None
    # Convert distance to confidence: 0 dist -> 1, threshold dist -> 0
    confidence = max(0.0, min(1.0, 1.0 - (best_dist / threshold)))
    return (best_id, confidence)
