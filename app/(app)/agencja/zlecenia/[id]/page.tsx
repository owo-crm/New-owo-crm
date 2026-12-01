import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/app-shell/page";
import { OrderForm } from "@/components/agency/order-form";
import { getOrder, getOrderFormData } from "@/lib/agency/repository";
import { OrderMailPanel } from "@/components/agency/order-mail";
import { getClientContact } from "@/lib/cabinet/queries";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("agency.form.titleEdit") };

export default async function EditOrderPage({ params }: PageProps<"/agencja/zlecenia/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [order, data] = await Promise.all([getOrder(id), getOrderFormData()]);
  if (!order) notFound();
  const contact = await getClientContact(order.client_id);
  const [yy, mm] = order.period_month.slice(0, 7).split("-").map(Number);
  return (
    <>
      <PageHeader
        back={{ href: "/dzisiaj", label: t("nav.dashboard") }}
        title={order.title}
        subtitle={t("agency.form.intro")}
      />
      <OrderForm
        clients={data.clients}
        members={data.members}
        shares={data.shares}
        currentUserId={data.currentUserId}
        services={data.services}
        clientServices={data.clientServices}
        initial={{
          id: order.id,
          clientId: order.client_id,
          title: order.title,
          kind: order.kind,
          amountGrosze: order.amount_grosze,
          directCostsGrosze: order.direct_costs_grosze,
          adBudgetGrosze: order.ad_budget_grosze,
          sellers: order.sellers,
          workBasis: order.workBasis,
          costs: order.costs,
          serviceId: order.serviceId,
          items: order.items,
          periodMonth: order.period_month.slice(0, 7),
          status: order.status,
          dueDate: order.due_date,
          note: order.note ?? "",
          work: order.work,
        }}
      />
      <div className="mt-5 max-w-3xl">
        <OrderMailPanel
          title={order.title}
          month={`${t(`agency.months.${mm}` as "agency.months.1")} ${yy}`}
          items={order.items}
          totalGrosze={order.amount_grosze}
          dueDate={order.due_date}
          adBudgetGrosze={order.ad_budget_grosze}
          clientEmail={contact?.email ?? null}
          leadId={contact?.lead_id ?? null}
        />
      </div>
    </>
  );
}
