"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function Home() {
  useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (token) window.location.href = "/dashboard";
  }, []);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-gradient-to-b from-secondary/30 to-background">
      <h1 className="text-3xl font-bold text-foreground">Face Recognition Attendance</h1>
      <p className="text-muted-foreground">ubiAttendance-style in-house system</p>
      <Link
        href="/login"
        className="rounded-lg bg-primary px-6 py-3 font-medium text-primary-foreground transition hover:opacity-90"
      >
        Sign in
      </Link>
    </div>
  );
}
