import { getDb } from "@/lib/db";
import { warsawDay } from "@/lib/hub/poczta/time";
import { reportPdf } from "@/lib/hub/raporty/pdf";
import { PDF_NAMES, PDF_SOURCES } from "@/lib/hub/raporty/report";
import { getReportView } from "@/lib/hub/raporty/repository";
import { getHubContext } from "@/lib/hub/session";
import { readTarget } from "../params";

/** PDF одного источника до отправки: тот же файл, который получит клиент. */
export async function GET(request: Request) {
  const ctx = await getHubContext();
  if (!ctx) return new Response(null, { status: 401 });
  const query = new URL(request.url).searchParams;
  const { period, clientId } = readTarget((key) => query.get(key) ?? undefined, warsawDay(new Date()));
  const source = PDF_SOURCES.find((s) => s === query.get("zrodlo"));
  const view = clientId && source ? await getReportView(getDb(), ctx, clientId, period) : null;
  const found = view && (source === "search_console" ? view.data.seo : view.data.ads.find((a) => a.key === source));
  if (!view || !source || !found?.cur) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(await reportPdf(view.data, source, view.client.name)), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${PDF_NAMES[source]}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
