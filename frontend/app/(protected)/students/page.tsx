"use client";

import { useEffect, useMemo, useState } from "react";
import {
  getStudents,
  createStudent,
  updateStudent,
  deleteStudent,
  getSubjects,
  type Student as StudentType,
  type Subject,
} from "@/lib/api";
import Link from "next/link";

export default function StudentsPage() {
  const [items, setItems] = useState<StudentType[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<number | "all">("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<"none" | "add" | "edit">("none");
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState({ student_id: "", full_name: "", email: "", subject_id: "" });
  const [submitError, setSubmitError] = useState("");

  function load() {
    setLoading(true);
    const subjectFilter = selectedSubjectId === "all" ? undefined : selectedSubjectId;
    getStudents({ search: search || undefined, limit: 100, subject_id: subjectFilter })
      .then((r) => setItems(r.items))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, [search, selectedSubjectId]);

  useEffect(() => {
    getSubjects({ limit: 100 })
      .then((r) => setSubjects(r.items))
      .catch(() => setSubjects([]));
  }, []);

  const subjectOptions = useMemo(
    () => [
      { id: "all" as const, label: "All subjects" },
      ...subjects.map((s) => ({ id: s.id, label: s.name })),
    ],
    [subjects]
  );

  function subjectLabelFor(student: StudentType): string {
    if (!student.subject_id) return "—";
    const found = subjects.find((s) => s.id === student.subject_id);
    return found ? found.name : "—";
  }

  function openAdd() {
    setForm({ student_id: "", full_name: "", email: "", subject_id: "" });
    setSubmitError("");
    setModal("add");
  }

  function openEdit(s: StudentType) {
    setEditId(s.id);
    setForm({
      student_id: s.student_id,
      full_name: s.full_name,
      email: s.email ?? "",
      subject_id: s.subject_id ? String(s.subject_id) : "",
    });
    setSubmitError("");
    setModal("edit");
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError("");
    try {
      await createStudent({
        student_id: form.student_id,
        full_name: form.full_name,
        email: form.email || undefined,
        subject_id: form.subject_id ? Number(form.subject_id) : undefined,
      });
      setModal("none");
      load();
    } catch (err: unknown) {
      setSubmitError(String((err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ?? "Failed"));
    }
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault();
    if (editId == null) return;
    setSubmitError("");
    try {
      await updateStudent(editId, {
        student_id: form.student_id,
        full_name: form.full_name,
        email: form.email || undefined,
        subject_id: form.subject_id ? Number(form.subject_id) : 0,
      });
      setModal("none");
      setEditId(null);
      load();
    } catch (err: unknown) {
      setSubmitError(String((err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ?? "Failed"));
    }
  }

  async function handleDelete(id: number) {
    if (!confirm("Delete this student? Face data and attendance records will be removed.")) return;
    try {
      await deleteStudent(id);
      load();
    } catch { /* ignore */ }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Students</h1>
          <p className="text-sm text-muted-foreground">
            Manage your roster and link each student to a subject so attendance analytics stay organized.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            placeholder="Search by ID, name, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-40 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary md:w-56"
          />
          <select
            value={selectedSubjectId}
            onChange={(e) =>
              setSelectedSubjectId(e.target.value === "all" ? "all" : Number(e.target.value))
            }
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary"
          >
            {subjectOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
          <button
            onClick={openAdd}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:translate-y-px hover:shadow-md transition"
          >
            Add student
          </button>
        </div>
      </div>
      {loading ? (
        <p className="text-muted-foreground">Loading...</p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-muted/50">
              <tr>
                <th className="p-3 font-medium">ID</th>
                <th className="p-3 font-medium">Name</th>
                <th className="p-3 font-medium">Email</th>
                <th className="p-3 font-medium">Subject</th>
                <th className="p-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((s) => (
                <tr key={s.id} className="border-b border-border last:border-0">
                  <td className="p-3 font-mono text-foreground">{s.student_id}</td>
                  <td className="p-3 text-foreground">{s.full_name}</td>
                  <td className="p-3 text-muted-foreground">{s.email ?? "—"}</td>
                  <td className="p-3">
                    <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs text-foreground">
                      {subjectLabelFor(s)}
                    </span>
                  </td>
                  <td className="p-3 text-right">
                    <Link href={`/students/${s.id}`} className="text-primary hover:underline">Register face</Link>
                    {" · "}
                    <Link href={`/attendance?student_id=${encodeURIComponent(s.student_id)}`} className="text-primary hover:underline">Take attendance</Link>
                    {" · "}
                    <button type="button" onClick={() => openEdit(s)} className="text-primary hover:underline">Edit</button>
                    {" · "}
                    <button type="button" onClick={() => handleDelete(s.id)} className="text-red-600 hover:underline">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {items.length === 0 && <p className="p-6 text-center text-muted-foreground">No students. Add one to get started.</p>}
        </div>
      )}

      {modal === "add" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-lg">
            <h2 className="text-lg font-semibold">Add student</h2>
            <form onSubmit={handleAdd} className="mt-4 space-y-3">
              <input
                required
                placeholder="Student ID"
                value={form.student_id}
                onChange={(e) => setForm((f) => ({ ...f, student_id: e.target.value }))}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="Full name"
                value={form.full_name}
                onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
              <input
                type="email"
                placeholder="Email (optional)"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
              <select
                value={form.subject_id}
                onChange={(e) => setForm((f) => ({ ...f, subject_id: e.target.value }))}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
              >
                <option value="">No subject</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              {submitError && <p className="text-sm text-red-600">{submitError}</p>}
              <div className="flex gap-2">
                <button type="submit" className="rounded-lg bg-primary px-4 py-2 text-primary-foreground">Save</button>
                <button type="button" onClick={() => setModal("none")} className="rounded-lg border border-border px-4 py-2">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modal === "edit" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-lg">
            <h2 className="text-lg font-semibold">Edit student</h2>
            <form onSubmit={handleEdit} className="mt-4 space-y-3">
              <input
                required
                placeholder="Student ID"
                value={form.student_id}
                onChange={(e) => setForm((f) => ({ ...f, student_id: e.target.value }))}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="Full name"
                value={form.full_name}
                onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
              <input
                type="email"
                placeholder="Email (optional)"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
              <select
                value={form.subject_id}
                onChange={(e) => setForm((f) => ({ ...f, subject_id: e.target.value }))}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
              >
                <option value="">No subject</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              {submitError && <p className="text-sm text-red-600">{submitError}</p>}
              <div className="flex gap-2">
                <button type="submit" className="rounded-lg bg-primary px-4 py-2 text-primary-foreground">Save</button>
                <button type="button" onClick={() => { setModal("none"); setEditId(null); }} className="rounded-lg border border-border px-4 py-2">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
