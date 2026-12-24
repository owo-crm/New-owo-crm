// Примерная почта в OWO Hub для локальной базы: npm run hub:mail-demo
// На рабочей базе не запускается: только localhost. Письма никуда не уходят (см. lib/hub/poczta/demo.ts).
import pg from "pg";
import { seedMailDemo } from "../lib/hub/poczta/demo.ts";
import { seedReportDemo } from "../lib/hub/raporty/demo.ts";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("Brak DATABASE_URL (patrz .env.example).");
if (!["localhost", "127.0.0.1", "::1", "[::1]"].includes(new URL(url).hostname)) {
  console.error("Dane przykładowe można wgrać tylko do lokalnej bazy (localhost).");
  process.exit(1);
}
const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  await client.query("begin");
  const tx = { query: (sql: string, params?: unknown[]) => client.query(sql, params) as never };
  const added = await seedMailDemo(tx);
  const reports = await seedReportDemo(tx);
  await client.query("commit");
  console.log(added ? "Wgrano przykładową pocztę." : "Poczta już zawiera wiadomości, nic nie zmieniono.");
  console.log(reports ? "Wgrano przykładowe dane do raportów." : "Źródła danych już są, nic nie zmieniono.");
} catch (e) {
  await client.query("rollback");
  throw e;
} finally {
  await client.end();
}
