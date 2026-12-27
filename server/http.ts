export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
export async function body(req: Request): Promise<Record<string, unknown>> {
  const b = await req.json().catch(() => null);
  if (!b || typeof b !== "object" || Array.isArray(b)) throw new HttpError(400, "Invalid request.");
  return b;
}
export function text(v: unknown, max: number, label: string) {
  if (typeof v !== "string") throw new HttpError(400, `${label} is missing.`);
  const t = v.trim();
  if (t.length > max) throw new HttpError(400, `${label} is too long (max ${max} characters).`);
  return t;
}
