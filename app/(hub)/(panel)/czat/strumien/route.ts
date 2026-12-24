import { getHubContext } from "@/lib/hub/session";
import type { ChatEvent } from "@/lib/hub/czat/chat";
import { subscribe } from "@/lib/hub/czat/live";

export const dynamic = "force-dynamic";

const PING = 25_000;
/** Потом браузер подключается заново, и доступ проверяется ещё раз: убрали человека из Hub → поток закончится. */
const MAX_AGE = 10 * 60_000;

/** Поток событий чата (Server-Sent Events). */
export async function GET(request: Request) {
  const ctx = await getHubContext();
  if (!ctx) return new Response(null, { status: 401 });
  const encoder = new TextEncoder();
  let stop = () => {};
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let open = true;
      let leave = () => {};
      const write = (text: string) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(text));
        } catch {
          stop();
        }
      };
      const ping = setInterval(() => write(": ping\n\n"), PING);
      const age = setTimeout(() => stop(), MAX_AGE);
      stop = () => {
        if (!open) return;
        open = false;
        clearInterval(ping);
        clearTimeout(age);
        leave();
        try {
          controller.close();
        } catch {
          // Браузер уже закрыл поток.
        }
      };
      request.signal.addEventListener("abort", () => stop());
      write("retry: 2000\n\n");
      try {
        const off = await subscribe({
          userId: ctx.userId,
          organizationId: ctx.organizationId,
          send: (event: ChatEvent) => write(`data: ${JSON.stringify(event)}\n\n`),
          close: () => stop(),
        });
        if (open) leave = off;
        else off();
      } catch {
        stop();
      }
    },
    cancel: () => stop(),
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      // no-transform: иначе сжатие next start копит события и отдаёт их пачкой.
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
