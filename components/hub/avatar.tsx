import type { CSSProperties } from "react";
import { initials, type HubProfile } from "@/lib/hub/profile";

/** Тон из строки: у каждого партнёра и клиента свой, одинаковый на всех страницах. */
export const hueOf = (key: string) => [...key].reduce((h, c) => (h * 131 + c.charCodeAt(0)) % 360, 7);

export function Avatar({
  profile,
  size = 28,
  title,
}: {
  profile: Pick<HubProfile, "userId" | "firstName" | "lastName" | "email">;
  size?: number;
  /** Подсказка при наведении. Без неё аватар декоративный: имя должно стоять рядом. */
  title?: string;
}) {
  return (
    <span
      title={title}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className="hub-av"
      style={
        { "--h": hueOf(profile.email), width: size, height: size, fontSize: Math.round(size * 0.4) } as CSSProperties
      }
    >
      {initials(profile)}
    </span>
  );
}
