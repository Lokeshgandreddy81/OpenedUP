import React, { useEffect } from "react";
import { LoaderCircle } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useChatAuth } from "../../../app/auth/useChatAuth";
import { callbackError, safeInternalPath } from "../authCallback";

export const AuthCallbackPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading } = useChatAuth();
  const params = new URLSearchParams(location.search);
  const redirectTo = safeInternalPath(params.get("next"));
  const providerError = callbackError(location.search, location.hash);

  useEffect(() => {
    if (loading || providerError) return;
    if (!user) {
      navigate("/sign-in", { replace: true, state: { from: redirectTo }, viewTransition: true });
    } else {
      navigate(redirectTo, { replace: true, viewTransition: true });
    }
  }, [loading, navigate, providerError, redirectTo, user]);

  if (providerError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-white px-6 text-center text-neutral-900">
        <section className="max-w-md">
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
            Sign-in didn’t finish
          </h1>
          <p className="mt-3 text-[13.5px] leading-relaxed text-neutral-500">
            {providerError.replaceAll("+", " ")}
          </p>
          <Link
            className="mt-6 inline-flex font-medium text-neutral-900 hover:underline text-[13px]"
            to="/sign-in"
          >
            Return to sign in
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="animate-view-fade flex min-h-screen items-center justify-center bg-white text-neutral-400">
      <LoaderCircle aria-label="Finishing sign-in" className="animate-spin" size={22} />
    </main>
  );
};

export default AuthCallbackPage;
