import { Card, PageHeader } from "@/components/app-shell/page";
import { InviteForm, MemberControls, RevokeButton } from "@/components/team/forms";
import { withOrg } from "@/lib/db/user";
import { t, type MessageKey } from "@/lib/i18n";
import { Plus } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { avatarUrl } from "@/lib/avatars/image";

type Member = {
  user_id: string;
  role: "owner" | "admin" | "member";
  name: string;
  login: string;
  is_service: boolean;
  avatar_version: number | null;
  open_tasks: number;
  total_tasks: number;
};
type Invite = { id: string; role: string; note: string | null; expires_at: string };

export default async function TeamPage() {
  const data = await withOrg(async (tx, { user, organization }) => {
    const admin = ["owner", "admin"].includes(organization.role);
    const members = (
      await tx.query<Member>(
        `select t.user_id, t.role, t.name, t.login, t.is_service,
                (select extract(epoch from a.updated_at)::int from public.profile_avatars a where a.user_id = t.user_id) as avatar_version,
                (select count(*)::int from public.lead_tasks x where x.organization_id = $1 and x.assigned_to = t.user_id and x.done_at is null) as open_tasks,
                (select count(*)::int from public.lead_tasks x where x.organization_id = $1 and x.assigned_to = t.user_id) as total_tasks
           from public.team_members($1) t`,
        [organization.id],
      )
    ).rows;
    const invites = admin
      ? (
          await tx.query<Invite>(
            "select id, role, note, expires_at from public.invitations where organization_id=$1 and accepted_at is null and revoked_at is null and expires_at > now() order by created_at desc",
            [organization.id],
          )
        ).rows
      : [];
    return {
      members,
      invites,
      admin,
      owner: organization.role === "owner",
      me: user.id,
      org: organization.name,
      platformAdmin: user.isPlatformAdmin,
    };
  });
  const date = (d: string) =>
    new Intl.DateTimeFormat("pl-PL", { dateStyle: "short", timeZone: "Europe/Warsaw" }).format(
      new Date(d),
    );
  return (
    <div className="grid max-w-4xl gap-5">
      <PageHeader
        back={{ href: "/ustawienia", label: t("nav.settings") }}
        title={t("team.title")}
        subtitle={t("team.intro")}
      />
      <Card>
        <ul className="divide-line divide-y">
          {data.members.map((m) => (
            <li
              key={m.user_id}
              className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
            >
              <Avatar
                name={m.name || m.login}
                src={avatarUrl("u", m.user_id, m.avatar_version)}
                size={38}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">
                  {m.name}
                  {m.user_id === data.me ? (
                    <span className="text-ink-faint font-medium"> ({t("team.you")})</span>
                  ) : null}
                </p>
                <p className="text-ink-soft truncate text-sm">{m.login}</p>
                {m.is_service ? (
                  <p className="text-ink-faint mt-0.5 text-xs">{t("team.service")}</p>
                ) : null}
              </div>
              {m.total_tasks > 0 ? (
                <div className="hidden w-44 sm:block">
                  <p className="text-ink-soft text-[12px]">
                    {t("cab.openOf", { open: m.open_tasks, total: m.total_tasks })}
                  </p>
                  <div className="bg-surface-2 mt-1 h-1.5 overflow-hidden rounded-full">
                    <div
                      className="bg-accent h-full"
                      style={{ width: `${(m.open_tasks / m.total_tasks) * 100}%` }}
                    />
                  </div>
                </div>
              ) : null}
              <MemberControls
                userId={m.user_id}
                role={m.role}
                canChangeRole={
                  data.owner && m.user_id !== data.me && (!m.is_service || data.platformAdmin)
                }
                canRemove={
                  data.admin &&
                  m.role !== "owner" &&
                  m.user_id !== data.me &&
                  (!m.is_service || data.platformAdmin)
                }
              />
            </li>
          ))}
        </ul>
      </Card>
      {data.admin ? (
        <>
          <details className="group">
            <summary className="border-line bg-surface hover:bg-surface-2 inline-flex h-9 cursor-pointer list-none items-center gap-2 rounded-lg border px-3 text-[13px] font-semibold [&::-webkit-details-marker]:hidden">
              <Plus className="size-4" aria-hidden />
              {t("team.inviteTitle")}
            </summary>
            <Card className="mt-3">
              <InviteForm canInviteOwner={data.owner} />
            </Card>
          </details>
          <Card title={t("team.pending")}>
            {data.invites.length === 0 ? (
              <p className="text-ink-soft text-sm">{t("team.noPending")}</p>
            ) : (
              <ul className="divide-line divide-y">
                {data.invites.map((i) => (
                  <li
                    key={i.id}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <p className="text-sm">
                      <span className="font-semibold">{i.note || "—"}</span>{" "}
                      <span className="text-ink-soft">
                        {t(`team.role_${i.role}` as MessageKey)},{" "}
                        {t("team.expires", { date: date(i.expires_at) })}
                      </span>
                    </p>
                    <RevokeButton id={i.id} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      ) : (
        <p className="text-ink-soft text-sm">{t("team.adminOnly")}</p>
      )}
    </div>
  );
}
