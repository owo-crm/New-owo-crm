// /nowa: zgoda na cookies (Consent Mode v2, te same klucze co stara strona) i okienko „oddzwonię” po 40 s.
import { crm, site } from "./config.mjs";

export function widgets() {
  const endpoint = crm.intakeKey ? `${crm.url}/api/intake/${crm.intakeKey}` : "";
  const cookies = site.env === "production"
    ? `<div class="nw-ck" id="ck" role="dialog" aria-label="Pliki cookies" hidden><p>Strona korzysta z plików cookies. Statystyki i pomiar reklam (Google Analytics, Google Ads, Meta) włączamy wyłącznie za Twoją zgodą — możesz ją wycofać w każdej chwili. <a href="/polityka-prywatnosci/#cookies">Polityka prywatności</a></p><div class="nw-ck-b"><button type="button" class="nw-b" data-ck="yes">Akceptuję</button><button type="button" class="nw-b is-ghost" data-ck="no">Tylko niezbędne</button></div></div>`
    : "";
  const popup = endpoint
    ? `<div class="nw-cb" id="cb" role="dialog" aria-labelledby="cb-t" hidden data-endpoint="${endpoint}"><div class="nw-cb-card"><button type="button" class="nw-cb-x" aria-label="Zamknij" data-cb-close>×</button><div data-cb-body>
<p class="nw-cb-k">Zmniejsz swoją ratę</p><h3 id="cb-t">Zostaw numer — oddzwonię i policzymy, ile możesz zaoszczędzić.</h3><p class="nw-cb-s">Moja pomoc jest bezpłatna i bez zobowiązań.</p>
<form novalidate><input type="text" name="website" tabindex="-1" autocomplete="off" class="nw-hp" aria-hidden="true"><label class="nw-cb-f"><span>Numer telefonu</span><input type="tel" name="phone" inputmode="tel" autocomplete="tel" placeholder="np. 500 600 700" required></label>
<label class="nw-cb-c"><input type="checkbox" name="consent" required><span>Zgadzam się na kontakt telefoniczny w sprawie mojego zapytania. <a href="/polityka-prywatnosci/">Polityka prywatności</a></span></label><p class="nw-cb-e" role="alert"></p><button type="submit" class="nw-b">Oddzwoń do mnie</button></form></div></div></div>`
    : "";
  const meta = endpoint ? `<meta name="owo-intake" content="${endpoint}">` : "";
  return `${meta}${cookies}${popup}<script src="/nowa/widgets.js" defer></script>`;
}
