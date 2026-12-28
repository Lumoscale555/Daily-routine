import { useState } from "react";
import { Icon } from "./icons";

/** Light or dark. Saved in the browser and shared with Daily Focus. */
export function ThemeButton() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  return (
    <button
      type="button"
      className="icon-btn round"
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => {
        document.documentElement.classList.toggle("dark", !dark);
        localStorage.setItem("daily-focus-theme", dark ? "light" : "dark");
        setDark(!dark);
      }}
    >
      <Icon name={dark ? "sun" : "moon"} />
    </button>
  );
}
export async function logOut() {
  await fetch("/api/login", { method: "DELETE" }).catch(() => {});
  location.href = "/login";
}
