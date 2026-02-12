"use client";

import { useEffect, useState } from "react";
import { getSubjects, createSubject, updateSubject, deleteSubject, type Subject } from "@/lib/api";

export default function SubjectsPage() {
  const [items, setItems] = useState<Subject[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<"none" | "add" | "edit">("none");
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState({ name: "", code: "" });
  const [submitError, setSubmitError] = useState("");

  function load() {
    setLoading(true);
    getSubjects({ search: search || undefined, limit: 100 })
      .then((r) => setItems(r.items))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, [search]);

  function openAdd() {
    setForm({ name: "", code: "" });
    setSubmitError("");
    setModal("add");
  }

  function openEdit(s: Subject) {
    setEditId(s.id);
    setForm({ name: s.name, code: s.code ?? "" });
    setSubmitError("");
    setModal("edit");
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError("");
    try {
      await createSubject({ name: form.name, code: form.code || undefined });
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
      await updateSubject(editId, { name: form.name, code: form.code || undefined });
      setModal("none");
      setEditId(null);
      load();
    } catch (err: unknown) {
      setSubmitError(String((err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ?? "Failed"));
    }
  }

  async function handleDelete(id: number) {
    if (!confirm("Delete this subject? Linked students will no longer show a subject.")) return;
    try {
      await deleteSubject(id);
      load();
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Subjects</h1>
          <p className="text-sm text-muted-foreground">
            Organize your students by subject or class. Each teacher manages only their own subjects.
          </p>
        </div>
        <div className="flex gap-2">
          <input
            type="search"
            placeholder="Search subjects..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary"
          />
          <button
            onClick={openAdd}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:translate-y-px hover:shadow-md transition"
          >
            Add subject
          </button>
        </div>
      </div>

      {loading ? (
        <p className="text-muted-foreground">Loading...</p>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/40 p-10 text-center">
          <p className="text-base font-medium text-foreground">No subjects yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Create a subject like &quot;Mathematics&quot; or &quot;Physics&quot; and start assigning students.
          </p>
          <button
            onClick={openAdd}
            className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:translate-y-px hover:shadow-md transition"
          >
            Create your first subject
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((s) => (
            <div
              key={s.id}
              className="flex flex-col justify-between rounded-xl border border-border bg-card/80 p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div>
                <p className="text-sm font-semibold text-foreground">{s.name}</p>
                {s.code && <p className="text-xs font-mono text-muted-foreground mt-1">Code: {s.code}</p>}
              </div>
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => openEdit(s)}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(s.id)}
                  className="rounded-lg border border-red-500/40 bg-red-500/5 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-500/10"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {(modal === "add" || modal === "edit") && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-foreground">{modal === "add" ? "Add subject" : "Edit subject"}</h2>
            <form onSubmit={modal === "add" ? handleAdd : handleEdit} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-sm font-medium text-foreground">Name</label>
                <input
                  required
                  placeholder="e.g. Mathematics"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-foreground">Code (optional)</label>
                <input
                  placeholder="e.g. MATH101"
                  value={form.code}
                  onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              {submitError && <p className="text-sm text-red-600">{submitError}</p>}
              <div className="flex gap-2 pt-1">
                <button
                  type="submit"
                  className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModal("none");
                    setEditId(null);
                  }}
                  className="rounded-lg border border-border px-4 py-2 text-sm"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

