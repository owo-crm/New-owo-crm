import "server-only";
import { cache } from "react";
import { getDb } from "@/lib/db";
import { requireHub } from "../session";
import { mailOverview } from "./repository";

/** Ящики и счётчики: layout и страница просят их в одном запросе, база отвечает один раз. */
export const loadOverview = cache(async () => {
  const { userId, organizationId } = await requireHub();
  return mailOverview(getDb(), userId, organizationId);
});
