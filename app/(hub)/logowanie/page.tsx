import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { t } from "@/lib/i18n";
import { getHubContext } from "@/lib/hub/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: t("hub.login.title") };

export default async function HubLoginPage() {
  if (await getHubContext()) redirect("/");
  return (
    <div className="grid min-h-dvh md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="hidden flex-col justify-between border-r border-line bg-[var(--glass)] p-10 md:flex">
        <div className="flex items-center gap-3">
          <span className="grid size-[38px] place-items-center rounded-[10px] bg-brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/hub/owo-mascot.svg" alt="" width={15} height={22} />
          </span>
          <span className="hub-h text-[17px]">{t("hub.name")}</span>
        </div>
        <p className="hub-h max-w-[18ch] text-[34px] leading-[1.15] text-ink">{t("hub.login.aside")}</p>
      </aside>

      <main className="flex flex-col px-6 py-8 md:justify-center md:px-16">
        <div className="mb-14 flex items-center gap-3 md:hidden">
          <span className="grid size-[34px] place-items-center rounded-[9px] bg-brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/hub/owo-mascot.svg" alt="" width={14} height={20} />
          </span>
          <span className="hub-h text-[16px]">{t("hub.name")}</span>
        </div>
        <div className="w-full max-w-[360px]">
          <h1 className="hub-h mb-2 text-[26px] leading-tight">{t("hub.login.title")}</h1>
          <LoginForm
            copy={{
              lead: t("hub.login.lead"),
              email: t("hub.login.email"),
              send: t("hub.login.send"),
              sending: t("hub.login.sending"),
              code: t("hub.login.code"),
              verify: t("hub.login.verify"),
              verifying: t("hub.login.verifying"),
              resend: t("hub.login.resend"),
              changeEmail: t("hub.login.changeEmail"),
            }}
          />
        </div>
      </main>
    </div>
  );
}
