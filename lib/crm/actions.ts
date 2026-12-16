"use server";
import { z } from "zod";
import { withOrg } from "@/lib/db/user";
import { one } from "@/lib/db";
import { addLeadNote, markContacted } from "@/lib/leads/actions";
import { addTask, setTaskDone } from "@/lib/tasks/actions";

/** Действия окна лида в новой CRM: заметки, задачи, звонок. Вся запись — через проверенные действия старой CRM. */

export type LeadDetail = {
  id: string;
  client_name: string;
  phone_e164: string | null;
  email: string | null;
  message: string;
  source: string;
  created_at: string;
  first_response_at: string | null;
  notes: { id: string; text: string; created_at: string }[];
  tasks: { id: string; title: string; due_at: string; done_at: string | null }[];
};

const uuid = z.uuid();

export async function loadLeadDetail(id: string): Promise<LeadDetail | null> {
  if (!uuid.safeParse(id).success) return null;
  return withOrg(async (tx, { organization }) => {
    const lead = await one<Omit<LeadDetail, "notes" | "tasks">>(
      tx,
      `select id, client_name, phone_e164, email, message,
              coalesce(nullif(utm->>'source',''), nullif(source_label,''), 'strona') as source,
              created_at, first_response_at
         from public.leads where organization_id=$1 and id=$2 and deleted_at is null`,
      [organization.id, id],
    );
    if (!lead) return null;
    const [notes, tasks] = await Promise.all([
      tx.query<{ id: string; text: string; created_at: string }>(
        `select id, coalesce(payload->>'text','') as text, created_at from public.lead_events
          where organization_id=$1 and lead_id=$2 and type='note' order by created_at desc limit 100`,
        [organization.id, id],
      ),
      tx.query<{ id: string; title: string; due_at: string; done_at: string | null }>(
        `select id, title, due_at, done_at from public.lead_tasks
          where organization_id=$1 and lead_id=$2 order by done_at nulls first, due_at limit 100`,
        [organization.id, id],
      ),
    ]);
    return { ...lead, notes: notes.rows, tasks: tasks.rows };
  });
}

export async function crmAddNote(id: string, text: string) {
  return addLeadNote(id, text);
}

export async function crmAddTask(leadId: string, title: string, dueAt: string) {
  return addTask({ leadId, title, assignee: null, dueAt });
}

export async function crmToggleTask(id: string, done: boolean) {
  return setTaskDone(id, done);
}

/** Кнопка «Zadzwoń»: открывает звонок и отмечает первый контакт. */
export async function crmCalled(id: string) {
  return markContacted(id);
}
