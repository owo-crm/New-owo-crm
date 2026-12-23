import { getDb } from "@/lib/db";
import { getHubContext } from "@/lib/hub/session";
import { saveFile } from "@/lib/hub/poczta/repository";
import { MAX_FILE } from "@/lib/hub/poczta/types";

/** Загрузка файла к письму. Отдельный маршрут, а не server action: у них лимит тела 1 МБ. */
export async function POST(request: Request) {
  const ctx = await getHubContext();
  if (!ctx) return new Response(null, { status: 401 });
  if (Number(request.headers.get("content-length") ?? 0) > MAX_FILE + 100_000) return new Response(null, { status: 413 });
  const file = (await request.formData().catch(() => null))?.get("file");
  if (!(file instanceof File) || !file.name) return new Response(null, { status: 400 });
  if (file.size > MAX_FILE) return new Response(null, { status: 413 });
  const saved = await saveFile(getDb(), ctx.userId, ctx.organizationId, {
    name: file.name.replace(/[\u0000-\u001f\u007f/\\]/g, "_").slice(-200),
    mime: /^[\w.+-]+\/[\w.+-]+$/.test(file.type) ? file.type.slice(0, 120) : "application/octet-stream",
    content: Buffer.from(await file.arrayBuffer()),
  });
  return Response.json(saved);
}
