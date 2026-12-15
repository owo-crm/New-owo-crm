// Zgoda na cookies + okienko „oddzwonię” (po 40 s) dla stron /nowa. Ta sama logika i klucze co na starej stronie.
(() => {
  window.dataLayer = window.dataLayer || [];
  const track = (event, data = {}) => (window.owoTrack ? window.owoTrack(event, data) : window.dataLayer.push({ event, ...data }));
  const params = new URLSearchParams(location.search);
  const utmNow = Object.fromEntries([...params].filter(([k]) => k.startsWith("utm_")));
  try { if (Object.keys(utmNow).length) sessionStorage.setItem("adam_utm", JSON.stringify({ ...utmNow, landing: location.pathname })); } catch {}

  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href^='tel:']");
    if (a) track("phone_click", { href: a.getAttribute("href"), page: location.pathname });
  });

  // Cookies
  const ck = document.getElementById("ck"), cfg = window.__cfg || {};
  if (ck) {
    const KEY = "adam_consent";
    const apply = (yes) => {
      const v = yes ? "granted" : "denied";
      if (typeof gtag === "function") gtag("consent", "update", { ad_storage: v, ad_user_data: v, ad_personalization: v, analytics_storage: v });
      if (yes && cfg.pixel && !window.fbq) {
        !function (f, b, e, v2, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v2; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
        window.fbq("init", cfg.pixel); window.fbq("track", "PageView");
      }
    };
    let saved = null; try { saved = localStorage.getItem(KEY); } catch {}
    if (saved) apply(saved === "yes"); else ck.hidden = false;
    ck.addEventListener("click", (e) => {
      const b = e.target.closest("[data-ck]"); if (!b) return;
      const yes = b.dataset.ck === "yes";
      try { localStorage.setItem(KEY, yes ? "yes" : "no"); } catch {}
      apply(yes); ck.hidden = true;
    });
  }

  // Okienko „oddzwonię” po 40 s — raz na 7 dni
  const box = document.getElementById("cb");
  if (!box || !box.dataset.endpoint) return;
  const KEY = "adam_cb";
  const recent = () => { try { return Date.now() - Number(localStorage.getItem(KEY) || 0) < 7 * 864e5; } catch { return false; } };
  const mark = () => { try { localStorage.setItem(KEY, String(Date.now())); } catch {} };
  const close = () => { box.classList.remove("is-open"); setTimeout(() => { box.hidden = true; }, 400); mark(); };
  const show = () => {
    if (recent() || !box.hidden) return;
    if (ck && !ck.hidden) return setTimeout(show, 5000);
    box.hidden = false; requestAnimationFrame(() => box.classList.add("is-open")); track("callback_popup_view");
  };
  if (!recent()) setTimeout(show, 40000);
  box.addEventListener("click", (e) => { if (e.target.closest("[data-cb-close]") || e.target === box) close(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !box.hidden) close(); });
  const form = box.querySelector("form"), err = box.querySelector(".nw-cb-e");
  form.addEventListener("submit", async (e) => {
    e.preventDefault(); err.textContent = "";
    const phone = form.phone.value.trim(), digits = phone.replace(/\D/g, "");
    if (digits.length < 9 || digits.length > 13) { err.textContent = "Podaj poprawny numer telefonu."; form.phone.focus(); return; }
    if (!form.consent.checked) { err.textContent = "Zaznacz zgodę na kontakt."; return; }
    const btn = form.querySelector("button[type=submit]"); btn.disabled = true; const label = btn.textContent; btn.textContent = "Wysyłanie…";
    let u = {}; try { u = JSON.parse(sessionStorage.getItem("adam_utm") || "{}"); } catch {}
    const payload = { name: "Prośba o telefon (okienko)", phone, website: form.website.value, topic: "Prośba o szybki telefon", consent: true,
      message: "Temat: Prośba o szybki telefon\nKlient zostawił sam numer w okienku (nowa strona) — oddzwonić jak najszybciej.", page_url: location.href, referrer: document.referrer || undefined,
      submission_id: crypto.randomUUID?.(), custom_fields: { temat: "Prośba o szybki telefon", zrodlo: "nowa strona Adama — okienko callback", strona_wejscia: u.landing || location.pathname }, utm: Object.fromEntries(Object.entries(u).filter(([k]) => k.startsWith("utm_"))) };
    try {
      const res = await fetch(box.dataset.endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (!res.ok) throw new Error(String(res.status));
      track("lead_form_submit", { source: "callback_popup", topic: "Prośba o szybki telefon" }); mark();
      box.querySelector("[data-cb-body]").innerHTML = '<p class="nw-cb-k">Dziękuję!</p><h3>Numer dotarł. Oddzwonię jak najszybciej.</h3><p class="nw-cb-s">W międzyczasie możesz policzyć oszczędność w kalkulatorze.</p><a class="nw-b" href="/nowa/#oszczednosc" data-cb-close>Otwórz kalkulator</a>';
    } catch { btn.disabled = false; btn.textContent = label; err.textContent = "Nie udało się wysłać. Spróbuj ponownie lub zadzwoń."; }
  });
})();
