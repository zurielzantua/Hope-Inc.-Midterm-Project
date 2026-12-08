"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Notice } from "@/app/ui";
import { googleAuthMessages, isGoogleAuthEnabled, readGoogleAuthNotice, type GoogleAuthNotice } from "@/lib/auth/google-oauth";

const googleAuthEnabled = isGoogleAuthEnabled(process.env.NEXT_PUBLIC_HOPE_GOOGLE_AUTH_ENABLED);

function ContinueWithGoogle({ disabled = false }: { disabled?: boolean }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3 text-meta text-muted" aria-hidden="true">
        <span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" />
      </div>
      {/* A same-site form POST starts the PKCE redirect; see app/api/auth/google/route.ts. */}
      <form method="post" action="/api/auth/google">
        <button
          type="submit"
          disabled={disabled || !googleAuthEnabled}
          aria-describedby={googleAuthEnabled ? undefined : "google-auth-unavailable"}
          className="button-secondary w-full"
        >
          <span className="mr-2 font-bold" aria-hidden="true">G</span>
          Continue with Google
        </button>
      </form>
      {!googleAuthEnabled && (
        <p id="google-auth-unavailable" className="text-center text-meta text-muted">
          Google sign-in is not configured for this system.
        </p>
      )}
    </div>
  );
}

const modules = [
  {
    name: "Customers",
    description: "Maintain customer records and contact information.",
  },
  {
    name: "Products",
    description: "Maintain the product catalogue and review price history.",
  },
  {
    name: "Human Resources",
    description: "Maintain employee, job and department records.",
  },
  {
    name: "Sales",
    description: "Record sales and payments and review customer balances.",
  },
  {
    name: "Reports",
    description: "Review and print sales, product and employee reports.",
  },
  {
    name: "User Management",
    description: "Manage accounts and assign module access and action rights.",
  },
];

type AuthView = "login" | "register";
type RegistrationStatus = "idle" | "invalid" | "submitting" | "success" | "duplicate" | "rate-limited" | "unavailable" | "error";
type RegistrationFields = "firstName" | "lastName" | "email";
type RegistrationPayload = Record<RegistrationFields, string>;
type RegistrationFieldErrors = Partial<Record<RegistrationFields, string>>;

const registrationMessages: Record<Exclude<RegistrationStatus, "idle">, string> = {
  invalid: "Enter your first name, last name, and a valid email.",
  submitting: "Submitting registration…",
  success: "Registration submitted. An admin must approve your account before you can sign in.",
  duplicate: "Registration could not be completed for these details.",
  "rate-limited": "Too many registration attempts. Please try again later.",
  unavailable: "Registration is temporarily unavailable. Please try again later.",
  error: "Registration could not be completed. Please contact an administrator.",
};

type RegistrationFormProps = {
  status?: RegistrationStatus;
  fieldErrors?: RegistrationFieldErrors;
  onRegister?: (payload: RegistrationPayload) => void | Promise<void>;
  onEdit?: () => void;
  onSignIn?: () => void;
};

function RegistrationForm({
  status = "idle",
  fieldErrors = {},
  onRegister,
  onEdit,
  onSignIn,
}: RegistrationFormProps) {
  const isSubmitting = status === "submitting";
  const isSuccess = status === "success";
  const isError = ["invalid", "duplicate", "rate-limited", "unavailable", "error"].includes(status);
  const feedbackClass = isSuccess
    ? "border-success/30 bg-success-tint text-ink"
    : isError
      ? "border-danger/30 bg-danger-tint text-ink"
      : "border-primary/30 bg-primary-tint text-ink";

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!onRegister || isSubmitting || isSuccess) return;

    const formData = new FormData(event.currentTarget);
    onRegister({
      firstName: String(formData.get("firstName") ?? ""),
      lastName: String(formData.get("lastName") ?? ""),
      email: String(formData.get("email") ?? ""),
    });
  }

  function renderFieldError(field: RegistrationFields) {
    const message = fieldErrors[field];
    return message ? (
      <p id={`register-${field}-error`} className="mt-1.5 text-xs text-error" role="alert">
        {message}
      </p>
    ) : null;
  }

  return (
    <div>
      <h2 className="text-section text-ink">Create your account</h2>
      <p className="mt-1 text-sm text-muted">New accounts start as User and need admin approval.</p>

      {status !== "idle" && (
        <div
          className={`mt-4 rounded-sm border px-3 py-2.5 text-sm leading-5 ${feedbackClass}`}
          role={isError ? "alert" : "status"}
          aria-live={isError ? "assertive" : "polite"}
        >
          {registrationMessages[status]}
        </div>
      )}

      {!isSuccess && (
        <form className="mt-4 space-y-4" onSubmit={handleSubmit} aria-busy={isSubmitting}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="field-label" htmlFor="register-first-name">First Name</label>
              <input
                className="form-input"
                id="register-first-name"
                name="firstName"
                type="text"
                autoComplete="given-name"
                maxLength={100}
                required
                disabled={isSubmitting}
                onChange={onEdit}
                aria-invalid={Boolean(fieldErrors.firstName)}
                aria-describedby={fieldErrors.firstName ? "register-firstName-error" : undefined}
              />
              {renderFieldError("firstName")}
            </div>
            <div>
              <label className="field-label" htmlFor="register-last-name">Last Name</label>
              <input
                className="form-input"
                id="register-last-name"
                name="lastName"
                type="text"
                autoComplete="family-name"
                maxLength={100}
                required
                disabled={isSubmitting}
                onChange={onEdit}
                aria-invalid={Boolean(fieldErrors.lastName)}
                aria-describedby={fieldErrors.lastName ? "register-lastName-error" : undefined}
              />
              {renderFieldError("lastName")}
            </div>
          </div>

          <div>
            <label className="field-label" htmlFor="register-email">Email Address</label>
            <input
              className="form-input"
              id="register-email"
              name="email"
              type="email"
              autoComplete="email"
              maxLength={320}
              required
              disabled={isSubmitting}
              onChange={onEdit}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? "register-email-error" : undefined}
            />
            {renderFieldError("email")}
          </div>

          <button className="button-primary w-full" type="submit" disabled={isSubmitting}>
            {isSubmitting && (
              <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white motion-reduce:animate-none" aria-hidden="true" />
            )}
            {isSubmitting ? "Registering…" : "Register"}
          </button>
        </form>
      )}

      {!isSuccess && (
        <div className="mt-4">
          <ContinueWithGoogle disabled={isSubmitting} />
        </div>
      )}

      <p className="mt-4 text-center text-sm text-muted">
        Already have an account?{" "}
        <a
          className="button-link"
          href="#access-panel"
          onClick={onSignIn}
        >
          Sign In
        </a>
      </p>
    </div>
  );
}

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<AuthView>("login");
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [registrationStatus, setRegistrationStatus] = useState<RegistrationStatus>("idle");
  const [registrationFieldErrors, setRegistrationFieldErrors] = useState<RegistrationFieldErrors>({});
  const [googleNotice, setGoogleNotice] = useState<GoogleAuthNotice | null>(null);

  useEffect(() => {
    // Read the result of a "Continue with Google" round trip, then drop it from the address bar.
    const params = new URLSearchParams(window.location.search);
    const noticeFromUrl = readGoogleAuthNotice(params.get("auth"));
    if (!noticeFromUrl) return;
    setGoogleNotice(noticeFromUrl);
    if (noticeFromUrl === "google-registered") setActiveTab("register");
    params.delete("auth");
    const query = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`);
  }, []);

  async function handleRegister(payload: RegistrationPayload) {
    setRegistrationStatus("submitting");
    setRegistrationFieldErrors({});

    try {
      const response = await fetch("/api/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (response.status === 201) {
        const result: unknown = await response.json().catch(() => null);
        if (result && typeof result === "object" && "status" in result && result.status === "pending") {
          setRegistrationStatus("success");
        } else {
          setRegistrationStatus("error");
        }
        return;
      }

      switch (response.status) {
        case 400:
          setRegistrationStatus("invalid");
          return;
        case 409:
          setRegistrationStatus("duplicate");
          return;
        case 429:
          setRegistrationStatus("rate-limited");
          return;
        case 503:
          setRegistrationStatus("unavailable");
          return;
        default:
          setRegistrationStatus("error");
      }
    } catch {
      setRegistrationStatus("unavailable");
    }
  }

  function resetRegistrationFeedback() {
    setRegistrationStatus("idle");
    setRegistrationFieldErrors({});
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loginBusy) return;
    const values = new FormData(event.currentTarget);
    setLoginBusy(true);
    setLoginError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: String(values.get("email") ?? ""), password: String(values.get("password") ?? "") }),
      });
      if (response.ok) { window.location.assign("/erp"); return; }
      const messages: Record<number, string> = {
        400: "Enter your email and password.",
        401: "Email or password is incorrect, or the account is not ready to sign in.",
        503: "Sign-in is temporarily unavailable. Please try again later.",
      };
      if (response.status === 403) {
        const body: unknown = await response.json().catch(() => null);
        const allowed = ["Your account is awaiting approval.", "Your account is blocked. Contact an administrator.", "Your account cannot access the ERP.", "First-password setup is required. Contact an administrator."];
        const message = body && typeof body === "object" && "error" in body && typeof body.error === "string" ? body.error : "";
        setLoginError(allowed.includes(message) ? message : "Your account cannot access the ERP.");
      } else setLoginError(messages[response.status] ?? messages[503]);
    } catch {
      setLoginError("Sign-in is temporarily unavailable. Please try again later.");
    } finally { setLoginBusy(false); }
  }

  // Landing calls to action open the Sign In / Register panel, as the prototype's buttons do.
  function openAuthPanel(view: AuthView) {
    setActiveTab(view);
    if (view === "register") resetRegistrationFeedback();
  }

  const tabs: { id: AuthView; label: string }[] = [
    { id: "login", label: "Login" },
    { id: "register", label: "Register" },
  ];

  return (
    <main className="min-h-screen bg-cloud text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <p className="font-semibold text-ink">HOPE ERP</p>
          <nav aria-label="Public navigation" className="flex flex-wrap gap-1">
            <a href="#modules" className="button-link">Modules</a>
            <a href="#security" className="button-link">Access</a>
            <a href="#contact" className="button-link">Support</a>
          </nav>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl items-start gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[1fr_26rem] lg:gap-12 lg:py-12">
        <div className="space-y-2 lg:py-5">
          <h1 className="text-2xl font-semibold leading-tight sm:text-3xl">Hope, Inc. operations workspace</h1>
          <p className="max-w-prose text-sm leading-6 text-muted">Access customer and product records, employee information, sales transactions and reports from one workspace.</p>
          <div className="hidden flex-wrap gap-2 pt-3 lg:flex">
            <a href="#access-panel" onClick={() => openAuthPanel("login")} className="button-primary">Sign In</a>
            <a href="#access-panel" onClick={() => openAuthPanel("register")} className="button-secondary">Register</a>
          </div>
        </div>

        <div id="access-panel" className="rounded-panel border border-line bg-surface p-4 shadow-panel sm:p-6">
                <div role="group" aria-label="Account access" className="grid grid-cols-2 gap-1 rounded-control border border-line bg-subtle p-1">
                  {tabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => openAuthPanel(tab.id)}
                      aria-pressed={activeTab === tab.id}
                      className={activeTab === tab.id ? "button-primary" : "button-tertiary"}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="mt-5 space-y-4">
                  {googleNotice && (
                    <Notice tone={googleAuthMessages[googleNotice].tone === "error" ? "error" : "success"}>
                      {googleAuthMessages[googleNotice].text}
                    </Notice>
                  )}
                  {activeTab === "login" && (
                    <form className="space-y-4" method="post" action="/api/auth/login" onSubmit={handleLogin} aria-busy={loginBusy}>
                      {loginError && <Notice tone="error">{loginError}</Notice>}
                      <div>
                        <label className="field-label" htmlFor="login-email">
                          Email address
                        </label>
                        <input
                          id="login-email"
                          name="email"
                          type="email"
                          autoComplete="email"
                          required
                          disabled={loginBusy}
                          className="form-input"
                        />
                      </div>

                      <div>
                        <label className="field-label" htmlFor="login-password">
                          Password
                        </label>
                        <input
                          id="login-password"
                          name="password"
                          type="password"
                          autoComplete="current-password"
                          required
                          disabled={loginBusy}
                          className="form-input"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-meta text-muted">
                        <span>Need a first password? Contact an administrator.</span>
                        <Link href="/forgot-password" className="button-link">
                          Forgot password?
                        </Link>
                      </div>

                      <button type="submit" disabled={loginBusy} className="button-primary w-full">
                        {loginBusy ? "Signing in…" : "Sign in"}
                      </button>
                    </form>
                  )}
                  {activeTab === "login" && <ContinueWithGoogle disabled={loginBusy} />}

                  {activeTab === "register" && (
                    <RegistrationForm
                      status={registrationStatus}
                      fieldErrors={registrationFieldErrors}
                      onRegister={handleRegister}
                      onEdit={resetRegistrationFeedback}
                      onSignIn={() => {
                        resetRegistrationFeedback();
                        setActiveTab("login");
                      }}
                    />
                  )}

                </div>
        </div>
      </section>

      <section id="modules" className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
        <h2 className="mb-3 text-section">Workspace modules</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((module) => (
            <article key={module.name} className="rounded-panel border border-line bg-surface p-4">
              <h3 className="font-semibold">{module.name}</h3>
              <p className="mt-1 text-sm leading-5 text-muted">{module.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="security" className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
        <h2 className="text-section">Workspace access</h2>
        <p className="mt-1 text-sm text-muted">New accounts require approval. Your role and assigned rights determine the modules and actions available to you.</p>
      </section>

      <footer id="contact" className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-sm text-muted sm:px-6">
          <span className="font-semibold text-ink">Hope, Inc. ERP</span>
          <span>For account help, contact your ERP administrator.</span>
        </div>
      </footer>
    </main>
  );
}
