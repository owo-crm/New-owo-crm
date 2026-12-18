"use client";
import { useEffect, useRef, useState, useTransition, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Check, LogOut, Plus, RefreshCw, Trash2 } from "lucide-react";
import type { AdAccount } from "@/lib/crm/queries";
import { addAdAccountAction, addManualSpendAction, deleteAdAccountAction, disconnectGoogleAction, syncNowAction, toggleAdAccountAction } from "@/lib/ads/actions";
import { signOut } from "@/lib/auth/actions";
import { PushToggle } from "./push";
import { CALM, Field, Row, Segmented, SetCard, Switch, relTime } from "./kit";
import { useLook } from "./shell";
import type { CrmPalette, CrmTheme } from "./style";

type Tab = "reklama" | "wyglad" | "konto";
const PALETTES: { id: CrmPalette; label: string; sw: string[] }[] = [
  { id: "adam", label: "Adam", sw: ["#bd4f35", "#171412", "#f6f4f0", "#efe9df"] },
  { id: "mono", label: "Mono", sw: ["#121212", "#ffffff", "#e2e2de", "#a6a6a1"] },
  { id: "pastel", label: "Pastel", sw: ["#a9d2f1", "#a7e1ca", "#f1e08f", "#f6b4a3"] },
  { id: "ocean", label: "Ocean", sw: ["#173f5f", "#9fcbef", "#9fdce0", "#8fc6d6"] },
  { id: "sage", label: "Sage", sw: ["#234a3a", "#bfe0c4", "#ece2a8", "#e9c9a7"] },
];
const NAME = { meta: "Meta Ads", google: "Google Ads", manual: "Wpisane ręcznie", search_console: "Search Console" } as const;
const GOOGLE_MSG: Record<string, string> = {
  ok: "Połączono z Google — dane Search Console pobiorą się w ciągu godziny",
  cancelled: "Logowanie Google anulowane",
  forbidden: "Tylko właściciel lub admin może połączyć Google",
  notconfigured: "Brak kluczy Google na serwerze",
  state: "Sesja logowania wygasła — spróbuj jeszcze raz",
  error: "Nie udało się połączyć z Google — spróbuj jeszcze raz",
};
type OnlinePlatform = "meta" | "google" | "search_console";
const ID_HINT: Record<OnlinePlatform, string> = { meta: "act_1234567890", google: "123-456-7890", search_console: "sc-domain:twojastrona.pl" };

function PalettePicker({ value, onChange }: { value: CrmPalette; onChange: (p: CrmPalette) => void }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (i: number) => (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (i + d + PALETTES.length) % PALETTES.length;
    onChange(PALETTES[n]!.id);
    refs.current[n]?.focus();
  };
  return (
    <div role="radiogroup" aria-label="Kolory" className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:grid-cols-5">
      {PALETTES.map((p, i) => {
        const on = p.id === value;
        return (
          <button
            key={p.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(p.id)}
            onKeyDown={onKey(i)}
            className={`relative flex items-center gap-2.5 rounded-[14px] p-2 pr-3.5 text-[13px] font-semibold transition-[background-color,box-shadow] duration-300 ${on ? "bg-[var(--cb-glass-3)] shadow-[inset_0_0_0_1.5px_var(--cb-text)]" : "bg-[var(--cb-glass-2)] shadow-[inset_0_0_0_1px_var(--cb-line-2)] hover:bg-[var(--cb-glass-3)]"}`}
          >
            <span aria-hidden="true" className="grid h-8 w-8 flex-none grid-cols-2 overflow-hidden rounded-[10px] shadow-[inset_0_0_0_1px_rgba(0,0,0,.08)]">
              {p.sw.map((c) => <i key={c} style={{ background: c }} />)}
            </span>
            {p.label}
            <AnimatePresence initial={false}>
              {on && (
                <motion.span aria-hidden="true" className="ml-auto grid h-[18px] w-[18px] place-items-center rounded-full bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.7 }}>
                  <Check size={11} strokeWidth={3} />
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        );
      })}
    </div>
  );
}

export function SettingsView({ accounts, canEdit, email, orgName, metaReady, googleReady, scReady = false, scEmail = "", googleOAuthReady = false, googleEmail = "", pushKey = "", pushReady = false }: {
  accounts: AdAccount[]; canEdit: boolean; email: string; orgName: string; metaReady: boolean; googleReady: boolean; scReady?: boolean; scEmail?: string; googleOAuthReady?: boolean; googleEmail?: string; pushKey?: string; pushReady?: boolean;
}) {
  const router = useRouter();
  const { theme, palette, setTheme, setPalette, toast } = useLook();
  const [tab, setTab] = useState<Tab>("reklama");
  useEffect(() => {
    const g = new URLSearchParams(window.location.search).get("google");
    if (!g) return;
    toast(GOOGLE_MSG[g] ?? GOOGLE_MSG.error!);
    window.history.replaceState(null, "", window.location.pathname);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [pending, start] = useTransition();
  const [acc, setAcc] = useState({ platform: "meta" as OnlinePlatform, externalId: "", name: "" });
  const [spend, setSpend] = useState({ campaign: "", month: new Date().toISOString().slice(0, 7), amount: "", clicks: "" });

  const run = (fn: () => Promise<{ error?: string; info?: string }>, ok: string, done?: () => void) =>
    start(async () => {
      const r = await fn();
      if (r.error) return toast(r.error);
      toast(r.info || ok);
      done?.();
      router.refresh();
    });
  const addAccount = (e: FormEvent) => {
    e.preventDefault();
    run(() => addAdAccountAction(acc), "Konto dodane", () => setAcc((a) => ({ ...a, externalId: "", name: "" })));
  };
  const addSpend = (e: FormEvent) => {
    e.preventDefault();
    const grosze = Math.round(Number(spend.amount.replace(",", ".").replace(/\s/g, "")) * 100);
    if (!grosze || grosze < 1) return toast("Wpisz kwotę, np. 450");
    run(
      () => addManualSpendAction({ campaign: spend.campaign, month: spend.month, spendGrosze: grosze, clicks: Number(spend.clicks) || 0 }),
      "Wydatek zapisany",
      () => setSpend((s) => ({ ...s, campaign: "", amount: "", clicks: "" })),
    );
  };
  const online = accounts.filter((a) => a.platform !== "manual");

  return (
    <div className="grid gap-4 pb-2">
      <div className="cb-noscroll -mx-1 overflow-x-auto px-1 py-0.5">
        <Segmented<Tab> label="Sekcje ustawień" value={tab} onChange={setTab} items={[{ id: "reklama", label: "Reklama" }, { id: "wyglad", label: "Wygląd" }, { id: "konto", label: "Konto i powiadomienia" }]} />
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} className="grid gap-4" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6, transition: { duration: 0.18 } }} transition={{ duration: 0.45, ease: CALM }}>
          {tab === "reklama" && (
            <>
              <SetCard
                i={0}
                title="Konta reklamowe"
                sub="Meta Ads, Google Ads i Google Search Console. Dane pobierają się same co godzinę."
                action={online.length > 0 && canEdit ? (
                  <button type="button" className="cb-btn cb-btn-sm" disabled={pending} onClick={() => run(syncNowAction, "Pobrano dane")}>
                    <RefreshCw size={14} aria-hidden="true" className={pending ? "animate-spin" : ""} />Pobierz teraz
                  </button>
                ) : undefined}
              >
                {(!metaReady || !googleReady) && (
                  <p className="cb-well rounded-[14px] px-3.5 py-2.5 text-[12.5px]">
                    {!metaReady && !googleReady ? "Połączenie z Meta i Google" : !metaReady ? "Połączenie z Meta" : "Połączenie z Google"} czeka na klucze API na serwerze. Konta możesz dodać już teraz — dane zaczną spływać po podłączeniu.
                  </p>
                )}
                {canEdit && (googleOAuthReady || acc.platform === "search_console" || googleEmail) && (
                  <div className="cb-well flex flex-wrap items-center justify-between gap-2.5 rounded-[14px] px-3.5 py-2.5 text-[12.5px] leading-relaxed">
                    {googleEmail ? (
                      <>
                        <span>Search Console: połączono z <b className="break-all">{googleEmail}</b></span>
                        <button type="button" className="cb-btn cb-btn-sm" disabled={pending} onClick={() => confirm("Rozłączyć konto Google?") && run(disconnectGoogleAction, "Rozłączono")}>Rozłącz</button>
                      </>
                    ) : googleOAuthReady ? (
                      <>
                        <span>Zaloguj się kontem Google, które ma dostęp do strony w Search Console. Potem dodaj stronę poniżej, np. <b>sc-domain:twojastrona.pl</b>.</span>
                        <a className="cb-btn cb-btn-sm" href="/crm/google/start">Połącz z Google</a>
                      </>
                    ) : scReady && scEmail ? (
                      <span>W Search Console strony: Ustawienia → Użytkownicy i uprawnienia → Dodaj użytkownika → <b className="break-all">{scEmail}</b> (uprawnienia „Ograniczone”).</span>
                    ) : (
                      <span>Połączenie z Search Console czeka na klucze Google na serwerze. Stronę możesz dodać już teraz.</span>
                    )}
                  </div>
                )}
                <ul className="m-0 grid list-none p-0">
                  {accounts.map((a) => (
                    <li key={a.id} className="flex flex-wrap items-center gap-3 border-b border-[var(--cb-line)] py-3 last:border-b-0">
                      <span className="grid h-9 w-9 flex-none place-items-center rounded-full text-[12px] font-bold" style={{ background: a.platform === "meta" ? "var(--cb-sky)" : a.platform === "google" ? "var(--cb-coral)" : a.platform === "search_console" ? "var(--cb-up-soft)" : "var(--cb-lemon)", color: "#14202a" }}>
                        {a.platform === "meta" ? "M" : a.platform === "google" ? "G" : a.platform === "search_console" ? "SC" : "R"}
                      </span>
                      <span className="grid min-w-0 flex-1 basis-[160px]">
                        <b className="truncate font-semibold">{a.name}</b>
                        <small className={`truncate text-[12.5px] ${a.last_error ? "text-[var(--cb-down)]" : "cb-faint"}`}>
                          {NAME[a.platform]}{a.external_id ? ` · ${a.external_id}` : ""} · {a.last_error ? "błąd pobierania" : a.last_synced_at ? `pobrano ${relTime(a.last_synced_at)}` : "jeszcze nie pobrano"}
                        </small>
                      </span>
                      {canEdit && a.platform !== "manual" && (
                        <span className="flex items-center gap-1.5">
                          <Switch on={a.status === "active"} label={`Aktywne: ${a.name}`} onChange={(v) => run(() => toggleAdAccountAction(a.id, v), v ? "Konto włączone" : "Konto wstrzymane")} />
                          <button type="button" aria-label={`Usuń ${a.name}`} onClick={() => run(() => deleteAdAccountAction(a.id), "Konto usunięte")} className="cb-muted grid h-9 w-9 place-items-center rounded-full hover:bg-[var(--cb-well)] hover:text-[var(--cb-text)]">
                            <Trash2 size={16} aria-hidden="true" />
                          </button>
                        </span>
                      )}
                    </li>
                  ))}
                  {!accounts.length && <li className="cb-faint py-2 text-[13px]">Nie ma jeszcze żadnego konta.</li>}
                </ul>
                {canEdit && (
                  <form onSubmit={addAccount} className="grid gap-2.5 border-t border-[var(--cb-line)] pt-4 sm:grid-cols-[150px_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
                    <Field label="Platforma">
                      <select className="cb-input" value={acc.platform} onChange={(e) => setAcc((a) => ({ ...a, platform: e.target.value as OnlinePlatform }))}>
                        <option value="meta">Meta Ads</option>
                        <option value="google">Google Ads</option>
                        <option value="search_console">Search Console</option>
                      </select>
                    </Field>
                    <Field label={acc.platform === "search_console" ? "Strona w Search Console" : "ID konta"}>
                      <input className="cb-input max-md:text-base" placeholder={ID_HINT[acc.platform]} value={acc.externalId} onChange={(e) => setAcc((a) => ({ ...a, externalId: e.target.value }))} />
                    </Field>
                    <Field label="Nazwa">
                      <input className="cb-input max-md:text-base" placeholder={acc.platform === "search_console" ? "Np. agentwkapeluszu.pl" : "Np. Refinansowanie Trójmiasto"} value={acc.name} maxLength={120} onChange={(e) => setAcc((a) => ({ ...a, name: e.target.value }))} />
                    </Field>
                    <button type="submit" className="cb-btn cb-btn-ink" disabled={pending || !acc.externalId.trim() || !acc.name.trim()}><Plus size={16} aria-hidden="true" />Dodaj</button>
                  </form>
                )}
              </SetCard>
              {canEdit && (
                <SetCard i={1} title="Wydatki ręcznie" sub="Dla kampanii spoza Meta i Google albo zanim konta się połączą. Nazwa = utm_campaign z linku reklamy.">
                  <form onSubmit={addSpend} className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_150px_130px_110px_auto] lg:items-end">
                    <Field label="Kampania"><input className="cb-input max-md:text-base" placeholder="refinansowanie-gdansk" value={spend.campaign} maxLength={200} onChange={(e) => setSpend((s) => ({ ...s, campaign: e.target.value }))} /></Field>
                    <Field label="Miesiąc"><input type="month" className="cb-input max-md:text-base" value={spend.month} onChange={(e) => setSpend((s) => ({ ...s, month: e.target.value }))} /></Field>
                    <Field label="Kwota, zł"><input inputMode="decimal" className="cb-input max-md:text-base" placeholder="450" value={spend.amount} onChange={(e) => setSpend((s) => ({ ...s, amount: e.target.value }))} /></Field>
                    <Field label="Kliknięcia"><input inputMode="numeric" className="cb-input max-md:text-base" placeholder="0" value={spend.clicks} onChange={(e) => setSpend((s) => ({ ...s, clicks: e.target.value.replace(/\D/g, "") }))} /></Field>
                    <button type="submit" className="cb-btn cb-btn-ink" disabled={pending || !spend.campaign.trim() || !spend.amount}>Zapisz</button>
                  </form>
                </SetCard>
              )}
            </>
          )}

          {tab === "wyglad" && (
            <SetCard i={0} title="Wygląd" sub="Zapamiętuje się na tym urządzeniu.">
              <Row title="Motyw" desc="Ciemny jest wygodniejszy wieczorem.">
                <Segmented<CrmTheme> label="Motyw" value={theme} onChange={(t) => setTheme(t, document.activeElement instanceof HTMLElement ? document.activeElement : null)} items={[{ id: "light", label: "Jasny" }, { id: "dark", label: "Ciemny" }]} />
              </Row>
              <div className="border-t border-[var(--cb-line)] pt-4">
                <Row title="Kolory" desc="Domyślnie kolory strony Adama.">
                  <PalettePicker value={palette} onChange={setPalette} />
                </Row>
              </div>
            </SetCard>
          )}

          {tab === "konto" && (
            <>
            <SetCard i={0} title="Powiadomienia" sub="Nowe leady i przypomnienia o nieobsłużonych — na tym telefonie.">
              <Row title="Na tym urządzeniu" desc="Włącz w aplikacji AWK na telefonie. Przypomnienia kończą się, gdy lead dostanie status inny niż „Nowy”.">
                <PushToggle publicKey={pushKey} ready={pushReady} />
              </Row>
            </SetCard>
            <SetCard i={1} title="Konto" sub={orgName}>
              <Row title="E-mail logowania" desc={email}>
                <button type="button" className="cb-btn" onClick={() => signOut()}><LogOut size={16} aria-hidden="true" />Wyloguj</button>
              </Row>
            </SetCard>
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
