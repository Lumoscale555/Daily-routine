import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

// Two apps, each with its own styles: /focus is Daily Focus, everything else is the habit tracker.
const theme = localStorage.getItem("daily-focus-theme");
const dark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
document.documentElement.classList.toggle("dark", dark);

const isFocus = /^\/focus(\/|$)/.test(location.pathname);
document.title = isFocus ? "Daily Focus" : "Daily Routine";
const { default: App } = await (isFocus ? import("./focus/main") : import("./tracker"));
createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
