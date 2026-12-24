import type { CSSProperties } from "react";
import { hubAvatarUrl, initials, type HubProfile } from "@/lib/hub/profile";

/** Тон из строки: у каждого партнёра и клиента свой, одинаковый на всех страницах. */
export const hueOf = (key: string) => [...key].reduce((h, c) => (h * 131 + c.charCodeAt(0)) % 360, 7);

/** Что нужно знать о человеке, чтобы показать его аватар. */
export type AvatarProfile = Pick<HubProfile, "userId" | "firstName" | "lastName" | "email" | "avatarVersion">;

/** Фото человека, а без него инициалы. Инициалы лежат под фото: видны, пока оно грузится или если не загрузилось. */
export function Avatar({
  profile,
  size = 28,
  title,
}: {
  profile: AvatarProfile;
  size?: number;
  /** Подсказка при наведении. Без неё аватар декоративный: имя должно стоять рядом. */
  title?: string;
}) {
  const photo = hubAvatarUrl(profile);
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
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" width={size} height={size} decoding="async" />
      )}
    </span>
  );
}
