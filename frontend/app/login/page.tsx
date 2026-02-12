"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { AxiosError } from "axios";
import { login } from "@/lib/api";
import { setStoredAuth } from "@/lib/auth-store";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await login(email, password);
      setStoredAuth(res.access_token, res.user);
      router.push("/dashboard");
      router.refresh();
    } catch (err: unknown) {
      let message = "Login failed";
      if (err && typeof err === "object" && "response" in err) {
        const axiosErr = err as AxiosError<{ detail?: string }>;
        if (axiosErr.response?.status === 401) {
          message = "Incorrect email or password.";
        } else {
          message = axiosErr.response?.data?.detail ?? "Login failed";
        }
      }
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-950">
      {/* Gradient background and subtle grid */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(59,130,246,0.25),transparent_55%),radial-gradient(circle_at_bottom,_rgba(45,212,191,0.18),transparent_55%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(148,163,184,0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.08)_1px,transparent_1px)] bg-[size:72px_72px]" />

      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-10 md:flex-row md:items-center md:justify-between">
        {/* Left: hero content */}
        <div className="max-w-md text-center md:text-left">
          <div className="inline-flex items-center gap-2 rounded-full bg-slate-900/60 px-3 py-1 text-xs font-medium text-sky-300 ring-1 ring-sky-500/40">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Real-time face attendance
          </div>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-50 md:text-4xl">
            Welcome back to your{" "}
            <span className="bg-gradient-to-r from-sky-400 via-emerald-300 to-sky-500 bg-clip-text text-transparent">
              smart classroom
            </span>
          </h1>
          <p className="mt-3 text-sm text-slate-300 md:text-base">
            Sign in to manage students, capture live attendance with face recognition, and explore your class
            analytics — all in one place.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-900/70 px-2.5 py-1">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Attendance in seconds
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-900/70 px-2.5 py-1">
              Face-based verification
            </span>
          </div>
        </div>

        {/* Right: login card */}
        <div className="w-full max-w-sm">
          <div className="rounded-2xl border border-slate-700/70 bg-slate-900/80 p-6 shadow-[0_18px_60px_rgba(15,23,42,0.85)] backdrop-blur">
            <h2 className="mb-1 text-center text-xl font-semibold text-slate-50">Sign in</h2>
            <p className="mb-5 text-center text-xs text-slate-400">
              Use your teacher or admin account to continue.
            </p>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-200">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-slate-50 outline-none ring-0 transition focus:border-sky-400 focus:ring-2 focus:ring-sky-500/60"
                  required
                  autoComplete="email"
                  placeholder="you@school.edu"
                />
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="block text-xs font-medium text-slate-200">Password</label>
                  <span className="text-[11px] text-slate-400">Min 6 characters</span>
                </div>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-slate-50 outline-none ring-0 transition focus:border-sky-400 focus:ring-2 focus:ring-sky-500/60"
                  required
                  autoComplete="current-password"
                  placeholder="••••••••"
                />
              </div>
              {error && (
                <p className="rounded-md border border-red-500/50 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                  {error}
                </p>
              )}
              <button
                type="submit"
                disabled={loading}
                className="mt-1 w-full rounded-lg bg-gradient-to-r from-sky-500 via-emerald-400 to-sky-500 py-2.5 text-sm font-medium text-slate-950 shadow-md transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? "Signing in..." : "Sign in"}
              </button>
            </form>
            <p className="mt-4 text-center text-xs text-slate-400">
              No account?{" "}
              <Link href="/register" className="font-medium text-sky-300 hover:text-sky-200 hover:underline">
                Register
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
