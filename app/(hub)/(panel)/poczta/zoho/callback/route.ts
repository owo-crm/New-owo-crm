import { cookies } from "next/headers";
import { getDb } from "@/lib/db";
import { connectZoho } from "@/lib/hub/poczta/connection";
import { STATE_COOKIE, STATE_PATH, back, redirectUri } from "@/lib/hub/poczta/oauth-state";
import { defaultRegion, regionOf } from "@/lib/hub/poczta/zoho";
import { requireHub } from "@/lib/hub/session";

/** Возврат из Zoho: сверяем state, меняем код на токен и привязываем ящик. */
export async function GET(request: Request) {
  const { userId, organizationId, profile } = await requireHub();
  const query = new URL(request.url).searchParams;
  const jar = await cookies();
  const expected = jar.get(STATE_COOKIE)?.value;
  jar.delete({ name: STATE_COOKIE, path: STATE_PATH });
  if (!expected || query.get("state") !== expected) return back("state");
  if (query.get("error")) return back("cancelled");
  const code = query.get("code");
  const region = regionOf(query.get("accounts-server"), defaultRegion(process.env));
  if (!code || !region) return back("error");
  try {
    const outcome = await connectZoho(getDb(), process.env, {
      organizationId, userId, email: profile.email, boxId: expected.split(".")[1], code, region, redirectUri: await redirectUri(),
    });
    return back(outcome.status);
  } catch (error) {
    console.error("[hub-mail] zoho callback", (error as Error).message);
    return back("error");
  }
}
