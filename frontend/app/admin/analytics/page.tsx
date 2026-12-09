"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";

type AnalyticsComplaint = {
  id: string;
  category: string;
  location: string;
  status: "Pending" | "In Progress" | "Resolved";
};

export default function AdminAnalyticsPage() {
  const router = useRouter();
  const [items, setItems] = useState<AnalyticsComplaint[]>([]);

  useEffect(() => {
    const loadAnalytics = async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session?.user) {
        router.push("/");
        return;
      }

      const { data: rows } = await supabase
        .from("complaints")
        .select("id, category, location, status");

      if (rows) {
        setItems(rows as AnalyticsComplaint[]);
      }
    };

    loadAnalytics();
  }, [router]);

  const total = items.length;
  const pending = items.filter((i) => i.status === "Pending").length;
  const inProgress = items.filter((i) => i.status === "In Progress").length;
  const resolved = items.filter((i) => i.status === "Resolved").length;

  const categoryCounts = Object.entries(
    items.reduce<Record<string, number>>((acc, item) => {
      acc[item.category] = (acc[item.category] || 0) + 1;
      return acc;
    }, {})
  ).sort((a, b) => b[1] - a[1]);

  const locationCounts = Object.entries(
    items.reduce<Record<string, number>>((acc, item) => {
      acc[item.location] = (acc[item.location] || 0) + 1;
      return acc;
    }, {})
  ).sort((a, b) => b[1] - a[1]);

  return (
    <div className="min-h-screen bg-white text-neutral-950">
      <header className="border-b border-neutral-800 bg-neutral-950 text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#DC143C] text-sm font-extrabold text-white">
              CF
            </span>
            <div>
              <h1 className="text-lg font-extrabold">Reports & Analytics</h1>
              <p className="text-[11px] text-neutral-400">
                FR-09 • Issue frequency & hotspot summary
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

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-8">
        {/* Status Totals */}
        <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-5">
            <p className="text-xs font-bold uppercase text-neutral-500">
              Total Complaints
            </p>
            <p className="mt-1 text-3xl font-extrabold text-neutral-950">
              {total}
            </p>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-5">
            <p className="text-xs font-bold uppercase text-neutral-500">
              Pending
            </p>
            <p className="mt-1 text-3xl font-extrabold text-[#DC143C]">
              {pending}
            </p>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-5">
            <p className="text-xs font-bold uppercase text-neutral-500">
              In Progress
            </p>
            <p className="mt-1 text-3xl font-extrabold text-neutral-950">
              {inProgress}
            </p>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-5">
            <p className="text-xs font-bold uppercase text-neutral-500">
              Resolved
            </p>
            <p className="mt-1 text-3xl font-extrabold text-neutral-950">
              {resolved}
            </p>
          </div>
        </section>

        {/* Frequently Reported Categories & Locations */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <section className="rounded-2xl border border-neutral-200 bg-neutral-50 p-6">
            <h2 className="text-base font-extrabold text-neutral-950">
              Frequently Reported Issues (By Category)
            </h2>
            <div className="mt-4 space-y-3">
              {categoryCounts.length === 0 ? (
                <p className="text-xs text-neutral-600">No data available yet.</p>
              ) : (
                categoryCounts.map(([cat, count]) => (
                  <div key={cat}>
                    <div className="flex justify-between text-xs font-bold">
                      <span>{cat}</span>
                      <span className="text-[#DC143C]">{count}</span>
                    </div>
                    <div className="mt-1 h-2.5 w-full rounded-full bg-neutral-200">
                      <div
                        className="h-2.5 rounded-full bg-[#DC143C]"
                        style={{ width: `${(count / (total || 1)) * 100}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-neutral-200 bg-neutral-50 p-6">
            <h2 className="text-base font-extrabold text-neutral-950">
              Affected Campus Locations (Hotspots)
            </h2>
            <div className="mt-4 space-y-3">
              {locationCounts.length === 0 ? (
                <p className="text-xs text-neutral-600">No data available yet.</p>
              ) : (
                locationCounts.map(([loc, count]) => (
                  <div key={loc}>
                    <div className="flex justify-between text-xs font-bold">
                      <span>{loc}</span>
                      <span className="text-neutral-950">{count}</span>
                    </div>
                    <div className="mt-1 h-2.5 w-full rounded-full bg-neutral-200">
                      <div
                        className="h-2.5 rounded-full bg-neutral-950"
                        style={{ width: `${(count / (total || 1)) * 100}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}