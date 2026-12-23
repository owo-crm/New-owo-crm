import { z } from "zod";

/**
 * Zoho Mail API: вход (OAuth) и запросы. Без базы, fetch передаётся снаружи: тесты работают на заглушке.
 * Документация: https://www.zoho.com/mail/help/api/ и https://www.zoho.com/accounts/protocol/oauth/multi-dc.html
 * Переменные: ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, ZOHO_REGION (eu по умолчанию).
 * Адрес возврата в консоли Zoho: https://owocrm.com/poczta/zoho/callback
 */
export type Env = Record<string, string | undefined>;
export type Fetch = typeof fetch;

/** Данные аккаунта лежат в одном регионе Zoho. Адреса только отсюда: чужому серверу секрет не уйдёт. */
export const REGIONS = {
  eu: { accounts: "https://accounts.zoho.eu", mail: "https://mail.zoho.eu" },
  com: { accounts: "https://accounts.zoho.com", mail: "https://mail.zoho.com" },
  in: { accounts: "https://accounts.zoho.in", mail: "https://mail.zoho.in" },
  au: { accounts: "https://accounts.zoho.com.au", mail: "https://mail.zoho.com.au" },
  jp: { accounts: "https://accounts.zoho.jp", mail: "https://mail.zoho.jp" },
  ca: { accounts: "https://accounts.zohocloud.ca", mail: "https://mail.zohocloud.ca" },
  sa: { accounts: "https://accounts.zoho.sa", mail: "https://mail.zoho.sa" },
} as const;
export type Region = keyof typeof REGIONS;

/** Только чтение писем и отправка. Удалять и менять письма в Zoho Hub не может. */
export const SCOPES = ["ZohoMail.accounts.READ", "ZohoMail.folders.READ", "ZohoMail.messages.READ", "ZohoMail.messages.CREATE"];

export const zohoConfigured = (env: Env) => Boolean(env.ZOHO_CLIENT_ID && env.ZOHO_CLIENT_SECRET);
export const isRegion = (value: string): value is Region => Object.hasOwn(REGIONS, value);
export const defaultRegion = (env: Env): Region => {
  const value = env.ZOHO_REGION?.trim().toLowerCase() ?? "";
  return isRegion(value) ? value : "eu";
};
/** Zoho возвращает «accounts-server», если аккаунт живёт в другом регионе. null: адрес незнакомый. */
export function regionOf(accountsServer: string | null, fallback: Region): Region | null {
  if (!accountsServer) return fallback;
  const url = accountsServer.replace(/\/$/, "");
  return (Object.keys(REGIONS) as Region[]).find((r) => REGIONS[r].accounts === url) ?? null;
}

/**
 * auth: доступ отозван. limit: слишком часто. rejected: Zoho отказал.
 * unknown: ответа нет или сервер упал, запрос мог выполниться.
 */
export type ZohoFailure = "auth" | "limit" | "rejected" | "unknown";
export class ZohoError extends Error {
  readonly kind: ZohoFailure;
  constructor(kind: ZohoFailure, detail: string) {
    super(`zoho_${kind}: ${detail.slice(0, 200)}`);
    this.kind = kind;
  }
}

export function authUrl(env: Env, redirectUri: string, state: string) {
  const query = new URLSearchParams({
    client_id: env.ZOHO_CLIENT_ID ?? "", response_type: "code", redirect_uri: redirectUri,
    scope: SCOPES.join(","), access_type: "offline", prompt: "consent", state,
  });
  return `${REGIONS[defaultRegion(env)].accounts}/oauth/v2/auth?${query}`;
}

const TIMEOUT = 25_000;
const call = async (request: Fetch, url: string, init: RequestInit) => {
  try {
    return await request(url, { ...init, redirect: "error", signal: AbortSignal.timeout(TIMEOUT) });
  } catch (error) {
    throw new ZohoError("unknown", (error as Error).name);
  }
};

const tokenSchema = z.object({ access_token: z.string().min(1), refresh_token: z.string().optional(), expires_in: z.number().optional() });
export type Token = { access: string; refresh?: string; expiresAt: Date };

async function tokenRequest(env: Env, region: Region, body: Record<string, string>, request: Fetch): Promise<Token> {
  const response = await call(request, `${REGIONS[region].accounts}/oauth/v2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env.ZOHO_CLIENT_ID ?? "", client_secret: env.ZOHO_CLIENT_SECRET ?? "", ...body }),
  });
  // Zoho отвечает на ошибки статусом 200 и полем error.
  const json = (await response.json().catch(() => null)) as { error?: unknown; error_description?: unknown } | null;
  const token = tokenSchema.safeParse(json);
  if (token.success) {
    return {
      access: token.data.access_token, refresh: token.data.refresh_token,
      expiresAt: new Date(Date.now() + (token.data.expires_in ?? 3600) * 1000),
    };
  }
  const code = String(json?.error ?? response.status);
  if (code === "invalid_code" || code === "invalid_grant") throw new ZohoError("auth", code);
  if (response.status === 429 || /too many/i.test(String(json?.error_description ?? ""))) throw new ZohoError("limit", code);
  throw new ZohoError(response.status >= 500 ? "unknown" : "rejected", code);
}

export const exchangeCode = (env: Env, region: Region, code: string, redirectUri: string, request: Fetch) =>
  tokenRequest(env, region, { grant_type: "authorization_code", code, redirect_uri: redirectUri }, request);
export const refreshAccess = (env: Env, region: Region, refreshToken: string, request: Fetch) =>
  tokenRequest(env, region, { grant_type: "refresh_token", refresh_token: refreshToken }, request);
export async function revoke(region: Region, refreshToken: string, request: Fetch) {
  await call(request, `${REGIONS[region].accounts}/oauth/v2/token/revoke?${new URLSearchParams({ token: refreshToken })}`, { method: "POST" });
}

// ───────────────────────── Запросы ─────────────────────────

/** Токен для запроса; fresh = true, если прежний не подошёл. */
export type AccessToken = (fresh: boolean) => Promise<string>;

export function zohoApi(region: Region, accessToken: AccessToken, request: Fetch) {
  const send = async (path: string, init: RequestInit & { headers?: Record<string, string> }) => {
    for (let fresh = false; ; fresh = true) {
      const token = await accessToken(fresh);
      const response = await call(request, `${REGIONS[region].mail}/api/accounts${path}`, {
        ...init, headers: { Accept: "application/json", ...init.headers, Authorization: `Zoho-oauthtoken ${token}` },
      });
      if (response.ok) return response;
      const detail = await response.text().catch(() => "");
      const denied = response.status === 401 || /INVALID_OAUTH/i.test(detail);
      if (denied && !fresh) continue;
      const kind = denied || response.status === 403 ? "auth" : response.status === 429 ? "limit" : response.status >= 500 ? "unknown" : "rejected";
      throw new ZohoError(kind, String(response.status));
    }
  };
  const json = async <T>(schema: z.ZodType<T>, path: string, init: RequestInit & { headers?: Record<string, string> } = {}) => {
    const response = await send(path, init);
    const body = z.object({ status: z.object({ code: z.number() }).optional(), data: z.unknown() })
      .safeParse(await response.json().catch(() => null));
    if (!body.success) throw new ZohoError("unknown", "bad_json");
    const code = body.data.status?.code ?? 200;
    if (code >= 400) throw new ZohoError(code === 429 ? "limit" : code >= 500 ? "unknown" : "rejected", String(code));
    const data = schema.safeParse(body.data.data);
    if (!data.success) throw new ZohoError("unknown", "bad_shape");
    return data.data;
  };
  const message = (account: string, folder: string, id: string) => `/${account}/folders/${folder}/messages/${id}`;

  return {
    accounts: () => json(z.array(accountSchema), ""),
    folders: (account: string) => json(z.array(folderSchema), `/${account}/folders`),
    list: (account: string, folder: string, start: number, limit: number) =>
      json(z.array(entrySchema), `/${account}/messages/view?${new URLSearchParams({
        folderId: folder, start: String(start), limit: String(limit), sortBy: "date", sortorder: "false", includeto: "true",
      })}`),
    content: async (account: string, folder: string, id: string) =>
      (await json(z.object({ content: z.string().nullish() }), `${message(account, folder, id)}/content`)).content ?? "",
    attachments: async (account: string, folder: string, id: string) => {
      const data = await json(attachmentsSchema, `${message(account, folder, id)}/attachmentinfo?includeInline=true`);
      return [
        ...(data.attachments ?? []).map((a) => ({ ...a, inline: false })),
        ...(data.inline ?? []).map((a) => ({ ...a, inline: true })),
      ];
    },
    download: async (account: string, folder: string, id: string, attachment: string) => {
      const response = await send(`${message(account, folder, id)}/attachments/${attachment}`, { headers: { Accept: "application/octet-stream" } });
      return Buffer.from(await response.arrayBuffer());
    },
    upload: async (account: string, file: { name: string; content: Uint8Array; inline: boolean }) => {
      const query = new URLSearchParams({ fileName: file.name, isInline: String(file.inline) });
      const data = await json(z.union([uploadSchema, z.array(uploadSchema).min(1)]), `/${account}/messages/attachments?${query}`, {
        method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: new Uint8Array(file.content),
      });
      return Array.isArray(data) ? data[0] : data;
    },
    /** replyTo: письмо Zoho, на которое отвечаем (ветка сохраняется и у клиента). */
    send: async (account: string, letter: Letter, replyTo?: string) => {
      // В ответе id письма не описан в документации: берём, если есть, иначе письмо найдёт синхронизация.
      const data = await json(z.unknown(), `/${account}/messages${replyTo ? `/${replyTo}` : ""}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...letter, mailFormat: "html", encoding: "UTF-8", askReceipt: "no", ...(replyTo && { action: "reply" }) }),
      });
      return { messageId: z.object({ messageId: idSchema }).safeParse(data).data?.messageId ?? null };
    },
  };
}
export type ZohoApi = ReturnType<typeof zohoApi>;

export type Letter = {
  fromAddress: string; toAddress: string; subject: string; content: string;
  attachments?: { storeName: string; attachmentName: string; attachmentPath: string }[];
};

/** Номера Zoho длиннее, чем точно помещается в число JS: принимаем строку или безопасное целое. */
const idSchema = z.union([z.string().regex(/^\d{1,30}$/), z.int().nonnegative().transform(String)]);
const textSchema = z.union([z.string(), z.number().transform(String)]).nullish().transform((v) => v ?? "");
const flagSchema = z.union([z.string(), z.number(), z.boolean()]).nullish().transform((v) => v === true || v === 1 || v === "1" || v === "true");

const accountSchema = z.object({
  accountId: idSchema,
  primaryEmailAddress: textSchema,
  emailAddress: z.array(z.object({ mailId: z.string() })).nullish(),
  sendMailDetails: z.array(z.object({ fromAddress: textSchema, status: z.boolean().optional() })).nullish(),
});
export type ZohoAccount = z.infer<typeof accountSchema>;
const unique = (list: string[]) => [...new Set(list.map((a) => a.trim().toLowerCase()).filter((a) => a.includes("@")))];
/** Адреса самого аккаунта: основной и псевдонимы. */
export const ownAddresses = (account: ZohoAccount) =>
  unique([account.primaryEmailAddress, ...(account.emailAddress ?? []).map((a) => a.mailId)]);
/** И ещё те, от которых он может писать. Среди них бывает адрес группы, а она не принадлежит одному аккаунту. */
export const accountAddresses = (account: ZohoAccount) =>
  unique([...ownAddresses(account), ...(account.sendMailDetails ?? []).filter((a) => a.status !== false).map((a) => a.fromAddress)]);

const folderSchema = z.object({ folderId: idSchema, folderType: textSchema, path: textSchema });
/** Главные «Inbox» и «Sent»: у своих папок тип тоже «Inbox», поэтому сначала смотрим путь. */
export function mainFolder(folders: z.infer<typeof folderSchema>[], type: "Inbox" | "Sent") {
  const same = folders.filter((f) => f.folderType === type);
  return (same.find((f) => f.path === `/${type}`) ?? same[0])?.folderId ?? null;
}

const entrySchema = z.object({
  messageId: idSchema,
  threadId: idSchema.nullish(),
  subject: textSchema, sender: textSchema, fromAddress: textSchema, toAddress: textSchema, ccAddress: textSchema,
  receivedTime: textSchema, sentDateInGMT: textSchema,
  /** «1» прочитано, «0» нет. */
  status: textSchema,
  hasAttachment: flagSchema, hasInline: flagSchema,
});
export type ZohoEntry = z.infer<typeof entrySchema>;

const attachmentSchema = z.object({ attachmentId: idSchema, attachmentName: textSchema, attachmentSize: z.coerce.number().catch(0) });
const attachmentsSchema = z.object({ attachments: z.array(attachmentSchema).nullish(), inline: z.array(attachmentSchema).nullish() });
const uploadSchema = z.object({ storeName: textSchema, attachmentName: textSchema, attachmentPath: textSchema, url: z.string().nullish() });
