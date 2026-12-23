import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ClientPage } from "@/components/hub/klienci/client-page";
import { SourcesCard } from "@/components/hub/klienci/sources-card";
import { getDb } from "@/lib/db";
import { getClient } from "@/lib/hub/clients-repository";
import { listTeam } from "@/lib/hub/repository";
import { requireHub } from "@/lib/hub/session";
import { getClientSources } from "@/lib/hub/sources-repository";
import pl from "@/messages/pl.json";

const load = cache(async (id: string) => {
  const who = await requireHub();
  const client = z.uuid().safeParse(id).success ? await getClient(getDb(), who, id) : null;
  if (!client) notFound();
  return { who, client };
});

export async function generateMetadata({ params }: PageProps<"/klienci/[id]">): Promise<Metadata> {
  return { title: (await load((await params).id)).client.name };
}

export default async function ClientDetailPage({ params }: PageProps<"/klienci/[id]">) {
  const { who, client } = await load((await params).id);
  const [team, sources] = await Promise.all([
    listTeam(getDb(), who.userId, who.organizationId),
    getClientSources(getDb(), who, client.id),
  ]);
  return (
    <ClientPage
      client={client}
      team={team}
      me={who.userId}
      now={new Date().toISOString()}
      copy={pl.hub.clients}
      ui={pl.hub.ui}
    >
      <SourcesCard clientId={client.id} data={sources} copy={pl.hub.sources} ui={pl.hub.ui} />
    </ClientPage>
  );
}
