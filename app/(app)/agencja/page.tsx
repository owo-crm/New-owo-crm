import { redirect } from "next/navigation";
import { requireAgency } from "@/lib/agency/repository";

/** «Agencja» i «Pulpit» to jeden ekran: finanse agencji są teraz na dole Pulpitu. */
export default async function AgencyPage() {
  await requireAgency();
  redirect("/dzisiaj");
}
