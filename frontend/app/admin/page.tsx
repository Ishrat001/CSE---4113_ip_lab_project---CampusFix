"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

type AdminComplaint = {
  id: string;
  title: string;
  category: string;
  location: string;
  priority: "Low" | "Medium" | "High" | "Critical";
  department: string;
  status: "Pending" | "In Progress" | "Resolved";
};

export default function AdminHomePage() {
  const router = useRouter();
  const [adminName, setAdminName] = useState("Admin");
  const [adminEmail, setAdminEmail] = useState("");
  const [filterStatus, setFilterStatus] = useState<"All" | "Pending" | "In Progress" | "Resolved">("All");

  const [items, setItems] = useState<AdminComplaint[]>([
    {
      id: "CF-2026-419",
      title: "Broken ceiling fan & switchboard spark",
      category: "Classroom & Lab Equipment",
      location: "Curzon Hall • Room 104",
      priority: "Critical",
      department: "Electrical Maintenance",
      status: "Pending",
    },
    {
      id: "CF-2026-418",
      title: "Projector & AC water leak in Lab 302",
      category: "Classroom & Lab Equipment",
      location: "Science Complex • Lab 302",
      priority: "High",
      department: "Engineering Unit",
      status: "In Progress",
    },
    {
      id: "CF-2026-412",
      title: "Router packet drop on 4th floor east wing",
      category: "Wi-Fi & Internet",
      location: "Kabi Sufia Kamal Hall • 4F",
      priority: "Medium",
      department: "ICT Cell",
      status: "Resolved",
    },
  ]);

  useEffect(() => {
    const loadAdmin = async () => {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (!user) {
        router.push("/");
        return;
      }

      setAdminEmail(user.email || "");

      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, role")
        .eq("id", user.id)
        .single();

      if (profile?.role === "student") {
        router.push("/student");
        return;
      }

      setAdminName(profile?.full_name || user.user_metadata?.full_name || "Admin");

      const { data: dbItems } = await supabase
        .from("complaints")
        .select("id, title, category, location, priority, department, status")
        .order("created_at", { ascending: false });

      if (dbItems && dbItems.length > 0) {
        setItems(dbItems as AdminComplaint[]);
      }
    };

    loadAdmin();
  }, [router]);

  const handleStatusChange = async (id: string, nextStatus: "Pending" | "In Progress" | "Resolved") => {
    setItems((prev) =>
      prev.map((row) => (row.id === id ? { ...row, status: nextStatus } : row))
    );

    await supabase.from("complaints").update({ status: nextStatus }).eq("id", id);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/");
  };

  const visibleItems =
    filterStatus === "All" ? items : items.filter((item) => item.status === filterStatus);

  const pendingCount = items.filter((i) => i.status === "Pending").length;
  const inProgressCount = items.filter((i) => i.status === "In Progress").length;
  const resolvedCount = items.filter((i) => i.status === "Resolved").length;

  return (
    <div className="min-h-screen bg-white text-neutral-950">
      <header className="border-b border-neutral-200 bg-neutral-950 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#DC143C] font-extrabold text-white">
              CF
            </div>
            <div>
              <span className="text-xl font-extrabold">
                Campus<span className="text-[#DC143C]">Fix</span>
              </span>
              <p className="text-xs font-semibold text-neutral-400">Admin Operations Desk</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-sm font-bold text-white">{adminName}</p>
              <p className="text-xs text-neutral-400">{adminEmail}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="cursor-pointer rounded-lg bg-[#DC143C] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#B01030]"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#DC143C]">
              Department & Hall Console
            </span>
            <h1 className="mt-1 text-2xl font-extrabold text-neutral-950 sm:text-3xl">
              Campus Issue Queue
            </h1>
          </div>

          <div className="flex flex-wrap gap-2">
            {(["All", "Pending", "In Progress", "Resolved"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilterStatus(tab)}
                className={`cursor-pointer rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                  filterStatus === tab
                    ? "bg-[#DC143C] text-white"
                    : "border border-neutral-300 bg-white text-neutral-800 hover:border-neutral-950"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Summary Cards */}
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
            <p className="text-xs font-bold uppercase text-neutral-500">Total Issues</p>
            <p className="mt-1 text-2xl font-extrabold text-neutral-950">{items.length}</p>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
            <p className="text-xs font-bold uppercase text-neutral-500">Pending</p>
            <p className="mt-1 text-2xl font-extrabold text-neutral-950">{pendingCount}</p>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
            <p className="text-xs font-bold uppercase text-neutral-500">In Progress</p>
            <p className="mt-1 text-2xl font-extrabold text-[#DC143C]">{inProgressCount}</p>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
            <p className="text-xs font-bold uppercase text-neutral-500">Resolved</p>
            <p className="mt-1 text-2xl font-extrabold text-neutral-950">{resolvedCount}</p>
          </div>
        </div>

        {/* Queue Table/List */}
        <div className="mt-8 overflow-hidden rounded-2xl border border-neutral-200 bg-white">
          <div className="divide-y divide-neutral-200">
            {visibleItems.map((row) => (
              <div
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-4 px-6 py-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold text-[#DC143C]">{row.id}</span>
                    <span className="text-xs font-semibold text-neutral-500">
                      • {row.location} • Priority: {row.priority}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-bold text-neutral-950">{row.title}</p>
                  <p className="text-xs text-neutral-500">
                    Category: {row.category} • Assigned: {row.department}
                  </p>
                </div>

                <select
                  value={row.status}
                  onChange={(e) =>
                    handleStatusChange(
                      row.id,
                      e.target.value as "Pending" | "In Progress" | "Resolved"
                    )
                  }
                  className="cursor-pointer rounded-lg border border-neutral-950 bg-white px-3 py-2 text-xs font-bold text-neutral-950 outline-none focus:border-[#DC143C]"
                >
                  <option value="Pending">Pending</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Resolved">Resolved</option>
                </select>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}