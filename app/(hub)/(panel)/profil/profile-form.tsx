"use client";

import { useActionState, useState } from "react";
import { Check } from "lucide-react";
import { saveHubProfile, type ProfileState } from "@/lib/hub/actions";
import { formatPhone, normalizePhone, type HubProfile } from "@/lib/hub/profile";
import { signatureHtml, type SignatureLabels } from "@/lib/hub/signature";
import { PhotoPicker, type PhotoCopy } from "./photo-picker";

export type ProfileCopy = {
  photo: PhotoCopy;
  firstName: string;
  lastName: string;
  position: string;
  phone: string;
  phoneHint: string;
  email: string;
  emailHint: string;
  save: string;
  saving: string;
  saved: string;
  signature: string;
  signatureHint: string;
  /** Последняя строка письма над подписью, как в шаблоне. */
  closing: string;
};

type Field = "firstName" | "lastName" | "title" | "phone";

/**
 * Профиль: слева поля, справа подпись письма. Подпись меняется сразу, пока печатаешь,
 * тем же кодом, которым потом собираются письма (lib/hub/signature.ts).
 */
export function ProfileForm({
  profile,
  copy,
  signatureLabels,
}: {
  profile: HubProfile;
  copy: ProfileCopy;
  signatureLabels: SignatureLabels;
}) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(saveHubProfile, {});
  const [values, setValues] = useState<Record<Field, string>>({
    firstName: profile.firstName,
    lastName: profile.lastName,
    title: profile.title,
    phone: formatPhone(profile.phone),
  });
  const [dirty, setDirty] = useState(false);
  // После сохранения поля показывают то, что записал сервер (телефон с +48, группами по три цифры).
  const [shown, setShown] = useState(state.profile);
  if (state.profile && state.profile !== shown) {
    setShown(state.profile);
    const { firstName, lastName, title, phone } = state.profile;
    setValues({ firstName, lastName, title, phone: formatPhone(phone) });
  }
  const set = (field: Field) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    setDirty(true);
  };

  const preview = signatureHtml(
    { ...values, phone: normalizePhone(values.phone), email: profile.email },
    signatureLabels,
    "/hub/sygnet.png",
  );

  const fields: Array<{ name: Field; label: string; autoComplete: string; hint?: string; type?: string }> = [
    { name: "firstName", label: copy.firstName, autoComplete: "given-name" },
    { name: "lastName", label: copy.lastName, autoComplete: "family-name" },
    { name: "title", label: copy.position, autoComplete: "organization-title" },
    { name: "phone", label: copy.phone, autoComplete: "tel", hint: copy.phoneHint, type: "tel" },
  ];

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:gap-10">
      <div className="flex flex-col gap-6">
        <PhotoPicker profile={profile} copy={copy.photo} />
        <form
          action={(form) => {
            setDirty(false);
            action(form);
          }}
          className="flex flex-col gap-5"
          noValidate
        >
          {fields.map((f) => {
            const error = state.errors?.[f.name];
            return (
              <div key={f.name}>
                <label htmlFor={f.name} className="hub-label">
                  {f.label}
                </label>
                <input
                  id={f.name}
                  name={f.name}
                  type={f.type ?? "text"}
                  autoComplete={f.autoComplete}
                  value={values[f.name]}
                  onChange={set(f.name)}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? `${f.name}-error` : f.hint ? `${f.name}-hint` : undefined}
                  className="hub-input"
                />
                {error ? (
                  <p id={`${f.name}-error`} className="hub-error">
                    {error}
                  </p>
                ) : (
                  f.hint && (
                    <p id={`${f.name}-hint`} className="hub-hint">
                      {f.hint}
                    </p>
                  )
                )}
              </div>
            );
          })}
          <div>
            <label htmlFor="email" className="hub-label">
              {copy.email}
            </label>
            <input id="email" value={profile.email} readOnly className="hub-input" aria-describedby="email-hint" />
            <p id="email-hint" className="hub-hint">
              {copy.emailHint}
            </p>
          </div>
          <div className="flex items-center gap-3 pt-1">
            <button type="submit" className="hub-btn hub-btn-pri" disabled={pending}>
              {pending ? copy.saving : copy.save}
            </button>
            <p role="status" className="inline-flex items-center gap-1.5 text-ok">
              {state.ok && !dirty && !pending && (
                <>
                  <Check size={16} strokeWidth={2} />
                  {copy.saved}
                </>
              )}
            </p>
          </div>
        </form>
      </div>

      <section aria-labelledby="signature-title" className="min-w-0">
        <h2 id="signature-title" className="hub-sec">
          {copy.signature}
        </h2>
        <p className="mt-1 text-ink-faint">{copy.signatureHint}</p>
        {/* Бумага как в шаблоне «papier»: светлый фон и тёмный текст, как увидит клиент. */}
        <div className="mt-3 overflow-hidden rounded-xl bg-[#EDEDE8] px-6 pt-7 pb-7 sm:px-10">
          <p className="mb-10 font-['Helvetica_Neue',Helvetica,Arial,sans-serif] text-[17px] leading-[29px] text-[#1C1C22]">
            {copy.closing}
          </p>
          {/* Все значения экранированы в signatureHtml. */}
          <div dangerouslySetInnerHTML={{ __html: preview }} />
        </div>
      </section>
    </div>
  );
}
