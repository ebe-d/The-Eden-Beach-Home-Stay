"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  User,
} from "lucide-react";

export function AdminAccountTab({
  currentUsername,
  onUsernameChanged,
  onFeedback,
}: {
  currentUsername: string;
  onUsernameChanged: (newUsername: string) => void;
  onFeedback: (msg: string, isError?: boolean) => void;
}) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newUsername, setNewUsername] = useState(currentUsername || "owner");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    success: boolean;
    msg: string;
  } | null>(null);

  const passwordsMatch = newPassword === confirmPassword;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (!currentPassword) {
      setFeedback({
        success: false,
        msg: "Current password is required to authorize changes.",
      });
      return;
    }

    if (newPassword && newPassword.length < 12) {
      setFeedback({
        success: false,
        msg: "New password must be at least 12 characters long.",
      });
      return;
    }

    if (newPassword && !confirmPassword) {
      setFeedback({
        success: false,
        msg: "Please confirm your new password.",
      });
      return;
    }

    if (newPassword && newPassword !== confirmPassword) {
      setFeedback({
        success: false,
        msg: "New password and confirmation password do not match.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newUsername: newUsername !== currentUsername ? newUsername : undefined,
          newPassword: newPassword || undefined,
          confirmPassword: confirmPassword || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          success: false,
          msg: data.error || "Failed to update account settings.",
        });
        return;
      }

      setFeedback({
        success: true,
        msg:
          data.message ||
          "Credentials updated successfully. All other sessions have been invalidated.",
      });

      if (data.username) {
        onUsernameChanged(data.username);
      }

      // Clear sensitive inputs
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      onFeedback("Owner security settings updated successfully!");
    } catch {
      setFeedback({
        success: false,
        msg: "Network connection error while updating credentials.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Overview Security Banner */}
      <div className="glass-card rounded-[28px] p-6 sm:p-8 border border-[#C5A059]/30 shadow-xl bg-gradient-to-b from-canva-camel/5 to-transparent">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#070D18] text-[#C5A059] border border-[#C5A059]/40 shadow-md">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#C5A059] block mb-1">
              Private Security Portal
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-eden-ink">
              Owner Account & Security Settings
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-eden-muted leading-relaxed">
              Manage your property owner username and private password. Passwords are encrypted with cryptographic <code className="rounded bg-eden-inset px-1 py-0.5 text-xs text-eden-ink">scrypt</code> hashing and are never stored or exposed in plaintext.
            </p>
          </div>
        </div>

        {/* Security Details Pill Strip */}
        <div className="mt-6 grid gap-3 sm:grid-cols-3 pt-6 border-t border-eden-line/40 text-xs text-eden-ink">
          <div className="rounded-2xl bg-eden-inset p-3.5 border border-eden-line/50">
            <span className="text-[10px] uppercase font-bold text-eden-muted block">
              Active Owner
            </span>
            <span className="font-bold text-sm text-[#C5A059]">{currentUsername}</span>
          </div>
          <div className="rounded-2xl bg-eden-inset p-3.5 border border-eden-line/50">
            <span className="text-[10px] uppercase font-bold text-eden-muted block">
              Password Source
            </span>
            <span className="font-semibold text-xs text-eden-ink">
              AWS Secrets / Env Priority
            </span>
          </div>
          <div className="rounded-2xl bg-eden-inset p-3.5 border border-eden-line/50">
            <span className="text-[10px] uppercase font-bold text-eden-muted block">
              Brute Force Shield
            </span>
            <span className="font-semibold text-xs text-emerald-600 dark:text-emerald-400">
              5 Attempts / 15m Lockout
            </span>
          </div>
        </div>
        <p className="mt-4 text-xs leading-relaxed text-eden-muted">
          When <code className="rounded bg-eden-inset px-1 py-0.5 text-[11px]">ADMIN_PASSWORD</code> or{" "}
          <code className="rounded bg-eden-inset px-1 py-0.5 text-[11px]">ADMIN_PASSWORD_HASH</code> is set in AWS Amplify Secrets / Environment Variables, that secret always takes priority over database passwords.
        </p>
      </div>

      {/* Feedback Toast */}
      {feedback && (
        <div
          role="status"
          className={`flex items-start gap-3 rounded-2xl p-4 text-xs font-semibold shadow-md ${
            feedback.success
              ? "border border-emerald-300 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-200"
              : "border border-rose-300 bg-rose-50 text-rose-950 dark:bg-rose-950/40 dark:text-rose-200"
          }`}
        >
          {feedback.success ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* Account Credentials Form */}
      <form
        onSubmit={handleSubmit}
        className="glass-card rounded-[28px] p-6 sm:p-8 space-y-6 border border-eden-line/60 shadow-lg"
      >
        <div className="space-y-4">
          <h3 className="font-serif text-lg font-bold text-eden-ink flex items-center gap-2">
            <User className="h-4 w-4 text-[#C5A059]" />
            Owner Username
          </h3>

          <div>
            <label
              htmlFor="owner-username"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-eden-soft"
            >
              Username
            </label>
            <input
              id="owner-username"
              type="text"
              required
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="e.g. Tyson"
              className="w-full rounded-2xl border border-eden-line bg-eden-input px-4 py-2.5 text-sm font-semibold text-eden-ink outline-none transition focus:border-[#C5A059] focus:ring-2 focus:ring-[#C5A059]/35"
            />
            <p className="mt-1 text-[11px] text-eden-muted">
              Pre-configured to your requested username &ldquo;Tyson&rdquo;.
            </p>
          </div>
        </div>

        <div className="space-y-4 pt-4 border-t border-eden-line/50">
          <h3 className="font-serif text-lg font-bold text-eden-ink flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#C5A059]" />
            Change Password Privately
          </h3>

          <div className="grid gap-4 sm:grid-cols-2">
            {/* New Password */}
            <div>
              <label
                htmlFor="new-password"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-eden-soft"
              >
                New Password (Min 12 Characters)
              </label>
              <div className="relative">
                <input
                  id="new-password"
                  type={showNewPass ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter your private new password"
                  autoComplete="new-password"
                  className="w-full rounded-2xl border border-eden-line bg-eden-input px-4 py-2.5 pr-10 text-sm text-eden-ink outline-none transition focus:border-[#C5A059] focus:ring-2 focus:ring-[#C5A059]/35"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPass(!showNewPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-eden-muted hover:text-eden-ink p-1"
                  aria-label={showNewPass ? "Hide password" : "Show password"}
                >
                  {showNewPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Confirm New Password */}
            <div>
              <label
                htmlFor="confirm-password"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-eden-soft"
              >
                Confirm New Password
              </label>
              <input
                id="confirm-password"
                type={showNewPass ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your new password"
                autoComplete="new-password"
                className={`w-full rounded-2xl border bg-eden-input px-4 py-2.5 text-sm text-eden-ink outline-none transition ${
                  newPassword && confirmPassword && !passwordsMatch
                    ? "border-rose-400 focus:border-rose-500 focus:ring-rose-300"
                    : "border-eden-line focus:border-[#C5A059] focus:ring-2 focus:ring-[#C5A059]/35"
                }`}
              />
              {newPassword && confirmPassword && !passwordsMatch && (
                <p className="mt-1 text-[11px] text-rose-600 font-semibold">
                  Passwords do not match.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Current Password Authorization Section */}
        <div className="space-y-4 pt-4 border-t border-eden-line/50 bg-eden-inset/40 -mx-6 sm:-mx-8 -mb-6 sm:-mb-8 p-6 sm:p-8 rounded-b-[28px]">
          <div>
            <label
              htmlFor="current-password"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#C5A059]"
            >
              Current Password * (Required for Verification)
            </label>
            <div className="relative max-w-md">
              <input
                id="current-password"
                type={showCurrentPass ? "text" : "password"}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter your current owner password"
                autoComplete="current-password"
                className="w-full rounded-2xl border border-eden-line bg-eden-input px-4 py-2.5 pr-10 text-sm text-eden-ink outline-none transition focus:border-[#C5A059] focus:ring-2 focus:ring-[#C5A059]/35"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPass(!showCurrentPass)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-eden-muted hover:text-eden-ink p-1"
                aria-label={showCurrentPass ? "Hide password" : "Show password"}
              >
                {showCurrentPass ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            <p className="mt-1 text-[11px] text-eden-muted">
              Enter your current owner password to verify authorization before saving changes.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-2">
            <span className="text-[11px] text-eden-muted flex items-center gap-1.5">
              <KeyRound className="h-3.5 w-3.5 text-[#C5A059]" />
              Encrypted directly via Scrypt on submission.
            </span>

            <button
              type="submit"
              disabled={submitting || (newPassword.length > 0 && !passwordsMatch)}
              className="canva-btn-camel py-3 px-6 text-xs flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{submitting ? "Saving Security Changes..." : "Save Account Settings"}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
