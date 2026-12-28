import type { Habit } from "../shared/stats";
import { Icon, type IconName } from "./icons";

const ICONS: [RegExp, IconName][] = [
  [/water|hydrat/i, "drop"],
  [/shower|bath/i, "shower"],
  [/\bread|book|pages/i, "book"],
  [/steps|walk/i, "steps"],
  [/porn|nofap|scroll|phone|smok|alcohol|drink/i, "shield"],
  [/sugar|sweet|junk|food|diet|eat/i, "apple"],
  [/gym|workout|exercise|run/i, "gym"],
  [/reel|content|video|post|shoot/i, "video"],
  [/outreach|client|message|email|call|sales/i, "send"],
  [/meditat|sleep|pray|yoga|breath/i, "moon"],
];
export function Badge({ habit, small }: { habit: Pick<Habit, "name">; small?: boolean }) {
  const icon = ICONS.find(([r]) => r.test(habit.name))?.[1] ?? "star";
  return <span className={small ? "badge small" : "badge"}><Icon name={icon} size={small ? 13 : 20} /></span>;
}
