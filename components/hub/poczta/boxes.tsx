"use client";

import { useState, useTransition } from "react";
import { Plug, Unplug } from "lucide-react";
import { motion } from "motion/react";
import { disconnectBoxAction } from "@/lib/hub/poczta/actions";
import { messageTime } from "@/lib/hub/poczta/time";
import type { MailBox } from "@/lib/hub/poczta/types";
import { EASE_OUT, Modal, useToast } from "../ui";
import { BoxAvatar, fill, personName, senderProfile, useMail } from "./context";

export type ConnectResult = keyof ReturnType<typeof useMail>["copy"]["boxes"]["results"];

function BoxRow({ box, ready, index, onDisconnect }: { box: MailBox; ready: boolean; index: number; onDisconnect: () => void }) {
  const { copy, me, team, now, boxes } = useMail();
  const c = copy.boxes;
  const zoho = box.provider === "zoho";
  const group = box.provider === "group";
  const mine = box.kind === "shared" || box.address === me.email;
  const [state, tone] =
    box.provider === "demo" ? ([c.demo, undefined] as const)
    : group ? ([c.group, "ok"] as const)
    : !zoho ? ([c.off, undefined] as const)
    : box.problem ? ([c[box.problem], box.problem === "auth" ? "urgent" : "hold"] as const)
    : ([c.on, "ok"] as const);
  const note =
    zoho ? (box.syncedAt ? fill(c.synced, { when: messageTime(box.syncedAt, new Date(now)) }) : c.waiting)
    : group ? fill(c.groupNote, { boxes: boxes.filter((b) => b.kind === "personal" && b.provider === "zoho").map((b) => b.address).join(", ") })
    : box.kind === "shared" ? c.sharedNote
    : mine ? "" : fill(c.ownerOnly, { name: personName(senderProfile(box, team, me)) });
  return (
    <motion.li
      initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE_OUT, delay: index * 0.04 }}
      className="flex flex-wrap items-center gap-x-3.5 gap-y-3 border-b border-line py-4 last:border-0"
    >
      <BoxAvatar box={box} size={38} />
      <div className="min-w-0 flex-1 basis-[220px]">
        <p className="flex flex-wrap items-center gap-2">
          <span className="truncate font-semibold">{box.address}</span>
          <span className="hub-chip" data-tone={tone}>{state}</span>
        </p>
        {note && <p className="mt-0.5 text-[13px] text-ink-faint first-letter:uppercase">{note}</p>}
        {group && <p className="mt-1 max-w-[60ch] text-[13px] text-ink-faint">{fill(c.groupSend, { box: box.address })}</p>}
      </div>
      {ready && mine && (!zoho || box.problem === "auth") && (
        // Обычная ссылка, не Link: дальше открывается сайт Zoho.
        <a href={`/poczta/zoho/start?box=${box.id}`} className={`hub-btn ${group ? "hub-btn-ghost" : "hub-btn-pri"}`}>
          <Plug size={16} strokeWidth={1.75} /> {group ? c.groupLogin : zoho ? c.reconnect : c.connect}
        </a>
      )}
      {zoho && box.connectedBy === me.userId && (
        <button type="button" onClick={onDisconnect} className="hub-btn hub-btn-ghost">
          <Unplug size={16} strokeWidth={1.75} /> {c.disconnect}
        </button>
      )}
    </motion.li>
  );
}

export function BoxesView({ ready, result }: { ready: boolean; result: ConnectResult | null }) {
  const { copy, boxes, now, ui } = useMail();
  const c = copy.boxes;
  const toast = useToast();
  const [busy, start] = useTransition();
  const [leaving, setLeaving] = useState<MailBox | null>(null);
  const [open, setOpen] = useState(false);
  const system = boxes.find((b) => b.kind === "system");
  const systemState =
    system?.problem === "auth" ? c.systemAuth
    : system?.problem === "sync" ? c.systemSync
    : system?.provider === "demo" ? c.demo
    : system?.syncedAt ? `${c.systemOn}. ${fill(c.synced, { when: messageTime(system.syncedAt, new Date(now)) })}`
    : c.systemOff;
  return (
    <div className="hub-scroll min-h-0 overflow-y-auto p-4 lg:p-6">
      <div className="max-w-[720px]">
        <h1 className="hub-h text-[22px]">{c.title}</h1>
        <p className="mt-2 max-w-[60ch] text-ink-soft">{c.intro}</p>
        {result && (
          <p role="status" className={`mt-4 rounded-[13px] px-4 py-3 ${result === "ok" ? "bg-[var(--ok-soft)] text-ok" : "bg-[var(--urgent-soft)] text-urgent"}`}>
            {c.results[result]}
          </p>
        )}
        {!ready && <p className="mt-4 rounded-[13px] bg-surface-2 px-4 py-3 text-ink-soft">{c.notReady}</p>}
        <ul className="mt-3">
          {boxes.filter((b) => b.kind !== "system").map((b, i) => (
            <BoxRow key={b.id} box={b} ready={ready} index={i} onDisconnect={() => (setLeaving(b), setOpen(true))} />
          ))}
        </ul>
        <h2 className="hub-h mt-8 text-[17px]">{c.systemTitle}</h2>
        <p className="mt-1.5 max-w-[60ch] text-ink-soft">{c.systemText}</p>
        <p className={`mt-2 text-[13px] ${system?.problem === "auth" ? "text-urgent" : "text-ink-faint"}`}>{systemState}</p>
      </div>
      <Modal
        open={open} onClose={() => setOpen(false)} title={fill(c.disconnectTitle, { box: leaving?.address ?? "" })} closeLabel={ui.close} width={420}
        footer={
          <>
            <button type="button" onClick={() => setOpen(false)} className="hub-btn ml-auto">{ui.cancel}</button>
            <button
              type="button" disabled={busy} className="hub-btn hub-btn-danger"
              onClick={() => start(async () => {
                const done = await disconnectBoxAction(leaving!.id);
                toast(done.ok ? c.disconnected : done.error);
                setOpen(false);
              })}
            >
              {c.disconnect}
            </button>
          </>
        }
      >
        <p className="text-ink-soft">{c.disconnectText}</p>
      </Modal>
    </div>
  );
}
