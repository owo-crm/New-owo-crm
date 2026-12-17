import { NextResponse, type NextRequest } from "next/server";
import { isPublicPath } from "@/lib/auth/paths";
import agentPaths from "./public/agent-site/_paths.json";

// Next.js 16: бывший middleware.ts. Быстрая проверка наличия cookie сессии;
// настоящая проверка (сессия в базе) — в requireUser() на каждой закрытой странице.
const SESSION_COOKIE = "owo_session";

// Собственный домен сайта Адама: отдаём статичную сборку из public/agent-site/ (build:agent), CRM-страницы на этом домене закрыты.
const AGENT_PAGES = new Set<string>(agentPaths as string[]);
// Старые адреса → новые страницы (постоянные редиректы). Калькуляторы и /oferta/* убраны: калькулятор рефинансирования — на главной.
const AGENT_MOVED: Record<string, string> = {
  "/oferta": "/",
  "/oferta/refinansowanie-kredytu-hipotecznego": "/",
  "/oferta/zakup-mieszkania": "/nieruchomosci",
  "/oferta/sprzedaz-mieszkania": "/nieruchomosci",
  "/bezplatna-konsultacja": "/#kontakt",
  "/kalkulatory": "/#oszczednosc",
  "/kalkulator-refinansowania-kredytu": "/#oszczednosc",
  "/kalkulator-nadplat-kredytu-hipotecznego": "/#oszczednosc",
  "/kalkulator-raty-kredytu-hipotecznego": "/#oszczednosc",
  "/kalkulator-zdolnosci-kredytowej": "/#oszczednosc",
  "/poradnik/sprzedaz-mieszkania-trojmiasto-krok-po-kroku": "/poradnik/zakup-mieszkania-trojmiasto-krok-po-kroku",
  "/poradnik/sprzedaz-mieszkania-z-kredytem-hipotecznym": "/poradnik/zakup-mieszkania-z-kredytem-hipotecznym",
  "/poradnik/dokumenty-do-sprzedazy-mieszkania": "/poradnik/na-co-uwazac-przy-zakupie-mieszkania",
};
// Превью-адреса /nowa/... стали корнем сайта (ассеты с расширением остаются в /nowa/).
const agentMoved = (path: string): string | undefined => {
  const p = path.replace(/\/$/, "");
  if (AGENT_MOVED[p]) return AGENT_MOVED[p];
  if (p === "/nowa" || (p.startsWith("/nowa/") && !/\.[a-z0-9]+$/i.test(p))) return p.slice(5) || "/";
};
const AGENT_HOSTS = new Set(["agentwkapeluszu.pl", "www.agentwkapeluszu.pl"]);

export function proxy(request: NextRequest) {
  const host = (request.headers.get("host") || "").toLowerCase().split(":")[0];
  if (AGENT_HOSTS.has(host)) {
    const { pathname, search } = request.nextUrl;
    if (host.startsWith("www.")) {
      const url = request.nextUrl.clone();
      url.host = "agentwkapeluszu.pl";
      url.port = "";
      return NextResponse.redirect(url, 308);
    }
    if (pathname.startsWith("/api/intake/") || pathname.startsWith("/embed/")) return NextResponse.next();
    // Ассеты CRM (лого, иконки приложения) и проверка домена для Android-приложения AWK.
    if (/^\/crm-[\w-]+\.png$/.test(pathname) || pathname === "/.well-known/assetlinks.json" || pathname === "/sw.js") return NextResponse.next();
    // Новая CRM Адама живёт на его домене под /crm (вход — /crm/logowanie, проверка сессии в layout).
    if (pathname === "/crm" || pathname.startsWith("/crm/")) return NextResponse.next();
    if (pathname === "/logowanie") {
      const to = request.nextUrl.clone();
      to.pathname = "/crm/logowanie";
      to.search = "";
      return NextResponse.redirect(to, 307);
    }
    const moved = agentMoved(pathname);
    if (moved) {
      const to = request.nextUrl.clone();
      const [path, hash] = moved.split("#");
      to.pathname = path;
      to.hash = hash ? `#${hash}` : "";
      return NextResponse.redirect(to, 308);
    }
    const url = request.nextUrl.clone();
    const hasExt = /\.[a-z0-9]+$/i.test(pathname);
    if (!hasExt && !AGENT_PAGES.has(pathname.replace(/\/$/, "") || "/")) {
      url.pathname = "/agent-site/404.html";
      url.search = "";
      return NextResponse.rewrite(url, { status: 404 });
    }
    url.pathname = "/agent-site" + (hasExt ? pathname : pathname.replace(/\/$/, "") + "/index.html");
    url.search = search;
    return NextResponse.rewrite(url);
  }
  if (/^\/(favicon\.ico|manifest\.webmanifest|icons\/)|\.(svg|png|jpg|jpeg|gif|webp|ico|woff2?)$/.test(request.nextUrl.pathname)) return NextResponse.next();
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
  const { pathname, search } = request.nextUrl;

  if (!hasSession && !isPublicPath(pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/logowanie";
    loginUrl.search = "";
    if (pathname !== "/") loginUrl.searchParams.set("next", pathname + search);
    return NextResponse.redirect(loginUrl);
  }
  // С экрана входа вошедшего уводит сама страница, проверив сессию в базе.
  // Здесь этого делать нельзя: cookie может остаться от удалённой сессии,
  // и тогда /logowanie → /dzisiaj → requireUser() → /logowanie зацикливается.
  return NextResponse.next();
}

export const config = {
  matcher: [
    // Всё, кроме статики, картинок и файлов из public/.
    "/((?!_next/static|_next/image).*)",
  ],
};
