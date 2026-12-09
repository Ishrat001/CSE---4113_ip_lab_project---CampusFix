
"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

type AdminComplaint = {
  id: string;
  user_id?: string;
  complaint_code?: string;
  title: string;
  category: string;
  location: string;
  priority: "Low" | "Medium" | "High" | "Critical";
  department: string;
  status: "Pending" | "In Progress" | "Resolved";
};

type AdminTab =
  | "dashboard"
  | "management"
  | "history"
  | "analytics"
  | "reviews";

export default function AdminHomePage() {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>("dashboard");
  const [adminName, setAdminName] = useState("Admin");
  const [adminEmail, setAdminEmail] = useState("");
  const [filterStatus, setFilterStatus] = useState<
    "All" | "Pending" | "In Progress" | "Resolved"
  >("All");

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

      setAdminName(
        profile?.full_name || user.user_metadata?.full_name || "Admin"
      );

      const { data: dbItems, error: complaintsError } = await supabase
        .from("complaints")
        .select(
          "id, user_id, complaint_code, title, category, location, priority, department, status"
        )
        .order("created_at", { ascending: false });

      if (complaintsError) {
        console.error("Error loading complaints:", complaintsError);
        return;
      }

      setItems((dbItems || []) as AdminComplaint[]);
    };

    loadAdmin();
  }, [router]);

  const handleStatusChange = async (
    id: string,
    nextStatus: "Pending" | "In Progress" | "Resolved"
  ) => {
    const currentComplaint = items.find((item) => item.id === id);

    if (!currentComplaint) return;

    // Do nothing if the status has not changed.
    if (currentComplaint.status === nextStatus) return;

    // Update the complaint in Supabase first.
    const { data: updatedComplaint, error: updateError } = await supabase
      .from("complaints")
      .update({ status: nextStatus })
      .eq("id", id)
      .select(
        "id, user_id, complaint_code, title, location, department"
      )
      .single();

    if (updateError || !updatedComplaint) {
      console.error("Complaint status update failed:", updateError);
      alert("Could not update complaint status. Please try again.");
      return;
    }

    // Update the frontend only after the database update succeeds.
    setItems((prev) =>
      prev.map((row) =>
        row.id === id ? { ...row, status: nextStatus } : row
      )
    );

    // A real complaint must have an owner.
    if (!updatedComplaint.user_id) {
      console.error("The complaint has no user_id.");
      alert(
        "Status updated, but the complaint owner could not be identified. No notification was created."
      );
      return;
    }

    // Create a notification for the complaint owner.
    const { error: notificationError } = await supabase
      .from("notifications")
      .insert({
        user_id: updatedComplaint.user_id,
        complaint_id: updatedComplaint.id,
        complaint_code:
          updatedComplaint.complaint_code || updatedComplaint.id,
        title: `Complaint status updated: ${nextStatus}`,
        message: `Your complaint "${updatedComplaint.title}" at ${updatedComplaint.location} is now ${nextStatus}. Department: ${updatedComplaint.department}.`,
        is_read: false,
      });

    if (notificationError) {
      console.error("Notification creation failed:", notificationError);
      alert(
        "Complaint status was updated, but the notification could not be created. Check notification table permissions."
      );
      return;
    }

    alert(`Complaint status updated to ${nextStatus}. Student notified.`);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/");
  };

  const totalCount = items.length;
  const pendingCount = items.filter((i) => i.status === "Pending").length;
  const inProgressCount = items.filter((i) => i.status === "In Progress").length;
  const resolvedCount = items.filter((i) => i.status === "Resolved").length;

  const visibleItems =
    filterStatus === "All"
      ? items
      : items.filter((item) => item.status === filterStatus);

  const historyItems = items.filter((item) => item.status === "Resolved");

  const navItems: { id: AdminTab; label: string }[] = [
    { id: "dashboard", label: "Dashboard" },
    { id: "management", label: "Complaint Management" },
    { id: "history", label: "Complaint History" },
    { id: "analytics", label: "Reports & Analytics" },
    { id: "reviews", label: "Feedback & Reviews" },
  ];

  return (
    <div className="min-h-screen bg-white text-neutral-950">
      {/* Top Bar (Black + Crimson Red) */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-neutral-800 bg-neutral-950 px-4 py-3.5 text-white sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#DC143C] text-sm font-extrabold text-white">
            CF
          </div>
          <div>
            <span className="text-lg font-extrabold tracking-tight">
              Campus<span className="text-[#DC143C]">Fix</span>
            </span>
          </div>
        </div>

        {/* Top-Right Account Symbol + Info + Sign Out */}
        <div className="flex items-center gap-3.5">
          <div className="flex items-center gap-2.5 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-1.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#DC143C] text-xs font-extrabold text-white">
              {adminName.charAt(0).toUpperCase()}
            </span>
            <div className="hidden text-left sm:block">
              <p className="text-xs font-bold leading-tight text-white">
                {adminName}
              </p>
              <p className="text-[11px] leading-tight text-neutral-400">
                {adminEmail || "Admin"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="cursor-pointer rounded-lg bg-[#DC143C] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#B01030]"
          >
            Sign Out
          </button>
        </div>
      </header>

      {/* Main Layout: Left Sidebar + Right Console */}
      <div className="mx-auto flex min-h-[calc(100vh-61px)] max-w-7xl flex-col md:flex-row">
        {/* Left Navigation Sidebar */}
        <aside className="w-full shrink-0 border-b border-neutral-200 bg-neutral-50 p-4 md:w-64 md:border-r md:border-b-0">
          <div className="flex items-center justify-between px-1">
            {!menuOpen ? (
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label="Open menu"
                className="flex cursor-pointer flex-col justify-center gap-1.5 rounded-lg border border-neutral-300 bg-white p-2.5 text-neutral-950 transition hover:border-[#DC143C] hover:text-[#DC143C]"
              >
                <span className="block h-0.5 w-5 bg-current" />
                <span className="block h-0.5 w-5 bg-current" />
                <span className="block h-0.5 w-5 bg-current" />
              </button>
            ) : (
              <span className="text-xs font-extrabold uppercase tracking-widest text-neutral-700">
                Options
              </span>
            )}

            {menuOpen && (
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                className="cursor-pointer rounded-lg border border-neutral-950 bg-neutral-950 px-2.5 py-1 text-sm font-extrabold text-white transition hover:bg-[#DC143C] hover:border-[#DC143C]"
              >
                ✕
              </button>
            )}
          </div>

          {menuOpen && (
            <nav className="mt-3 flex flex-col gap-1.5">
              {navItems.map((nav) => {
                const isActive = activeTab === nav.id;
                return (
                  <button
                    key={nav.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(nav.id);
                      setMenuOpen(false);
                      if (nav.id === "management") {
                        router.push("/admin/complaints");
                      } else if (nav.id === "history") {
                        router.push("/admin/history");
                      } else if (nav.id === "analytics") {
                        router.push("/admin/analytics");
                      } else if (nav.id === "reviews") {
                        router.push("/admin/reviews");
                      }
                    }}
                    className={`cursor-pointer rounded-lg px-3.5 py-2.5 text-left text-sm font-bold transition ${
                      isActive
                        ? "bg-[#DC143C] text-white"
                        : "text-neutral-800 hover:bg-neutral-200/70 hover:text-neutral-950"
                    }`}
                  >
                    {nav.label}
                  </button>
                );
              })}
            </nav>
          )}
        </aside>

        {/* Right Main Content */}
        <main className="flex-1 bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-5">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-[#DC143C]">
                Department & Hall Console
              </span>
              <h1 className="mt-1 text-2xl font-extrabold text-neutral-950 sm:text-3xl">
                {navItems.find((n) => n.id === activeTab)?.label || "Dashboard"}
              </h1>
            </div>

            {(activeTab === "dashboard" || activeTab === "management") && (
              <div className="flex flex-wrap gap-2">
                {(["All", "Pending", "In Progress", "Resolved"] as const).map(
                  (tab) => (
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
                  )
                )}
              </div>
            )}
          </div>

          {/* 2x2 Summary Cards (White + Black + Crimson Red only) */}
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-5">
              <p className="text-xs font-bold uppercase text-neutral-600">
                Total Complaints
              </p>
              <p className="mt-2 text-3xl font-extrabold text-neutral-950">
                {totalCount}
              </p>
            </div>

            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-5">
              <p className="text-xs font-bold uppercase text-neutral-600">
                Pending
              </p>
              <p className="mt-2 text-3xl font-extrabold text-[#DC143C]">
                {pendingCount}
              </p>
            </div>

            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-5">
              <p className="text-xs font-bold uppercase text-neutral-600">
                In Progress
              </p>
              <p className="mt-2 text-3xl font-extrabold text-neutral-950">
                {inProgressCount}
              </p>
            </div>

            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-5">
              <p className="text-xs font-bold uppercase text-neutral-600">
                Resolved
              </p>
              <p className="mt-2 text-3xl font-extrabold text-neutral-950">
                {resolvedCount}
              </p>
            </div>
          </div>

          {/* TAB 1 & 2: DASHBOARD / COMPLAINT MANAGEMENT */}
          {(activeTab === "dashboard" || activeTab === "management") && (
            <section className="mt-8">
              <h2 className="text-lg font-extrabold text-neutral-950">
                {activeTab === "dashboard"
                  ? "Recent Campus Complaints"
                  : "Manage & Update Complaint Status"}
              </h2>

              <div className="mt-4 overflow-hidden rounded-xl border border-neutral-200 bg-white">
                <div className="divide-y divide-neutral-200">
                  {visibleItems.map((row) => (
                    <div
                      key={row.id}
                      className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-extrabold text-[#DC143C]">
                            {row.id}
                          </span>
                          <span className="text-xs font-semibold text-neutral-500">
                            • {row.location} • Priority: {row.priority}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-bold text-neutral-950">
                          {row.title}
                        </p>
                        <p className="text-xs text-neutral-500">
                          Category: {row.category} • Assigned: {row.department}
                        </p>
                      </div>

                      <select
                        value={row.status}
                        onChange={(e) =>
                          handleStatusChange(
                            row.id,
                            e.target.value as
                              | "Pending"
                              | "In Progress"
                              | "Resolved"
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
            </section>
          )}

          {/* TAB 3: COMPLAINT HISTORY */}
          {activeTab === "history" && (
            <section className="mt-8">
              <h2 className="text-lg font-extrabold text-neutral-950">
                Resolved Complaint History
              </h2>
              <div className="mt-4 divide-y divide-neutral-200 rounded-xl border border-neutral-200 bg-white">
                {historyItems.length > 0 ? (
                  historyItems.map((row) => (
                    <div
                      key={row.id}
                      className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                    >
                      <div>
                        <span className="text-xs font-extrabold text-[#DC143C]">
                          {row.id} • {row.location}
                        </span>
                        <p className="mt-1 text-sm font-bold text-neutral-950">
                          {row.title}
                        </p>
                        <p className="text-xs text-neutral-500">
                          Department: {row.department}
                        </p>
                      </div>
                      <span className="rounded-full bg-neutral-950 px-3.5 py-1 text-xs font-bold text-white">
                        Resolved
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="p-5 text-sm text-neutral-600">
                    No resolved complaints in history yet.
                  </p>
                )}
              </div>
            </section>
          )}

          {/* TAB 4: REPORTS & ANALYTICS */}
          {activeTab === "analytics" && (
            <section className="mt-8 rounded-xl border border-neutral-200 bg-neutral-50 p-6">
              <h2 className="text-lg font-extrabold text-neutral-950">
                Resolution Breakdown
              </h2>
              <div className="mt-4 space-y-4">
                <div>
                  <div className="flex justify-between text-xs font-bold">
                    <span>Pending</span>
                    <span>{pendingCount} / {totalCount || 1}</span>
                  </div>
                  <div className="mt-1.5 h-2.5 w-full rounded-full bg-neutral-200">
                    <div
                      className="h-2.5 rounded-full bg-[#DC143C]"
                      style={{
                        width: `${totalCount ? (pendingCount / totalCount) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs font-bold">
                    <span>In Progress</span>
                    <span>{inProgressCount} / {totalCount || 1}</span>
                  </div>
                  <div className="mt-1.5 h-2.5 w-full rounded-full bg-neutral-200">
                    <div
                      className="h-2.5 rounded-full bg-neutral-950"
                      style={{
                        width: `${totalCount ? (inProgressCount / totalCount) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs font-bold">
                    <span>Resolved</span>
                    <span>{resolvedCount} / {totalCount || 1}</span>
                  </div>
                  <div className="mt-1.5 h-2.5 w-full rounded-full bg-neutral-200">
                    <div
                      className="h-2.5 rounded-full bg-[#DC143C]"
                      style={{
                        width: `${totalCount ? (resolvedCount / totalCount) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* TAB 5: FEEDBACK & REVIEWS */}
          {activeTab === "reviews" && (
            <section className="mt-8 space-y-3">
              <h2 className="text-lg font-extrabold text-neutral-950">
                Student Feedback & Reviews
              </h2>
              <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#DC143C]">
                    5.0 ★ • Science Complex Lab 302
                  </span>
                  <span className="text-xs text-neutral-500">Engineering Unit</span>
                </div>
                <p className="mt-1 text-sm font-bold text-neutral-950">
                  “Projector and AC leak were checked promptly after reporting.”
                </p>
              </div>
              <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#DC143C]">
                    4.5 ★ • Kabi Sufia Kamal Hall
                  </span>
                  <span className="text-xs text-neutral-500">ICT Cell</span>
                </div>
                <p className="mt-1 text-sm font-bold text-neutral-950">
                  “East wing Wi-Fi speed improved after router update.”
                </p>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
