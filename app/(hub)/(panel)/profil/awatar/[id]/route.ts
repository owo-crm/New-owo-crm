import { z } from "zod";
import { readProfileAvatar } from "@/lib/avatars/repository";
import { getDb } from "@/lib/db";
import { getHubContext } from "@/lib/hub/session";

/** Фото партнёра: только для вошедших в Hub, чужие отсекает RLS. В адресе версия (?v=), поэтому кэш долгий. */
export async function GET(_request: Request, { params }: RouteContext<"/profil/awatar/[id]">) {
  const ctx = await getHubContext();
  if (!ctx) return new Response(null, { status: 401 });
  const { id } = await params;
  const photo = z.uuid().safeParse(id).success ? await readProfileAvatar(getDb(), ctx.userId, id) : null;
  if (!photo) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(photo.content), {
    headers: {
      "Content-Type": photo.content_type,
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}
