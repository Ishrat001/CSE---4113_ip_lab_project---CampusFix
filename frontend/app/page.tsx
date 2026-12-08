
"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AuthModal, { AuthUserInfo } from "../lib/auth_model";
import { supabase } from "../lib/supabase";

type DetectionResult = {
  category: string;
  priority: "Low" | "Medium" | "High" | "Critical";
  department: string;
  location: string;
  summary: string;
};

const SAMPLE_PROMPTS: {
  label: string;
  text: string;
  result: DetectionResult;
}[] = [
  {
    label: "Lab Projector & AC",
    text: "Science Complex 3rd floor lab-302 er projector kaj korche na ar AC theke pani porche.",
    result: {
      category: "Classroom & Lab Equipment",
      priority: "High",
      department: "Engineering & Lab Maintenance",
      location: "Science Complex • Room 302",
      summary: "Projector malfunction and AC water leakage in Lab 302.",
    },
  },
  {
    label: "Hall Wi-Fi Down",
    text: "Kabi Sufia Kamal Hall er 4th floor east wing e kal rat theke Wi-Fi connect hocche na.",
    result: {
      category: "Wi-Fi & Connectivity",
      priority: "Medium",
      department: "ICT Cell / Network Support",
      location: "Kabi Sufia Kamal Hall • 4F East",
      summary: "Wi-Fi connectivity outage on 4th floor east wing.",
    },
  },
  {
    label: "Washroom Water Issue",
    text: "Academic building 2nd floor washroom e sokal theke pani nei, khub emergency.",
    result: {
      category: "Sanitation",
      priority: "Critical",
      department: "Plumbing & Facilities Unit",
      location: "Academic Building • 2nd Floor",
      summary: "Urgent water supply disruption in 2nd-floor washroom.",
    },
  },
];

const CATEGORIES = [
  { name: "Wi-Fi & Internet", count: "24 active" },
  { name: "Classroom & Lab", count: "18 active" },
  { name: "Hall Facilities", count: "31 active" },
  { name: "Sanitation", count: "12 active" },
  { name: "Food & Canteen", count: "9 active" },
  { name: "Security", count: "5 active" },
];

const MANUAL_CATEGORIES = [
  "Wi-Fi & Internet Connectivity",
  "Classroom & Lab Equipment",
  "Hall Facilities",
  "Sanitation",
  "Food & Canteen",
  "Security",
  "Other",
];

const categoryMapping: Record<string, string> = {
  "Wi-Fi & Internet": "Wi-Fi & Internet Connectivity",
  "Classroom & Lab": "Classroom & Lab Equipment",
  "Hall Facilities": "Hall Facilities",
  Sanitation: "Sanitation",
  "Food & Canteen": "Food & Canteen",
  Security: "Security",
};

export default function CampusFixHomePage() {
  const [mode, setMode] = useState<"ai" | "manual">("ai");
  const [promptText, setPromptText] = useState(SAMPLE_PROMPTS[0].text);
  const [detected, setDetected] = useState<DetectionResult>(
    SAMPLE_PROMPTS[0].result
  );

  const [qrScanned, setQrScanned] = useState(false);

  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"signin" | "register">("signin");
  const [currentUser, setCurrentUser] = useState<AuthUserInfo | null>(null);

  const [manualCategory, setManualCategory] = useState(
    "Wi-Fi & Internet Connectivity"
  );
  const [manualLocation, setManualLocation] = useState("");
  const [manualDescription, setManualDescription] = useState("");

  const [authChecking, setAuthChecking] = useState(false);

  const router = useRouter();

  useEffect(() => {
    let mounted = true;

    const initSession = async () => {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;

      if (user?.email) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("id, email, full_name, role")
          .eq("id", user.id)
          .maybeSingle();

        if (!mounted) return;

        setCurrentUser({
          id: user.id,
          email: profile?.email || user.email,
          fullName:
            profile?.full_name ||
            user.user_metadata?.full_name ||
            user.email.split("@")[0],
          role: profile?.role === "admin" ? "admin" : "student",
        });
      }
    };

    initSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        setCurrentUser(null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Authentication check before accessing complaint submission.
  const handleContinueToSubmission = async () => {
    if (authChecking) return;

    setAuthChecking(true);

    try {
      const { data, error } = await supabase.auth.getSession();

      if (error) {
        alert("Unable to verify your login. Please try again.");
        return;
      }

      const user = data.session?.user;

      // Visitor is not logged in: open authentication modal.
      if (!user) {
        setAuthMode("signin");
        setAuthOpen(true);
        return;
      }

      // Get the user's actual role from the database.
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("id, email, full_name, role")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) {
        alert("Unable to load your account information. Please try again.");
        return;
      }

      const userInfo: AuthUserInfo = {
        id: user.id,
        email: profile?.email || user.email || "",
        fullName:
          profile?.full_name ||
          user.user_metadata?.full_name ||
          user.email?.split("@")[0] ||
          "User",
        role: profile?.role === "admin" ? "admin" : "student",
      };

      setCurrentUser(userInfo);

      if (userInfo.role === "admin") {
        router.push("/admin");
      } else {
        router.push("/student");
      }
    } catch {
      alert("Something went wrong. Please try again.");
    } finally {
      setAuthChecking(false);
    }
  };

  const handleAnalyzePrompt = () => {
    if (!promptText.trim()) {
      alert("Please describe your campus issue first.");
      return;
    }

    const lower = promptText.toLowerCase();

    if (
      lower.includes("wifi") ||
      lower.includes("wi-fi") ||
      lower.includes("internet") ||
      lower.includes("net")
    ) {
      setDetected({
        category: "Wi-Fi & Connectivity",
        priority: "Medium",
        department: "ICT Cell / Network Support",
        location: qrScanned
          ? "QR Verified: Hall Block B"
          : "Auto-extracted from prompt",
        summary: promptText.slice(0, 90),
      });
    } else if (
      lower.includes("pani") ||
      lower.includes("water") ||
      lower.includes("washroom") ||
      lower.includes("clean")
    ) {
      setDetected({
        category: "Sanitation",
        priority: "High",
        department: "Plumbing & Facilities Unit",
        location: qrScanned
          ? "QR Verified: Academic Bldg 2F"
          : "Auto-extracted from prompt",
        summary: promptText.slice(0, 90),
      });
    } else if (
      lower.includes("food") ||
      lower.includes("canteen") ||
      lower.includes("khabar")
    ) {
      setDetected({
        category: "Food & Canteen",
        priority: "Medium",
        department: "Canteen Monitoring Committee",
        location: qrScanned
          ? "QR Verified: Central Canteen"
          : "Auto-extracted from prompt",
        summary: promptText.slice(0, 90),
      });
    } else {
      setDetected({
        category: "Classroom & Lab Equipment",
        priority: "High",
        department: "Engineering & Maintenance Office",
        location: qrScanned
          ? "QR Verified: Science Complex 302"
          : "Science Complex • Room 302",
        summary: promptText.slice(0, 90),
      });
    }
  };

  const handleCategorySelect = (categoryName: string) => {
    setManualCategory(
      categoryMapping[categoryName] || categoryName
    );
    setMode("manual");

    document.getElementById("report-box")?.scrollIntoView({
      behavior: "smooth",
    });
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setCurrentUser(null);
  };

  return (
    <div className="min-h-screen bg-white text-neutral-950 selection:bg-[#DC143C] selection:text-white">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-neutral-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#DC143C] font-bold text-white shadow-sm">
              CF
            </div>
            <div>
              <span className="text-xl font-extrabold tracking-tight text-neutral-950">
                Campus<span className="text-[#DC143C]">Fix</span>
              </span>
              <p className="text-xs text-neutral-500">
                University of Dhaka • Issue & Maintenance Portal
              </p>
            </div>
          </div>

          <nav className="hidden items-center gap-8 text-sm font-medium text-neutral-700 md:flex">
            <a href="#report-box" className="transition hover:text-[#DC143C]">
              Report Issue
            </a>
            <a href="#how-it-works" className="transition hover:text-[#DC143C]">
              How It Works
            </a>
            <a href="#categories" className="transition hover:text-[#DC143C]">
              Categories
            </a>
            <a href="#recent-updates" className="transition hover:text-[#DC143C]">
              Live Status
            </a>
          </nav>

          {currentUser ? (
            <div className="flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="text-xs font-bold text-neutral-950">
                  {currentUser.fullName}
                </p>
                <p className="text-[11px] font-semibold uppercase text-[#DC143C]">
                  {currentUser.role}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="cursor-pointer rounded-lg border border-neutral-950 bg-white px-4 py-2 text-sm font-semibold text-neutral-950 transition hover:bg-neutral-950 hover:text-white"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setAuthMode("signin");
                  setAuthOpen(true);
                }}
                className="cursor-pointer rounded-lg border border-neutral-950 bg-white px-4 py-2 text-sm font-semibold text-neutral-950 transition hover:bg-neutral-950 hover:text-white"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode("register");
                  setAuthOpen(true);
                }}
                className="cursor-pointer rounded-lg bg-[#DC143C] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#B01030]"
              >
                Register
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Hero Section */}
      <section className="border-b border-neutral-200 bg-neutral-50">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-20">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-neutral-300 bg-white px-3.5 py-1 text-xs font-semibold text-neutral-800">
              <span className="h-2 w-2 rounded-full bg-[#DC143C]" />
              AI-Assisted + Manual + QR Location Scan
            </div>

            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-neutral-950 sm:text-5xl lg:leading-[1.12]">
              Report Campus Issues in Seconds.{" "}
              <span className="text-[#DC143C]">Track Every Fix.</span>
            </h1>

            <p className="mt-5 text-base leading-relaxed text-neutral-600 sm:text-lg">
              Write a single prompt or use the classic form. Scan a room QR
              code or select your building manually—CampusFix routes your
              complaint straight to the right university admin desk.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => {
                  document.getElementById("report-box")?.scrollIntoView({
                    behavior: "smooth",
                  });
                }}
                className="rounded-lg bg-[#DC143C] px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#B01030]"
              >
                Report an Issue Now
              </button>

              <button
                type="button"
                onClick={handleContinueToSubmission}
                disabled={authChecking}
                className="rounded-lg border border-neutral-950 bg-white px-6 py-3.5 text-sm font-bold text-neutral-950 transition hover:bg-neutral-950 hover:text-white disabled:opacity-60"
              >
                Track Complaint ID
              </button>
            </div>

            <div className="mt-10 grid grid-cols-3 gap-4 border-t border-neutral-200 pt-6">
              <div>
                <p className="text-2xl font-extrabold text-neutral-950">1,240+</p>
                <p className="text-xs font-medium text-neutral-500">Issues Logged</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-[#DC143C]">86%</p>
                <p className="text-xs font-medium text-neutral-500">Resolved on Time</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-neutral-950">&lt; 24h</p>
                <p className="text-xs font-medium text-neutral-500">Avg. First Response</p>
              </div>
            </div>
          </div>

          {/* Right Visual Campus Card + Floating Status */}
          <div className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-2xl border border-neutral-200 bg-white p-3 shadow-lg">
              <div className="relative h-72 w-full overflow-hidden rounded-xl bg-neutral-900 sm:h-80">
                <img
                  src="https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1200&q=80"
                  alt="University campus building and academic facility"
                  className="h-full w-full object-cover opacity-90"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />

                <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-end justify-between gap-3 text-white">
                  <div>
                    <span className="rounded bg-[#DC143C] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
                      Smart Routing Active
                    </span>
                    <p className="mt-2 text-lg font-bold">
                      From Classroom QR to Admin Desk in One Flow
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                    Ticket #CF-2026-418
                  </p>
                  <p className="mt-1 text-sm font-bold text-neutral-950">
                    Lab 302 Projector & AC Repair
                  </p>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="rounded-full bg-[#DC143C]/10 px-2.5 py-0.5 text-xs font-bold text-[#DC143C]">
                      In Progress
                    </span>
                    <span className="text-xs text-neutral-500">Engineering Unit</span>
                  </div>
                </div>

                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                    Ticket #CF-2026-412
                  </p>
                  <p className="mt-1 text-sm font-bold text-neutral-950">
                    Sufia Kamal Hall 4F Wi-Fi
                  </p>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="rounded-full bg-neutral-950 px-2.5 py-0.5 text-xs font-bold text-white">
                      Resolved
                    </span>
                    <span className="text-xs text-neutral-500">ICT Cell</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Hybrid Submission Box */}
      <section id="report-box" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <span className="text-xs font-bold uppercase tracking-widest text-[#DC143C]">
            Flexible Reporting
          </span>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-neutral-950">
            Use an AI Prompt or Classic Form — Your Choice
          </h2>
          <p className="mt-3 text-sm text-neutral-600 sm:text-base">
            Just like QR + manual entry in modern apps, you can let AI classify
            & route your complaint or fill the structured form yourself.
          </p>
        </div>

        <div className="mt-10 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-5">
            <div className="inline-flex rounded-lg border border-neutral-300 bg-neutral-100 p-1">
              <button
                type="button"
                onClick={() => setMode("ai")}
                className={`rounded-md px-4 py-2 text-sm font-bold transition ${
                  mode === "ai"
                    ? "bg-[#DC143C] text-white shadow-sm"
                    : "text-neutral-700 hover:text-neutral-950"
                }`}
              >
                AI Prompt Mode
              </button>
              <button
                type="button"
                onClick={() => setMode("manual")}
                className={`rounded-md px-4 py-2 text-sm font-bold transition ${
                  mode === "manual"
                    ? "bg-neutral-950 text-white shadow-sm"
                    : "text-neutral-700 hover:text-neutral-950"
                }`}
              >
                Manual Form
              </button>
            </div>

            <button
              type="button"
              onClick={() => setQrScanned(!qrScanned)}
              className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-bold transition ${
                qrScanned
                  ? "border-[#DC143C] bg-[#DC143C]/10 text-[#DC143C]"
                  : "border-neutral-300 bg-white text-neutral-800 hover:border-neutral-950"
              }`}
            >
              <span>[QR]</span>
              {qrScanned
                ? "Location Locked via QR Scan"
                : "Simulate Location QR Scan"}
            </button>
          </div>

          {mode === "ai" ? (
            <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <label className="block text-sm font-bold text-neutral-950">
                  Describe the issue naturally
                </label>
                <textarea
                  rows={4}
                  value={promptText}
                  onChange={(e) => setPromptText(e.target.value)}
                  placeholder="Example: Kabi Sufia Kamal Hall er 3rd floor washroom e pani nei..."
                  className="mt-2 w-full rounded-xl border border-neutral-300 bg-neutral-50 p-4 text-sm text-neutral-950 outline-none transition focus:border-[#DC143C] focus:bg-white"
                />

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-neutral-500">
                    Try sample:
                  </span>
                  {SAMPLE_PROMPTS.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        setPromptText(item.text);
                        setDetected(item.result);
                      }}
                      className="rounded-full border border-neutral-300 bg-white px-3 py-1 text-xs font-medium text-neutral-700 transition hover:border-[#DC143C] hover:text-[#DC143C]"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleAnalyzePrompt}
                    className="rounded-lg bg-neutral-950 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-neutral-800"
                  >
                    Analyze & Detect Routing
                  </button>
                  <span className="text-xs text-neutral-500">
                    You can review & edit before final submission.
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-5 lg:col-span-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#DC143C]">
                    AI Routing Preview
                  </span>
                  <span className="rounded bg-neutral-950 px-2 py-0.5 text-[11px] font-bold text-white">
                    Editable
                  </span>
                </div>

                <dl className="mt-4 space-y-3 text-sm">
                  <div className="flex justify-between gap-2 border-b border-neutral-200 pb-2">
                    <dt className="text-neutral-500">Category</dt>
                    <dd className="font-bold text-neutral-950">{detected.category}</dd>
                  </div>
                  <div className="flex justify-between gap-2 border-b border-neutral-200 pb-2">
                    <dt className="text-neutral-500">Priority</dt>
                    <dd className="font-bold text-[#DC143C]">{detected.priority}</dd>
                  </div>
                  <div className="flex justify-between gap-2 border-b border-neutral-200 pb-2">
                    <dt className="text-neutral-500">Admin Portal</dt>
                    <dd className="text-right font-bold text-neutral-950">
                      {detected.department}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-neutral-500">Location</dt>
                    <dd className="text-right font-semibold text-neutral-800">
                      {qrScanned
                        ? "QR Verified: Science Complex 302"
                        : detected.location}
                    </dd>
                  </div>
                </dl>

                <button
                  type="button"
                  onClick={handleContinueToSubmission}
                  disabled={authChecking}
                  className="mt-5 w-full rounded-lg bg-[#DC143C] py-2.5 text-sm font-bold text-white transition hover:bg-[#B01030] disabled:opacity-60"
                >
                  {authChecking ? "Checking..." : "Confirm & Submit Complaint"}
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold uppercase text-neutral-700">
                  Category
                </label>
                <select
                  value={manualCategory}
                  onChange={(e) => setManualCategory(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-neutral-950 outline-none focus:border-[#DC143C]"
                >
                  {MANUAL_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-neutral-700">
                  Location {qrScanned ? "(Auto-filled by QR)" : "(Manual)"}
                </label>
                <input
                  type="text"
                  value={manualLocation}
                  onChange={(e) => setManualLocation(e.target.value)}
                  placeholder={
                    qrScanned
                      ? "Science Complex • Room 302"
                      : "Enter Building, Hall, or Room No."
                  }
                  className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-neutral-950 outline-none focus:border-[#DC143C]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase text-neutral-700">
                  Description & Evidence Photo
                </label>
                <textarea
                  rows={3}
                  value={manualDescription}
                  onChange={(e) => setManualDescription(e.target.value)}
                  placeholder="Write clear details about the issue..."
                  className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white p-3.5 text-sm text-neutral-950 outline-none focus:border-[#DC143C]"
                />
              </div>

              <div className="sm:col-span-2 flex justify-end">
                <button
                  type="button"
                  onClick={handleContinueToSubmission}
                  disabled={authChecking}
                  className="rounded-lg bg-[#DC143C] px-6 py-2.5 text-sm font-bold text-white transition hover:bg-[#B01030] disabled:opacity-60"
                >
                  {authChecking ? "Checking..." : "Submit Manual Report"}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-y border-neutral-200 bg-neutral-50 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-extrabold tracking-tight text-neutral-950 sm:text-3xl">
            How CampusFix Works
          </h2>
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                step: "01",
                title: "Prompt or Structured Form",
                desc: "Write naturally for AI auto-classification or use the traditional form with photo evidence.",
              },
              {
                step: "02",
                title: "QR Scan or Manual Location",
                desc: "Scan classroom/hall QR codes for instant location tagging or pick your campus area manually.",
              },
              {
                step: "03",
                title: "Department Routing & Feedback",
                desc: "Track Pending, In Progress, and Resolved updates in real time and rate the resolution.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-neutral-200 bg-white p-6 transition hover:border-neutral-950"
              >
                <span className="inline-block rounded-md bg-[#DC143C] px-2.5 py-1 text-xs font-extrabold text-white">
                  STEP {item.step}
                </span>
                <h3 className="mt-4 text-lg font-bold text-neutral-950">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-neutral-600">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Categories & Campus Visual Split */}
      <section id="categories" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-900">
              <img
                src="https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1000&q=80"
                alt="Students collaborating on university campus"
                className="h-80 w-full object-cover opacity-90"
              />
            </div>
          </div>

          <div className="lg:col-span-7">
            <span className="text-xs font-bold uppercase tracking-widest text-[#DC143C]">
              Issue Categories
            </span>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-neutral-950">
              Direct Routing Across Campus Units
            </h2>
            <p className="mt-2 text-sm text-neutral-600">
              Select a category to jump straight into reporting or browse ongoing campus fixes.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => handleCategorySelect(cat.name)}
                  className="flex items-center justify-between rounded-xl border border-neutral-200 bg-white p-4 text-left transition hover:border-[#DC143C]"
                >
                  <span className="font-bold text-neutral-950">{cat.name}</span>
                  <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-semibold text-neutral-700">
                    {cat.count}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Recent Public Status Feed */}
      <section id="recent-updates" className="border-t border-neutral-200 bg-neutral-50 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-neutral-950">
                Recent Campus Resolution Log
              </h2>
              <p className="mt-1 text-sm text-neutral-600">
                Transparent progress updates across departments and residential halls.
              </p>
            </div>
          </div>

          <div className="mt-6 overflow-hidden rounded-2xl border border-neutral-200 bg-white">
            <div className="divide-y divide-neutral-200">
              {[
                {
                  id: "CF-2026-419",
                  issue: "Broken ceiling fan & switchboard spark — Curzon Hall Room 104",
                  dept: "Electrical Maintenance",
                  status: "Pending",
                },
                {
                  id: "CF-2026-418",
                  issue: "Projector & AC water leak — Science Complex Lab 302",
                  dept: "Engineering Unit",
                  status: "In Progress",
                },
                {
                  id: "CF-2026-412",
                  issue: "Router packet drop — Kabi Sufia Kamal Hall 4th Floor",
                  dept: "ICT Cell",
                  status: "Resolved",
                },
              ].map((row) => (
                <div
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-6 py-4"
                >
                  <div>
                    <span className="text-xs font-bold text-[#DC143C]">
                      {row.id}
                    </span>
                    <p className="text-sm font-bold text-neutral-950">
                      {row.issue}
                    </p>
                    <p className="text-xs text-neutral-500">
                      Assigned to: {row.dept}
                    </p>
                  </div>

                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      row.status === "Resolved"
                        ? "bg-neutral-950 text-white"
                        : row.status === "In Progress"
                        ? "bg-[#DC143C] text-white"
                        : "border border-neutral-300 bg-neutral-100 text-neutral-800"
                    }`}
                  >
                    {row.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <AuthModal
        isOpen={authOpen}
        initialMode={authMode}
        onClose={() => setAuthOpen(false)}
        onSuccess={(userInfo) => {
          setCurrentUser(userInfo);

          if (userInfo.role === "admin") {
            router.push("/admin");
          } else {
            router.push("/student");
          }
        }}
      />

      {/* Footer */}
      <footer className="border-t border-neutral-200 bg-neutral-950 py-10 text-neutral-400">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-sm sm:flex-row sm:px-6 lg:px-8">
          <p className="font-semibold text-white">
            Campus<span className="text-[#DC143C]">Fix</span> — University of
            Dhaka Campus Issue Tracking System
          </p>
          <p className="text-xs text-neutral-400">
            CSE-4113 Project • Built with Next.js, Supabase & Tailwind CSS
          </p>
        </div>
      </footer>
    </div>
  );
}
