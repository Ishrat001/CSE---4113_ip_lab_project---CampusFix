"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";

type FeedbackRow = {
  id: string;
  complaint_id: string;
  rating: number;
  comment: string;
  created_at: string;
};

export default function AdminReviewsPage() {
  const router = useRouter();
  const [reviews, setReviews] = useState<FeedbackRow[]>([]);

  useEffect(() => {
    const loadReviews = async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session?.user) {
        router.push("/");
        return;
      }

      const { data: fbData } = await supabase
        .from("complaint_feedback")
        .select("id, complaint_id, rating, comment, created_at")
        .order("created_at", { ascending: false });

      if (fbData) {
        setReviews(fbData as FeedbackRow[]);
      }
    };

    loadReviews();
  }, [router]);

  const avgRating =
    reviews.length > 0
      ? (
          reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
        ).toFixed(1)
      : "0.0";

  return (
    <div className="min-h-screen bg-white text-neutral-950">
      <header className="border-b border-neutral-800 bg-neutral-950 text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#DC143C] text-sm font-extrabold text-white">
              CF
            </span>
            <div>
              <h1 className="text-lg font-extrabold">Feedback & Reviews</h1>
              <p className="text-[11px] text-neutral-400">
                FR-07 • Average Rating: {avgRating} / 5.0 ★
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

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-4">
        <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-5">
          <p className="text-xs font-bold uppercase text-neutral-500">
            Overall Resolution Rating
          </p>
          <p className="mt-1 text-3xl font-extrabold text-[#DC143C]">
            {avgRating} ★{" "}
            <span className="text-sm font-bold text-neutral-700">
              ({reviews.length} reviews)
            </span>
          </p>
        </div>

        {reviews.length === 0 ? (
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-6 text-sm text-neutral-600">
            No student feedback submitted yet.
          </div>
        ) : (
          reviews.map((rev) => (
            <div
              key={rev.id}
              className="rounded-xl border border-neutral-200 bg-white p-5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#DC143C]">
                  {rev.rating} / 5 ★ • Complaint ID: {rev.complaint_id}
                </span>
                <span className="text-xs text-neutral-500">
                  {new Date(rev.created_at).toLocaleString("en-GB")}
                </span>
              </div>
              <p className="mt-2 text-sm font-bold text-neutral-950">
                “{rev.comment}”
              </p>
            </div>
          ))
        )}
      </main>
    </div>
  );
}