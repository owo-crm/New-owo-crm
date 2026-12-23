import { redirect } from "next/navigation";

// Старая CRM удалена; пока OWO Hub не готов, owocrm.com ведёт на сайт OWO Ads.
export default function Home() {
  redirect("/ads");
}
