"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { cabPanel } from "@/components/cabinet/head";
import {
  archive,
  changePublication,
  removePhoto,
  setCover,
  uploadPhotos,
} from "@/lib/realestate/actions";
import { t } from "@/lib/i18n";

type Media = { id: string; alt_text: string | null; is_cover: boolean };

/** Publikacja, zdjęcia i archiwizacja obiektu. */
export function PropertyManage({
  id,
  publication,
  media,
  canPublish,
}: {
  id: string;
  publication: "draft" | "published" | "unpublished";
  media: Media[];
  canPublish: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const fileRef = useRef<HTMLInputElement>(null);
  const run = (fn: () => Promise<{ error?: string }>, after?: () => void) =>
    startTransition(async () => {
      setError(undefined);
      const r = await fn();
      if (r.error) setError(r.error);
      else {
        after?.();
        router.refresh();
      }
    });
  const live = publication === "published";
  return (
    <div className="grid gap-4">
      <section className={`${cabPanel} grid gap-3 p-4 sm:p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[15px] font-semibold">{t(`props.pub.${publication}`)}</p>
            {!canPublish ? (
              <p className="text-ink-faint text-[13px]">{t("props.publishOnlyOwner")}</p>
            ) : null}
          </div>
          {canPublish ? (
            <Button
              type="button"
              variant={live ? "secondary" : "primary"}
              disabled={pending}
              onClick={() => run(() => changePublication(id, live ? "unpublished" : "published"))}
            >
              {t(live ? "props.unpublish" : "props.publish")}
            </Button>
          ) : null}
        </div>
      </section>

      <section className={`${cabPanel} grid gap-3 p-4 sm:p-5`}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[15px] font-semibold">{t("props.photos")}</h2>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={pending}
            onClick={() => fileRef.current?.click()}
          >
            {t("props.addPhoto")}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            hidden
            data-testid="photo-input"
            onChange={(e) => {
              const files = e.currentTarget.files;
              if (!files?.length) return;
              const data = new FormData();
              for (const f of Array.from(files)) data.append("photos", f);
              e.currentTarget.value = "";
              run(() => uploadPhotos(id, data));
            }}
          />
        </div>
        {media.length ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {media.map((m) => (
              <li
                key={m.id}
                className="border-line grid gap-2 overflow-hidden rounded-xl border p-2"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/obiekty-foto/${m.id}`}
                  alt={m.alt_text ?? ""}
                  className="aspect-[4/3] w-full rounded-lg object-cover"
                />
                <div className="flex items-center justify-between gap-2 text-[12.5px]">
                  {m.is_cover ? (
                    <span className="text-ok font-semibold">{t("props.cover")}</span>
                  ) : (
                    <button
                      type="button"
                      className="text-accent font-medium"
                      disabled={pending}
                      onClick={() => run(() => setCover(id, m.id))}
                    >
                      {t("props.makeCover")}
                    </button>
                  )}
                  <button
                    type="button"
                    className="text-urgent font-medium"
                    disabled={pending}
                    onClick={() => run(() => removePhoto(id, m.id))}
                  >
                    {t("props.removePhoto")}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-ink-soft text-[14px]">{t("props.noPhotos")}</p>
        )}
      </section>

      {error ? (
        <p role="alert" className="text-urgent text-[14px]">
          {error}
        </p>
      ) : null}

      {canPublish ? (
        <Button
          type="button"
          variant="danger"
          disabled={pending}
          className="justify-self-start"
          onClick={() => {
            if (window.confirm(t("props.archiveConfirm")))
              run(
                () => archive(id),
                () => router.push("/nieruchomosci"),
              );
          }}
        >
          {t("props.archive")}
        </Button>
      ) : null}
    </div>
  );
}
