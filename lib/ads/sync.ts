import type { Database } from "../db/core.ts";
import {
  fetchGoogleSpend,
  fetchMetaBalance,
  fetchMetaSpend,
  googleConfigured,
  metaConfigured,
  type SpendRow,
} from "./platforms.ts";
import {
  fetchSeoDaily,
  fetchSeoStatus,
  searchConsoleConfigured,
  serviceAccountToken,
} from "./search-console.ts";
import { googleAccessToken, googleOAuthConfigured } from "./google-oauth.ts";
import { decryptSecret } from "../mail/secret.ts";
import { hubGoogleToken } from "../hub/sources-repository.ts";

/**
 * Ежедневная синхронизация расходов (решение 046): аккаунты Meta/Google, не обновлявшиеся
 * 20+ часов, получают расходы за последние 30 дней (платформы задним числом уточняют цифры).
 * Ошибка одного аккаунта не мешает остальным — пишется в ad_accounts.last_error.
 */
export async function syncAdAccounts(
  db: Database,
  env: Record<string, string | undefined>,
  now = new Date(),
  fetchImpl: typeof fetch = fetch,
  /** Кнопка «Pobierz teraz»: только аккаунты одного бизнеса (или один из них) и пауза 5 минут вместо часа. */
  only?: { organizationId: string; accountId?: string },
) {
  const platforms = [
    metaConfigured(env) ? "meta" : null,
    googleConfigured(env) ? "google" : null,
    searchConsoleConfigured(env) || googleOAuthConfigured(env) ? "search_console" : null,
  ].filter(Boolean);
  if (!platforms.length) return { synced: 0, failed: 0, skipped: true, rows: 0 };
  const { rows: accounts } = await db.query<{
    id: string;
    organization_id: string;
    platform: "meta" | "google" | "search_console";
    external_id: string;
    hub_id: string | null;
  }>(
    // hub_id: сайт читаем входом OWO Hub (решение 076), иначе входом самой фирмы.
    `select id, organization_id, platform, external_id,
            (select s.organization_id from hub.client_sources s where s.ad_account_id = a.id and s.use_hub) as hub_id
     from public.ad_accounts a
     where status = 'active' and external_id is not null and platform = any($1::text[])
       and (last_synced_at is null or last_synced_at < now() - $2::interval)
       and ($3::uuid is null or organization_id = $3)
       and ($4::uuid is null or id = $4)
     order by last_synced_at nulls first limit 50`,
    [platforms, only ? "5 minutes" : "55 minutes", only?.organizationId ?? null, only?.accountId ?? null],
  );
  const day = (d: Date) => d.toISOString().slice(0, 10);
  const to = day(now);
  // Ручной запуск берёт 13 месяцев истории (видно прошлые кампании), ежедневный — 30 дней.
  const from = day(new Date(now.getTime() - (only ? 400 : 30) * 86_400_000));
  let rowsSaved = 0;
  let synced = 0;
  let failed = 0;
  let saToken: string | null = null;
  const orgTokens = new Map<string, string>();
  // Token SC: logowanie Google firmy (OAuth), a gdy go brak — konto usługi z kluczem.
  const scTokenFor = async (orgId: string) => {
    const cached = orgTokens.get(orgId);
    if (cached) return cached;
    if (googleOAuthConfigured(env)) {
      const { rows } = await db.query<{ refresh_token_enc: string }>(
        "select refresh_token_enc from public.google_connections where organization_id = $1",
        [orgId],
      );
      if (rows[0]) {
        const token = await googleAccessToken(env, decryptSecret(rows[0].refresh_token_enc, env.MAIL_SECRET_KEY), fetchImpl);
        orgTokens.set(orgId, token);
        return token;
      }
    }
    if (!searchConsoleConfigured(env))
      throw new Error("Search Console: kliknij „Połącz z Google” w Ustawieniach → Reklama");
    saToken ??= await serviceAccountToken(env, fetchImpl, now.getTime());
    return saToken;
  };
  const readSeo = async (site: string, token: string) => ({
    scToken: token,
    seo: await fetchSeoDaily(site, from, to, token, fetchImpl),
  });
  let hubToken: Promise<string | null> | undefined;
  // Hub не смог (вход истёк, нет доступа к сайту) → берём прежний вход фирмы, а ошибку показываем в Hub.
  const readSeoViaHub = async (a: { id: string; organization_id: string; external_id: string }, hubId: string) => {
    let result;
    let hubError: string | null = null;
    try {
      const token = await (hubToken ??= hubGoogleToken(db, env, hubId, fetchImpl));
      if (!token) throw new Error("Google: OWO Hub nie jest połączony z kontem Google");
      result = await readSeo(a.external_id, token);
    } catch (e) {
      hubError = (e as Error).message.slice(0, 500);
      result = await scTokenFor(a.organization_id)
        .then((token) => readSeo(a.external_id, token))
        .catch(() => Promise.reject(e));
    } finally {
      await db.query("update hub.client_sources set hub_error = $2 where ad_account_id = $1 and hub_error is distinct from $2", [a.id, hubError]);
    }
    return result;
  };
  for (const a of accounts) {
    try {
      if (a.platform === "search_console") {
        const { scToken, seo } = a.hub_id
          ? await readSeoViaHub(a, a.hub_id)
          : await readSeo(a.external_id, await scTokenFor(a.organization_id));
        const status = await fetchSeoStatus(a.external_id, scToken, fetchImpl).catch((e: Error) => ({
          error: e.message.slice(0, 300),
        }));
        rowsSaved += seo.length;
        await db.transaction(async (tx) => {
          for (const r of seo)
            await tx.query(
              `insert into public.seo_daily (organization_id, ad_account_id, date, clicks, impressions, position, updated_at)
               values ($1,$2,$3::date,$4,$5,$6, now())
               on conflict (ad_account_id, date) do update set clicks = excluded.clicks,
                 impressions = excluded.impressions, position = excluded.position, updated_at = now()`,
              [a.organization_id, a.id, r.date, r.clicks, r.impressions, r.position],
            );
          await tx.query(
            "update public.ad_accounts set last_synced_at = now(), last_error = null, seo_status = $2 where id = $1",
            [a.id, JSON.stringify(status)],
          );
        });
        synced++;
        continue;
      }
      const rows: SpendRow[] =
        a.platform === "meta"
          ? await fetchMetaSpend(a.external_id, from, to, env, fetchImpl)
          : await fetchGoogleSpend(a.external_id, from, to, env, fetchImpl);
      rowsSaved += rows.length;
      await db.transaction(async (tx) => {
        for (const r of rows)
          await tx.query(
            `insert into public.ad_spend (organization_id, ad_account_id, date, campaign_id, campaign_name, spend_grosze, impressions, clicks, platform_leads, updated_at)
             values ($1,$2,$3::date,$4,$5,$6,$7,$8,$9, now())
             on conflict (ad_account_id, date, campaign_id) do update set campaign_name = excluded.campaign_name,
               spend_grosze = excluded.spend_grosze, impressions = excluded.impressions, clicks = excluded.clicks,
               platform_leads = excluded.platform_leads, updated_at = now()`,
            [
              a.organization_id,
              a.id,
              r.date,
              r.campaignId,
              r.campaignName.slice(0, 200),
              r.spendGrosze,
              r.impressions,
              r.clicks,
              r.platformLeads,
            ],
          );
        await tx.query(
          "update public.ad_accounts set last_synced_at = now(), last_error = null where id = $1",
          [a.id],
        );
      });
      synced++;
    } catch (error) {
      failed++;
      await db.query(
        "update public.ad_accounts set last_synced_at = now(), last_error = $2 where id = $1",
        [a.id, (error as Error).message.slice(0, 500)],
      );
    }
  }
  return { synced, failed, skipped: false, rows: rowsSaved };
}

/** Баланс аккаунтов Meta — раз в час (ошибка пишется в balance.error и не мешает остальным). */
export async function syncAdBalances(
  db: Database,
  env: Record<string, string | undefined>,
  fetchImpl: typeof fetch = fetch,
  only?: { organizationId: string },
) {
  if (!metaConfigured(env)) return { updated: 0 };
  const { rows } = await db.query<{ id: string; external_id: string }>(
    `select id, external_id from public.ad_accounts
     where status = 'active' and platform = 'meta' and external_id is not null
       and (balance_at is null or balance_at < now() - $1::interval)
       and ($2::uuid is null or organization_id = $2)
     order by balance_at nulls first limit 20`,
    [only ? "1 minute" : "1 hour", only?.organizationId ?? null],
  );
  let updated = 0;
  for (const a of rows) {
    let balance: unknown;
    try {
      balance = await fetchMetaBalance(a.external_id, env, fetchImpl);
      updated++;
    } catch (error) {
      balance = { error: (error as Error).message.slice(0, 300) };
    }
    await db.query("update public.ad_accounts set balance = $2, balance_at = now() where id = $1", [a.id, JSON.stringify(balance)]);
  }
  return { updated };
}
