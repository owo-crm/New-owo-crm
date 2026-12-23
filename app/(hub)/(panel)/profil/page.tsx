import type { Metadata } from "next";
import { LogOut } from "lucide-react";
import { t } from "@/lib/i18n";
import { hubSignOut } from "@/lib/hub/actions";
import { requireHub } from "@/lib/hub/session";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: t("hub.profile.title") };

export default async function ProfilePage() {
  const { profile } = await requireHub();
  return (
    <div className="mx-auto w-full max-w-[1040px] px-5 py-7 md:px-10 md:py-10">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="hub-h text-[26px] leading-tight md:text-[30px]">{t("hub.profile.title")}</h1>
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
    </div>
  );
}
