import { z } from "zod";
import { getDb } from "@/lib/db";
import { INLINE_IMAGES } from "@/lib/hub/czat/chat";
import { getFile } from "@/lib/hub/czat/repository";
import { getHubContext } from "@/lib/hub/session";

/** Файл из чата: только тем, кому виден канал. Картинки показываются, остальное скачивается. */
export async function GET(_request: Request, { params }: RouteContext<"/czat/plik/[id]">) {
  const ctx = await getHubContext();
  if (!ctx) return new Response(null, { status: 401 });
  const { id } = await params;
  const file = z.uuid().safeParse(id).success ? await getFile(getDb(), ctx, id) : null;
  if (!file) return new Response(null, { status: 404 });
  const image = INLINE_IMAGES.includes(file.mime);
  return new Response(new Uint8Array(file.content), {
    headers: {
      "Content-Type": image ? file.mime : "application/octet-stream",
      "Content-Disposition": `${image ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(file.name).replace(/'/g, "%27")}`,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
