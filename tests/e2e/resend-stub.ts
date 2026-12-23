import { createServer, type Server } from "node:http";

/**
 * Заглушка API Resend для e2e: принимает POST /emails и хранит письма в памяти.
 * GET /last?to=адрес отдаёт последнее письмо на этот адрес. Ничего никуда не отправляет.
 */
export const RESEND_STUB_PORT = 3998;

type Mail = { to: string[]; subject: string; text: string };

export function startResendStub(port: number): Promise<Server> {
  const mails: Mail[] = [];
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://stub");
    if (req.method === "POST" && url.pathname === "/emails") {
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () => {
        mails.push(JSON.parse(body) as Mail);
        res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ id: `stub-${mails.length}` }));
      });
      return;
    }
    if (req.method === "GET" && url.pathname === "/last") {
      const to = url.searchParams.get("to");
      const mail = [...mails].reverse().find((m) => m.to.includes(to ?? ""));
      res.writeHead(mail ? 200 : 404, { "content-type": "application/json" }).end(JSON.stringify(mail ?? null));
      return;
    }
    res.writeHead(404).end();
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve(server)));
}

/** Код из последнего письма (шесть цифр, в письме «123 456»). */
export async function lastCode(to: string) {
  const res = await fetch(`http://127.0.0.1:${RESEND_STUB_PORT}/last?to=${encodeURIComponent(to)}`);
  if (!res.ok) throw new Error(`brak maila do ${to}`);
  const mail = (await res.json()) as Mail;
  const match = /(\d{3}) (\d{3})/.exec(mail.subject);
  if (!match) throw new Error(`brak kodu w temacie: ${mail.subject}`);
  return match[1] + match[2];
}
