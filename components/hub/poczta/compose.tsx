"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PenLine } from "lucide-react";
import { useToast } from "../ui";
import { fill, useMail } from "./context";
import { useDraft, type DraftApi } from "./draft";
import { LetterEditor } from "./editor";
import { whenText } from "./list";
import { warsawToIso } from "@/lib/hub/poczta/time";

/** Сообщение после отправки. Примерная база честно говорит, что ничего не ушло. */
export function useSentToast() {
  const { copy, now } = useMail();
  const toast = useToast();
  return (draft: DraftApi, outcome: "sent" | "scheduled", at: string | null) =>
    toast(
      outcome === "scheduled" ? fill(copy.editor.scheduled, { when: whenText(warsawToIso(at!)!, now) })
      : draft.box?.provider === "demo" ? copy.editor.sentDemo
      : copy.editor.sent,
    );
}

function NewLetter({ onDone }: { onDone: () => void }) {
  const { copy, boxes, me } = useMail();
  const router = useRouter();
  const toast = useToast();
  const sentToast = useSentToast();
  const [open, setOpen] = useState(true);
  const own = boxes.find((b) => b.address === me.email) ?? boxes.find((b) => b.kind !== "system");
  const draft = useDraft({ boxId: own?.id ?? "", clientId: null, to: "", subject: "", html: "", track: true, files: [] });
  const finish = () => {
    setOpen(false);
    setTimeout(onDone, 200); // окно успевает закрыться
    router.refresh();
  };
  return (
    <LetterEditor
      open={open} draft={draft} reply={false}
      onClose={async () => {
        setOpen(false);
        await draft.flush();
        if (draft.isStored()) toast(copy.editor.keptDraft);
        finish();
      }}
      onDiscard={async () => {
        await draft.discard();
        finish();
      }}
      onSend={async (at) => {
        const outcome = await draft.send(at);
        if (!outcome) return;
        sentToast(draft, outcome, at);
        finish();
      }}
    />
  );
}

export function ComposeButton({ className = "" }: { className?: string }) {
  const { copy } = useMail();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`hub-btn hub-btn-pri ${className}`}>
        <PenLine size={16} strokeWidth={1.75} /> {copy.compose}
      </button>
      {open && <NewLetter onDone={() => setOpen(false)} />}
    </>
  );
}
