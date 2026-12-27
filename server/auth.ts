import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const DAYS = 90;
const digest = (s: string) => createHash("sha256").update(s).digest();
export const same = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));

const sign = (exp: string) =>
  createHmac("sha256", digest("daily-routine:" + process.env.APP_PASSWORD)).update(exp).digest("hex");

const cookie = (value: string, maxAge: number) =>
  `session=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${process.env.LOCAL_DEV ? "" : "; Secure"}`;
export function loginCookie() {
  const exp = String(Date.now() + DAYS * 864e5);
  return cookie(`${exp}.${sign(exp)}`, DAYS * 86400);
}
export const logoutCookie = () => cookie("", 0);

/** Without a password the app only opens on your own laptop (npm run dev), never online. */
export function isAuthed(req: Request) {
  if (!process.env.APP_PASSWORD) return process.env.LOCAL_DEV === "1";
  const session = /(?:^|;\s*)session=([^;]*)/.exec(req.headers.get("cookie") ?? "")?.[1] ?? "";
  const [exp, sig] = session.split(".");
  return !!exp && !!sig && Number(exp) > Date.now() && same(sig, sign(exp));
}
