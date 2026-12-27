import { useState } from "react";

export default function Login() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="login"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        const password = new FormData(e.currentTarget).get("password");
        try {
          const r = await fetch("/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password }) });
          if (r.ok) return void (location.href = "/");
          setError((await r.json().catch(() => ({}))).error || "Something went wrong.");
        } catch {
          setError("No connection. Check your internet and try again.");
        }
        setBusy(false);
      }}
    >
      <h1>Daily Routine</h1>
      <input name="password" type="password" placeholder="Password" aria-label="Password" autoComplete="current-password" required autoFocus />
      <button className="btn primary" disabled={busy}>Log in</button>
      <p role="alert" className="error">{error}</p>
    </form>
  );
}
