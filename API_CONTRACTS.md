# Face Recognition Attendance — API Contracts

Shared contract for all agents. Do not change without coordination.

## Base URL
- Backend: `http://localhost:8000` (or `BACKEND_URL` env)
- All APIs (except auth) require: `Authorization: Bearer <access_token>`

---

## Auth

### POST /auth/login
**Request:** `{ "email": string, "password": string }`  
**Response:** `{ "access_token": string, "refresh_token": string, "token_type": "bearer", "user": { "id", "email", "role": "admin"|"teacher" } }`

### POST /auth/register
**Request:** `{ "email": string, "password": string, "full_name": string, "role": "admin"|"teacher" }`  
**Response:** `{ "id", "email", "full_name", "role" }`

---

## Students

### GET /students
**Query:** `?skip=0&limit=100&search=optional`  
**Response:** `{ "items": Student[], "total": number }`

### POST /students
**Request:** `{ "student_id": string, "full_name": string, "email"?: string }`  
**Response:** Student (no duplicate student_id)

### PUT /students/{id}
**Request:** `{ "student_id"?, "full_name"?, "email"? }`  
**Response:** Student

### DELETE /students/{id}
**Response:** 204

---

## Face

### POST /face/register-face
**Request:** `multipart/form-data`: `student_id: string`, `image: File`  
**Response:** `{ "student_id", "message": "Face registered" }`  
**Errors:** 400 No face / Multiple faces / Low quality

### POST /face/recognize-face
**Request:** `multipart/form-data`: `image: File`  
**Response:** `{ "student_id": string, "full_name": string, "confidence": number }` or 404  
**Errors:** 400 No face / Multiple faces / No match (low confidence)

### POST /attendance/mark
**Request:** `{ "student_id": string, "session_id"?: string }` or from recognize result  
**Response:** `{ "attendance_id", "student_id", "marked_at", "status": "present" }`  
**Behavior:** One attendance per student per day (or per session if session_id used). Duplicate → 409 or idempotent success.

---

## Analytics & Export

### GET /attendance/stats
**Query:** `?from=YYYY-MM-DD&to=YYYY-MM-DD`  
**Response:** `{ "daily": [{ "date", "present", "total" }], "summary": { "total_present", "total_sessions" } }`

### GET /attendance/export
**Query:** `?from=YYYY-MM-DD&to=YYYY-MM-DD&format=csv|excel`  
**Response:** File download (CSV or Excel)

### GET /attendance/history
**Query:** `?from=YYYY-MM-DD&to=YYYY-MM-DD&student_id=optional`  
**Response:** `{ "items": Attendance[], "total": number }`

---

## Types (shared)

- **User:** id, email, full_name, role (admin|teacher), created_at
- **Student:** id, student_id (unique), full_name, email?, created_at
- **FaceEmbedding:** stored as float array; never raw image in DB
- **Attendance:** id, student_id, marked_at (date/time), session_id?, status (present)
