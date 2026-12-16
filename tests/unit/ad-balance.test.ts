import { expect, it } from "vitest";
import { fetchMetaBalance } from "@/lib/ads/platforms";

const reply = (body: object): typeof fetch => (async () => Response.json(body)) as typeof fetch;

it("przedpłata: odczytuje pozostałe środki z opisu Meta", async () => {
  const b = await fetchMetaBalance("123", { META_ACCESS_TOKEN: "x" }, reply({
    currency: "PLN", balance: "0", amount_spent: "50000", spend_cap: "0", is_prepay_account: true,
    funding_source_details: { display_string: "Dostępne środki (1 234,56 zł)" },
  }));
  expect(b.prepaid).toBe(true);
  expect(b.availableGrosze).toBe(123456);
  expect(b.spendCapGrosze).toBeNull();
});

it("karta: kwota do zapłaty i limit", async () => {
  const b = await fetchMetaBalance("act_1", { META_ACCESS_TOKEN: "x" }, reply({
    currency: "PLN", balance: "4210", amount_spent: "70000", spend_cap: "100000", is_prepay_account: false,
    funding_source_details: { display_string: "Visa *1234" },
  }));
  expect(b.prepaid).toBe(false);
  expect(b.unbilledGrosze).toBe(4210);
  expect(b.capLeftGrosze).toBe(30000);
});
