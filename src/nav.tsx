import { Link, usePath } from "./router";
import { Icon, type IconName } from "./icons";

const ITEMS: [string, string, IconName][] = [
  ["/", "Daily", "today"],
  ["/weekly", "Weekly", "week"],
  ["/monthly", "Monthly", "month"],
  ["/analysis", "Analysis", "analysis"],
  ["/settings", "Settings", "settings"],
];
export function Nav() {
  const path = usePath();
  return (
    <nav className="nav" aria-label="Main">
      <div className="brand">Daily Routine</div>
      {ITEMS.map(([href, label, icon]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>
          <Icon name={icon} />
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}
