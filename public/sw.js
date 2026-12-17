const SAFE = /^\/leady\/[0-9a-f-]{36}$|^\/crm\/leady\?lead=[0-9a-f-]{36}$/;
const home = () => (String(self.location.hostname || "").endsWith("agentwkapeluszu.pl") ? "/crm/leady" : "/dzisiaj");
/* No private pages are cached. Payload copy is supplied from messages/pl.json by the sender. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("push", (event) => {
  if (!event.data) return;
  let data;
  try {
    data = event.data.json();
  } catch {
    return;
  }
  if (typeof data.title !== "string") return;
  const url =
    typeof data.url === "string" && SAFE.test(data.url) ? data.url : home();
  event.waitUntil(
    self.registration.showNotification(data.title.slice(0, 200), {
      body: typeof data.body === "string" ? data.body.slice(0, 500) : "",
      icon: data.icon === "/crm-icon-192.png" ? data.icon : "/icons/icon-192.png",
      badge: data.icon === "/crm-icon-192.png" ? "/crm-badge.png" : undefined,
      tag: typeof data.tag === "string" ? data.tag : undefined,
      data: { url },
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = event.notification.data?.url;
  const url = new URL(
    typeof path === "string" && SAFE.test(path) ? path : home(),
    self.location.origin,
  ).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (clients) => {
      const client = clients.find((client) => new URL(client.url).origin === self.location.origin);
      if (client) {
        await client.navigate(url);
        return client.focus();
      }
      return self.clients.openWindow(url);
    }),
  );
});
