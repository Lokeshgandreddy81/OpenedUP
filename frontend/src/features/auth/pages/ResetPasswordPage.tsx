import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { LoaderCircle } from "lucide-react";
import { requestPasswordReset, updatePassword } from "../../../app/integrations/supabaseAuth";

type SubmissionState = "idle" | "submitting" | "success" | "error";

const friendlyError = (error: unknown) => {
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  if (message.includes("not configured")) {
    return "Password recovery is unavailable because account services are not configured.";
  }
  if (message.includes("failed to fetch") || message.includes("network")) {
    return "Connection issue. Check your internet and try again.";
  }
  if (message.includes("same password")) {
    return "Choose a new password you haven’t used before.";
  }
  return "We couldn’t update your password. Check your details and try again.";
};

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const isUpdateMode = searchParams.get("mode") === "update";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submission, setSubmission] = useState<SubmissionState>("idle");
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage("");

    if (isUpdateMode && password !== confirmPassword) {
      setSubmission("error");
      setErrorMessage("Those passwords don’t match.");
      return;
    }
    if (isUpdateMode && password.length < 8) {
      setSubmission("error");
      setErrorMessage("Use at least 8 characters for your new password.");
      return;
    }

    setSubmission("submitting");
    try {
      if (isUpdateMode) {
        await updatePassword(password);
        setSubmission("success");
      } else {
        await requestPasswordReset(email.trim());
        setSubmission("success");
      }
    } catch (error) {
      setSubmission("error");
      setErrorMessage(friendlyError(error));
    }
  };

  return (
    <main className="flex min-h-screen min-h-dvh w-full items-center justify-center bg-white px-4 py-8 text-neutral-900 sm:px-6 sm:py-12">
      <section className="w-full max-w-[440px] rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-8">
        <Link
          to="/sign-in"
          className="mb-8 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-neutral-600 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2"
        >
          <span aria-hidden="true">←</span> Back to sign in
        </Link>

        {submission === "success" ? (
          <div role="status" className="space-y-4">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">
              {isUpdateMode ? "Password updated" : "Check your email"}
            </h1>
            <p className="text-base leading-relaxed text-neutral-600">
              {isUpdateMode
                ? "Your password has been updated. You can now sign in with it."
                : `If an account exists for ${email.trim()}, we’ve sent a password reset link.`}
            </p>
            <button
              type="button"
              onClick={() => navigate("/sign-in", { replace: true })}
              className="mt-2 flex min-h-12 w-full items-center justify-center rounded-xl bg-neutral-950 px-4 text-base font-medium text-white hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2"
            >
              Return to sign in
            </button>
          </div>
        ) : (
          <>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">
              {isUpdateMode ? "Choose a new password" : "Reset your password"}
            </h1>
            <p className="mt-2 text-base leading-relaxed text-neutral-600">
              {isUpdateMode
                ? "Use at least 8 characters. You can sign in with your new password after saving."
                : "Enter the email address for your Sara account and we’ll send you a secure reset link."}
            </p>

            {errorMessage && (
              <p
                role="alert"
                className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-base leading-relaxed text-red-800"
              >
                {errorMessage}
              </p>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              {isUpdateMode ? (
                <>
                  <label className="block text-sm font-medium text-neutral-800">
                    New password
                    <input
                      type="password"
                      name="new-password"
                      autoComplete="new-password"
                      minLength={8}
                      required
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      className="mt-2 min-h-12 w-full rounded-xl border border-neutral-300 px-3.5 text-base text-neutral-950 outline-none transition focus:border-neutral-600 focus:ring-2 focus:ring-neutral-200"
                    />
                  </label>
                  <label className="block text-sm font-medium text-neutral-800">
                    Confirm new password
                    <input
                      type="password"
                      name="confirm-password"
                      autoComplete="new-password"
                      minLength={8}
                      required
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      className="mt-2 min-h-12 w-full rounded-xl border border-neutral-300 px-3.5 text-base text-neutral-950 outline-none transition focus:border-neutral-600 focus:ring-2 focus:ring-neutral-200"
                    />
                  </label>
                </>
              ) : (
                <label className="block text-sm font-medium text-neutral-800">
                  Email address
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    inputMode="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="mt-2 min-h-12 w-full rounded-xl border border-neutral-300 px-3.5 text-base text-neutral-950 outline-none transition focus:border-neutral-600 focus:ring-2 focus:ring-neutral-200"
                  />
                </label>
              )}

              <button
                type="submit"
                disabled={submission === "submitting"}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-neutral-950 px-4 text-base font-medium text-white transition hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
              >
                {submission === "submitting" && (
                  <LoaderCircle aria-hidden="true" size={18} className="animate-spin" />
                )}
                {submission === "submitting"
                  ? "Please wait…"
                  : isUpdateMode
                    ? "Update password"
                    : "Send reset link"}
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  );
};

export default ResetPasswordPage;
