"use client";

import React, { useState } from "react";
import { supabase } from "@/lib/supabase";

type AuthModalProps = {
  isOpen: boolean;
  initialMode: "signin" | "register";
  onClose: () => void;
  onSuccess?: (userEmail: string) => void;
};

export default function AuthModal({
  isOpen,
  initialMode,
  onClose,
  onSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<"signin" | "register">(initialMode);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"student" | "admin">("student");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  React.useEffect(() => {
    setMode(initialMode);
    setMessage(null);
    setErrorMsg(null);
  }, [initialMode, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    setErrorMsg(null);

    try {
      if (mode === "signin") {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) {
          setErrorMsg(error.message);
        } else {
          setMessage("Signed in successfully!");
          if (data.user?.email && onSuccess) {
            onSuccess(data.user.email);
          }
          setTimeout(() => {
            onClose();
          }, 700);
        }
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
              role: role,
            },
          },
        });

        if (error) {
          setErrorMsg(error.message);
        } else {
          setMessage(
            data.session
              ? "Account created and logged in!"
              : "Registration successful! Check your email to confirm your account."
          );
          if (data.user?.email && onSuccess) {
            onSuccess(data.user.email);
          }
        }
      }
    } catch {
      setErrorMsg("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 text-neutral-950 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-neutral-200 pb-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#DC143C]">
              CampusFix Account
            </span>
            <h3 className="mt-1 text-2xl font-extrabold text-neutral-950">
              {mode === "signin" ? "Sign In" : "Create Account"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg border border-neutral-300 px-2.5 py-1 text-sm font-bold text-neutral-700 transition hover:border-neutral-950 hover:text-neutral-950"
          >
            ✕
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="mt-4 grid grid-cols-2 rounded-lg border border-neutral-300 bg-neutral-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setErrorMsg(null);
              setMessage(null);
            }}
            className={`rounded-md py-2 text-xs font-bold transition ${
              mode === "signin"
                ? "bg-neutral-950 text-white"
                : "text-neutral-700 hover:text-neutral-950"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setErrorMsg(null);
              setMessage(null);
            }}
            className={`rounded-md py-2 text-xs font-bold transition ${
              mode === "register"
                ? "bg-[#DC143C] text-white"
                : "text-neutral-700 hover:text-neutral-950"
            }`}
          >
            Register
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === "register" && (
            <>
              <div>
                <label className="block text-xs font-bold uppercase text-neutral-700">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-neutral-50 px-3.5 py-2.5 text-sm text-neutral-950 outline-none focus:border-[#DC143C] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-neutral-700">
                  Account Role
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as "student" | "admin")}
                  className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-neutral-50 px-3.5 py-2.5 text-sm text-neutral-950 outline-none focus:border-[#DC143C] focus:bg-white"
                >
                  <option value="student">Student</option>
                  <option value="admin">Administrator / Department Staff</option>
                </select>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-bold uppercase text-neutral-700">
              University Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@du.ac.bd"
              className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-neutral-50 px-3.5 py-2.5 text-sm text-neutral-950 outline-none focus:border-[#DC143C] focus:bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-neutral-700">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-neutral-50 px-3.5 py-2.5 text-sm text-neutral-950 outline-none focus:border-[#DC143C] focus:bg-white"
            />
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-[#DC143C] bg-[#DC143C]/10 px-3.5 py-2.5 text-xs font-semibold text-[#DC143C]">
              {errorMsg}
            </div>
          )}

          {message && (
            <div className="rounded-lg border border-neutral-950 bg-neutral-100 px-3.5 py-2.5 text-xs font-semibold text-neutral-950">
              {message}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#DC143C] py-3 text-sm font-bold text-white transition hover:bg-[#B01030] disabled:opacity-60"
          >
            {loading
              ? "Please wait..."
              : mode === "signin"
              ? "Sign In to CampusFix"
              : "Create CampusFix Account"}
          </button>
        </form>
      </div>
    </div>
  );
}