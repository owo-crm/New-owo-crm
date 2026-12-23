import { Suspense } from "react";
import type { Metadata } from "next";
import { ConnectionCard, GoogleButtons } from "@/components/hub/polaczenia/connections";
import { PageTitle } from "@/components/hub/ui";
import { getDb } from "@/lib/db";
import { fill } from "@/lib/hub/fill";
import { requireHub } from "@/lib/hub/session";
import { getGoogleConnection, listAvailable } from "@/lib/hub/sources-repository";
import pl from "@/messages/pl.json";

const copy = pl.hub.connections;
export const metadata: Metadata = { title: copy.title };

export default async function ConnectionsPage({ searchParams }: PageProps<"/polaczenia">) {
  await requireHub();
  const result = (await searchParams).google;
  const known = typeof result === "string" && result in copy.result ? (result as keyof typeof copy.result) : null;
  return (
    <div className="mx-auto max-w-[1240px] px-4 py-5 md:py-6 md:pr-6 md:pl-2">
      <PageTitle text={copy.title} />
      <p className="mt-1 max-w-[62ch] text-ink-soft">{copy.lead}</p>
      {known && (
        <p role="status" className={`mt-4 font-semibold ${known === "ok" ? "text-ok" : "text-[var(--urgent)]"}`}>
          {copy.result[known]}
        </p>
      )}
      <div className="mt-6 grid items-start gap-3 lg:grid-cols-2">
        <Suspense
          fallback={
            <>
              <ConnectionCard title={copy.meta.title} copy={copy} />
              <ConnectionCard title={copy.google.title} copy={copy} />
            </>
          }
        >
          <Connections />
        </Suspense>
      </div>
    </div>
  );
}

/** Списки спрашиваем у Meta и Google при каждом открытии: видно, что вход работает прямо сейчас. */
async function Connections() {
  const who = await requireHub();
  const db = getDb();
  const [google, available] = await Promise.all([getGoogleConnection(db, who), listAvailable(db, process.env, who)]);
  const { meta, search_console: sites } = available;
  return (
    <>
      <ConnectionCard
        title={copy.meta.title}
        copy={copy}
        state={meta}
        text={meta.configured ? copy.meta.text : copy.meta.missing}
        empty={copy.meta.empty}
      />
      <ConnectionCard
        title={copy.google.title}
        copy={copy}
        state={sites}
        text={
          !sites.configured
            ? copy.google.missing
            : google
              ? fill(copy.google.account, { email: google.email ?? copy.google.unknown })
              : copy.google.text
        }
        empty={copy.google.empty}
        action={sites.configured && <GoogleButtons connected={Boolean(google)} copy={copy} ui={pl.hub.ui} />}
      />
    </>
  );
}
