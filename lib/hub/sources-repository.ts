import { asService, one, type Database, type Queryable } from "../db/core.ts";
import { googleAccessToken, googleOAuthConfigured } from "../ads/google-oauth.ts";
import { fetchMetaAccounts, metaConfigured } from "../ads/platforms.ts";
import { fetchSeoDaily, fetchSites } from "../ads/search-console.ts";
import { decryptSecret, encryptSecret } from "../mail/secret.ts";
import type { Who } from "./clients-repository.ts";
import {
  metaId,
  siteHost,
  siteLabel,
  type Available,
  type AvailableSource,
  type ClientSource,
  type ClientSources,
  type Comparison,
  type Crm,
  type PlatformState,
  type SourcePlatform,
} from "./sources.ts";

/**
 * Подключения Hub и привязка аккаунтов к клиентам (решение 076).
 * Работает от имени сервера: цифры лежат в фирмах клиентов, куда партнёры не входят.
 * Поэтому каждая функция сама ограничивает запрос фирмой Hub, а вызывающий обязан сначала пройти requireHub().
 */
type Env = Record<string, string | undefined>;
type Fetch = typeof fetch;

export type SourceError = "gone" | "unavailable" | "taken" | "otherCrm" | "sameSite" | "hasSources" | "crmTaken" | "google";
type Result = { ok: true } | { ok: false; error: SourceError };
const fail = (error: SourceError): Result => ({ ok: false, error });
const OK: Result = { ok: true };

/* ───────────── Вход Google ───────────── */

export function getGoogleConnection(db: Database, { organizationId }: Who) {
  return one<{ email: string | null; connectedAt: string }>(
    db,
    `select email, connected_at as "connectedAt" from hub.connections where organization_id = $1 and provider = 'google'`,
    [organizationId],
  );
}

export async function saveGoogleConnection(db: Database, who: Who, refreshToken: string, email: string | null, key?: string) {
  await db.query(
    `insert into hub.connections (organization_id, provider, secret_enc, email, connected_by)
     values ($1, 'google', $2, $3, $4)
     on conflict (organization_id, provider) do update
       set secret_enc = excluded.secret_enc, email = excluded.email, connected_by = excluded.connected_by, connected_at = now()`,
    [who.organizationId, encryptSecret(refreshToken, key), email, who.userId],
  );
}

export async function deleteGoogleConnection(db: Database, { organizationId }: Who) {
  await db.query("delete from hub.connections where organization_id = $1 and provider = 'google'", [organizationId]);
}

/** Токен доступа Google от входа Hub. null = Hub ещё не подключён к Google. */
export async function hubGoogleToken(db: Database, env: Env, organizationId: string, fetchImpl: Fetch = fetch) {
  if (!googleOAuthConfigured(env)) return null;
  const row = await one<{ secret_enc: string }>(
    db,
    "select secret_enc from hub.connections where organization_id = $1 and provider = 'google'",
    [organizationId],
  );
  return row ? googleAccessToken(env, decryptSecret(row.secret_enc, env.MAIL_SECRET_KEY), fetchImpl) : null;
}

/* ───────────── Что доступно агентству ───────────── */

type Found = Pick<AvailableSource, "externalId" | "name" | "currency">;

const metaAccounts = async (env: Env, fetchImpl: Fetch): Promise<Found[]> =>
  (await fetchMetaAccounts(env, fetchImpl)).map((a) => ({ externalId: metaId(a.id), name: a.name, currency: a.currency }));

async function googleSites(db: Database, env: Env, organizationId: string, fetchImpl: Fetch): Promise<Found[] | null> {
  const token = await hubGoogleToken(db, env, organizationId, fetchImpl);
  return token ? (await fetchSites(token, fetchImpl)).map((s) => ({ externalId: s, name: siteLabel(s), currency: "PLN" })) : null;
}

export async function listAvailable(db: Database, env: Env, { organizationId }: Who, fetchImpl: Fetch = fetch): Promise<Available> {
  const { rows: taken } = await db.query<{ platform: SourcePlatform; external_id: string; id: string; name: string }>(
    `select s.platform, s.external_id, c.id, c.name from hub.client_sources s
       join hub.clients c on c.organization_id = s.organization_id and c.id = s.client_id
      where s.organization_id = $1`,
    [organizationId],
  );
  const state = async (platform: SourcePlatform, configured: boolean, load: () => Promise<Found[] | null>): Promise<PlatformState> => {
    if (!configured) return { configured, connected: false, error: null, items: [] };
    try {
      const found = await load();
      const items = (found ?? []).map((f) => {
        const owner = taken.find((x) => x.platform === platform && x.external_id === f.externalId);
        return { ...f, platform, clientId: owner?.id ?? null, clientName: owner?.name ?? null };
      });
      items.sort((a, b) => a.name.localeCompare(b.name, "pl"));
      return { configured, connected: found !== null, error: null, items };
    } catch (e) {
      return { configured, connected: false, error: (e as Error).message.slice(0, 300), items: [] };
    }
  };
  const [meta, search_console] = await Promise.all([
    state("meta", metaConfigured(env), () => metaAccounts(env, fetchImpl)),
    state("search_console", googleOAuthConfigured(env), () => googleSites(db, env, organizationId, fetchImpl)),
  ]);
  return { meta, search_console };
}

/* ───────────── Клиент ───────────── */

export async function getClientSources(db: Database, { organizationId }: Who, clientId: string): Promise<ClientSources> {
  const [crm, crms, sources] = await Promise.all([
    one<Crm>(
      db,
      `select o.id, o.name from hub.clients c join public.organizations o on o.id = c.crm_organization_id
        where c.organization_id = $1 and c.id = $2`,
      [organizationId, clientId],
    ),
    // Свободные CRM: одна CRM принадлежит одному клиенту.
    db.query<Crm>(
      `select o.id, o.name from public.organizations o
        where o.industry_preset <> 'hub'
          and not exists (select 1 from hub.clients c
                           where c.organization_id = $1 and c.crm_organization_id = o.id and c.id <> $2)
        order by lower(o.name), o.id`,
      [organizationId, clientId],
    ),
    db.query<ClientSource>(
      `select s.id, s.platform, s.external_id as "externalId", a.name, a.currency, s.use_hub as "useHub",
              s.hub_error as "hubError", a.status <> 'active' as paused,
              a.last_synced_at as "lastSyncedAt", a.last_error as "lastError",
              coalesce(p.clicks, q.clicks, 0)::int as clicks, coalesce(p.impressions, q.impressions, 0)::int as impressions,
              coalesce(p.spend, 0)::int as spend, coalesce(p.leads, 0)::int as leads, q.position::float8 as position
         from hub.client_sources s
         join public.ad_accounts a on a.id = s.ad_account_id
         left join lateral (
           select sum(clicks) as clicks, sum(impressions) as impressions, sum(spend_grosze) as spend, sum(platform_leads) as leads
             from public.ad_spend where ad_account_id = a.id and date > current_date - 30) p on s.platform = 'meta'
         left join lateral (
           select sum(clicks) as clicks, sum(impressions) as impressions,
                  round(sum(position * impressions) / nullif(sum(impressions) filter (where position is not null), 0), 1) as position
             from public.seo_daily where ad_account_id = a.id and date > current_date - 30) q on s.platform = 'search_console'
        where s.organization_id = $1 and s.client_id = $2
        order by s.platform, lower(a.name), s.id`,
      [organizationId, clientId],
    ),
  ]);
  return { crm, crms: crms.rows, sources: sources.rows };
}

const lockClient = (tx: Queryable, organizationId: string, clientId: string) =>
  one<{ crm: string | null }>(
    tx,
    "select crm_organization_id as crm from hub.clients where organization_id = $1 and id = $2 for update",
    [organizationId, clientId],
  );

/** Чья CRM показывает цифры. Меняется, только пока аккаунты не привязаны: иначе история осталась бы в старой CRM. */
export function setClientCrm(db: Database, { organizationId }: Who, clientId: string, crmId: string | null): Promise<Result> {
  return asService(db, async (tx) => {
    const client = await lockClient(tx, organizationId, clientId);
    if (!client) return fail("gone");
    if (client.crm === crmId) return OK;
    if (await one(tx, "select 1 from hub.client_sources where organization_id = $1 and client_id = $2 limit 1", [organizationId, clientId]))
      return fail("hasSources");
    if (crmId) {
      if (!(await one(tx, "select 1 from public.organizations where id = $1 and industry_preset <> 'hub'", [crmId]))) return fail("gone");
      if (await one(tx, "select 1 from hub.clients where organization_id = $1 and crm_organization_id = $2", [organizationId, crmId]))
        return fail("crmTaken");
    }
    await tx.query("update hub.clients set crm_organization_id = $3 where organization_id = $1 and id = $2", [organizationId, clientId, crmId]);
    return OK;
  });
}

type Account = { id: string; organization_id: string; external_id: string; status: string };

/**
 * Привязывает аккаунт к клиенту. Если он уже есть в CRM клиента, запись остаётся та же: история не теряется
 * и не удваивается. Возвращает фирму и аккаунт, чтобы сразу загрузить данные.
 */
export async function attachSource(
  db: Database,
  env: Env,
  who: Who,
  clientId: string,
  platform: SourcePlatform,
  externalId: string,
  fetchImpl: Fetch = fetch,
): Promise<{ ok: true; organizationId: string; accountId: string } | { ok: false; error: SourceError }> {
  const { organizationId } = who;
  // Список из браузера не доказательство: спрашиваем платформу ещё раз.
  const found = (await listAvailable(db, env, who, fetchImpl))[platform].items.find((i) => i.externalId === externalId);
  if (!found) return { ok: false, error: "unavailable" };
  return asService(db, async (tx) => {
    const client = await lockClient(tx, organizationId, clientId);
    if (!client) return { ok: false, error: "gone" };
    if (await one(tx, "select 1 from hub.client_sources where organization_id = $1 and platform = $2 and external_id = $3", [organizationId, platform, externalId]))
      return { ok: false, error: "taken" };
    const target = client.crm ?? organizationId;
    const { rows } = await tx.query<Account>(
      "select id, organization_id, external_id, status from public.ad_accounts where platform = $1 and external_id is not null",
      [platform],
    );
    const same = rows.filter((a) => (platform === "meta" ? metaId(a.external_id) : a.external_id) === externalId);
    // Этот же аккаунт показывает другая CRM: сначала надо разобраться, чей он.
    if (same.some((a) => a.organization_id !== target && a.organization_id !== organizationId)) return { ok: false, error: "otherCrm" };
    // Домен и адрес с https в Search Console: один сайт, цифры сложились бы вдвое.
    if (
      platform === "search_console" &&
      rows.some(
        (a) =>
          a.organization_id === target && a.status === "active" && a.external_id !== externalId && siteHost(a.external_id) === siteHost(externalId),
      )
    )
      return { ok: false, error: "sameSite" };
    const existing = same.find((a) => a.organization_id === target);
    const working = existing?.status === "active";
    let accountId = existing?.id;
    if (accountId) {
      if (!working) await tx.query("update public.ad_accounts set status = 'active', last_synced_at = null where id = $1", [accountId]);
    } else {
      const created = await one<{ id: string }>(
        tx,
        `insert into public.ad_accounts (organization_id, platform, external_id, name, currency) values ($1, $2, $3, $4, $5) returning id`,
        [target, platform, platform === "meta" ? `act_${externalId}` : externalId, found.name.slice(0, 120), found.currency],
      );
      accountId = created!.id;
    }
    await tx.query(
      `insert into hub.client_sources (organization_id, client_id, platform, external_id, ad_account_id, use_hub, pause_on_detach)
       values ($1, $2, $3, $4, $5, $6, $7)`,
      // Сайт, который уже загружался прежним входом, переключают отдельно, после сравнения цифр.
      [organizationId, clientId, platform, externalId, accountId, platform === "meta" || !working, !working],
    );
    return { ok: true, organizationId: target, accountId };
  });
}

/** Отвязывает аккаунт. Загруженные цифры остаются. */
export function detachSource(db: Database, { organizationId }: Who, clientId: string, sourceId: string): Promise<Result> {
  return asService(db, async (tx) => {
    const row = await one<{ ad_account_id: string; pause_on_detach: boolean }>(
      tx,
      `delete from hub.client_sources where organization_id = $1 and client_id = $2 and id = $3 returning ad_account_id, pause_on_detach`,
      [organizationId, clientId, sourceId],
    );
    if (!row) return fail("gone");
    if (row.pause_on_detach) await tx.query("update public.ad_accounts set status = 'paused' where id = $1", [row.ad_account_id]);
    return OK;
  });
}

const day = (now: Date, minus: number) => new Date(now.getTime() - minus * 86_400_000).toISOString().slice(0, 10);

/** Читает сайт входом Hub и сравнивает с тем, что уже лежит в CRM. Ничего не меняет. */
export async function compareSource(
  db: Database,
  env: Env,
  { organizationId }: Who,
  clientId: string,
  sourceId: string,
  now = new Date(),
  fetchImpl: Fetch = fetch,
): Promise<{ ok: true; comparison: Comparison } | { ok: false; error: SourceError; detail?: string }> {
  const source = await one<{ external_id: string; ad_account_id: string }>(
    db,
    `select external_id, ad_account_id from hub.client_sources
      where organization_id = $1 and client_id = $2 and id = $3 and platform = 'search_console'`,
    [organizationId, clientId, sourceId],
  );
  if (!source) return { ok: false, error: "gone" };
  // Последние три дня Google ещё уточняет: их не сравниваем.
  const [from, to] = [day(now, 30), day(now, 4)];
  let rows;
  try {
    const token = await hubGoogleToken(db, env, organizationId, fetchImpl);
    if (!token) return { ok: false, error: "google" };
    rows = await fetchSeoDaily(source.external_id, from, to, token, fetchImpl);
  } catch (e) {
    return { ok: false, error: "google", detail: (e as Error).message.slice(0, 300) };
  }
  const crm = await one<{ clicks: number; impressions: number }>(
    db,
    `select coalesce(sum(clicks), 0)::int as clicks, coalesce(sum(impressions), 0)::int as impressions
       from public.seo_daily where ad_account_id = $1 and date between $2::date and $3::date`,
    [source.ad_account_id, from, to],
  );
  const sum = (key: "clicks" | "impressions") => rows.reduce((n, r) => n + r[key], 0);
  return { ok: true, comparison: { from, to, hub: { clicks: sum("clicks"), impressions: sum("impressions") }, crm: crm! } };
}

/** Каким входом загружать сайт. Включить Hub можно, только если он этот сайт действительно читает. */
export async function setUseHub(
  db: Database,
  env: Env,
  who: Who,
  clientId: string,
  sourceId: string,
  useHub: boolean,
  fetchImpl: Fetch = fetch,
): Promise<{ ok: true } | { ok: false; error: SourceError; detail?: string }> {
  if (useHub) {
    const check = await compareSource(db, env, who, clientId, sourceId, new Date(), fetchImpl);
    if (!check.ok) return check;
  }
  const { rows } = await db.query(
    `update hub.client_sources set use_hub = $4, hub_error = null
      where organization_id = $1 and client_id = $2 and id = $3 and platform = 'search_console' returning id`,
    [who.organizationId, clientId, sourceId, useHub],
  );
  return rows.length ? OK : fail("gone");
}
