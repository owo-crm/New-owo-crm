"use client";
import { useActionState } from "react";
import { motion } from "motion/react";
import { signIn, type FormState } from "@/lib/auth/actions";
import { CRM_STYLE } from "./style";
import { EXPO, Field } from "./kit";
import { HatLogo } from "./shell";

/** Вход в CRM на домене Адама; после входа — /crm. */
export function CrmLogin({ noOrg }: { noOrg: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signIn, {});
  return (
    <div data-theme="light" data-palette="mono" className="cb relative isolate grid min-h-[100dvh] place-items-center px-4 py-10">
      <style>{CRM_STYLE}</style>
      <div className="cb-mesh pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <motion.form
        action={action}
        className="cb-pane grid w-full max-w-[400px] gap-5 p-6 sm:p-8"
        initial={{ opacity: 0, y: 24, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.9, ease: EXPO }}
      >
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-[13px] bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"><HatLogo className="h-6 w-6" /></span>
          <span className="grid leading-[1.2]">
            <b className="text-[18px] font-bold tracking-[-0.02em]">Agent w kapeluszu</b>
            <small className="cb-muted text-xs">CRM — logowanie</small>
          </span>
        </div>
        {noOrg && <p className="rounded-[14px] bg-[var(--cb-warn-soft)] px-3.5 py-2.5 text-[13px] text-[var(--cb-warn)]">To konto nie ma dostępu do CRM.</p>}
        <input type="hidden" name="next" value="/crm" />
        <Field label="E-mail" err={state.errors?.email}>
          <input name="email" type="email" autoComplete="email" required defaultValue={state.email} className="cb-input max-md:text-base" />
        </Field>
        <Field label="Hasło" err={state.errors?.password}>
          <input name="password" type="password" autoComplete="current-password" required className="cb-input max-md:text-base" />
        </Field>
        {state.message && <p className="text-[13px] font-semibold text-[var(--cb-down)]">{state.message}</p>}
        <button type="submit" className="cb-btn cb-btn-ink h-11" disabled={pending}>{pending ? "Loguję…" : "Zaloguj się"}</button>
      </motion.form>
    </div>
  );
}
