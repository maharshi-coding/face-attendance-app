"use client";

import { useEffect, useState } from "react";
import { getAttendanceHistory, getExportUrl, type AttendanceRecord } from "@/lib/api";
import { format, subDays } from "date-fns";
import { Download } from "lucide-react";

export default function AttendanceHistoryPage() {
  const [items, setItems] = useState<AttendanceRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState(format(subDays(new Date(), 7), "yyyy-MM-dd"));
  const [to, setTo] = useState(format(new Date(), "yyyy-MM-dd"));

  useEffect(() => {
    setLoading(true);
    getAttendanceHistory({ from, to, limit: 100 })
      .then((r) => {
        setItems(r.items);
        setTotal(r.total);
      })
      .finally(() => setLoading(false));
  }, [from, to]);

  function downloadExport(format: "csv" | "excel") {
    const url = getExportUrl({ from, to, format });
    const token = typeof window !== "undefined" ? localStorage.getItem("access_token") : "";
    const a = document.createElement("a");
    a.href = url;
    a.setAttribute("download", "");
    a.style.display = "none";
    document.body.appendChild(a);
    fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.blob())
      .then((blob) => {
        const u = URL.createObjectURL(blob);
        a.href = u;
        a.download = `attendance_${from}_${to}.${format === "csv" ? "csv" : "xlsx"}`;
        a.click();
        URL.revokeObjectURL(u);
      })
      .finally(() => a.remove());
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold text-foreground">Attendance history</h1>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <span className="text-muted-foreground">to</span>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <button
            onClick={() => downloadExport("csv")}
            className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted"
          >
            <Download className="h-4 w-4" /> CSV
          </button>
          <button
            onClick={() => downloadExport("excel")}
            className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted"
          >
            <Download className="h-4 w-4" /> Excel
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
                <th className="p-3 font-medium">Student ID</th>
                <th className="p-3 font-medium">Name</th>
                <th className="p-3 font-medium">Marked at</th>
                <th className="p-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr key={r.id} className="border-b border-border last:border-0">
                  <td className="p-3 font-mono">{r.student_id}</td>
                  <td className="p-3">{r.full_name}</td>
                  <td className="p-3 text-muted-foreground">{format(new Date(r.marked_at), "PPp")}</td>
                  <td className="p-3">{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {items.length === 0 && (
            <p className="p-6 text-center text-muted-foreground">No attendance records in this range.</p>
          )}
          {total > items.length && (
            <p className="border-t border-border p-3 text-center text-sm text-muted-foreground">
              Showing {items.length} of {total}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
