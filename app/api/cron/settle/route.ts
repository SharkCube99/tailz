import { errorJson, isCronAuthorized, json } from "@/lib/api";
import { settleDue } from "@/lib/settle";

/** Hourly (GitHub Actions) — settles every call whose 24h window has passed. */
export async function GET(req: Request) {
  if (!isCronAuthorized(req)) return json({ error: "unauthorized" }, 401);
  try {
    return json(await settleDue());
  } catch (e) {
    return errorJson(e);
  }
}
