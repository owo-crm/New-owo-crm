import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { connectableBox } from "@/lib/hub/poczta/connection";
import { STATE_COOKIE, STATE_PATH, back, redirectUri } from "@/lib/hub/poczta/oauth-state";
import { authUrl, zohoConfigured } from "@/lib/hub/poczta/zoho";
import { requireHub } from "@/lib/hub/session";
import { mailKeyStatus } from "@/lib/mail/secret";

/** Начало входа в Zoho: партнёр сам нажал «Połącz z Zoho» у своего или общего ящика. */
export async function GET(request: Request) {
  const { organizationId, profile } = await requireHub();
  if (!zohoConfigured(process.env) || mailKeyStatus() !== "ok") return back("notconfigured");
  const box = z.uuid().safeParse(new URL(request.url).searchParams.get("box"));
  if (!box.success || !(await connectableBox(getDb(), organizationId, profile.email, box.data))) return back("forbidden");
  const state = `${randomBytes(24).toString("base64url")}.${box.data}`;
  (await cookies()).set(STATE_COOKIE, state, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: STATE_PATH, maxAge: 600,
  });
  return new Response(null, {
    status: 303, headers: { Location: authUrl(process.env, await redirectUri(), state), "Cache-Control": "no-store" },
  });
}
