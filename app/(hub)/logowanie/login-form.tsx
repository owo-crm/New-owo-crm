"use client";

import { useActionState } from "react";
import { hubLogin, type LoginState } from "@/lib/hub/actions";

export type LoginCopy = {
  lead: string;
  email: string;
  send: string;
  sending: string;
  code: string;
  verify: string;
  verifying: string;
  resend: string;
  changeEmail: string;
};

/** Два шага на одном экране: адрес → код из письма. Состояние держит сервер (useActionState). */
export function LoginForm({ copy }: { copy: LoginCopy }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(hubLogin, { step: "email" });
  const error = state.error && (
    <p id="login-error" role="alert" className="hub-error">
      {state.error}
    </p>
  );

  if (state.step === "code") {
    return (
      <form action={action} className="flex flex-col gap-5" noValidate>
        <input type="hidden" name="email" value={state.email ?? ""} />
        <p role="status" className="mb-3 text-ink-soft">
          {state.info}
        </p>
        <div>
          <label htmlFor="code" className="hub-label">
            {copy.code}
          </label>
          <input
            key={state.email}
            id="code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={7}
            autoFocus
            required
            aria-invalid={state.error ? true : undefined}
            aria-describedby={state.error ? "login-error" : undefined}
            className="hub-input h-12 text-center text-[22px] font-semibold tracking-[0.35em] tabular-nums"
          />
          {error}
        </div>
        <button type="submit" name="intent" value="verify" className="hub-btn hub-btn-pri h-11" disabled={pending}>
          {pending ? copy.verifying : copy.verify}
        </button>
        <div className="flex flex-wrap justify-between gap-2">
          <button type="submit" name="intent" value="resend" className="hub-btn hub-btn-ghost -ml-3" disabled={pending}>
            {copy.resend}
          </button>
          <button type="submit" name="intent" value="reset" className="hub-btn hub-btn-ghost -mr-3" disabled={pending}>
            {copy.changeEmail}
          </button>
        </div>
      </form>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <p className="mb-3 text-ink-soft">{copy.lead}</p>
      <div>
        <label htmlFor="email" className="hub-label">
          {copy.email}
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={state.email}
          placeholder="imie@owoads.com"
          autoFocus
          required
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? "login-error" : undefined}
          className="hub-input h-11"
        />
        {error}
      </div>
      <button type="submit" name="intent" value="send" className="hub-btn hub-btn-pri h-11" disabled={pending}>
        {pending ? copy.sending : copy.send}
      </button>
    </form>
  );
}
