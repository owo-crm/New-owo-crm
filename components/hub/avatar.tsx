import { initials, type HubProfile } from "@/lib/hub/profile";

// Спокойные цвета без «неона»: у каждого партнёра свой, по его id (решение 071).
const COLORS = ["#4B3FD6", "#0E8F6A", "#B5532E", "#7A3FB8", "#2F6FB5", "#9A7A12"];

export function avatarColor(userId: string) {
  let h = 0;
  for (const c of userId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return COLORS[h % COLORS.length];
}

export function Avatar({
  profile,
  size = 28,
}: {
  profile: Pick<HubProfile, "userId" | "firstName" | "lastName" | "email">;
  size?: number;
}) {
  return (
    <span
      aria-hidden
      className="grid flex-none place-items-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.39), background: avatarColor(profile.userId) }}
    >
      {initials(profile)}
    </span>
  );
}
