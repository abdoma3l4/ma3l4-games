// Cloudflare Pages worker: توجيه اللغة (/ar و /en)، hreflang، مبدّل لغة، ومنع الكاش القديم
const AR_COUNTRIES = ["EG","SA","AE","KW","QA","BH","OM","JO","LB","IQ","SY","YE","PS","SD","LY","DZ","MA","TN","MR"];

function cookieLang(request) {
  const c = request.headers.get("cookie") || "";
  const m = /(?:^|;\s*)(?:ma3l4_lang|lang)=(ar|en)\b/.exec(c);
  return m ? m[1] : null;
}

// بيرجّع مسار الصفحة في النسختين (عربي وإنجليزي)
function langPair(p) {
  let m;
  if (p === "/ar/play/ludo/" || p === "/ar/play/ludo") return { ar: "/ar/play/ludo/", en: "/en/play/ludo/" };
  if (p === "/en/play/ludo/" || p === "/en/play/ludo") return { ar: "/ar/play/ludo/", en: "/en/play/ludo/" };
  if (p === "/" || p === "/index.html" || p === "/ar" || p === "/ar/" || p === "/ar/index.html" ||
      p === "/en" || p === "/en/" || p === "/en/index.html")
    return { ar: "/ar/", en: "/en/" };
  if ((m = p.match(/^\/ar\/games\/([^\/]+)\/?$/)) || (m = p.match(/^\/games\/([^\/]+)\/?$/)) ||
      (m = p.match(/^\/game-([^\/]+?)\.html$/)))
    return { ar: "/ar/games/" + m[1] + "/", en: "/en/games/" + m[1] + "/" };
  if ((m = p.match(/^\/en\/games\/([^\/]+)\/?$/)) || (m = p.match(/^\/en-game-([^\/]+?)\.html$/)))
    return { ar: "/ar/games/" + m[1] + "/", en: "/en/games/" + m[1] + "/" };
  if ((m = p.match(/^\/ar\/c\/([^\/]+)\/?$/)) || (m = p.match(/^\/c\/([^\/]+)\/?$/)) ||
      (m = p.match(/^\/cat-([^\/]+?)\.html$/)))
    return { ar: "/ar/c/" + m[1] + "/", en: "/en/c/" + m[1] + "/" };
  if ((m = p.match(/^\/en\/c\/([^\/]+)\/?$/)) || (m = p.match(/^\/en-cat-([^\/]+?)\.html$/)))
    return { ar: "/ar/c/" + m[1] + "/", en: "/en/c/" + m[1] + "/" };
  return null;
}

const PILL = "display:inline-block;padding:6px 10px;border-radius:999px;font-weight:700;font-size:13px;text-decoration:none;margin-inline-start:6px;";
const ON = PILL + "background:#3cf07c;color:#0a0f0c";
const OFF = PILL + "background:#16241b;color:#3cf07c";

function switcher(pair, isEn) {
  const ar = '<a class="langsw' + (isEn ? "" : " on") + '" href="' + pair.ar + '?lang=ar" hreflang="ar" lang="ar" style="' + (isEn ? OFF : ON) + '">AR</a>';
  const en = '<a class="langsw' + (isEn ? " on" : "") + '" href="' + pair.en + '?lang=en" hreflang="en" lang="en" style="' + (isEn ? ON : OFF) + '">EN</a>';
  return ar + en;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const p = url.pathname;

    // اختيار اللغة يدويًا: نثبّته في كوكي وننضّف الرابط
    const qLang = url.searchParams.get("lang");
    if (qLang === "ar" || qLang === "en") {
      const clean = new URL(url.toString());
      clean.searchParams.delete("lang");
      const h = new Headers({ location: clean.toString(), "cache-control": "no-store" });
      h.append("set-cookie", "ma3l4_lang=" + qLang + "; Path=/; Max-Age=31536000; SameSite=Lax");
      return new Response(null, { status: 302, headers: h });
    }

    // الملفات القديمة المسطّحة: تحويل دائم للرابط النضيف
    let m;
    if ((m = p.match(/^\/game-([^\/]+?)\.html$/)))
      return Response.redirect(url.origin + "/ar/games/" + m[1] + "/", 301);
    if ((m = p.match(/^\/cat-([^\/]+?)\.html$/)))
      return Response.redirect(url.origin + "/ar/c/" + m[1] + "/", 301);
    if ((m = p.match(/^\/en-game-([^\/]+?)\.html$/)))
      return Response.redirect(url.origin + "/en/games/" + m[1] + "/", 301);
    if ((m = p.match(/^\/en-cat-([^\/]+?)\.html$/)))
      return Response.redirect(url.origin + "/en/c/" + m[1] + "/", 301);

    // الرئيسية: كشف البلد واللغة (محركات البحث مستثناة)
    if (p === "/") {
      const ua = (request.headers.get("user-agent") || "").toLowerCase();
      const isBot = /bot|crawl|spider|slurp|facebookexternalhit|embedly|preview|lighthouse/.test(ua);
      if (!isBot && !cookieLang(request)) {
        const cc = (request.headers.get("cf-ipcountry") || "").toUpperCase();
        let wantEn = null;
        if (cc && cc !== "XX" && cc !== "T1") wantEn = AR_COUNTRIES.indexOf(cc) === -1;
        else {
          const al = (request.headers.get("accept-language") || "").toLowerCase();
          if (al) wantEn = !/^\s*ar\b/.test(al) && al.indexOf("ar") !== 0;
        }
        if (wantEn === true) return Response.redirect(url.origin + "/en/", 302);
        if (wantEn === false) return Response.redirect(url.origin + "/ar/", 302);
      }
    }

    // /ar و /ar/ بيخدموا الرئيسية العربية
    const AR_HOME = (p === "/ar" || p === "/ar/");
    const res = await env.ASSETS.fetch(AR_HOME ? new Request(new URL("/", url.origin), request) : request);

    // 404 إنجليزي لمسارات /en
    if (res.status === 404 && p.indexOf("/en") === 0) {
      try {
        const e = await env.ASSETS.fetch(new Request(new URL("/en-404.html", url.origin), request));
        if (e.status === 200) {
          const eh = new Headers(e.headers);
          eh.set("cache-control", "public, max-age=0, must-revalidate");
          return new Response(e.body, { status: 404, headers: eh });
        }
      } catch (err) {}
    }

    if (p === "/app.js") {
      const h = new Headers(res.headers);
      h.set("cache-control", "public, max-age=0, must-revalidate");
      return new Response(res.body, { status: res.status, headers: h });
    }

    const ct = res.headers.get("content-type") || "";
    if (!ct.includes("text/html")) return res;

    const h = new Headers(res.headers);
    h.delete("content-length");
    h.set("cache-control", "public, max-age=0, must-revalidate");
    let body = "";
    try { body = await res.text(); } catch (e) { return new Response(null, { status: res.status, headers: h }); }

    try {
      if (body.indexOf("app.js?v=") !== -1) {
        const a = await env.ASSETS.fetch(new Request(new URL("/app.js", url.origin), request));
        const tag = ((a.headers.get("etag") || "") + "").replace(/[^a-z0-9]/gi, "").slice(0, 10) || "live";
        body = body.replace(/app\.js\?v=[^"']*/g, "app.js?v=" + tag);
      }
    } catch (e) {}

    const isEn = p === "/en" || p === "/en/" || p.indexOf("/en/") === 0 || p.indexOf("/en-") === 0;

    // صفحات العربي: canonical و og:url واللينكات الداخلية تتوجّه لـ /ar
    if (!isEn) {
      body = body.split("https://ma3l4.online/games/").join("https://ma3l4.online/ar/games/");
      body = body.split("https://ma3l4.online/c/").join("https://ma3l4.online/ar/c/");
      if (p === "/ar" || p === "/ar/" || p === "/" || p === "/index.html") {
        body = body.split('href="https://ma3l4.online/"').join('href="https://ma3l4.online/ar/"');
        body = body.split('content="https://ma3l4.online/"').join('content="https://ma3l4.online/ar/"');
      }
      body = body.split('href="/games/').join('href="/ar/games/');
      body = body.split('href="/c/').join('href="/ar/c/');
      body = body.split('href="/"').join('href="/ar/"');
      body = body.split('action="/"').join('action="/ar/"');
    }

    // hreflang + مبدّل اللغة
    try {
      const pair = langPair(p);
      if (pair && body.indexOf("</head>") !== -1) {
        const arU = url.origin + pair.ar;
        const enU = url.origin + pair.en;
        body = body.replace(/<link rel="alternate" hreflang="[^"]*"[^>]*>/g, "");
        body = body.replace("</head>",
          '<link rel="alternate" hreflang="ar" href="' + arU + '">' +
          '<link rel="alternate" hreflang="en" href="' + enU + '">' +
          '<link rel="alternate" hreflang="x-default" href="' + arU + '">\n</head>');
        body = body.replace(/<a class="langsw[\s\S]*?<\/a>/g, "");
        if (body.indexOf("</form>") !== -1) body = body.replace("</form>", "</form>" + switcher(pair, isEn));
      }
    } catch (e) {}

    return new Response(body, { status: res.status, headers: h });
  }
};
