import { useEffect, useState } from "react";
import { Link, usePath } from "./router";
import { Icon, type IconName } from "./icons";
import { logOut, ThemeButton } from "./theme";

const ITEMS: [string, string, IconName, string][] = [
  ["/daily", "Daily", "today", "#0ea5e9"],
  ["/weekly", "Weekly", "week", "#8b5cf6"],
  ["/monthly", "Monthly", "month", "#ec4899"],
  ["/analysis", "Analysis", "analysis", "#f59e0b"],
  ["/settings", "Settings", "settings", "#64748b"],
];
export function Nav() {
  const path = usePath();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);
  return (
    <>
      <header className="topbar">
        <button className="icon-btn round" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(true)}><Icon name="menu" size={20} /></button>
        <span className="avatar small"><Icon name="today" size={17} /></span>
        <strong>Daily Routine</strong>
      </header>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <nav className={open ? "nav open" : "nav"} aria-label="Main">
        <div className="brand">
          <span className="avatar"><Icon name="today" size={30} /></span>
          <strong>Daily Routine</strong>
          <span>Build better habits</span>
        </div>
        {ITEMS.map(([href, label, icon, color]) => (
          <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>
            <span style={{ color }}><Icon name={icon} size={20} /></span>
            {label}
          </Link>
        ))}
        <div className="nav-foot">
          <Link href="/"><Icon name="left" size={20} />All apps</Link>
          <div><button className="btn quiet" onClick={logOut}>Log out</button><ThemeButton /></div>
        </div>
      </nav>
    </>
  );
}
