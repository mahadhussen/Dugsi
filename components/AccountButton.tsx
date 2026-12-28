"use client";

import { useState } from "react";
import { useAuth } from "@/lib/supabase/AuthProvider";
import { useT, type T } from "@/lib/i18n";
import Sheet from "./Sheet";

/** The errors the sign-in can give (lib/supabase/AuthProvider), in Swedish. */
function errorText(message: string, t: T): string {
  const sv: Record<string, string> = {
    "Wrong email or password.": "Fel e-post eller lösenord.",
    "That email already has an account — sign in instead.": "Det finns redan ett konto för den e-posten. Logga in i stället.",
    "Password must be at least 6 characters.": "Lösenordet måste ha minst 6 tecken.",
    "That email doesn't look right.": "E-postadressen ser inte rätt ut.",
    "Accounts aren't available right now.": "Konton fungerar inte just nu.",
  };
  return t(sv[message] ?? "Det gick inte. Försök igen.", message);
}

export default function AccountButton({ inline = false }: { inline?: boolean }) {
  const t = useT();
  const { user, loading, configured, signOut } = useAuth();
  const [open, setOpen] = useState(false);

  if (!configured) return null; // accounts not set up — stay invisible

  return (
    <>
      <div className={inline ? "" : "z-20 ml-auto"}>
        {loading ? null : (
          <div className="flex min-h-[72px] flex-wrap items-center justify-between gap-3 border-b border-ink/10 py-3">
            <p className="min-w-0 flex-1 basis-48 break-words text-sm text-ink/70">
              {user ? user.email : t("Logga in så har du dina framsteg på alla dina enheter.", "Sign in to keep your progress on all your devices.")}
            </p>
            {user ? (
              <button onClick={() => void signOut()} className="btn-quiet">
                {t("Logga ut", "Sign out")}
              </button>
            ) : (
              <button onClick={() => setOpen(true)} className="btn-primary">
                {t("Logga in", "Sign in")}
              </button>
            )}
          </div>
        )}
      </div>
      {open && <AuthModal onClose={() => setOpen(false)} />}
    </>
  );
}

const FIELD = "mt-1.5 block h-14 w-full rounded-xl border border-ink/20 bg-surface px-4 text-[19px] text-ink focus:border-emerald-bright";

function AuthModal({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setConfirm(false);
    const res = mode === "in" ? await signIn(email, password) : await signUp(email, password);
    setBusy(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    if (mode === "up" && "needsConfirm" in res && res.needsConfirm) {
      setConfirm(true);
      setMode("in");
      return;
    }
    onClose(); // signed in
  };

  return (
    <Sheet title={mode === "in" ? t("Logga in", "Sign in") : t("Skapa konto", "Create account")} onClose={onClose} tall={false}>
      <div className="min-h-0 overflow-y-auto px-4 py-4">
        <p className="mb-4 text-sm text-ink/70">
          {mode === "in"
            ? t("Logga in så har du dina framsteg på alla dina enheter.", "Sign in to keep your progress on all your devices.")
            : t("Det du har läst och din historik följer med till alla dina enheter.", "Your reading progress and history follow you to any device.")}
        </p>

        <form onSubmit={submit} className="space-y-4">
          <label className="block text-ink">
            {t("E-post", "Email")}
            <input type="email" required autoFocus autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={FIELD} />
          </label>
          <label className="block text-ink">
            {t("Lösenord", "Password")}
            <input
              type="password"
              required
              autoComplete={mode === "in" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={FIELD}
            />
          </label>

          {error && (
            <p role="alert" className="text-sm text-bad">
              {errorText(error, t)}
            </p>
          )}
          {confirm && (
            <p role="status" className="rounded-xl bg-paper-deep px-3 py-2 text-sm text-ink">
              {t("Bekräfta kontot med länken i din e-post. Logga sedan in.", "Check your email to confirm your account, then sign in.")}
            </p>
          )}

          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy ? t("Vänta lite…", "Please wait…") : mode === "in" ? t("Logga in", "Sign in") : t("Skapa konto", "Create account")}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-ink/70">{mode === "in" ? t("Ny i Dugsi?", "New to Dugsi?") : t("Har du redan ett konto?", "Already have an account?")}</p>
        <button
          onClick={() => {
            setMode(mode === "in" ? "up" : "in");
            setError(null);
            setConfirm(false);
          }}
          className="btn-outline mt-2 w-full"
        >
          {mode === "in" ? t("Skapa konto", "Create an account") : t("Logga in", "Sign in")}
        </button>
      </div>
    </Sheet>
  );
}
