"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import { WebcamCapture } from "@/components/webcam-capture";
import { getStudent, registerFace } from "@/lib/api";
import type { Student } from "@/lib/api";
import { ArrowLeft, CheckCircle, XCircle } from "lucide-react";

export default function StudentFaceRegisterPage() {
  const params = useParams();
  const id = Number(params.id);
  const [student, setStudent] = useState<Student | null>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!id || isNaN(id)) {
      setStudent(null);
      setLoading(false);
      return;
    }
    // Reset UI state when switching students so we don't show stale success/error
    setStatus("idle");
    setMessage("");
    setLoading(true);
    getStudent(id)
      .then(setStudent)
      .catch(() => setStudent(null))
      .finally(() => setLoading(false));
  }, [id]);

  async function handleCapture(blob: Blob | Blob[]) {
    if (!student) return;
    // Face registration uses single-frame capture; take the first if an array arrives.
    const single = Array.isArray(blob) ? blob[0] : blob;
    if (!single) return;
    setStatus("loading");
    setMessage("");
    const file = new File([single], "face.jpg", { type: "image/jpeg" });
    try {
      await registerFace(student.student_id, file);
      setMessage("Face registered successfully.");
      setStatus("success");
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setMessage(detail ?? "Registration failed");
      setStatus("error");
    }
  }

  if (loading) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        Loading… <Link href="/students" className="text-primary hover:underline">Back to students</Link>
      </div>
    );
  }
  if (student == null) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        Student not found. <Link href="/students" className="text-primary hover:underline">Back to students</Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link href="/students" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to students
      </Link>
      <h1 className="text-2xl font-bold text-foreground">Register face</h1>
      <p className="text-muted-foreground">
        Register face for <strong>{student.full_name}</strong> ({student.student_id}). Ensure good lighting and a single face in frame.
      </p>

      <div className="grid gap-6 lg:grid-cols-2">
        <WebcamCapture onCapture={handleCapture} disabled={status === "loading"} />

        <div className="rounded-xl border border-border bg-card p-6">
          <h2 className="mb-4 text-lg font-semibold text-foreground">Status</h2>
          {status === "idle" && <p className="text-muted-foreground">Start camera and capture to register face.</p>}
          {status === "loading" && <p className="text-muted-foreground">Registering...</p>}
          {status === "success" && (
            <div className="flex items-center gap-2 text-green-600">
              <CheckCircle className="h-6 w-6" />
              <span>{message}</span>
            </div>
          )}
          {status === "error" && (
            <div className="flex items-center gap-2 text-red-600">
              <XCircle className="h-6 w-6" />
              <span>{message}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
