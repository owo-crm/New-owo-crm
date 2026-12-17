/** Манифест приложения CRM (установка на телефон и Android-приложение AWK). */
export const dynamic = "force-static";

export function GET() {
  return Response.json(
    {
      name: "AWK CRM",
      short_name: "AWK",
      id: "/crm",
      start_url: "/crm",
      scope: "/crm",
      display: "standalone",
      background_color: "#ffffff",
      theme_color: "#ffffff",
      lang: "pl",
      icons: [
        { src: "/crm-icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/crm-icon-512.png", sizes: "512x512", type: "image/png" },
        { src: "/crm-icon-1024.png", sizes: "1024x1024", type: "image/png", purpose: "maskable" },
      ],
    },
    { headers: { "content-type": "application/manifest+json" } },
  );
}
