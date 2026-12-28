import { useEffect, useState } from "react";
import { Icon } from "../icons";

export default function Login() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Already logged in, or no code is set on this laptop
  useEffect(() => {
    fetch("/api/session").then((r) => r.ok && location.replace("/"), () => {});
  }, []);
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
      <span className="avatar"><Icon name="shield" size={30} /></span>
      <h1>Enter your code</h1>
      <input name="password" type="password" placeholder="Your code" aria-label="Code" autoComplete="current-password" required autoFocus />
      <button className="btn primary" disabled={busy}>Open</button>
      <p role="alert" className="error">{error}</p>
    </form>
  );
}
