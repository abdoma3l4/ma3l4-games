// Cloudflare Pages worker: بيخلّي المتصفح ما يمسكش نسخة قديمة من app.js
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const res = await env.ASSETS.fetch(request);

    // app.js: المتصفح يسأل السيرفر كل مرة (ETag بيرجّع 304 لو مفيش تغيير)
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

    return new Response(body, { status: res.status, headers: h });
  }
};
