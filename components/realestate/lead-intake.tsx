import Link from "next/link";
import { t, type MessageKey } from "@/lib/i18n";
import { plMoney } from "@/lib/format";
import type { LeadIntake } from "@/lib/realestate/queries";

// Pola kreatora na stronie (agentwkapeluszu.pl) → etykieta i rodzaj wartości.
const FIELDS: Record<string, { key: string; money?: boolean; suffix?: string }> = {
  kapital: { key: "props.intake.kapital", money: true },
  rata: { key: "props.intake.rata", money: true },
  oprocentowanie: { key: "props.intake.oprocentowanie", suffix: "%" },
  typ_oprocentowania: { key: "props.intake.typ_oprocentowania" },
  okres_lat: { key: "props.intake.okres_lat", suffix: " lat" },
  wartosc_nieruchomosci: { key: "props.intake.wartosc", money: true },
  bank: { key: "props.intake.bank" },
  cel: { key: "props.intake.cel" },
  dodatkowe_srodki: { key: "props.intake.dodatkowe", money: true },
  kredytobiorcy: { key: "props.intake.kredytobiorcy" },
  kredytobiorca_1: { key: "props.intake.kredytobiorca1" },
  kredytobiorca_2: { key: "props.intake.kredytobiorca2" },
  kredytobiorca_3: { key: "props.intake.kredytobiorca3" },
  inne_zobowiazania: { key: "props.intake.zobowiazania" },
  budzet: { key: "props.intake.budzet", money: true },
  rodzaj_nieruchomosci: { key: "props.intake.rodzaj" },
  finansowanie: { key: "props.intake.finansowanie" },
  termin_zakupu: { key: "props.intake.termin" },
  miasto: { key: "props.intake.miasto" },
  forma_rozmowy: { key: "props.intake.forma" },
  kontakt_pora: { key: "props.intake.pora" },
  sytuacja: { key: "props.intake.sytuacja" },
  zrodlo_wiedzy: { key: "props.intake.zrodlo" },
};
const ORDER = Object.keys(FIELDS);
const HIDDEN = new Set(["temat", "strona_wejscia", "oferta", "oferta_link", "closed"]);

function show(k: string, v: unknown) {
  const f = FIELDS[k];
  const raw = typeof v === "string" || typeof v === "number" ? String(v).trim() : "";
  if (!raw) return null;
  const n = Number(raw.replace(/\s/g, "").replace(",", "."));
  const val =
    f?.money && Number.isFinite(n) ? plMoney(Math.round(n * 100)) : raw + (f?.suffix ?? "");
  return {
    label: f ? t(f.key as MessageKey) : k.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()),
    val,
  };
}

export function LeadIntakePanel({ intake, className }: { intake: LeadIntake; className?: string }) {
  const keys = [
    ...ORDER.filter((k) => k in intake.custom),
    ...Object.keys(intake.custom).filter((k) => !ORDER.includes(k) && !HIDDEN.has(k)),
  ];
  const rows = keys
    .map((k) => show(k, intake.custom[k]))
    .filter((x): x is { label: string; val: string } => Boolean(x));
  const offer = typeof intake.custom.oferta === "string" ? intake.custom.oferta.trim() : "";
  const offerLink =
    typeof intake.custom.oferta_link === "string" && /^https:\/\//.test(intake.custom.oferta_link)
      ? intake.custom.oferta_link
      : null;
  const closed =
    intake.custom.closed && typeof intake.custom.closed === "object"
      ? (intake.custom.closed as {
          outcome?: string;
          reason?: string | null;
          value_grosze?: number | null;
        })
      : null;
  const ad = [intake.utm.utm_source, intake.utm.utm_medium, intake.utm.utm_campaign]
    .filter(Boolean)
    .join(" / ");
  if (!rows.length && !intake.properties.length && !offer && !closed && !ad) return null;
  return (
    <section className={className} aria-label={t("props.intake.title" as MessageKey)}>
      <p className="text-ink-faint text-[11px] font-semibold tracking-[0.12em] uppercase">
        {t("props.intake.title" as MessageKey)}
      </p>
      {intake.properties.length ? (
        <ul className="mt-3 grid gap-2">
          {intake.properties.map((p) => (
            <li key={p.id}>
              <Link
                href={`/nieruchomosci/${p.id}`}
                className="border-line-strong bg-surface hover:bg-surface-hover block rounded-[10px] border px-3 py-2 text-[13.5px]"
              >
                <span className="text-ink-faint block text-[11px]">
                  {t("props.intake.asksAbout" as MessageKey)}
                </span>
                <span className="font-semibold">{p.title}</span>
                {p.city ? (
                  <span className="text-ink-soft block text-[12.5px]">
                    {[p.city, p.district].filter(Boolean).join(" · ")}
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      {closed ? (
        <div className="border-line-strong bg-surface mt-3 rounded-[10px] border px-3 py-2 text-[13.5px]">
          <b>
            {t(
              (closed.outcome === "won"
                ? "props.close.outcomeWon"
                : "props.close.outcomeLost") as MessageKey,
            )}
          </b>
          {closed.value_grosze ? (
            <span className="text-ink-soft block">
              {t("props.close.commission" as MessageKey)}: {plMoney(closed.value_grosze)}
            </span>
          ) : null}
          {closed.reason ? <span className="text-ink-soft block">{closed.reason}</span> : null}
        </div>
      ) : null}
      {offer && !intake.properties.length ? (
        <div className="border-line-strong bg-surface mt-3 rounded-[10px] border px-3 py-2 text-[13.5px]">
          <span className="text-ink-faint block text-[11px]">
            {t("props.intake.asksAbout" as MessageKey)}
          </span>
          {offerLink ? (
            <a
              href={offerLink}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold underline"
            >
              {offer}
            </a>
          ) : (
            <span className="font-semibold">{offer}</span>
          )}
        </div>
      ) : null}
      {ad ? (
        <p className="text-ink-soft mt-3 text-[13px]">
          {t("props.intake.ad" as MessageKey)}: <b className="text-ink">{ad}</b>
        </p>
      ) : null}
      {rows.length ? (
        <dl className="mt-3 text-[13.5px]">
          {rows.map((r) => (
            <div
              key={r.label}
              className="border-line flex justify-between gap-4 border-b py-2 break-words last:border-0"
            >
              <dt className="text-ink-soft">{r.label}</dt>
              <dd className="text-right font-semibold">{r.val}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </section>
  );
}
