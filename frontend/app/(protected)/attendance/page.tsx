"use client";

import { Suspense, useState, useCallback, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { WebcamCapture } from "@/components/webcam-capture";
import { recognizeFace, markAttendance } from "@/lib/api";

function AttendanceCapture() {
  const searchParams = useSearchParams();
  const selectedStudentIdFromUrl = searchParams.get("student_id") || "";
  const [selectedStudentId, setSelectedStudentId] = useState<string>("");
  const [sessionId, setSessionId] = useState("default");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  const [recognizedName, setRecognizedName] = useState<string | null>(null);
   const [markedAt, setMarkedAt] = useState<string | null>(null);

  useEffect(() => {
    // If a student is selected via Students page, enforce that context here.
    if (selectedStudentIdFromUrl) {
      setSelectedStudentId(selectedStudentIdFromUrl);
    }
  }, [selectedStudentIdFromUrl]);

  const handleCapture = useCallback(
    async (blobOrBlobs: Blob | Blob[]) => {
      setStatus("loading");
      setMessage("");
      setRecognizedName(null);
      setMarkedAt(null);
      const blobs = Array.isArray(blobOrBlobs) ? blobOrBlobs : [blobOrBlobs];
      const file = new File([blobs[0]], "capture.jpg", { type: "image/jpeg" });
      const livenessFrames =
        blobs.length >= 8
          ? blobs.slice(1, 8).map((b, i) => new File([b], `frame_${i + 2}.jpg`, { type: "image/jpeg" }))
          : undefined;
      try {
        // If a student is selected (when opened from Students → Take attendance),
        // enforce that match on the backend via expected_student_id.
        // livenessFrames (7 extra) enables blink-based liveness to reject photo/screen.
        const recognized = await recognizeFace(file, selectedStudentId || undefined, livenessFrames);
        if (selectedStudentId && recognized.student_id !== selectedStudentId) {
          setStatus("error");
          setMessage("Face does not match the selected student.");
          return;
        }
        const attendance = await markAttendance(recognized.student_id, sessionId);
        setRecognizedName(recognized.full_name);
        setMarkedAt(attendance.marked_at);
        if (attendance.already_marked) {
          setMessage("You have already been marked present for today's lecture.");
        } else {
          setMessage("Attendance marked successfully.");
        }
        setStatus("success");
      } catch (err: unknown) {
        setStatus("error");
        const detail =
          err && typeof err === "object" && "response" in err
            ? (err as { response?: { data?: { detail?: string } } }).response?.data?.detail
            : "Recognition or mark failed.";
        setMessage(typeof detail === "string" ? detail : "Something went wrong.");
      }
    },
    [sessionId, selectedStudentId]
  );

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-foreground">Capture attendance</h1>
      <p className="text-muted-foreground">
        The camera starts automatically. Click Capture and blink naturally during the short recording—photos or screens
        will be rejected. You can also open this from Students → Take attendance to tie capture to a specific student.
      </p>
      <div className="rounded-xl border border-border bg-card p-4">
        <p className="text-sm text-muted-foreground">Selected student (optional)</p>
        <p className="mt-1 font-mono text-sm text-foreground">
          {selectedStudentId || "Auto-detecting any registered student"}
        </p>
      </div>
      <div>
        <label htmlFor="session" className="mb-1 block text-sm font-medium text-foreground">
          Session ID
        </label>
        <input
          id="session"
          type="text"
          value={sessionId}
          onChange={(e) => setSessionId(e.target.value)}
          className="w-full max-w-xs rounded-lg border border-border bg-background px-3 py-2 text-foreground"
          placeholder="e.g. default or morning"
        />
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <WebcamCapture
          onCapture={handleCapture}
          disabled={status === "loading"}
          autoStart
          livenessFrames={8}
        />
        <div className="rounded-xl border border-border bg-card p-4">
          <h2 className="mb-2 text-lg font-semibold text-foreground">Result</h2>
          {status === "loading" && <p className="text-muted-foreground">Recognizing and marking…</p>}
          {status === "success" && (
            <div className="rounded-lg bg-green-500/10 p-3 text-green-700 dark:text-green-400">
              <p className="font-medium">{message}</p>
              {recognizedName && <p className="mt-1 text-sm">Recognized: {recognizedName}</p>}
              {markedAt && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Marked at: {new Date(markedAt).toLocaleString()}
                </p>
              )}
            </div>
          )}
          {status === "error" && (
            <div className="rounded-lg bg-red-500/10 p-3 text-red-700 dark:text-red-400">
              <p>{message}</p>
            </div>
          )}
          {status === "idle" && (
            <p className="text-muted-foreground">Start the camera and capture a face to mark attendance.</p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AttendanceCapturePage() {
  // useSearchParams() requires a Suspense boundary for Next.js static prerendering.
  return (
    <Suspense fallback={<div className="py-12 text-center text-muted-foreground">Loading…</div>}>
      <AttendanceCapture />
    </Suspense>
  );
}
