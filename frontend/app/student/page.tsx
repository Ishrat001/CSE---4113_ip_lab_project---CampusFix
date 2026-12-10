
"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const CATEGORIES = [
  "Food & Canteen",
  "Wi-Fi & Internet Connectivity",
  "Security",
  "Classroom & Lab Equipment",
  "Sanitation",
  "Hall Facilities",
  "Other",
] as const;

const CAMPUS_AREAS = [
  "Department",
  "Residential Hall",
  "Common Area",
] as const;

const BUILDINGS_BY_AREA: Record<
  (typeof CAMPUS_AREAS)[number],
  string[]
> = {
  Department: [
    "CSE Department (Curzon / Science Annex)",
    "Science Complex",
    "Arts Building",
    "Business Studies Faculty",
    "Institute of Information Technology (IIT)",
  ],
  "Residential Hall": [
    "Kabi Sufia Kamal Hall",
    "Roqueya Hall",
    "Bangabandhu Sheikh Mujibur Rahman Hall",
    "Shaheed Sergeant Zahurul Haque Hall",
    "Jagannath Hall",
  ],
  "Common Area": [
    "TSC (Teacher-Student Centre)",
    "Central Library",
    "Central Canteen & Cafeteria",
    "Curzon Hall Premises",
    "Central Field / Shaheed Minar Area",
  ],
};

type ComplaintItem = {
  id: string;
  complaint_code?: string;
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

type SubmittedReceipt = {
  complaintId: string;
  submittedAt: string;
  category: string;
  title: string;
  campusArea: string;
  building: string;
  exactLocation: string;
  photoName?: string;
};

export default function StudentHomePage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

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
  const [aiPriority, setAiPriority] = useState<
    "Low" | "Medium" | "High" | "Critical"
  >("High");
  const [aiDept, setAiDept] = useState(
    "Engineering & Maintenance Office"
  );
  const [aiLocation, setAiLocation] = useState(
    "Science Complex • Room 302"
  );

  // Manual Form states - based on your original manual form
  const [manualCategory, setManualCategory] = useState("");
  const [manualTitle, setManualTitle] = useState("");
  const [manualDesc, setManualDesc] = useState("");

  const [manualCampusArea, setManualCampusArea] = useState<
    (typeof CAMPUS_AREAS)[number] | ""
  >("");
  const [manualBuilding, setManualBuilding] = useState("");
  const [manualExactLocation, setManualExactLocation] = useState("");

  const [manualPhotoFile, setManualPhotoFile] = useState<File | null>(null);
  const [manualPhotoPreview, setManualPhotoPreview] = useState<string | null>(
    null
  );
  const [isDragging, setIsDragging] = useState(false);

  const [manualError, setManualError] = useState<string | null>(null);
  const [manualSubmitting, setManualSubmitting] = useState(false);
  const [manualReceipt, setManualReceipt] =
    useState<SubmittedReceipt | null>(null);

  // Feedback state
  // Feedback state
  const [rating, setRating] = useState<number>(5);
  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackSaved, setFeedbackSaved] = useState<string | null>(null);
  const [selectedComplaintId, setSelectedComplaintId] = useState("");
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [submittedFeedbackIds, setSubmittedFeedbackIds] = useState<string[]>([]);
  const [complaints, setComplaints] = useState<ComplaintItem[]>([]);
    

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

      const { data: dbComplaints, error: complaintsError } = await supabase
  .from("complaints")
  .select(
    "id, complaint_code, title, category, location, priority, department, status, created_at"
  )
  .eq("user_id", user.id)
  .order("created_at", { ascending: false });

if (complaintsError) {
  console.error("Error loading complaints:", complaintsError.message);
  setComplaints([]);
} else {
  setComplaints((dbComplaints || []) as ComplaintItem[]);
}

// Load complaints for which this student has already submitted feedback
const { data: existingFeedback, error: feedbackLoadError } = await supabase
  .from("complaint_feedback")
  .select("complaint_id")
  .eq("user_id", user.id);

if (feedbackLoadError) {
  console.error("Error loading existing feedback:", feedbackLoadError.message);
} else {
  setSubmittedFeedbackIds(
    (existingFeedback || []).map((item) => item.complaint_id)
  );
}
}; // End of loadStudent

loadStudent();
}, [router]); // End of useEffect
    
  // AI classification - existing functionality
  const runAiClassification = () => {
    const text = promptInput.toLowerCase();

    if (
      text.includes("wifi") ||
      text.includes("wi-fi") ||
      text.includes("internet")
    ) {
      setAiCategory("Wi-Fi & Internet");
      setAiPriority("Medium");
      setAiDept("ICT Cell / Network Support");
      setAiLocation(
        qrScanned ? "QR Verified: Hall 4F East" : "Residential Hall"
      );
    } else if (
      text.includes("pani") ||
      text.includes("water") ||
      text.includes("washroom")
    ) {
      setAiCategory("Sanitation");
      setAiPriority("Critical");
      setAiDept("Plumbing & Facilities Unit");
      setAiLocation(
        qrScanned ? "QR Verified: Academic Bldg 2F" : "Academic Building"
      );
    } else if (
      text.includes("food") ||
      text.includes("canteen")
    ) {
      setAiCategory("Food & Canteen");
      setAiPriority("Medium");
      setAiDept("Canteen Monitoring Committee");
      setAiLocation(
        qrScanned ? "QR Verified: Central Canteen" : "Central Canteen"
      );
    } else {
      setAiCategory("Classroom & Lab Equipment");
      setAiPriority("High");
      setAiDept("Engineering & Maintenance Office");
      setAiLocation(
        qrScanned
          ? "QR Verified: Science Complex 302"
          : "Science Complex • Room 302"
      );
    }

    setFeedbackMsg(
      "AI detected category, priority, and department. Review and submit."
    );
  };

  // Existing AI submission functionality
  const handleCreateComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedbackMsg(null);

    const finalTitle =
      promptInput.trim() || `${aiCategory} issue at ${aiLocation}`;

    const finalCategory = aiCategory;
    const finalLocation = qrScanned
      ? "QR Verified Location"
      : aiLocation;
    const finalPriority = aiPriority;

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
            description: promptInput,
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

      setPromptInput("");
      setActiveTab("complaints");
    } finally {
      setSubmitting(false);
    }
  };
  
  // Submit feedback to Supabase
const handleFeedbackSubmit = async (e: React.FormEvent) => {
  e.preventDefault();

  if (feedbackSubmitting) return;

  setFeedbackSaved(null);

  if (!selectedComplaintId) {
    setFeedbackSaved("Please select a resolved complaint.");
    return;
  }

  if (!feedbackText.trim()) {
    setFeedbackSaved("Please enter your feedback.");
    return;
  }

  const selectedComplaint = complaints.find(
    (item) => item.id === selectedComplaintId
  );

  if (!selectedComplaint || selectedComplaint.status !== "Resolved") {
    setFeedbackSaved("Feedback can only be submitted for resolved complaints.");
    return;
  }

  if (submittedFeedbackIds.includes(selectedComplaintId)) {
    setFeedbackSaved("You have already submitted feedback for this complaint.");
    return;
  }

  setFeedbackSubmitting(true);

  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      throw new Error("Your session has expired. Please log in again.");
    }

    const { error } = await supabase
      .from("complaint_feedback")
      .insert({
        id: crypto.randomUUID(),
        complaint_id: selectedComplaintId,
        user_id: user.id,
        rating,
        comment: feedbackText.trim(),
        created_at: new Date().toISOString(),
      });

    if (error) {
      throw new Error(error.message);
    }

    setSubmittedFeedbackIds((prev) => [...prev, selectedComplaintId]);

    setFeedbackSaved(
      "Thank you! Your feedback has been submitted successfully."
    );

    setFeedbackText("");
    setSelectedComplaintId("");
    setRating(5);
  } catch (error) {
    setFeedbackSaved(
      error instanceof Error
        ? `Feedback submission failed: ${error.message}`
        : "Unable to submit feedback. Please try again."
    );
  } finally {
    setFeedbackSubmitting(false);
  }
};
  // Generate complaint ID for Manual Form
  const generateComplaintId = () => {
    const now = new Date();

    const datePart = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("");

    const uniquePart = crypto.randomUUID().slice(0, 8).toUpperCase();

    return `CF-${datePart}-${uniquePart}`;
  };

  // Clear selected photo
  const clearManualPhoto = () => {
    setManualPhotoFile(null);
    setManualPhotoPreview(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // Select and validate photo
  const handleManualFileSelect = (file: File | undefined) => {
    setManualError(null);

    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      clearManualPhoto();
      setManualError(
        "Only PNG, JPG, or JPEG image files are allowed."
      );
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      clearManualPhoto();
      setManualError("File size exceeds the 5 MB system limit.");
      return;
    }

    setManualPhotoFile(file);

    const reader = new FileReader();

    reader.onload = () => {
      setManualPhotoPreview(
        typeof reader.result === "string" ? reader.result : null
      );
    };

    reader.onerror = () => {
      clearManualPhoto();
      setManualError(
        "Unable to preview this image. Please select it again."
      );
    };

    reader.readAsDataURL(file);
  };

  // Submit Manual Form to Supabase
  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (manualSubmitting) return;

    setManualError(null);
    setManualReceipt(null);

    if (!manualCategory.trim()) {
      setManualError("Please select a problem category.");
      return;
    }

    if (!manualTitle.trim()) {
      setManualError("Please enter a complaint title.");
      return;
    }

    if (!manualDesc.trim()) {
      setManualError("Please describe the problem in detail.");
      return;
    }

    if (!manualCampusArea) {
      setManualError("Please select a campus area.");
      return;
    }

    if (!manualBuilding.trim()) {
      setManualError(
        "Please select or enter a building, department, or hall."
      );
      return;
    }

    if (!manualExactLocation.trim()) {
      setManualError(
        "Please specify the exact location (e.g., 2nd floor, Room 305)."
      );
      return;
    }

    setManualSubmitting(true);

    let uploadedPhotoPath: string | null = null;

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/");
        throw new Error(
          "Your session has expired. Please log in again."
        );
      }

      const generatedId = generateComplaintId();

      // Upload photo if the student selected one
      if (manualPhotoFile) {
        const extension =
          manualPhotoFile.type === "image/png" ? "png" : "jpg";

        uploadedPhotoPath = `${user.id}/${generatedId}.${extension}`;

        const { error: uploadError } = await supabase.storage
          .from("complaint-evidence")
          .upload(uploadedPhotoPath, manualPhotoFile, {
            contentType: manualPhotoFile.type,
            upsert: false,
          });

        if (uploadError) {
          throw new Error(
            `Photo upload failed: ${uploadError.message}`
          );
        }
      }

      const department =
        manualCategory === "Wi-Fi & Internet Connectivity"
          ? "ICT Cell / Network Support"
          : manualCategory === "Food & Canteen"
            ? "Canteen Monitoring Committee"
            : "Campus Facilities & Maintenance";

      const priority =
        manualCategory === "Security" ||
        manualCategory === "Sanitation"
          ? "High"
          : "Medium";

      const fullLocation = `${manualBuilding.trim()} • ${manualExactLocation.trim()} (${manualCampusArea})`;

      const { data: insertedComplaint, error: insertError } =
        await supabase
          .from("complaints")
          .insert({
            complaint_code: generatedId,
            user_id: user.id,
            title: manualTitle.trim(),
            description: manualDesc.trim(),
            category: manualCategory,
            campus_area: manualCampusArea,
            building: manualBuilding.trim(),
            exact_location: manualExactLocation.trim(),
            location: fullLocation,
            priority,
            department,
            status: "Pending",
            photo_url: uploadedPhotoPath,
          })
          .select("id, complaint_code, created_at")
          .single();

      if (insertError) {
        throw new Error(
          `Complaint database insertion failed: ${insertError.message}`
        );
      }

      if (!insertedComplaint) {
        throw new Error(
          "The complaint could not be confirmed in the database."
        );
      }

      const submittedDate = new Date(insertedComplaint.created_at);

      const formattedTimestamp = submittedDate.toLocaleString("en-GB", {
        dateStyle: "medium",
        timeStyle: "short",
      });

      // Add the successfully inserted complaint to the dashboard list
      const newComplaint: ComplaintItem = {
        id: insertedComplaint.id,
        complaint_code: insertedComplaint.complaint_code,
        title: manualTitle.trim(),
        category: manualCategory,
        location: fullLocation,
        priority,
        department,
        status: "Pending",
        created_at: insertedComplaint.created_at,
      };

      setComplaints((prev) => [newComplaint, ...prev]);

      // Show receipt only after successful database insertion
      setManualReceipt({
        complaintId: insertedComplaint.complaint_code,
        submittedAt: formattedTimestamp,
        category: manualCategory,
        title: manualTitle.trim(),
        campusArea: manualCampusArea,
        building: manualBuilding.trim(),
        exactLocation: manualExactLocation.trim(),
        photoName: uploadedPhotoPath
          ? manualPhotoFile?.name
          : undefined,
      });

      setFeedbackMsg(null);
    } catch (error) {
      // Remove uploaded photo if database insertion failed
      if (uploadedPhotoPath) {
        await supabase.storage
          .from("complaint-evidence")
          .remove([uploadedPhotoPath]);
      }

      setManualError(
        error instanceof Error
          ? error.message
          : "Failed to submit complaint. Please try again."
      );
    } finally {
      setManualSubmitting(false);
    }
  };

  // Reset Manual Form
  const handleManualReset = () => {
    setManualCategory("");
    setManualTitle("");
    setManualDesc("");
    setManualCampusArea("");
    setManualBuilding("");
    setManualExactLocation("");
    clearManualPhoto();
    setManualError(null);
    setManualReceipt(null);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/");
  };

  const totalCount = complaints.length;
  const resolvedCount = complaints.filter(
    (c) => c.status === "Resolved"
  ).length;
  const inProgressCount = complaints.filter(
    (c) => c.status === "In Progress"
  ).length;
  const unreadCount = complaints.filter(
    (c) => c.status !== "Resolved"
  ).length;

  const navItems: { id: NavTab; label: string }[] = [
    { id: "dashboard", label: "Dashboard" },
    { id: "submit", label: "Submit Complaint" },
    { id: "complaints", label: "My Complaints" },
    { id: "notifications", label: "Notifications" },
    { id: "feedback", label: "Feedback & Ratings" },
  ];

  const manualBuildingOptions = manualCampusArea
    ? BUILDINGS_BY_AREA[manualCampusArea]
    : [];

  return (
    <div className="min-h-screen bg-white text-neutral-950">
      {/* Top Bar */}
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
            <p className="text-[11px] text-neutral-400">
              {userEmail || "Student"}
            </p>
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

      {/* Main Split Layout */}
      <div className="mx-auto flex min-h-[calc(100vh-61px)] max-w-7xl flex-col md:flex-row">
        {/* Left Sidebar */}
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
            <p className="text-[11px] font-bold uppercase text-neutral-500">
              Location QR
            </p>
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
                {activeTab === "submit"
                  ? "Submit Campus Issue"
                  : activeTab === "complaints"
                    ? "My Complaints"
                    : activeTab === "notifications"
                      ? "Notifications"
                      : activeTab === "feedback"
                        ? "Feedback & Ratings"
                        : "Dashboard Overview"}
              </h1>
              <p className="mt-1 text-sm font-medium text-neutral-600">
                Welcome back, {userName}!
              </p>
            </div>

            {activeTab !== "submit" && (
              <button
                type="button"
                onClick={() => setActiveTab("submit")}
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
                  <p className="mt-1 text-xs font-semibold text-neutral-600">
                    Resolved
                  </p>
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
                          {item.complaint_code || item.id}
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
            <section className="mt-6">
              {/* Mode selector */}
              <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
                <h2 className="text-lg font-extrabold text-neutral-950">
                  Submit a New Issue
                </h2>

                <div className="inline-flex rounded-lg border border-neutral-300 bg-white p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("ai");
                      setFeedbackMsg(null);
                    }}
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
                    onClick={() => {
                      setMode("manual");
                      setFeedbackMsg(null);
                    }}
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

              {/* AI PROMPT MODE - existing design */}
              {mode === "ai" && (
                <section className="rounded-2xl border border-neutral-200 bg-neutral-50 p-6">
                  <form
                    onSubmit={handleCreateComplaint}
                    className="space-y-4"
                  >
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
                        <p className="mt-1 text-sm font-bold text-neutral-950">
                          {aiDept}
                        </p>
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

              {/* MANUAL FORM - your original form design */}
              {mode === "manual" && (
                <div>
                  <div className="mb-6">
                    <span className="text-xs font-bold uppercase tracking-widest text-[#DC143C]">
                      FR-02 & FR-03 • Issue Reporting
                    </span>

                    <h2 className="mt-1 text-2xl font-extrabold text-neutral-950 sm:text-3xl">
                      Submit Campus Issue
                    </h2>

                    <p className="mt-1 text-sm text-neutral-600">
                      Provide issue details, exact campus location, and
                      optional photo evidence.
                    </p>
                  </div>

                  {/* Success receipt */}
                  {manualReceipt && (
                    <div className="mb-6 rounded-2xl border-2 border-[#DC143C] bg-neutral-950 p-6 text-white shadow-lg">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800 pb-3">
                        <span className="text-xs font-extrabold uppercase tracking-widest text-[#DC143C]">
                          Complaint Submitted Successfully
                        </span>

                        <span className="text-xs text-neutral-300">
                          {manualReceipt.submittedAt}
                        </span>
                      </div>

                      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <p className="text-[11px] font-bold uppercase text-neutral-400">
                            Complaint ID
                          </p>
                          <p className="mt-0.5 text-lg font-extrabold text-[#DC143C]">
                            {manualReceipt.complaintId}
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] font-bold uppercase text-neutral-400">
                            Submission Time
                          </p>
                          <p className="mt-0.5 text-sm font-bold text-white">
                            {manualReceipt.submittedAt}
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] font-bold uppercase text-neutral-400">
                            Category
                          </p>
                          <p className="mt-0.5 text-sm font-bold text-white">
                            {manualReceipt.category}
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] font-bold uppercase text-neutral-400">
                            Location
                          </p>
                          <p className="mt-0.5 text-sm font-bold text-white">
                            {manualReceipt.campusArea} •{" "}
                            {manualReceipt.building} •{" "}
                            {manualReceipt.exactLocation}
                          </p>
                        </div>
                      </div>

                      <p className="mt-3 text-xs text-neutral-300">
                        <span className="font-bold text-white">
                          Title:
                        </span>{" "}
                        {manualReceipt.title}
                        {manualReceipt.photoName
                          ? ` • Evidence: ${manualReceipt.photoName}`
                          : ""}
                      </p>

                      <div className="mt-5 flex flex-wrap gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab("complaints");
                            setManualReceipt(null);
                          }}
                          className="cursor-pointer rounded-lg bg-[#DC143C] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#B01030]"
                        >
                          View My Complaints
                        </button>

                        <button
                          type="button"
                          onClick={handleManualReset}
                          className="cursor-pointer rounded-lg border border-white bg-transparent px-4 py-2 text-xs font-bold text-white transition hover:bg-white hover:text-neutral-950"
                        >
                          Submit Another Issue
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Error alert */}
                  {manualError && (
                    <div
                      role="alert"
                      className="mb-6 rounded-xl border border-[#DC143C] bg-[#DC143C]/10 px-4 py-3 text-xs font-bold text-[#DC143C]"
                    >
                      {manualError}
                    </div>
                  )}

                  <form
                    onSubmit={handleManualSubmit}
                    className="space-y-6"
                  >
                    {/* SECTION 1: ISSUE INFORMATION */}
                    <section className="rounded-2xl border border-neutral-200 bg-neutral-50 p-6">
                      <h2 className="text-lg font-extrabold text-neutral-950">
                        Issue Information
                      </h2>

                      <div className="mt-4 space-y-4">
                        <div>
                          <label className="block text-xs font-bold uppercase text-neutral-800">
                            Problem Category *
                          </label>

                          <select
                            required
                            value={manualCategory}
                            onChange={(e) =>
                              setManualCategory(e.target.value)
                            }
                            className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-neutral-950 outline-none focus:border-[#DC143C]"
                          >
                            <option value="">
                              Select a category
                            </option>

                            {CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>

                          <p className="mt-1.5 text-[11px] font-medium text-neutral-500">
                            Food & Canteen · Wi-Fi · Security · Classroom
                            & Lab · Sanitation · Hall Facilities · Other
                          </p>
                        </div>

                        <div>
                          <label className="block text-xs font-bold uppercase text-neutral-800">
                            Complaint Title *
                          </label>

                          <input
                            type="text"
                            required
                            value={manualTitle}
                            onChange={(e) =>
                              setManualTitle(e.target.value)
                            }
                            placeholder="e.g. Wi-Fi not working in classroom"
                            className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-neutral-950 outline-none focus:border-[#DC143C]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold uppercase text-neutral-800">
                            Description *
                          </label>

                          <textarea
                            rows={4}
                            required
                            value={manualDesc}
                            onChange={(e) =>
                              setManualDesc(e.target.value)
                            }
                            placeholder="Describe the problem in detail..."
                            className="mt-1.5 w-full rounded-xl border border-neutral-300 bg-white p-3.5 text-sm text-neutral-950 outline-none focus:border-[#DC143C]"
                          />
                        </div>
                      </div>
                    </section>

                    {/* SECTION 2: LOCATION DETAILS */}
                    <section className="rounded-2xl border border-neutral-200 bg-neutral-50 p-6">
                      <h2 className="text-lg font-extrabold text-neutral-950">
                        2. Location Details
                      </h2>

                      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-bold uppercase text-neutral-800">
                            Campus Area *
                          </label>

                          <select
                            required
                            value={manualCampusArea}
                            onChange={(e) => {
                              const nextArea = e.target.value as
                                | (typeof CAMPUS_AREAS)[number]
                                | "";

                              setManualCampusArea(nextArea);
                              setManualBuilding("");
                            }}
                            className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-neutral-950 outline-none focus:border-[#DC143C]"
                          >
                            <option value="">
                              Select campus area
                            </option>

                            {CAMPUS_AREAS.map((area) => (
                              <option key={area} value={area}>
                                {area}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-bold uppercase text-neutral-800">
                            Building / Department / Hall *
                          </label>

                          <select
                            required
                            value={manualBuilding}
                            onChange={(e) =>
                              setManualBuilding(e.target.value)
                            }
                            disabled={!manualCampusArea}
                            className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-neutral-950 outline-none focus:border-[#DC143C] disabled:opacity-50"
                          >
                            <option value="">
                              Select building or department
                            </option>

                            {manualBuildingOptions.map((building) => (
                              <option key={building} value={building}>
                                {building}
                              </option>
                            ))}

                            <option value="Other Campus Location">
                              Other Campus Location
                            </option>
                          </select>
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-xs font-bold uppercase text-neutral-800">
                            Exact Location *
                          </label>

                          <input
                            type="text"
                            required
                            value={manualExactLocation}
                            onChange={(e) =>
                              setManualExactLocation(e.target.value)
                            }
                            placeholder="e.g. 2nd floor, Room 305"
                            className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-neutral-950 outline-none focus:border-[#DC143C]"
                          />
                        </div>
                      </div>
                    </section>

                    {/* SECTION 3: SUPPORTING EVIDENCE */}
                    <section className="rounded-2xl border border-neutral-200 bg-neutral-50 p-6">
                      <h2 className="text-lg font-extrabold text-neutral-950">
                        3. Supporting Evidence
                      </h2>

                      <p className="mt-1 text-xs font-bold text-neutral-800">
                        Upload Photographs
                      </p>

                      <p className="text-xs text-neutral-500">
                        PNG, JPG or JPEG · Maximum file size: 5 MB
                      </p>

                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDragging(true);
                        }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setIsDragging(false);
                          handleManualFileSelect(
                            e.dataTransfer.files?.[0]
                          );
                        }}
                        className={`mt-3 flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition ${
                          isDragging
                            ? "border-[#DC143C] bg-[#DC143C]/5"
                            : "border-neutral-300 bg-white hover:border-neutral-950"
                        }`}
                      >
                        <p className="text-sm font-bold text-neutral-900">
                          Drag and drop or browse files
                        </p>

                        <p className="mt-1 text-xs text-neutral-500">
                          {manualPhotoFile
                            ? `Selected: ${manualPhotoFile.name} (${(
                                manualPhotoFile.size / 1024
                              ).toFixed(1)} KB)`
                            : "Supports PNG, JPG, JPEG up to 5 MB"}
                        </p>

                        <label className="mt-3 cursor-pointer rounded-lg border border-neutral-950 bg-neutral-950 px-4 py-2 text-xs font-bold text-white transition hover:border-[#DC143C] hover:bg-[#DC143C]">
                          Browse Files

                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/png,image/jpeg"
                            onChange={(e) =>
                              handleManualFileSelect(
                                e.target.files?.[0]
                              )
                            }
                            className="hidden"
                          />
                        </label>

                        {manualPhotoPreview && (
                          <div className="mt-4 flex flex-col items-center gap-2">
                            <img
                              src={manualPhotoPreview}
                              alt="Selected evidence preview"
                              className="max-h-44 rounded-lg border border-neutral-300 object-contain"
                            />

                            <button
                              type="button"
                              onClick={clearManualPhoto}
                              className="cursor-pointer text-xs font-bold text-[#DC143C] hover:underline"
                            >
                              Remove photo
                            </button>
                          </div>
                        )}
                      </div>
                    </section>

                    {/* BEFORE SUBMITTING */}
                    <section className="rounded-2xl border border-neutral-200 bg-white p-6">
                      <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-950">
                        Before submitting
                      </h3>

                      <p className="mt-1.5 text-sm text-neutral-600">
                        Please ensure that the information and location
                        are correct. Your complaint ID and submission
                        time will be generated automatically after
                        successful submission.
                      </p>

                      <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-neutral-200 pt-5">
                        <button
                          type="button"
                          onClick={() => {
                            handleManualReset();
                            setActiveTab("dashboard");
                          }}
                          disabled={manualSubmitting}
                          className="cursor-pointer rounded-lg border border-neutral-950 bg-white px-5 py-2.5 text-sm font-bold text-neutral-950 transition hover:bg-neutral-100 disabled:opacity-50"
                        >
                          Cancel
                        </button>

                        <button
                          type="submit"
                          disabled={manualSubmitting || !userId}
                          className="cursor-pointer rounded-lg bg-[#DC143C] px-6 py-2.5 text-sm font-bold text-white transition hover:bg-[#B01030] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {manualSubmitting
                            ? "Submitting..."
                            : "Submit Complaint"}
                        </button>
                      </div>
                    </section>
                  </form>
                </div>
              )}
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
                        {item.complaint_code || item.id}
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
                    {item.complaint_code || item.id} • {item.status}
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

{(() => {
  const eligibleComplaints = complaints.filter(
    (item) =>
      item.status === "Resolved" &&
      !submittedFeedbackIds.includes(item.id)
  );

  if (eligibleComplaints.length === 0) {
    return (
      <div className="mt-5 rounded-xl border border-neutral-200 bg-white p-4">
        <p className="text-sm font-bold text-neutral-950">
          No complaints available for feedback.
        </p>
        <p className="mt-1 text-xs text-neutral-600">
          You can submit feedback after one of your complaints is resolved.
          If you have already reviewed all resolved complaints, thank you!
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleFeedbackSubmit}
      className="mt-4 space-y-4"
    >
      <div>
        <label className="block text-xs font-bold uppercase text-neutral-700">
          Select Resolved Complaint
        </label>

        <select
          required
          value={selectedComplaintId}
          onChange={(e) => setSelectedComplaintId(e.target.value)}
          className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-neutral-950 outline-none focus:border-[#DC143C]"
        >
          <option value="">Choose a complaint</option>

          {eligibleComplaints.map((item) => (
            <option key={item.id} value={item.id}>
              {item.complaint_code || item.id} — {item.title}
            </option>
          ))}
        </select>
      </div>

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
        disabled={feedbackSubmitting || !selectedComplaintId}
        className="cursor-pointer rounded-lg bg-[#DC143C] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#B01030] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {feedbackSubmitting ? "Submitting..." : "Submit Feedback"}
      </button>
    </form>
  );
})()}
              
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
