"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";

type ComplaintRow = {
  id: string;
  user_id?: string;
  complaint_code?: string;
  title: string;
  description?: string;
  category: string;
  location: string;
  priority: "Low" | "Medium" | "High" | "Critical";
  department: string;
  status: "Pending" | "In Progress" | "Resolved";
  created_at: string;
};

export default function AdminComplaintManagementPage() {
  const router = useRouter();
  const [adminEmail, setAdminEmail] = useState("");
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);

  const [complaints, setComplaints] = useState<ComplaintRow[]>([]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [locationFilter, setLocationFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState<
    "All" | "Pending" | "In Progress" | "Resolved"
  >("All");
  const [dateFilter, setDateFilter] = useState("");

  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [statusDraftById, setStatusDraftById] = useState<
    Record<string, "Pending" | "In Progress" | "Resolved">
  >({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const initAdmin = async () => {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (!user) {
        router.push("/");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      const isAdmin =
        profile?.role === "admin" || user.user_metadata?.role === "admin";
      if (!isAdmin) {
        router.push("/student");
        return;
      }

      setAuthorized(true);
      setAdminEmail(user.email || "admin@campusfix.edu");

      const { data: rows } = await supabase
        .from("complaints")
        .select(
          "id, user_id, complaint_code, title, description, category, location, priority, department, status, created_at"
        )
        .order("created_at", { ascending: false });

      const typedRows = (rows as ComplaintRow[]) || [];
      setComplaints(typedRows);

      const initialDrafts: Record<string, "Pending" | "In Progress" | "Resolved"> =
        {};
      typedRows.forEach((r) => {
        initialDrafts[r.id] = r.status;
      });
      setStatusDraftById(initialDrafts);
      setLoading(false);
    };

    initAdmin();
  }, [router]);

  const handleSaveUpdate = async (row: ComplaintRow) => {
    setBannerMsg(null);
    setErrorMsg(null);
    setSavingId(row.id);

    const nextStatus = statusDraftById[row.id] || row.status;
    const noteText =
      (notesById[row.id] || "").trim() ||
      `Status updated to ${nextStatus} by ${adminEmail}`;
    const nowIso = new Date().toISOString();

    try {
      const { error: updateErr } = await supabase
        .from("complaints")
        .update({ status: nextStatus })
        .eq("id", row.id);

      if (updateErr) {
        setErrorMsg(`Update failed: ${updateErr.message}`);
        return;
      }

      await supabase.from("complaint_updates").insert({
        complaint_id: row.id,
        status: nextStatus,
        admin_note: `${noteText} (By: ${adminEmail})`,
        created_at: nowIso,
      });

      const { data: sessionData } = await supabase.auth.getSession();
      const targetUserId = (row as ComplaintRow & { user_id?: string }).user_id;
      if (targetUserId || sessionData.session?.user?.id) {
        await supabase.from("notifications").insert({
          user_id: targetUserId || sessionData.session!.user.id,
          complaint_id: row.id,
          complaint_code: row.complaint_code || row.id,
          title: `Complaint ${nextStatus}`,
          message: `${noteText} (${new Date(nowIso).toLocaleString("en-GB")})`,
          is_read: false,
        });
      }

      setComplaints((prev) =>
        prev.map((c) => (c.id === row.id ? { ...c, status: nextStatus } : c))
      );
      setNotesById((prev) => ({ ...prev, [row.id]: "" }));
      setBannerMsg(
        `Updated ${row.complaint_code || row.id} to "${nextStatus}" at ${new Date(
          nowIso
        ).toLocaleTimeString("en-GB")} by ${adminEmail}.`
      );
    } finally {
      setSavingId(null);
    }
  };

  if (loading || !authorized) {
    return (
      <div className="min-h-screen bg-white p-8 text-sm font-bold text-neutral-700">
        Verifying administrator access...
      </div>
    );
  }

  const categories = Array.from(
    new Set(["All", ...complaints.map((c) => c.category)])
  );
  const locations = Array.from(
    new Set(["All", ...complaints.map((c) => c.location)])
  );

  const filtered = complaints.filter((c) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (c.complaint_code || c.id).toLowerCase().includes(q) ||
      c.title.toLowerCase().includes(q) ||
      c.location.toLowerCase().includes(q);
    const matchesCategory =
      categoryFilter === "All" || c.category === categoryFilter;
    const matchesLocation =
      locationFilter === "All" || c.location === locationFilter;
    const matchesStatus = statusFilter === "All" || c.status === statusFilter;
    const matchesDate =
      !dateFilter || (c.created_at && c.created_at.startsWith(dateFilter));

    return (
      matchesSearch &&
      matchesCategory &&
      matchesLocation &&
      matchesStatus &&
      matchesDate
    );
  });

  return (
    <div className="min-h-screen bg-white text-neutral-950">
      <header className="border-b border-neutral-800 bg-neutral-950 text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#DC143C] text-sm font-extrabold text-white">
              CF
            </span>
            <div>
              <h1 className="text-lg font-extrabold">Complaint Management</h1>
              <p className="text-[11px] text-neutral-400">
                FR-05 • Admin: {adminEmail}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => router.push("/admin")}
            className="cursor-pointer rounded-lg border border-neutral-700 bg-neutral-900 px-3.5 py-2 text-xs font-bold text-white transition hover:border-[#DC143C] hover:text-[#DC143C]"
          >
            Back to Admin Home
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {bannerMsg && (
          <div className="mb-5 rounded-xl border border-neutral-950 bg-neutral-950 px-4 py-3 text-xs font-bold text-white">
            {bannerMsg}
          </div>
        )}
        {errorMsg && (
          <div className="mb-5 rounded-xl border border-[#DC143C] bg-[#DC143C]/10 px-4 py-3 text-xs font-bold text-[#DC143C]">
            {errorMsg}
          </div>
        )}

        {/* Search & Multi-Filter Controls (Category, Location, Date, Status) */}
        <section className="grid grid-cols-1 gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, title, location..."
            className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-medium outline-none focus:border-[#DC143C]"
          />

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-[#DC143C]"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === "All" ? "All Categories" : cat}
              </option>
            ))}
          </select>

          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-[#DC143C]"
          >
            {locations.map((loc) => (
              <option key={loc} value={loc}>
                {loc === "All" ? "All Locations" : loc}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(
                e.target.value as "All" | "Pending" | "In Progress" | "Resolved"
              )
            }
            className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-[#DC143C]"
          >
            <option value="All">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
          </select>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-[#DC143C]"
          />
        </section>

        {/* Complaints Queue */}
        <section className="mt-6 space-y-4">
          {filtered.length === 0 ? (
            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-6 text-center text-sm text-neutral-600">
              No complaints match the current filters.
            </div>
          ) : (
            filtered.map((row) => {
              const code = row.complaint_code || row.id;
              return (
                <div
                  key={row.id}
                  className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-2xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold text-[#DC143C]">
                          {code}
                        </span>
                        <span className="text-xs font-semibold text-neutral-500">
                          • {row.category} • {row.location}
                        </span>
                      </div>
                      <h2 className="mt-1 text-base font-extrabold text-neutral-950">
                        {row.title}
                      </h2>
                      {row.description && (
                        <p className="mt-1 text-xs text-neutral-600">
                          {row.description}
                        </p>
                      )}
                      <p className="mt-1 text-[11px] text-neutral-500">
                        Priority: {row.priority} • Dept: {row.department} •
                        Date: {new Date(row.created_at).toLocaleString("en-GB")}
                      </p>
                    </div>

                    <span
                      className={`rounded-full px-3.5 py-1 text-xs font-bold ${
                        row.status === "Resolved"
                          ? "bg-neutral-950 text-white"
                          : row.status === "In Progress"
                          ? "bg-[#DC143C] text-white"
                          : "border border-neutral-300 bg-neutral-100 text-neutral-900"
                      }`}
                    >
                      {row.status}
                    </span>
                  </div>

                  {/* Status + Progress Note Update Controls */}
                  <div className="mt-4 grid grid-cols-1 gap-3 border-t border-neutral-200 pt-4 sm:grid-cols-12">
                    <select
                      value={statusDraftById[row.id] || row.status}
                      onChange={(e) =>
                        setStatusDraftById((prev) => ({
                          ...prev,
                          [row.id]: e.target.value as
                            | "Pending"
                            | "In Progress"
                            | "Resolved",
                        }))
                      }
                      className="cursor-pointer rounded-lg border border-neutral-950 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-[#DC143C] sm:col-span-3"
                    >
                      <option value="Pending">Pending</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Resolved">Resolved</option>
                    </select>

                    <input
                      type="text"
                      value={notesById[row.id] || ""}
                      onChange={(e) =>
                        setNotesById((prev) => ({
                          ...prev,
                          [row.id]: e.target.value,
                        }))
                      }
                      placeholder="Add progress update or resolution note..."
                      className="rounded-lg border border-neutral-300 bg-neutral-50 px-3.5 py-2 text-xs outline-none focus:border-[#DC143C] focus:bg-white sm:col-span-6"
                    />

                    <button
                      type="button"
                      disabled={savingId === row.id}
                      onClick={() => handleSaveUpdate(row)}
                      className="cursor-pointer rounded-lg bg-[#DC143C] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#B01030] disabled:opacity-60 sm:col-span-3"
                    >
                      {savingId === row.id ? "Saving..." : "Save Update"}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </section>
      </main>
    </div>
  );
}