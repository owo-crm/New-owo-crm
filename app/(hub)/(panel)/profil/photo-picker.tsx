"use client";

import { useRef, useState, useTransition } from "react";
import { ImagePlus } from "lucide-react";
import { Avatar } from "@/components/hub/avatar";
import { saveHubAvatar } from "@/lib/hub/actions";
import type { HubProfile } from "@/lib/hub/profile";

export type PhotoCopy = {
  label: string;
  hint: string;
  add: string;
  change: string;
  remove: string;
  unreadable: string;
  failed: string;
  saving: string;
};

const SIZE = 256;

/** Квадрат 256×256 из любого фото. У вертикальных снимков берём часть выше середины: там обычно лицо. */
async function squarePhoto(file: File): Promise<Blob | null> {
  const image = await createImageBitmap(file).catch(() => null);
  if (!image) return null;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d")!;
  // JPEG без прозрачности: под прозрачный PNG кладём белый фон, иначе он станет чёрным.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.imageSmoothingQuality = "high";
  const side = Math.min(image.width, image.height);
  ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 3, side, side, 0, 0, SIZE, SIZE);
  image.close();
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
}

/** Своё фото: сохраняется сразу после выбора файла, без кнопки «Zapisz». */
export function PhotoPicker({ profile, copy }: { profile: HubProfile; copy: PhotoCopy }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const save = (file: File | null) =>
    start(async () => {
      setError(undefined);
      const form = new FormData();
      if (file) {
        const photo = await squarePhoto(file);
        if (!photo) return setError(copy.unreadable);
        form.set("file", photo, "photo.jpg");
      }
      const result = await saveHubAvatar(form).catch(() => ({ ok: false as const, error: copy.failed }));
      if (!result.ok) setError(result.error);
    });

  return (
    <div role="group" aria-labelledby="photo-label" className="flex items-center gap-4">
      <Avatar profile={profile} size={76} />
      <div className="min-w-0">
        <p id="photo-label" className="hub-label">
          {copy.label}
        </p>
        <input
          ref={input}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            // Сбрасываем поле: тот же файл можно выбрать ещё раз.
            e.target.value = "";
            if (file) save(file);
          }}
        />
        <div className="flex flex-wrap items-center gap-1">
          <button type="button" className="hub-btn" disabled={pending} onClick={() => input.current?.click()}>
            <ImagePlus size={16} strokeWidth={1.75} />
            {pending ? copy.saving : profile.avatarVersion ? copy.change : copy.add}
          </button>
          {profile.avatarVersion && (
            <button type="button" className="hub-btn hub-btn-ghost" disabled={pending} onClick={() => save(null)}>
              {copy.remove}
            </button>
          )}
        </div>
        {error ? (
          <p role="alert" className="hub-error">
            {error}
          </p>
        ) : (
          <p className="hub-hint">{copy.hint}</p>
        )}
      </div>
    </div>
  );
}
