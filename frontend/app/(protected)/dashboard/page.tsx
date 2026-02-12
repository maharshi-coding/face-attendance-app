"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getAttendanceStats } from "@/lib/api";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Users, CalendarCheck, TrendingUp } from "lucide-react";
import { format, subDays } from "date-fns";

export default function DashboardPage() {
  const [stats, setStats] = useState<{ daily: { date: string; present: number; total: number }[]; summary: Record<string, number> } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const to = format(new Date(), "yyyy-MM-dd");
    const from = format(subDays(new Date(), 30), "yyyy-MM-dd");
    getAttendanceStats({ from, to })
      .then(setStats)
      .catch(() => setStats({ daily: [], summary: {} }))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="flex justify-center py-12"><span className="text-muted-foreground">Loading...</span></div>;
  }

  const summary = stats?.summary ?? {};
  const daily = stats?.daily ?? [];

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Users className="h-5 w-5" />
            <span>Total students</span>
          </div>
          <p className="mt-2 text-2xl font-semibold text-foreground">{summary.total_students ?? 0}</p>
          <Link href="/students" className="mt-2 text-sm text-primary hover:underline">Manage</Link>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <CalendarCheck className="h-5 w-5" />
            <span>Attendance marked</span>
          </div>
          <p className="mt-2 text-2xl font-semibold text-foreground">{summary.total_present ?? 0}</p>
          <span className="text-sm text-muted-foreground">last 30 days</span>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <TrendingUp className="h-5 w-5" />
            <span>Days with data</span>
          </div>
          <p className="mt-2 text-2xl font-semibold text-foreground">{summary.total_sessions ?? 0}</p>
        </div>
      </div>
      <div className="rounded-xl border border-border bg-card p-4">
        <h2 className="mb-4 text-lg font-semibold text-foreground">Daily attendance (last 30 days)</h2>
        {daily.length === 0 ? (
          <p className="py-8 text-center text-muted-foreground">No attendance data yet. Mark attendance from Capture.</p>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={daily.slice(-14)} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="present" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} name="Present" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
