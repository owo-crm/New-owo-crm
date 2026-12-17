"use client";
import { useActionState } from "react";
import { motion } from "motion/react";
import { crmAdminSignIn, type CrmLoginState } from "@/lib/crm/admin-auth";
import { CRM_STYLE } from "./style";
import { EXPO, Field } from "./kit";

/** Вход в CRM на домене Адама; после входа — /crm. */
export function CrmLogin({ noOrg }: { noOrg: boolean }) {
  const [state, action, pending] = useActionState<CrmLoginState, FormData>(crmAdminSignIn, {});
  return (
    <div data-theme="light" data-palette="adam" className="cb relative isolate grid min-h-[100dvh] place-items-center px-4 py-10">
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
          <span role="img" aria-label="AWK" className="block aspect-[640/249] h-12 flex-none bg-[var(--cb-text)] [mask:url(/crm-awk.png)_center/contain_no-repeat] [-webkit-mask:url(/crm-awk.png)_center/contain_no-repeat]" />
          <small className="cb-muted text-xs">CRM — logowanie</small>
        </div>
        {noOrg && <p className="rounded-[14px] bg-[var(--cb-warn-soft)] px-3.5 py-2.5 text-[13px] text-[var(--cb-warn)]">To konto nie ma dostępu do CRM.</p>}
        <Field label="Login">
          <input name="login" defaultValue={state.login} autoComplete="username" autoCapitalize="none" required className="cb-input max-md:text-base" />
        </Field>
        <Field label="Hasło">
          <input name="password" type="password" autoComplete="current-password" required className="cb-input max-md:text-base" />
        </Field>
        {state.error && <p className="text-[13px] font-semibold text-[var(--cb-down)]">{state.error}</p>}
        <button type="submit" className="cb-btn cb-btn-ink h-11" disabled={pending}>{pending ? "Loguję…" : "Zaloguj się"}</button>
      </motion.form>
    </div>
  );
}
