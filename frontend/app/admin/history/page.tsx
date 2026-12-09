"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";

type HistoryComplaint = {
  id: string;
  complaint_code?: string;
  title: string;
  category: string;
  location: string;
  department: string;
  status: "Pending" | "In Progress" | "Resolved";
  created_at: string;
};

type UpdateLog = {
  id: string;
  complaint_id: string;
  status: string;
  admin_note: string;
  created_at: string;
};

export default function AdminComplaintHistoryPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<HistoryComplaint[]>([]);
  const [logs, setLogs] = useState<UpdateLog[]>([]);

  useEffect(() => {
    const loadHistory = async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session?.user) {
        router.push("/");
        return;
      }

      const { data: complaintsData } = await supabase
        .from("complaints")
        .select(
          "id, complaint_code, title, category, location, department, status, created_at"
        )
        .eq("status", "Resolved")
        .order("created_at", { ascending: false });

      if (complaintsData) {
        setRows(complaintsData as HistoryComplaint[]);
      }

      const { data: updateLogs } = await supabase
        .from("complaint_updates")
        .select("id, complaint_id, status, admin_note, created_at")
        .order("created_at", { ascending: false });

      if (updateLogs) {
        setLogs(updateLogs as UpdateLog[]);
      }
    };

    loadHistory();
  }, [router]);

  const visibleRows = rows.filter((r) => {
    const q = query.trim().toLowerCase();
    return (
      !q ||
      (r.complaint_code || r.id).toLowerCase().includes(q) ||
      r.title.toLowerCase().includes(q) ||
      r.location.toLowerCase().includes(q)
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
              <h1 className="text-lg font-extrabold">Complaint History</h1>
              <p className="text-[11px] text-neutral-400">
                Resolved records & audit trail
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

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search resolved complaints by ID, title, or location..."
          className="w-full rounded-xl border border-neutral-300 bg-neutral-50 px-4 py-2.5 text-sm outline-none focus:border-[#DC143C] focus:bg-white"
        />

        <section className="space-y-3">
          <h2 className="text-base font-extrabold text-neutral-950">
            Resolved Complaints ({visibleRows.length})
          </h2>

          {visibleRows.length === 0 ? (
            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-6 text-sm text-neutral-600">
              No resolved complaint records found.
            </div>
          ) : (
            visibleRows.map((item) => {
              const itemLogs = logs.filter((l) => l.complaint_id === item.id);
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-neutral-200 bg-white p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#DC143C]">
                      {item.complaint_code || item.id} • {item.category} •{" "}
                      {item.location}
                    </span>
                    <span className="rounded-full bg-neutral-950 px-3 py-1 text-xs font-bold text-white">
                      Resolved
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-extrabold text-neutral-950">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    Department: {item.department} • Date:{" "}
                    {new Date(item.created_at).toLocaleDateString("en-GB")}
                  </p>

                  {itemLogs.length > 0 && (
                    <div className="mt-3 rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-xs">
                      <p className="font-bold uppercase text-neutral-700">
                        Admin Action Log
                      </p>
                      <ul className="mt-1.5 space-y-1">
                        {itemLogs.map((lg) => (
                          <li key={lg.id} className="text-neutral-700">
                            <span className="font-bold text-[#DC143C]">
                              [{lg.status}]
                            </span>{" "}
                            {lg.admin_note} (
                            {new Date(lg.created_at).toLocaleString("en-GB")})
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </section>
      </main>
    </div>
  );
}