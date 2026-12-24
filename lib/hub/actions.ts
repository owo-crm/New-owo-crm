"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { t } from "@/lib/i18n";
import { checkAvatar } from "@/lib/avatars/image";
import { saveProfileAvatar } from "@/lib/avatars/repository";
import { createSession, deleteSession } from "@/lib/auth/repository";
import { HUB_COOKIE, canSignIn, hubEmails, normalizeEmail } from "./access";
import { createLoginCode, verifyLoginCode } from "./codes";
import { mailConfig, sendLoginCode } from "./mail";
import { profileSchema, type HubProfile } from "./profile";
import { saveProfile } from "./repository";
import { requireHub } from "./session";

export type LoginState = { step: "email" | "code"; email?: string; error?: string; info?: string };

/** Один экран входа, два шага: адрес → код. intent: send | resend | verify | reset. */
export async function hubLogin(_prev: LoginState, form: FormData): Promise<LoginState> {
  const intent = String(form.get("intent") ?? "send");
  const email = normalizeEmail(String(form.get("email") ?? ""));
  if (intent === "reset") return { step: "email", email };
  if (!z.email().safeParse(email).success) return { step: "email", email, error: t("hub.login.errors.email") };
  if (!canSignIn(email, hubEmails(process.env.HUB_EMAILS))) {
    return { step: "email", email, error: t("hub.login.errors.noAccess") };
  }

  if (intent !== "verify") {
    const step = intent === "resend" ? "code" : "email";
    const request = await createLoginCode(getDb(), email);
    if (request.status === "too_many") return { step, email, error: t("hub.login.errors.tooMany") };
    const sent = await sendLoginCode(email, request.code, mailConfig(process.env));
    if (sent.status === "not_configured") return { step, email, error: t("hub.login.errors.mailNotConfigured") };
    if (sent.status === "failed") return { step, email, error: t("hub.login.errors.mailFailed") };
    return { step: "code", email, info: t("hub.login.sent", { email }) };
  }

  const result = await verifyLoginCode(getDb(), email, String(form.get("code") ?? ""));
  if (result.status === "invalid") {
    return { step: "code", email, error: t("hub.login.errors.wrongCode", { left: result.attemptsLeft }) };
  }
  if (result.status === "expired") return { step: "code", email, error: t("hub.login.errors.expired") };

  const { token, expiresAt } = await createSession(getDb(), result.userId, (await headers()).get("user-agent"));
  (await cookies()).set(HUB_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
  redirect("/");
}

export async function hubSignOut() {
  const store = await cookies();
  const token = store.get(HUB_COOKIE)?.value;
  if (token) await deleteSession(getDb(), token);
  store.delete(HUB_COOKIE);
  redirect("/logowanie");
}

export type ProfileState = {
  ok?: boolean;
  errors?: Partial<Record<"firstName" | "lastName" | "title" | "phone", string>>;
  profile?: HubProfile;
};

const ERROR_KEYS = { required: "hub.profile.errors.required", tooLong: "hub.profile.errors.tooLong", phone: "hub.profile.errors.phone" } as const;

export async function saveHubProfile(_prev: ProfileState, form: FormData): Promise<ProfileState> {
  const ctx = await requireHub();
  const parsed = profileSchema.safeParse({
    firstName: String(form.get("firstName") ?? ""),
    lastName: String(form.get("lastName") ?? ""),
    title: String(form.get("title") ?? ""),
    phone: String(form.get("phone") ?? ""),
  });
  if (!parsed.success) {
    const errors: ProfileState["errors"] = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] as keyof NonNullable<ProfileState["errors"]>;
      const key = ERROR_KEYS[issue.message as keyof typeof ERROR_KEYS] ?? ERROR_KEYS.tooLong;
      errors[field] ??= t(key);
    }
    return { errors };
  }
  const profile = await saveProfile(getDb(), ctx.userId, ctx.organizationId, parsed.data);
  revalidatePath("/", "layout");
  return { ok: true, profile: profile ?? undefined };
}

export type AvatarState = { ok: true } | { ok: false; error: string };

/** Своё фото: файл уже уменьшен браузером, здесь ещё раз проверяются тип и размер. Без файла фото удаляется. */
export async function saveHubAvatar(form: FormData): Promise<AvatarState> {
  const ctx = await requireHub();
  const file = form.get("file");
  if (file === null) {
    await saveProfileAvatar(getDb(), ctx.userId, null);
  } else {
    if (!(file instanceof File)) return { ok: false, error: t("hub.profile.photo.unreadable") };
    const content = Buffer.from(await file.arrayBuffer());
    const check = checkAvatar(content);
    if (!check.ok) return { ok: false, error: t("hub.profile.photo.unreadable") };
    await saveProfileAvatar(getDb(), ctx.userId, { content, type: check.type });
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
