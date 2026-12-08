"use client";

import React, { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

export type ComplaintRecord = {
  id: string;
  complaint_code?: string;
  title: string;
  description?: string;
  category: string;
  location: string;
  priority: "Low" | "Medium" | "High" | "Critical";
  department: string;
  status: "Pending" | "In Progress" | "Resolved";
  photo_url?: string | null;
  created_at?: string;
};

export type ComplaintUpdateLog = {
  id: string;
  complaint_id: string;
  status: string;
  admin_note: string;
  created_at: string;
};

export type NotificationRecord = {
  id: string;
  complaint_id?: string | null;
  complaint_code?: string | null;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
};

export type FeedbackRecord = {
  id: string;
  complaint_id: string;
  rating: number;
  comment: string;
  created_at: string;
};

type Props = {
  section: "complaints" | "notifications" | "feedback";
  userId: string | null;
  complaints: ComplaintRecord[];
  onUnreadChange?: (count: number) => void;
};

export default function StudentWorkspaceSections({
  section,
  userId,
  complaints,
  onUnreadChange,
}: Props) {
  // FR-08 Search & Filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "All" | "Pending" | "In Progress" | "Resolved"
  >("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [selectedComplaintId, setSelectedComplaintId] = useState<string | null>(
    null
  );

  // FR-04 History & FR-06 Notifications & FR-07 Feedback states
  const [updates, setUpdates] = useState<ComplaintUpdateLog[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [feedbacks, setFeedbacks] = useState<FeedbackRecord[]>([]);

  // FR-07 Feedback form states
  const resolvedComplaints = complaints.filter((c) => c.status === "Resolved");
  const [targetComplaintId, setTargetComplaintId] = useState("");
  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState("");
  const [savingFeedback, setSavingFeedback] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const loadWorkspaceData = useCallback(async () => {
    if (!userId) return;

    const complaintIds = complaints.map((c) => c.id);

    if (complaintIds.length > 0) {
      const { data: updateRows } = await supabase
        .from("complaint_updates")
        .select("id, complaint_id, status, admin_note, created_at")
        .in("complaint_id", complaintIds)
        .order("created_at", { ascending: false });

      if (updateRows) {
        setUpdates(updateRows as ComplaintUpdateLog[]);
      }
    }

    const { data: notifRows } = await supabase
      .from("notifications")
      .select("id, complaint_id, complaint_code, title, message, is_read, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (notifRows && notifRows.length > 0) {
      const typedNotifs = notifRows as NotificationRecord[];
      setNotifications(typedNotifs);
      onUnreadChange?.(typedNotifs.filter((n) => !n.is_read).length);
    } else {
      // Fallback derived notifications from current complaints if DB table is empty
      const fallbackNotifs: NotificationRecord[] = complaints.map((c, idx) => ({
        id: `local-notif-${c.id}-${idx}`,
        complaint_id: c.id,
        complaint_code: c.complaint_code || c.id,
        title: `Status: ${c.status}`,
        message: `${c.title} (${c.location}) is currently ${c.status} under ${c.department}.`,
        is_read: c.status === "Resolved",
        created_at: c.created_at || new Date().toISOString(),
      }));
      setNotifications(fallbackNotifs);
      onUnreadChange?.(fallbackNotifs.filter((n) => !n.is_read).length);
    }

    const { data: fbRows } = await supabase
      .from("complaint_feedback")
      .select("id, complaint_id, rating, comment, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (fbRows) {
      setFeedbacks(fbRows as FeedbackRecord[]);
    }
  }, [userId, complaints, onUnreadChange]);

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  useEffect(() => {
    if (resolvedComplaints.length > 0 && !targetComplaintId) {
      setTargetComplaintId(resolvedComplaints[0].id);
    }
  }, [resolvedComplaints, targetComplaintId]);

  const categories = Array.from(
    new Set(["All", ...complaints.map((c) => c.category)])
  );

  const filteredComplaints = complaints.filter((item) => {
    const matchesStatus =
      statusFilter === "All" || item.status === statusFilter;
    const matchesCategory =
      categoryFilter === "All" || item.category === categoryFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (item.complaint_code || item.id).toLowerCase().includes(q) ||
      item.title.toLowerCase().includes(q) ||
      item.location.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q);

    return matchesStatus && matchesCategory && matchesSearch;
  });

  const handleMarkAsRead = async (notif: NotificationRecord) => {
    setNotifications((prev) => {
      const next = prev.map((n) =>
        n.id === notif.id ? { ...n, is_read: true } : n
      );
      onUnreadChange?.(next.filter((x) => !x.is_read).length);
      return next;
    });

    if (userId && !notif.id.startsWith("local-notif-")) {
      await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("id", notif.id)
        .eq("user_id", userId);
    }
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    onUnreadChange?.(0);

    if (userId) {
      await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("user_id", userId)
        .eq("is_read", false);
    }
  };

  const alreadyRated = feedbacks.some(
    (f) => f.complaint_id === targetComplaintId
  );

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusBanner(null);
    setErrorBanner(null);

    if (!targetComplaintId) {
      setErrorBanner("Select a resolved complaint to submit feedback.");
      return;
    }

    if (alreadyRated) {
      setErrorBanner(
        "Feedback has already been submitted for this complaint."
      );
      return;
    }

    if (!comment.trim()) {
      setErrorBanner("Please write a short feedback comment.");
      return;
    }

    setSavingFeedback(true);
    try {
      if (userId) {
        const { data, error } = await supabase
          .from("complaint_feedback")
          .insert({
            complaint_id: targetComplaintId,
            user_id: userId,
            rating,
            comment: comment.trim(),
          })
          .select()
          .single();

        if (error) {
          setErrorBanner(
            error.code === "23505"
              ? "Duplicate feedback is not allowed for the same complaint."
              : `Could not save feedback: ${error.message}`
          );
          return;
        }

        if (data) {
          setFeedbacks((prev) => [data as FeedbackRecord, ...prev]);
        }
      } else {
        setFeedbacks((prev) => [
          {
            id: `local-fb-${Date.now()}`,
            complaint_id: targetComplaintId,
            rating,
            comment: comment.trim(),
            created_at: new Date().toISOString(),
          },
          ...prev,
        ]);
      }

      setComment("");
      setRating(5);
      setStatusBanner("Thank you! Your rating and feedback have been saved.");
    } finally {
      setSavingFeedback(false);
    }
  };

  // ==================== 1. MY COMPLAINTS (FR-04 & FR-08) ====================
  if (section === "complaints") {
    return (
      <section className="mt-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-neutral-950">
              My Complaints & History
            </h2>
            <p className="text-xs text-neutral-600">
              Search, filter by category or status, and inspect update logs.
            </p>
          </div>
          <span className="rounded-lg bg-neutral-950 px-3 py-1.5 text-xs font-bold text-white">
            {filteredComplaints.length} Shown
          </span>
        </div>

        {/* Search & Filter Bar (FR-08) */}
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4 sm:grid-cols-3">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by ID, title, or location..."
            className="rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-xs font-medium text-neutral-950 outline-none focus:border-[#DC143C]"
          />

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-xs font-bold text-neutral-950 outline-none focus:border-[#DC143C]"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === "All" ? "All Categories" : cat}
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
            className="rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-xs font-bold text-neutral-950 outline-none focus:border-[#DC143C]"
          >
            <option value="All">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
          </select>
        </div>

        {/* Complaint Cards */}
        <div className="space-y-4">
          {filteredComplaints.length === 0 ? (
            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-6 text-center text-sm text-neutral-600">
              No matching complaints found.
            </div>
          ) : (
            filteredComplaints.map((item) => {
              const displayId = item.complaint_code || item.id;
              const isExpanded = selectedComplaintId === item.id;
              const itemLogs = updates.filter((u) => u.complaint_id === item.id);

              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-neutral-200 bg-white p-5 shadow-2xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold text-[#DC143C]">
                          {displayId}
                        </span>
                        <span className="text-xs font-semibold text-neutral-500">
                          • {item.category} • {item.location}
                        </span>
                      </div>
                      <h3 className="mt-1 text-base font-extrabold text-neutral-950">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-xs text-neutral-600">
                        Department: {item.department} • Priority: {item.priority}
                        {item.created_at
                          ? ` • Submitted: ${new Date(
                              item.created_at
                            ).toLocaleDateString("en-GB")}`
                          : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5">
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

                      <button
                        type="button"
                        onClick={() =>
                          setSelectedComplaintId(isExpanded ? null : item.id)
                        }
                        className="cursor-pointer rounded-lg border border-neutral-950 bg-white px-3 py-1 text-xs font-bold text-neutral-950 transition hover:bg-neutral-950 hover:text-white"
                      >
                        {isExpanded ? "Hide Details" : "Details & Log"}
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-4 space-y-3 border-t border-neutral-200 pt-4 text-xs">
                      <p className="text-neutral-700">
                        <span className="font-bold text-neutral-950">
                          Description:{" "}
                        </span>
                        {item.description ||
                          "No additional description recorded."}
                      </p>

                      {item.photo_url && (
                        <div>
                          <p className="mb-1.5 font-bold text-neutral-950">
                            Attached Evidence:
                          </p>
                          <img
                            src={item.photo_url}
                            alt={`Evidence for ${displayId}`}
                            className="max-h-48 rounded-lg border border-neutral-300 object-contain"
                          />
                        </div>
                      )}

                      <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
                        <p className="font-bold uppercase text-neutral-800">
                          Status & Admin Update History
                        </p>
                        {itemLogs.length > 0 ? (
                          <ul className="mt-2 space-y-1.5">
                            {itemLogs.map((log) => (
                              <li key={log.id} className="text-neutral-700">
                                <span className="font-bold text-[#DC143C]">
                                  [{log.status}]
                                </span>{" "}
                                {log.admin_note} —{" "}
                                <span className="text-neutral-500">
                                  {new Date(log.created_at).toLocaleString(
                                    "en-GB"
                                  )}
                                </span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-1 text-neutral-600">
                            Current status: <strong>{item.status}</strong>{" "}
                            (Assigned to {item.department}).
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>
    );
  }

  // ==================== 2. NOTIFICATIONS (FR-06) ====================
  if (section === "notifications") {
    const unreadTotal = notifications.filter((n) => !n.is_read).length;

    return (
      <section className="mt-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-neutral-950">
              Status & Progress Notifications
            </h2>
            <p className="text-xs text-neutral-600">
              Updates when complaint status changes or administrators post progress notes.
            </p>
          </div>

          {unreadTotal > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="cursor-pointer rounded-lg bg-[#DC143C] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#B01030]"
            >
              Mark All as Read ({unreadTotal})
            </button>
          )}
        </div>

        <div className="space-y-3">
          {notifications.length === 0 ? (
            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-6 text-center text-sm text-neutral-600">
              No notifications yet.
            </div>
          ) : (
            notifications.map((notif) => (
              <div
                key={notif.id}
                className={`flex flex-wrap items-start justify-between gap-4 rounded-xl border p-4 ${
                  notif.is_read
                    ? "border-neutral-200 bg-white"
                    : "border-[#DC143C] bg-neutral-50"
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    {!notif.is_read && (
                      <span className="rounded bg-[#DC143C] px-2 py-0.5 text-[10px] font-extrabold uppercase text-white">
                        New
                      </span>
                    )}
                    <span className="text-xs font-extrabold text-neutral-950">
                      {notif.title}
                    </span>
                    {notif.complaint_code && (
                      <span className="text-xs font-bold text-[#DC143C]">
                        • {notif.complaint_code}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm font-medium text-neutral-800">
                    {notif.message}
                  </p>
                  <p className="mt-1 text-[11px] text-neutral-500">
                    {new Date(notif.created_at).toLocaleString("en-GB")}
                  </p>
                </div>

                {!notif.is_read && (
                  <button
                    type="button"
                    onClick={() => handleMarkAsRead(notif)}
                    className="cursor-pointer rounded-lg border border-neutral-950 bg-white px-3 py-1.5 text-xs font-bold text-neutral-950 transition hover:bg-neutral-950 hover:text-white"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    );
  }

  // ==================== 3. FEEDBACK & RATINGS (FR-07) ====================
  return (
    <section className="mt-6 space-y-6">
      <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-6">
        <h2 className="text-lg font-extrabold text-neutral-950">
          Feedback & Ratings
        </h2>
        <p className="mt-1 text-xs text-neutral-600">
          Rate resolved complaints (1 to 5 stars). Each resolved complaint can be rated once.
        </p>

        {statusBanner && (
          <div className="mt-4 rounded-xl border border-neutral-950 bg-neutral-950 px-4 py-3 text-xs font-bold text-white">
            {statusBanner}
          </div>
        )}

        {errorBanner && (
          <div className="mt-4 rounded-xl border border-[#DC143C] bg-[#DC143C]/10 px-4 py-3 text-xs font-bold text-[#DC143C]">
            {errorBanner}
          </div>
        )}

        {resolvedComplaints.length === 0 ? (
          <div className="mt-4 rounded-xl border border-neutral-200 bg-white p-4 text-xs font-semibold text-neutral-700">
            You do not have any <strong>Resolved</strong> complaints yet. Feedback unlocks once a complaint is marked Resolved.
          </div>
        ) : (
          <form onSubmit={handleFeedbackSubmit} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase text-neutral-700">
                Select Resolved Complaint
              </label>
              <select
                value={targetComplaintId}
                onChange={(e) => {
                  setTargetComplaintId(e.target.value);
                  setErrorBanner(null);
                }}
                className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-sm font-medium text-neutral-950 outline-none focus:border-[#DC143C]"
              >
                {resolvedComplaints.map((rc) => {
                  const rated = feedbacks.some((f) => f.complaint_id === rc.id);
                  return (
                    <option key={rc.id} value={rc.id}>
                      {rc.complaint_code || rc.id} — {rc.title}{" "}
                      {rated ? "(Already Rated)" : ""}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-neutral-700">
                Star Rating (1 to 5)
              </label>
              <div className="mt-2 flex gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    disabled={alreadyRated}
                    onClick={() => setRating(star)}
                    className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                      rating === star
                        ? "bg-[#DC143C] text-white"
                        : "border border-neutral-300 bg-white text-neutral-950 hover:border-neutral-950"
                    }`}
                  >
                    {star} ★
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-neutral-700">
                Feedback Comment
              </label>
              <textarea
                rows={3}
                disabled={alreadyRated}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="How satisfied are you with the resolution?"
                className="mt-1.5 w-full rounded-xl border border-neutral-300 bg-white p-3.5 text-sm text-neutral-950 outline-none focus:border-[#DC143C] disabled:opacity-60"
              />
            </div>

            <button
              type="submit"
              disabled={savingFeedback || alreadyRated}
              className="cursor-pointer rounded-lg bg-[#DC143C] px-6 py-2.5 text-xs font-bold text-white transition hover:bg-[#B01030] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {alreadyRated
                ? "Already Submitted"
                : savingFeedback
                ? "Submitting..."
                : "Submit Feedback"}
            </button>
          </form>
        )}
      </div>

      {/* Previously Submitted Feedbacks */}
      {feedbacks.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-950">
            Submitted Feedbacks
          </h3>
          {feedbacks.map((fb) => {
            const matched = complaints.find((c) => c.id === fb.complaint_id);
            return (
              <div
                key={fb.id}
                className="rounded-xl border border-neutral-200 bg-white p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#DC143C]">
                    {fb.rating} / 5 ★ •{" "}
                    {matched?.complaint_code || matched?.id || fb.complaint_id}
                  </span>
                  <span className="text-[11px] text-neutral-500">
                    {new Date(fb.created_at).toLocaleDateString("en-GB")}
                  </span>
                </div>
                <p className="mt-1 text-sm font-bold text-neutral-950">
                  {matched?.title || "Complaint Resolution"}
                </p>
                <p className="mt-0.5 text-xs text-neutral-700">{fb.comment}</p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}