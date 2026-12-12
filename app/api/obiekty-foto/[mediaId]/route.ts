import { z } from "zod";
import { getPhotoFile } from "@/lib/realestate/queries";
import { objectStorage } from "@/lib/platform/files/service";

/** Zdjęcie nieruchomości dla zalogowanego członka firmy (podgląd w CRM). */
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/obiekty-foto/[mediaId]">,
) {
  const { mediaId } = await params;
  if (!z.uuid().safeParse(mediaId).success) return new Response(null, { status: 404 });
  const file = await getPhotoFile(mediaId);
  const storage = objectStorage();
  if (!file || !storage) return new Response(null, { status: 404 });
  const body = await storage.get(file.storage_key);
  if (!body) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": file.content_type,
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
