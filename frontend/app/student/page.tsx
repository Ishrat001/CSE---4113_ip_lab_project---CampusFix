"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

type ComplaintItem = {
  id: string;
  title: string;
  category: string;
  location: string;
  priority: "Low" | "Medium" | "High" | "Critical";
  department: string;
  status: "Pending" | "In Progress" | "Resolved";
  created_at?: string;
};

type NavTab =
  | "dashboard"
  | "submit"
  | "complaints"
  | "notifications"
  | "feedback";

export default function StudentHomePage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");
  const [userName, setUserName] = useState("Student");
  const [userEmail, setUserEmail] = useState("");
  const [userId, setUserId] = useState<string | null>(null);

  const [mode, setMode] = useState<"ai" | "manual">("ai");
  const [qrScanned, setQrScanned] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // AI Mode states
  const [promptInput, setPromptInput] = useState("");
  const [aiCategory, setAiCategory] = useState("Classroom & Lab Equipment");
  const [aiPriority, setAiPriority] = useState<"Low" | "Medium" | "High" | "Critical">("High");
  const [aiDept, setAiDept] = useState("Engineering & Maintenance Office");
  const [aiLocation, setAiLocation] = useState("Science Complex • Room 302");

  // Manual Mode states
  const [manualTitle, setManualTitle] = useState("");
  const [manualCategory, setManualCategory] = useState("Wi-Fi & Internet");
  const [manualLocation, setManualLocation] = useState("");
  const [manualPriority, setManualPriority] = useState<"Low" | "Medium" | "High" | "Critical">("Medium");
  const [manualDesc, setManualDesc] = useState("");

  // Feedback state
  const [rating, setRating] = useState<number>(5);
  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackSaved, setFeedbackSaved] = useState<string | null>(null);

  const [complaints, setComplaints] = useState<ComplaintItem[]>([
    {
      id: "CF-101",
      title: "Projector & AC water leakage in Lab 302",
      category: "Classroom & Lab Equipment",
      location: "Science Complex • Room 302",
      priority: "High",
      department: "Engineering & Maintenance Office",
      status: "In Progress",
    },
    {
      id: "CF-102",
      title: "Hall 4th floor east wing Wi-Fi router reset",
      category: "Wi-Fi & Internet",
      location: "Kabi Sufia Kamal Hall • 4F East",
      priority: "Medium",
      department: "ICT Cell / Network Support",
      status: "Resolved",
    },
    {
      id: "CF-103",
      title: "Academic building 2nd floor water line check",
      category: "Sanitation",
      location: "Academic Building • 2nd Floor",
      priority: "Critical",
      department: "Plumbing & Facilities Unit",
      status: "Pending",
    },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  useEffect(() => {
    const loadStudent = async () => {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (!user) {
        router.push("/");
        return;
      }

      setUserId(user.id);
      setUserEmail(user.email || "");

      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, role")
        .eq("id", user.id)
        .single();

      if (profile?.role === "admin") {
        router.push("/admin");
        return;
      }

      setUserName(
        profile?.full_name ||
          user.user_metadata?.full_name ||
          user.email?.split("@")[0] ||
          "Student"
      );

      const { data: dbComplaints } = await supabase
        .from("complaints")
        .select("id, title, category, location, priority, department, status, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (dbComplaints && dbComplaints.length > 0) {
        setComplaints(dbComplaints as ComplaintItem[]);
      }
    };

    loadStudent();
  }, [router]);

  const runAiClassification = () => {
    const text = promptInput.toLowerCase();
    if (text.includes("wifi") || text.includes("wi-fi") || text.includes("internet")) {
      setAiCategory("Wi-Fi & Internet");
      setAiPriority("Medium");
      setAiDept("ICT Cell / Network Support");
      setAiLocation(qrScanned ? "QR Verified: Hall 4F East" : "Residential Hall");
    } else if (text.includes("pani") || text.includes("water") || text.includes("washroom")) {
      setAiCategory("Sanitation");
      setAiPriority("Critical");
      setAiDept("Plumbing & Facilities Unit");
      setAiLocation(qrScanned ? "QR Verified: Academic Bldg 2F" : "Academic Building");
    } else if (text.includes("food") || text.includes("canteen")) {
      setAiCategory("Food & Canteen");
      setAiPriority("Medium");
      setAiDept("Canteen Monitoring Committee");
      setAiLocation(qrScanned ? "QR Verified: Central Canteen" : "Central Canteen");
    } else {
      setAiCategory("Classroom & Lab Equipment");
      setAiPriority("High");
      setAiDept("Engineering & Maintenance Office");
      setAiLocation(qrScanned ? "QR Verified: Science Complex 302" : "Science Complex • Room 302");
    }
    setFeedbackMsg("AI detected category, priority, and department. Review and submit.");
  };

  const handleCreateComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedbackMsg(null);

    const finalTitle =
      mode === "ai"
        ? promptInput.trim() || `${aiCategory} issue at ${aiLocation}`
        : manualTitle.trim() || manualDesc.trim().slice(0, 80);

    const finalCategory = mode === "ai" ? aiCategory : manualCategory;
    const finalLocation = qrScanned
      ? "QR Verified Location"
      : mode === "ai"
      ? aiLocation
      : manualLocation || "Campus Area";
    const finalPriority = mode === "ai" ? aiPriority : manualPriority;
    const finalDept =
      finalCategory === "Wi-Fi & Internet"
        ? "ICT Cell / Network Support"
        : finalCategory === "Sanitation"
        ? "Plumbing & Facilities Unit"
        : finalCategory === "Food & Canteen"
        ? "Canteen Monitoring Committee"
        : "Engineering & Maintenance Office";

    const newItem: ComplaintItem = {
      id: `CF-${Math.floor(1000 + Math.random() * 9000)}`,
      title: finalTitle,
      category: finalCategory,
      location: finalLocation,
      priority: finalPriority,
      department: finalDept,
      status: "Pending",
    };

    try {
      if (userId) {
        const { data, error } = await supabase
          .from("complaints")
          .insert({
            user_id: userId,
            title: finalTitle,
            description: mode === "ai" ? promptInput : manualDesc,
            category: finalCategory,
            location: finalLocation,
            priority: finalPriority,
            department: finalDept,
            status: "Pending",
          })
          .select()
          .single();

        if (!error && data) {
          setComplaints((prev) => [data as ComplaintItem, ...prev]);
          setFeedbackMsg("Complaint submitted to database successfully!");
        } else {
          setComplaints((prev) => [newItem, ...prev]);
          setFeedbackMsg("Complaint added to your session list.");
        }
      } else {
        setComplaints((prev) => [newItem, ...prev]);
      }

      if (mode === "ai") {
        setPromptInput("");
      } else {
        setManualTitle("");
        setManualLocation("");
        setManualDesc("");
      }
      setActiveTab("complaints");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/");
  };

  const totalCount = complaints.length;
  const resolvedCount = complaints.filter((c) => c.status === "Resolved").length;
  const inProgressCount = complaints.filter((c) => c.status === "In Progress").length;
  const unreadCount = complaints.filter((c) => c.status !== "Resolved").length;

  const navItems: { id: NavTab; label: string }[] = [
    { id: "dashboard", label: "Dashboard" },
    { id: "submit", label: "Submit Complaint" },
    { id: "complaints", label: "My Complaints" },
    { id: "notifications", label: "Notifications" },
    { id: "feedback", label: "Feedback & Ratings" },
  ];

  return (
    <div className="min-h-screen bg-white text-neutral-950">
      {/* Top Bar (Black + Crimson Accent) */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-neutral-800 bg-neutral-950 px-4 py-3.5 text-white sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#DC143C] text-sm font-extrabold text-white">
            CF
          </div>
          <span className="text-lg font-extrabold tracking-tight">
            Campus<span className="text-[#DC143C]">Fix</span>
          </span>
        </div>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setActiveTab("notifications")}
            aria-label="Notifications"
            className="relative cursor-pointer rounded-lg border border-neutral-800 bg-neutral-900 px-2.5 py-1.5 text-xs font-bold text-white transition hover:border-[#DC143C]"
          >
            🔔
            {unreadCount > 0 && (
              <span className="ml-1.5 rounded-full bg-[#DC143C] px-1.5 py-0.5 text-[10px] text-white">
                {unreadCount}
              </span>
            )}
          </button>

          <div className="hidden text-right sm:block">
            <p className="text-xs font-bold text-white">{userName}</p>
            <p className="text-[11px] text-neutral-400">{userEmail || "Student"}</p>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="cursor-pointer rounded-lg bg-[#DC143C] px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#B01030]"
          >
            Sign Out
          </button>
        </div>
      </header>

      {/* Main Split Layout: Left Sidebar + Right Workspace */}
      <div className="mx-auto flex min-h-[calc(100vh-61px)] max-w-7xl flex-col md:flex-row">
        {/* Left Navigation Sidebar (White + Black + Crimson Red) */}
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
                className="cursor-pointer rounded-lg border border-neutral-950 bg-neutral-950 px-2.5 py-1 text-sm font-extrabold text-white transition hover:border-[#DC143C] hover:bg-[#DC143C]"
              >
                ✕
              </button>
            )}
          </div>

          {menuOpen && (
            <nav className="mt-3 flex flex-col gap-1.5">
              {navItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setFeedbackMsg(null);
                      setFeedbackSaved(null);
                      setMenuOpen(false);
                    }}
                    className={`cursor-pointer rounded-lg px-3.5 py-2.5 text-left text-sm font-bold transition ${
                      isActive
                        ? "bg-[#DC143C] text-white"
                        : "text-neutral-800 hover:bg-neutral-200/70 hover:text-neutral-950"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          )}

          <div className="mt-6 hidden rounded-xl border border-neutral-200 bg-white p-3.5 md:block">
            <p className="text-[11px] font-bold uppercase text-neutral-500">Location QR</p>
            <p className="mt-1 text-xs font-bold text-neutral-950">
              {qrScanned ? "QR Verified ✓" : "Not Scanned"}
            </p>
            <button
              type="button"
              onClick={() => setQrScanned(!qrScanned)}
              className="mt-2.5 w-full cursor-pointer rounded-lg border border-neutral-950 bg-white py-1.5 text-xs font-bold text-neutral-950 transition hover:bg-neutral-950 hover:text-white"
            >
              {qrScanned ? "Clear QR Lock" : "Simulate QR Scan"}
            </button>
          </div>
        </aside>

        {/* Right Main Content */}
        <main className="flex-1 bg-white p-6 sm:p-8">
          {/* Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-5">
            <div>
              <h1 className="text-2xl font-extrabold text-neutral-950 sm:text-3xl">
                Dashboard Overview
              </h1>
              <p className="mt-1 text-sm font-medium text-neutral-600">
                Welcome back, {userName}!
              </p>
            </div>

            {activeTab !== "submit" && (
              <button
                type="button"
                onClick={() => router.push("/student/submit")}
                className="cursor-pointer rounded-lg bg-[#DC143C] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#B01030]"
              >
                + Submit Complaint
              </button>
            )}
          </div>

          {feedbackMsg && (
            <div className="mt-5 rounded-xl border border-neutral-950 bg-neutral-950 px-4 py-3 text-xs font-bold text-white">
              {feedbackMsg}
            </div>
          )}

          {/* TAB 1: DASHBOARD */}
          {activeTab === "dashboard" && (
            <>
              {/* 2x2 Stats Grid (Crimson Red & Black accents only) */}
              <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-5">
                  <p className="text-3xl font-extrabold text-neutral-950">
                    {String(totalCount).padStart(2, "0")}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-neutral-600">
                    Total Complaints
                  </p>
                </div>

                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-5">
                  <p className="text-3xl font-extrabold text-neutral-950">
                    {String(resolvedCount).padStart(2, "0")}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-neutral-600">Resolved</p>
                </div>

                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-5">
                  <p className="text-3xl font-extrabold text-[#DC143C]">
                    {String(inProgressCount).padStart(2, "0")}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-neutral-600">
                    In Progress
                  </p>
                </div>

                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-5">
                  <p className="text-3xl font-extrabold text-neutral-950">
                    {String(unreadCount).padStart(2, "0")}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-neutral-600">
                    Unread Updates
                  </p>
                </div>
              </div>

              {/* Recent Complaints */}
              <section className="mt-8">
                <h2 className="text-base font-extrabold text-neutral-950">
                  Recent Complaints
                </h2>
                <p className="text-xs text-neutral-500">
                  View your latest complaint activity
                </p>

                <div className="mt-4 divide-y divide-neutral-200 rounded-xl border border-neutral-200 bg-white">
                  {complaints.slice(0, 4).map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-extrabold text-[#DC143C]">
                            {item.id}
                          </span>
                          <span className="text-xs text-neutral-500">
                            • {item.location} • {item.priority}
                          </span>
                        </div>
                        <p className="mt-0.5 text-sm font-bold text-neutral-950">
                          {item.title}
                        </p>
                      </div>

                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                          item.status === "Resolved"
                            ? "bg-neutral-950 text-white"
                            : item.status === "In Progress"
                            ? "bg-[#DC143C] text-white"
                            : "border border-neutral-300 bg-neutral-100 text-neutral-900"
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}

          {/* TAB 2: SUBMIT COMPLAINT */}
          {activeTab === "submit" && (
            <section className="mt-6 rounded-2xl border border-neutral-200 bg-neutral-50 p-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4">
                <h2 className="text-lg font-extrabold text-neutral-950">
                  Submit a New Issue
                </h2>

                <div className="inline-flex rounded-lg border border-neutral-300 bg-white p-1">
                  <button
                    type="button"
                    onClick={() => setMode("ai")}
                    className={`cursor-pointer rounded-md px-3.5 py-1.5 text-xs font-bold ${
                      mode === "ai"
                        ? "bg-[#DC143C] text-white"
                        : "text-neutral-700"
                    }`}
                  >
                    AI Prompt Mode
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("manual")}
                    className={`cursor-pointer rounded-md px-3.5 py-1.5 text-xs font-bold ${
                      mode === "manual"
                        ? "bg-neutral-950 text-white"
                        : "text-neutral-700"
                    }`}
                  >
                    Manual Form
                  </button>
                </div>
              </div>

              <form onSubmit={handleCreateComplaint} className="mt-5 space-y-4">
                {mode === "ai" ? (
                  <>
                    <div>
                      <label className="block text-xs font-bold uppercase text-neutral-700">
                        Describe Your Issue
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={promptInput}
                        onChange={(e) => setPromptInput(e.target.value)}
                        placeholder="Example: Hall 3rd floor washroom e pani nei ba Science lab er projector nosto..."
                        className="mt-1.5 w-full rounded-xl border border-neutral-300 bg-white p-3.5 text-sm text-neutral-950 outline-none focus:border-[#DC143C]"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={runAiClassification}
                      className="cursor-pointer rounded-lg border border-neutral-950 bg-white px-4 py-2 text-xs font-bold text-neutral-950 transition hover:bg-neutral-950 hover:text-white"
                    >
                      Auto-Detect Category & Priority
                    </button>

                    <div className="grid grid-cols-1 gap-3 rounded-xl border border-neutral-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <p className="text-[11px] font-bold uppercase text-neutral-500">
                          Category
                        </p>
                        <p className="mt-1 text-sm font-bold text-neutral-950">
                          {aiCategory}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-bold uppercase text-neutral-500">
                          Priority
                        </p>
                        <p className="mt-1 text-sm font-bold text-[#DC143C]">
                          {aiPriority}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-bold uppercase text-neutral-500">
                          Department
                        </p>
                        <p className="mt-1 text-sm font-bold text-neutral-950">{aiDept}</p>
                      </div>
                      <div>
                        <p className="text-[11px] font-bold uppercase text-neutral-500">
                          Location
                        </p>
                        <p className="mt-1 text-sm font-bold text-neutral-950">
                          {aiLocation}
                        </p>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-bold uppercase text-neutral-700">
                        Issue Title
                      </label>
                      <input
                        type="text"
                        required
                        value={manualTitle}
                        onChange={(e) => setManualTitle(e.target.value)}
                        placeholder="Short title of the problem"
                        className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#DC143C]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase text-neutral-700">
                        Category
                      </label>
                      <select
                        value={manualCategory}
                        onChange={(e) => setManualCategory(e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#DC143C]"
                      >
                        <option>Wi-Fi & Internet</option>
                        <option>Classroom & Lab Equipment</option>
                        <option>Hall Facilities</option>
                        <option>Sanitation</option>
                        <option>Food & Canteen</option>
                        <option>Security</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase text-neutral-700">
                        Location
                      </label>
                      <input
                        type="text"
                        required
                        value={qrScanned ? "QR Verified Location" : manualLocation}
                        onChange={(e) => setManualLocation(e.target.value)}
                        placeholder="Building / Hall / Room number"
                        className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#DC143C]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase text-neutral-700">
                        Priority
                      </label>
                      <select
                        value={manualPriority}
                        onChange={(e) =>
                          setManualPriority(
                            e.target.value as "Low" | "Medium" | "High" | "Critical"
                          )
                        }
                        className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#DC143C]"
                      >
                        <option value="Low">Low</option>
                        <option value="Medium">Medium</option>
                        <option value="High">High</option>
                        <option value="Critical">Critical</option>
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold uppercase text-neutral-700">
                        Detailed Description
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={manualDesc}
                        onChange={(e) => setManualDesc(e.target.value)}
                        placeholder="Provide clear details..."
                        className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white p-3.5 text-sm outline-none focus:border-[#DC143C]"
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="cursor-pointer rounded-lg bg-[#DC143C] px-6 py-2.5 text-sm font-bold text-white transition hover:bg-[#B01030] disabled:opacity-60"
                >
                  {submitting ? "Submitting..." : "Submit Complaint"}
                </button>
              </form>
            </section>
          )}

          {/* TAB 3: MY COMPLAINTS */}
          {activeTab === "complaints" && (
            <section className="mt-6">
              <h2 className="text-lg font-extrabold text-neutral-950">My Complaints</h2>
              <div className="mt-4 divide-y divide-neutral-200 rounded-xl border border-neutral-200 bg-white">
                {complaints.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold text-[#DC143C]">
                          {item.id}
                        </span>
                        <span className="text-xs font-semibold text-neutral-500">
                          • {item.category} • {item.location}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-bold text-neutral-950">
                        {item.title}
                      </p>
                      <p className="text-xs text-neutral-500">
                        Department: {item.department} • Priority: {item.priority}
                      </p>
                    </div>

                    <span
                      className={`rounded-full px-3.5 py-1 text-xs font-bold ${
                        item.status === "Resolved"
                          ? "bg-neutral-950 text-white"
                          : item.status === "In Progress"
                          ? "bg-[#DC143C] text-white"
                          : "border border-neutral-300 bg-neutral-100 text-neutral-900"
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* TAB 4: NOTIFICATIONS */}
          {activeTab === "notifications" && (
            <section className="mt-6 space-y-3">
              <h2 className="text-lg font-extrabold text-neutral-950">Notifications</h2>
              {complaints.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-neutral-200 bg-neutral-50 p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-[#DC143C]">
                      {item.id} • {item.status}
                    </span>
                    <span className="text-[11px] font-semibold text-neutral-500">
                      {item.department}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-bold text-neutral-950">{item.title}</p>
                  <p className="mt-0.5 text-xs text-neutral-600">
                    Status updated to {item.status} at {item.location}.
                  </p>
                </div>
              ))}
            </section>
          )}

          {/* TAB 5: FEEDBACK & RATINGS */}
          {activeTab === "feedback" && (
            <section className="mt-6 rounded-2xl border border-neutral-200 bg-neutral-50 p-6">
              <h2 className="text-lg font-extrabold text-neutral-950">
                Feedback & Ratings
              </h2>
              <p className="mt-1 text-xs text-neutral-600">
                Rate the resolution quality of your campus maintenance requests.
              </p>

              {feedbackSaved && (
                <div className="mt-4 rounded-xl border border-neutral-950 bg-neutral-950 px-4 py-3 text-xs font-bold text-white">
                  {feedbackSaved}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setFeedbackSaved(
                    `Thank you! Rated ${rating}/5 for CampusFix resolution service.`
                  );
                  setFeedbackText("");
                }}
                className="mt-4 space-y-4"
              >
                <div>
                  <label className="block text-xs font-bold uppercase text-neutral-700">
                    Rating (1 to 5)
                  </label>
                  <div className="mt-2 flex gap-2">
                    {[1, 2, 3, 4, 5].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setRating(num)}
                        className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-extrabold ${
                          rating === num
                            ? "bg-[#DC143C] text-white"
                            : "border border-neutral-300 bg-white text-neutral-950"
                        }`}
                      >
                        {num} ★
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-neutral-700">
                    Comments
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={feedbackText}
                    onChange={(e) => setFeedbackText(e.target.value)}
                    placeholder="Share your experience with the department response..."
                    className="mt-1.5 w-full rounded-xl border border-neutral-300 bg-white p-3.5 text-sm outline-none focus:border-[#DC143C]"
                  />
                </div>

                <button
                  type="submit"
                  className="cursor-pointer rounded-lg bg-[#DC143C] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#B01030]"
                >
                  Submit Feedback
                </button>
              </form>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}