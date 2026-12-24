import { z } from "zod";
import { isOver, lastPeriod, periodFrom, type ReportKind } from "@/lib/hub/raporty/report";

/** Адрес: typ=miesiac, od=первый день, o=клиент. Незаконченный или непонятный период → последний полный. */
export function readTarget(get: (key: string) => unknown, today: string) {
  const kind: ReportKind = get("typ") === "miesiac" ? "month" : "week";
  const from = z.iso.date().safeParse(get("od")).data;
  const asked = from ? periodFrom(kind, from) : null;
  return { kind, period: asked && isOver(asked, today) ? asked : lastPeriod(kind, today), clientId: z.uuid().safeParse(get("o")).data };
}
