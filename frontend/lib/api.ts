import axios, { AxiosError } from "axios";

const baseURL = typeof window !== "undefined" ? (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000") : "http://localhost:8000";

export const api = axios.create({
  baseURL,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = typeof window !== "undefined" ? localStorage.getItem("access_token") : null;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (err: AxiosError<{ detail?: string }>) => {
    const status = err.response?.status;
    const url = err.config?.url ?? "";

    // For auth endpoints, let the calling screen handle 401 so we can show inline
    // messages like "Incorrect email or password" instead of hard-redirecting.
    const isAuthEndpoint = url.startsWith("/auth/login") || url.startsWith("/auth/register");

    if (status === 401 && !isAuthEndpoint && typeof window !== "undefined") {
      localStorage.removeItem("access_token");
      localStorage.removeItem("user");
      window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);

// Auth
export async function login(email: string, password: string) {
  const { data } = await api.post<{ access_token: string; user: { id: number; email: string; full_name: string; role: string } }>("/auth/login", { email, password });
  return data;
}

export async function register(email: string, password: string, full_name: string, role: string = "teacher") {
  const { data } = await api.post("/auth/register", { email, password, full_name, role });
  return data;
}

// Students
export async function getStudents(params?: { skip?: number; limit?: number; search?: string; subject_id?: number | null }) {
  const { data } = await api.get<{ items: Student[]; total: number }>("/students", { params });
  return data;
}

export async function getStudent(id: number) {
  const { data } = await api.get<Student>(`/students/${id}`);
  return data;
}

export async function createStudent(body: { student_id: string; full_name: string; email?: string; subject_id?: number | null }) {
  const { data } = await api.post<Student>("/students", body);
  return data;
}

export async function updateStudent(id: number, body: { student_id?: string; full_name?: string; email?: string; subject_id?: number | null }) {
  const { data } = await api.put<Student>(`/students/${id}`, body);
  return data;
}

export async function deleteStudent(id: number) {
  await api.delete(`/students/${id}`);
}

// Face & Attendance
export async function registerFace(student_id: string, file: File) {
  const form = new FormData();
  form.append("student_id", student_id);
  form.append("image", file);
  const { data } = await api.post<{ student_id: string; message: string }>("/face/register-face", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

/** Optional liveness_frames: 7 extra images (8 total) for blink-based liveness. */
export async function recognizeFace(
  file: File,
  expected_student_id?: string,
  livenessFrames?: File[]
) {
  const form = new FormData();
  form.append("image", file);
  if (livenessFrames?.length) {
    for (const f of livenessFrames) form.append("liveness_frames", f);
  }
  if (expected_student_id) form.append("expected_student_id", expected_student_id);
  const { data } = await api.post<{ student_id: string; full_name: string; confidence: number }>("/face/recognize-face", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function markAttendance(student_id: string, session_id?: string) {
  const { data } = await api.post<MarkAttendanceResult>("/attendance/mark", { student_id, session_id });
  return data;
}

// Analytics
export async function getAttendanceStats(params?: { from?: string; to?: string }) {
  const { data } = await api.get<{ daily: { date: string; present: number; total: number }[]; summary: Record<string, number> }>("/attendance/stats", { params });
  return data;
}

export async function getAttendanceHistory(params?: { from?: string; to?: string; student_id?: string; skip?: number; limit?: number }) {
  const { data } = await api.get<{ items: AttendanceRecord[]; total: number }>("/attendance/history", { params });
  return data;
}

export function getExportUrl(params: { from?: string; to?: string; format: "csv" | "excel" }) {
  const search = new URLSearchParams();
  if (params.from) search.set("from", params.from);
  if (params.to) search.set("to", params.to);
  search.set("format", params.format);
  const token = typeof window !== "undefined" ? localStorage.getItem("access_token") : "";
  return `${baseURL}/attendance/export?${search.toString()}`;
}

// Subjects
export interface Subject {
  id: number;
  name: string;
  code: string | null;
  created_at: string;
}

export async function getSubjects(params?: { skip?: number; limit?: number; search?: string }) {
  const { data } = await api.get<{ items: Subject[]; total: number }>("/subjects", { params });
  return data;
}

export async function createSubject(body: { name: string; code?: string }) {
  const { data } = await api.post<Subject>("/subjects", body);
  return data;
}

export async function updateSubject(id: number, body: { name?: string; code?: string }) {
  const { data } = await api.put<Subject>(`/subjects/${id}`, body);
  return data;
}

export async function deleteSubject(id: number) {
  await api.delete(`/subjects/${id}`);
}

export interface Student {
  id: number;
  student_id: string;
  full_name: string;
  email: string | null;
  subject_id?: number | null;
  created_at: string;
}

export interface AttendanceRecord {
  id: number;
  student_id: string;
  full_name: string;
  marked_at: string;
  status: string;
}

export interface MarkAttendanceResult {
  attendance_id: number;
  student_id: string;
  marked_at: string;
  status: string;
  already_marked: boolean;
}
