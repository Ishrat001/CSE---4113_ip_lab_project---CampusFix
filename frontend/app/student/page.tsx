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

export default function StudentHomePage() {
  const router = useRouter();
  const [userName, setUserName] = useState("Student");
  const [userEmail, setUserEmail] = useState("");
  const [userId, setUserId] = useState<string | null>(null);

  const [mode, setMode] = useState<"ai" | "manual">("ai");
  const [qrScanned, setQrScanned] = useState(false);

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

      setUserName(profile?.full_name || user.user_metadata?.full_name || user.email?.split("@")[0] || "Student");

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
    const finalLocation =
      qrScanned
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
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/");
  };

  return (
    <div className="min-h-screen bg-white text-neutral-950">
      {/* Top Navbar */}
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#DC143C] font-extrabold text-white">
              CF
            </div>
            <div>
              <span className="text-xl font-extrabold">
                Campus<span className="text-[#DC143C]">Fix</span>
              </span>
              <p className="text-xs font-semibold text-neutral-500">Student Workspace</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-sm font-bold text-neutral-950">{userName}</p>
              <p className="text-xs text-neutral-500">{userEmail}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="cursor-pointer rounded-lg border border-neutral-950 bg-white px-4 py-2 text-xs font-bold text-neutral-950 transition hover:bg-neutral-950 hover:text-white"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {/* Welcome Banner */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-6">
          <div>
            <span className="rounded bg-[#DC143C] px-2.5 py-1 text-[11px] font-bold uppercase text-white">
              Student Home
            </span>
            <h1 className="mt-2 text-2xl font-extrabold text-neutral-950 sm:text-3xl">
              Welcome back, {userName}
            </h1>
            <p className="mt-1 text-sm text-neutral-600">
              Report campus issues via AI prompt or manual form and track resolution status.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setQrScanned(!qrScanned)}
            className={`cursor-pointer rounded-lg border px-4 py-2.5 text-xs font-bold transition ${
              qrScanned
                ? "border-[#DC143C] bg-[#DC143C] text-white"
                : "border-neutral-950 bg-white text-neutral-950 hover:bg-neutral-100"
            }`}
          >
            {qrScanned ? "QR Location Locked ✓" : "Simulate Location QR Scan"}
          </button>
        </div>

        {/* Reporting Box */}
        <section className="mt-8 rounded-2xl border border-neutral-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4">
            <h2 className="text-xl font-extrabold text-neutral-950">Submit a New Issue</h2>

            <div className="inline-flex rounded-lg border border-neutral-300 bg-neutral-100 p-1">
              <button
                type="button"
                onClick={() => setMode("ai")}
                className={`cursor-pointer rounded-md px-4 py-1.5 text-xs font-bold ${
                  mode === "ai" ? "bg-[#DC143C] text-white" : "text-neutral-700"
                }`}
              >
                AI Prompt Mode
              </button>
              <button
                type="button"
                onClick={() => setMode("manual")}
                className={`cursor-pointer rounded-md px-4 py-1.5 text-xs font-bold ${
                  mode === "manual" ? "bg-neutral-950 text-white" : "text-neutral-700"
                }`}
              >
                Manual Form
              </button>
            </div>
          </div>

          {feedbackMsg && (
            <div className="mt-4 rounded-xl border border-neutral-950 bg-neutral-950 px-4 py-3 text-xs font-bold text-white">
              {feedbackMsg}
            </div>
          )}

          <form onSubmit={handleCreateComplaint} className="mt-5 space-y-4">
            {mode === "ai" ? (
              <>
                <div>
                  <label className="block text-xs font-bold uppercase text-neutral-700">
                    Describe Your Issue in Natural Language
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={promptInput}
                    onChange={(e) => setPromptInput(e.target.value)}
                    placeholder="Example: Hall 3rd floor washroom e pani nei ba Science lab er projector nosto..."
                    className="mt-1.5 w-full rounded-xl border border-neutral-300 bg-neutral-50 p-3.5 text-sm text-neutral-950 outline-none focus:border-[#DC143C] focus:bg-white"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={runAiClassification}
                    className="cursor-pointer rounded-lg border border-neutral-950 bg-white px-4 py-2 text-xs font-bold text-neutral-950 transition hover:bg-neutral-950 hover:text-white"
                  >
                    Auto-Detect Category & Priority
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase text-neutral-500">Category</p>
                    <p className="mt-1 text-sm font-bold text-neutral-950">{aiCategory}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase text-neutral-500">Priority</p>
                    <p className="mt-1 text-sm font-bold text-[#DC143C]">{aiPriority}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase text-neutral-500">Department</p>
                    <p className="mt-1 text-sm font-bold text-neutral-950">{aiDept}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase text-neutral-500">Location</p>
                    <p className="mt-1 text-sm font-bold text-neutral-950">{aiLocation}</p>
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
                    className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-neutral-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#DC143C] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-neutral-700">
                    Category
                  </label>
                  <select
                    value={manualCategory}
                    onChange={(e) => setManualCategory(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-neutral-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#DC143C] focus:bg-white"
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
                    className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-neutral-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#DC143C] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-neutral-700">
                    Priority
                  </label>
                  <select
                    value={manualPriority}
                    onChange={(e) =>
                      setManualPriority(e.target.value as "Low" | "Medium" | "High" | "Critical")
                    }
                    className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-neutral-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#DC143C] focus:bg-white"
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
                    className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-neutral-50 p-3.5 text-sm outline-none focus:border-[#DC143C] focus:bg-white"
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

        {/* My Complaints List */}
        <section className="mt-10">
          <h2 className="text-xl font-extrabold text-neutral-950">My Reported Issues</h2>
          <div className="mt-4 overflow-hidden rounded-2xl border border-neutral-200 bg-white">
            <div className="divide-y divide-neutral-200">
              {complaints.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-6 py-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-[#DC143C]">{item.id}</span>
                      <span className="text-xs font-semibold text-neutral-500">
                        • {item.category} • {item.location}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-bold text-neutral-950">{item.title}</p>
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
          </div>
        </section>
      </main>
    </div>
  );
}