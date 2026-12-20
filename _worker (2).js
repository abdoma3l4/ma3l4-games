// Cloudflare Pages worker: يمنع الكاش القديم + يحقن hreflang ومبدّل اللغة
function langPair(p) {
  var m;
  if (p === "/" || p === "/index.html" || p === "/en" || p === "/en/" || p === "/en/index.html")
    return { ar: "/", en: "/en/" };
  if ((m = p.match(/^\/games\/([^\/]+)\/?$/)) || (m = p.match(/^\/game-([^\/]+?)\.html$/)))
    return { ar: "/games/" + m[1] + "/", en: "/en/games/" + m[1] + "/" };
  if ((m = p.match(/^\/en\/games\/([^\/]+)\/?$/)) || (m = p.match(/^\/en\/game-([^\/]+?)\.html$/)))
    return { ar: "/games/" + m[1] + "/", en: "/en/games/" + m[1] + "/" };
  if ((m = p.match(/^\/c\/([^\/]+)\/?$/)) || (m = p.match(/^\/cat-([^\/]+?)\.html$/)))
    return { ar: "/c/" + m[1] + "/", en: "/en/c/" + m[1] + "/" };
  if ((m = p.match(/^\/en\/c\/([^\/]+)\/?$/)) || (m = p.match(/^\/en\/cat-([^\/]+?)\.html$/)))
    return { ar: "/c/" + m[1] + "/", en: "/en/c/" + m[1] + "/" };
  return null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const res = await env.ASSETS.fetch(request);

    if (res.status === 404 && url.pathname.indexOf("/en") === 0) {
      try {
        const e = await env.ASSETS.fetch(new Request(new URL("/en-404.html", url.origin), request));
        if (e.status === 200) {
          const eh = new Headers(e.headers);
          eh.set("cache-control", "public, max-age=0, must-revalidate");
          return new Response(e.body, { status: 404, headers: eh });
        }
      } catch (err) {}
    }

    if (url.pathname === "/app.js") {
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

    // hreflang + مبدّل اللغة (بيتحقن هنا عشان ما نلمسش ٨٥٩ صفحة عربية)
    try {
      const pair = langPair(url.pathname);
      if (pair && body.indexOf("</head>") !== -1) {
        const arU = url.origin + pair.ar;
        const enU = url.origin + pair.en;
        if (body.indexOf('hreflang="ar"') === -1) {
          body = body.replace("</head>",
            '<link rel="alternate" hreflang="ar" href="' + arU + '">' +
            '<link rel="alternate" hreflang="en" href="' + enU + '">' +
            '<link rel="alternate" hreflang="x-default" href="' + arU + '">\n</head>');
        }
        const isEn = url.pathname.indexOf("/en/") === 0 || url.pathname === "/en";
        if (!isEn && body.indexOf('class="langsw"') === -1 && body.indexOf("</form>") !== -1) {
          body = body.replace("</form>",
            '</form><a class="langsw" href="' + pair.en + '" hreflang="en" lang="en" ' +
            'style="flex:0 0 auto;margin-inline-start:8px;padding:6px 10px;border-radius:999px;' +
            'background:#16241b;color:#3cf07c;font-weight:700;font-size:13px;text-decoration:none">EN</a>');
        }
      }
    } catch (e) {}

    return new Response(body, { status: res.status, headers: h });
  }
};
