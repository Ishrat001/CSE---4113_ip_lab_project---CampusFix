
"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";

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

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/png", "image/jpeg"];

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

export default function SubmitComplaintPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [userId, setUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState("Student");
  const [authReady, setAuthReady] = useState(false);

  // Issue information
  const [category, setCategory] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  // Location information
  const [campusArea, setCampusArea] = useState<
    (typeof CAMPUS_AREAS)[number] | ""
  >("");
  const [building, setBuilding] = useState("");
  const [exactLocation, setExactLocation] = useState("");

  // Evidence
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Feedback
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<SubmittedReceipt | null>(null);

  // Verify the authenticated user
  useEffect(() => {
    let active = true;

    const checkSession = async () => {
      try {
        const { data, error } = await supabase.auth.getUser();

        if (error || !data.user) {
          router.replace("/");
          return;
        }

        if (!active) return;

        setUserId(data.user.id);
        setUserName(
          (data.user.user_metadata?.full_name as string | undefined) ||
            data.user.email?.split("@")[0] ||
            "Student"
        );
      } catch {
        if (active) router.replace("/");
      } finally {
        if (active) setAuthReady(true);
      }
    };

    checkSession();

    return () => {
      active = false;
    };
  }, [router]);

  // Generate a unique complaint code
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

  // Clear selected evidence
  const clearPhoto = () => {
    setPhotoFile(null);
    setPhotoPreview(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // Select and validate an image
  const handleFileSelect = (file: File | undefined) => {
    setErrorMsg(null);

    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      clearPhoto();
      setErrorMsg("Only PNG, JPG, or JPEG image files are allowed.");
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      clearPhoto();
      setErrorMsg("File size exceeds the 5 MB system limit.");
      return;
    }

    setPhotoFile(file);

    const reader = new FileReader();

    reader.onload = () => {
      setPhotoPreview(
        typeof reader.result === "string" ? reader.result : null
      );
    };

    reader.onerror = () => {
      clearPhoto();
      setErrorMsg("Unable to preview this image. Please select it again.");
    };

    reader.readAsDataURL(file);
  };

  // Submit complaint
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (submitting) return;

    setErrorMsg(null);
    setReceipt(null);

    // Validate form
    if (!category.trim()) {
      setErrorMsg("Please select a problem category.");
      return;
    }

    if (!title.trim()) {
      setErrorMsg("Please enter a complaint title.");
      return;
    }

    if (!description.trim()) {
      setErrorMsg("Please describe the problem in detail.");
      return;
    }

    if (!campusArea) {
      setErrorMsg("Please select a campus area.");
      return;
    }

    if (!building.trim()) {
      setErrorMsg("Please select or enter a building, department, or hall.");
      return;
    }

    if (!exactLocation.trim()) {
      setErrorMsg(
        "Please specify the exact location (e.g., 2nd floor, Room 305)."
      );
      return;
    }

    setSubmitting(true);

    let uploadedPhotoPath: string | null = null;

    try {
      // Verify the user again before submitting
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/");
        throw new Error("Your session has expired. Please log in again.");
      }

      const generatedId = generateComplaintId();

      // Upload evidence when provided
      if (photoFile) {
        const extension =
          photoFile.type === "image/png" ? "png" : "jpg";

        uploadedPhotoPath =
          `${user.id}/${generatedId}.${extension}`;

        const { error: uploadError } = await supabase.storage
          .from("complaint-evidence")
          .upload(uploadedPhotoPath, photoFile, {
            contentType: photoFile.type,
            upsert: false,
          });

        if (uploadError) {
          throw new Error(
            `Photo upload failed: ${uploadError.message}`
          );
        }
      }

      const department =
        category === "Wi-Fi & Internet Connectivity"
          ? "ICT Cell / Network Support"
          : category === "Food & Canteen"
            ? "Canteen Monitoring Committee"
            : "Campus Facilities & Maintenance";

      const priority =
        category === "Security" || category === "Sanitation"
          ? "High"
          : "Medium";

      // Insert the complete complaint into Supabase
      // photo_url stores the private Storage object path,
      // not a publicly accessible URL.
      const { data: insertedComplaint, error: insertError } =
        await supabase
          .from("complaints")
          .insert({
            complaint_code: generatedId,
            user_id: user.id,
            title: title.trim(),
            description: description.trim(),
            category,
            campus_area: campusArea,
            building: building.trim(),
            exact_location: exactLocation.trim(),
            location: `${building.trim()} • ${exactLocation.trim()} (${campusArea})`,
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
        throw new Error("The complaint could not be confirmed in the database.");
      }

      // Use the database timestamp for the receipt
      const submittedDate = new Date(insertedComplaint.created_at);

      const formattedTimestamp = submittedDate.toLocaleString("en-GB", {
        dateStyle: "medium",
        timeStyle: "short",
      });

      // Show receipt only after successful database insertion
      setReceipt({
        complaintId: insertedComplaint.complaint_code,
        submittedAt: formattedTimestamp,
        category,
        title: title.trim(),
        campusArea,
        building: building.trim(),
        exactLocation: exactLocation.trim(),
        photoName: uploadedPhotoPath ? photoFile?.name : undefined,
      });

    } catch (error) {
      // Best-effort cleanup if photo uploaded but complaint insertion failed
      if (uploadedPhotoPath) {
        await supabase.storage
          .from("complaint-evidence")
          .remove([uploadedPhotoPath]);
      }

      setErrorMsg(
        error instanceof Error
          ? error.message
          : "Failed to submit complaint. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Reset the form
  const handleReset = () => {
    setCategory("");
    setTitle("");
    setDescription("");
    setCampusArea("");
    setBuilding("");
    setExactLocation("");
    clearPhoto();
    setErrorMsg(null);
    setReceipt(null);
  };

  const buildingOptions = campusArea
    ? BUILDINGS_BY_AREA[campusArea]
    : [];

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <p className="text-sm font-semibold text-neutral-600">
          Verifying your account...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-neutral-950">
      {/* Header */}
      <header className="border-b border-neutral-800 bg-neutral-950 text-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#DC143C] text-sm font-extrabold text-white">
              CF
            </div>

            <div>
              <span className="text-lg font-extrabold tracking-tight">
                Campus<span className="text-[#DC143C]">Fix</span>
              </span>
              <p className="text-[11px] text-neutral-400">
                Submit Campus Issue • {userName}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => router.push("/student")}
            className="cursor-pointer rounded-lg border border-neutral-700 bg-neutral-900 px-3.5 py-1.5 text-xs font-bold text-white transition hover:border-[#DC143C] hover:text-[#DC143C]"
          >
            Back to Student Home
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="mb-6">
          <span className="text-xs font-bold uppercase tracking-widest text-[#DC143C]">
            FR-02 & FR-03 • Issue Reporting
          </span>

          <h1 className="mt-1 text-2xl font-extrabold text-neutral-950 sm:text-3xl">
            Submit Campus Issue
          </h1>

          <p className="mt-1 text-sm text-neutral-600">
            Provide issue details, exact campus location, and optional photo evidence.
          </p>
        </div>

        {/* Success receipt */}
        {receipt && (
          <div className="mb-6 rounded-2xl border-2 border-[#DC143C] bg-neutral-950 p-6 text-white shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800 pb-3">
              <span className="text-xs font-extrabold uppercase tracking-widest text-[#DC143C]">
                Complaint Submitted Successfully
              </span>

              <span className="text-xs text-neutral-300">
                {receipt.submittedAt}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <p className="text-[11px] font-bold uppercase text-neutral-400">
                  Complaint ID
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-[#DC143C]">
                  {receipt.complaintId}
                </p>
              </div>

              <div>
                <p className="text-[11px] font-bold uppercase text-neutral-400">
                  Submission Time
                </p>
                <p className="mt-0.5 text-sm font-bold text-white">
                  {receipt.submittedAt}
                </p>
              </div>

              <div>
                <p className="text-[11px] font-bold uppercase text-neutral-400">
                  Category
                </p>
                <p className="mt-0.5 text-sm font-bold text-white">
                  {receipt.category}
                </p>
              </div>

              <div>
                <p className="text-[11px] font-bold uppercase text-neutral-400">
                  Location
                </p>
                <p className="mt-0.5 text-sm font-bold text-white">
                  {receipt.campusArea} • {receipt.building} •{" "}
                  {receipt.exactLocation}
                </p>
              </div>
            </div>

            <p className="mt-3 text-xs text-neutral-300">
              <span className="font-bold text-white">Title:</span>{" "}
              {receipt.title}
              {receipt.photoName
                ? ` • Evidence: ${receipt.photoName}`
                : ""}
            </p>

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => router.push("/student")}
                className="cursor-pointer rounded-lg bg-[#DC143C] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#B01030]"
              >
                View My Complaints
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="cursor-pointer rounded-lg border border-white bg-transparent px-4 py-2 text-xs font-bold text-white transition hover:bg-white hover:text-neutral-950"
              >
                Submit Another Issue
              </button>
            </div>
          </div>
        )}

        {/* Error alert */}
        {errorMsg && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-[#DC143C] bg-[#DC143C]/10 px-4 py-3 text-xs font-bold text-[#DC143C]"
          >
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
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
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-neutral-950 outline-none focus:border-[#DC143C]"
                >
                  <option value="">Select a category</option>
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>

                <p className="mt-1.5 text-[11px] font-medium text-neutral-500">
                  Food & Canteen · Wi-Fi · Security · Classroom & Lab ·
                  Sanitation · Hall Facilities · Other
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-neutral-800">
                  Complaint Title *
                </label>

                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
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
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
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
                  value={campusArea}
                  onChange={(e) => {
                    const nextArea = e.target.value as
                      | (typeof CAMPUS_AREAS)[number]
                      | "";

                    setCampusArea(nextArea);
                    setBuilding("");
                  }}
                  className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-neutral-950 outline-none focus:border-[#DC143C]"
                >
                  <option value="">Select campus area</option>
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
                  value={building}
                  onChange={(e) => setBuilding(e.target.value)}
                  disabled={!campusArea}
                  className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-neutral-950 outline-none focus:border-[#DC143C] disabled:opacity-50"
                >
                  <option value="">Select building or department</option>

                  {buildingOptions.map((b) => (
                    <option key={b} value={b}>
                      {b}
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
                  value={exactLocation}
                  onChange={(e) => setExactLocation(e.target.value)}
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
                handleFileSelect(e.dataTransfer.files?.[0]);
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
                {photoFile
                  ? `Selected: ${photoFile.name} (${(
                      photoFile.size / 1024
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
                    handleFileSelect(e.target.files?.[0])
                  }
                  className="hidden"
                />
              </label>

              {photoPreview && (
                <div className="mt-4 flex flex-col items-center gap-2">
                  <img
                    src={photoPreview}
                    alt="Selected evidence preview"
                    className="max-h-44 rounded-lg border border-neutral-300 object-contain"
                  />

                  <button
                    type="button"
                    onClick={clearPhoto}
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
              Please ensure that the information and location are correct.
              Your complaint ID and submission time will be generated
              automatically after successful submission.
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-neutral-200 pt-5">
              <button
                type="button"
                onClick={() => router.push("/student")}
                disabled={submitting}
                className="cursor-pointer rounded-lg border border-neutral-950 bg-white px-5 py-2.5 text-sm font-bold text-neutral-950 transition hover:bg-neutral-100 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={submitting || !authReady || !userId}
                className="cursor-pointer rounded-lg bg-[#DC143C] px-6 py-2.5 text-sm font-bold text-white transition hover:bg-[#B01030] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? "Submitting..." : "Submit Complaint"}
              </button>
            </div>
          </section>
        </form>
      </main>
    </div>
  );
}
