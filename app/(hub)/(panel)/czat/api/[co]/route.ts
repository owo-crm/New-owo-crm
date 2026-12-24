import { z } from "zod";
import { getDb } from "@/lib/db";
import {
  getMessage, getThread, listChannels, listMessages, markRead, searchMessages, signalTyping,
} from "@/lib/hub/czat/repository";
import { getClientCard } from "@/lib/hub/poczta/repository";
import { getHubContext } from "@/lib/hub/session";
import { listOpenTasks, listTaskClients } from "@/lib/hub/tasks-repository";

const uuid = (value: string | null) => z.uuid().safeParse(value).data;
const json = (data: unknown) =>
  data === null || data === undefined
    ? new Response(null, { status: 404 })
    : Response.json(data, { headers: { "Cache-Control": "no-store" } });

/** Чтение чата из браузера. Не server actions: те выполняются по одному, а здесь нужны параллельные запросы. */
export async function GET(request: Request, { params }: RouteContext<"/czat/api/[co]">) {
  const ctx = await getHubContext();
  if (!ctx) return new Response(null, { status: 401 });
  const db = getDb();
  const { co } = await params;
  const q = new URL(request.url).searchParams;
  const id = uuid(q.get("id"));
  switch (co) {
    case "kanaly":
      return json(await listChannels(db, ctx));
    case "szukaj": {
      const query = (q.get("q") ?? "").trim().slice(0, 100);
      return json(query.length < 2 ? [] : await searchMessages(db, ctx, query));
    }
    case "odnosniki": {
      const [clients, tasks] = await Promise.all([
        listTaskClients(db, ctx.userId, ctx.organizationId),
        listOpenTasks(db, ctx.userId, ctx.organizationId),
      ]);
      return json({ clients, tasks: tasks.map((t) => ({ id: t.id, title: t.title, note: t.clientName })) });
    }
  }
  if (!id) return json(null);
  switch (co) {
    case "wiadomosci":
      return json(await listMessages(db, ctx, id, {
        before: uuid(q.get("przed")), after: uuid(q.get("po")), around: uuid(q.get("wokol")),
      }));
    case "wiadomosc":
      return json(await getMessage(db, ctx, id));
    case "watek":
      return json(await getThread(db, ctx, id));
    case "klient": {
      const [client, tasks] = await Promise.all([
        getClientCard(db, ctx.userId, ctx.organizationId, id),
        listOpenTasks(db, ctx.userId, ctx.organizationId, { clientId: id }),
      ]);
      return json(client && {
        client,
        tasks: tasks.map(({ id, title, status, dueOn, assigneeId }) => ({ id, title, status, dueOn, assigneeId })),
      });
    }
  }
  return json(null);
}

export async function POST(request: Request, { params }: RouteContext<"/czat/api/[co]">) {
  const ctx = await getHubContext();
  if (!ctx) return new Response(null, { status: 401 });
  const id = uuid(new URL(request.url).searchParams.get("id"));
  const { co } = await params;
  if (!id) return json(null);
  if (co === "pisze") await signalTyping(getDb(), ctx, id);
  else if (co === "przeczytane") await markRead(getDb(), ctx, id);
  else return json(null);
  return new Response(null, { status: 204 });
}
