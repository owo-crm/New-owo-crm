import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { LogOut, Plug } from "lucide-react";
import { PageTitle } from "@/components/hub/ui";
import { t } from "@/lib/i18n";
import { hubSignOut } from "@/lib/hub/actions";
import { PALETTE_COOKIE, THEME_COOKIE, parseLook } from "@/lib/hub/look";
import { requireHub } from "@/lib/hub/session";
import { LookPicker } from "./look-picker";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: t("hub.profile.title") };

export default async function ProfilePage() {
  const { profile } = await requireHub();
  const store = await cookies();
  return (
    <div className="mx-auto w-full max-w-[1040px] px-5 py-7 md:px-10 md:py-10">
      <div className="flex items-start justify-between gap-4">
        <div>
          <PageTitle text={t("hub.profile.title")} />
          <p className="mt-1 max-w-[56ch] text-ink-soft">{t("hub.profile.lead")}</p>
        </div>
        <form action={hubSignOut}>
          <button type="submit" className="hub-btn hub-btn-ghost">
            <LogOut size={16} strokeWidth={1.75} />
            <span className="hidden sm:inline">{t("hub.profile.signOut")}</span>
            <span className="sr-only sm:hidden">{t("hub.profile.signOut")}</span>
          </button>
        </form>
      </div>
      <div className="mt-8">
        <ProfileForm
          profile={profile}
          copy={{
            firstName: t("hub.profile.firstName"),
            lastName: t("hub.profile.lastName"),
            position: t("hub.profile.position"),
            phone: t("hub.profile.phone"),
            phoneHint: t("hub.profile.phoneHint"),
            email: t("hub.profile.email"),
            emailHint: t("hub.profile.emailHint"),
            save: t("hub.profile.save"),
            saving: t("hub.profile.saving"),
            saved: t("hub.profile.saved"),
            photo: {
              label: t("hub.profile.photo.label"),
              hint: t("hub.profile.photo.hint"),
              add: t("hub.profile.photo.add"),
              change: t("hub.profile.photo.change"),
              remove: t("hub.profile.photo.remove"),
              unreadable: t("hub.profile.photo.unreadable"),
              failed: t("hub.profile.photo.failed"),
              saving: t("hub.profile.saving"),
            },
            signature: t("hub.profile.signature"),
            signatureHint: t("hub.profile.signatureHint"),
            closing: t("hub.profile.closing"),
          }}
          signatureLabels={{
            phone: t("hub.signature.phone"),
            title: t("hub.signature.title"),
            cities: t("hub.signature.cities"),
          }}
        />
      </div>
      <Link href="/polaczenia" className="hub-btn mt-8 md:hidden">
        <Plug size={16} strokeWidth={1.75} />
        {t("hub.nav.connections")}
      </Link>
      <section aria-labelledby="look" className="mt-12 border-t border-line pt-8">
        <h2 id="look" className="hub-h text-[18px]">
          {t("hub.look.title")}
        </h2>
        <p className="mt-1 text-ink-soft">{t("hub.look.lead")}</p>
        <LookPicker
          initial={parseLook(store.get(THEME_COOKIE)?.value, store.get(PALETTE_COOKIE)?.value)}
          copy={{
            theme: t("hub.look.theme"),
            light: t("hub.look.light"),
            dark: t("hub.look.dark"),
            palette: t("hub.look.palette"),
          }}
        />
      </section>
    </div>
  );
}
