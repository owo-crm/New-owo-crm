import { t } from "../../i18n.ts";
import type { HubProfile } from "../profile.ts";
import { automaticLetter, bill, section, trio } from "../poczta/automatic.ts";
import { vocative } from "../poczta/fields.ts";
import { monthLabel } from "../poczta/reports.ts";
import { leadFigures } from "./letter.ts";
import { money, type Money, type ReportData } from "./report.ts";

/**
 * Rozliczenie za месяц: второй вид автоматического письма. Пока только вид: откуда брать суммы и когда отправлять,
 * владелец ещё не решил, поэтому ни одна кнопка и ни одна фоновая работа его не вызывает.
 */
export type SettlementItem = { title: string; detail: string; amount: Money };

export function settlementLetter(input: {
  /** «2026-12» */ month: string; items: SettlementItem[]; total: Money; paid: boolean;
  /** Рапорт за тот же месяц: что дала реклама. */ data: ReportData | null;
  recipient: string; profile: Pick<HubProfile, "email" | "firstName" | "lastName" | "phone">; assets: string;
}) {
  const first = input.recipient.trim().split(/\s+/)[0];
  const name = first && vocative(first);
  const month = monthLabel(input.month);
  const results = input.data && leadFigures(input.data);
  return {
    subject: t("hub.settlement.subject", { month }),
    html: automaticLetter({
      header: "rozliczenie", subtitle: t("hub.settlement.subtitle"), name, greeting: name ? t("hub.report.hello", { name }) : t("hub.report.greeting"),
      facts: [{ label: t("hub.settlement.month"), value: month }],
      body:
        section(t("hub.settlement.items"), bill(
          input.items.map((x) => ({ title: x.title, detail: x.detail, amount: money(x.amount) })),
          { label: t(input.paid ? "hub.settlement.paid" : "hub.settlement.toPay"), amount: money(input.total) },
        )) + (results ? section(t("hub.settlement.results"), trio([{ ...results.leads, label: t("hub.settlement.leads") }, results.price, results.spend].map((f) => ({ label: f.label, value: f.value })), false), { band: true }) : ""),
      profile: input.profile, assets: input.assets,
    }),
  };
}
