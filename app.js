/* ألعاب معلش — الصفحات متولّدة ثابتة، والجافاسكريبت بس بيحسّن التجربة */
(function () {
  "use strict";
  var LANG_EN = ((document.documentElement.getAttribute("lang") || "ar").slice(0, 2) === "en");
  var LANG_BASE = LANG_EN ? "/en" : "/ar";
  var LANG_TXT = LANG_EN ? { count: " games", resume: "▶ Resume" } : { count: " لعبة", resume: "▶ كمّل" };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  };

  /* ---------- تفضيلات الزائر: محفوظة في المتصفح بس ---------- */
  var KEY = "ma3l4.v1";
  var store = {
    get: function () {
      try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
    },
    set: function (v) {
      try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {}
    }
  };

  /* بتتسجل لما يدوس «العب»: آخر لعبة + عدّاد لكل تصنيف */
  var remember = function (id, cat) {
    if (!id) return;
    var s = store.get();
    s.last = { id: id, cat: cat || "", t: Date.now() };
    if (cat) {
      s.cats = s.cats || {};
      s.cats[cat] = (Number(s.cats[cat]) || 0) + 1;
    }
    s.plays = s.plays || {};
    s.plays[id] = (Number(s.plays[id]) || 0) + 1;
    store.set(s);
  };

  var favouriteCat = function () {
    var cats = store.get().cats || {}, best = "", top = 0;
    for (var k in cats) {
      if (Object.prototype.hasOwnProperty.call(cats, k) && Number(cats[k]) > top) {
        top = Number(cats[k]);
        best = k;
      }
    }
    return best;
  };

  /* ---------- فهرس الألعاب: بيتحمّل مرة واحدة وقت الحاجة ---------- */
  var indexPromise = null, IDX = null;
  var loadIndex = function () {
    if (!indexPromise) {
      indexPromise = fetch(LANG_BASE + "/games-index.json").then(function (r) { return r.json(); }).then(function (d) {
        var cats = {};
        (d.c || []).forEach(function (c) { cats[c.id] = LANG_EN ? (c.en || c.ar) : c.ar; });
        IDX = { cats: cats, games: (d.g || []).map(function (a) {
          return { id: a[0], title: a[1], cat: a[2], thumb: a[3], b: a[4] || "" };
        }) };
        return IDX;
      }).catch(function () { return null; });
    }
    return indexPromise;
  };

  var cardHTML = function (g, cats) {
    var hay = (g.title + " " + (cats[g.cat] || "")).toLowerCase();
    return '<a class="card" href="' + LANG_BASE + '/games/' + esc(g.id) + '/" data-search="' + esc(hay) + '">' +
      '<div class="thumb"><img src="' + esc(g.thumb) + '" alt="' + esc(g.title) +
      '" width="512" height="384" loading="lazy" decoding="async">' +
      '<span class="play" aria-hidden="true"><i>▶</i></span>' +
      (g.b ? '<span class="badge">' + esc(g.b) + '</span>' : '') + '</div>' +
      '<div class="name"><span dir="ltr">' + esc(g.title) + '</span></div>' +
      '<div class="cat">' + esc(cats[g.cat] || "") + '</div></a>';
  };

  /* ---------- التصنيف المفضّل أول الشرايط ---------- */
  var chipsNav = $(".chips");
  var fav = favouriteCat();
  if (chipsNav && fav) {
    var favChip = chipsNav.querySelector('a[href="' + LANG_BASE + '/c/' + fav + '/"]');
    if (favChip && chipsNav.firstElementChild !== favChip) {
      chipsNav.insertBefore(favChip, chipsNav.firstElementChild);
    }
  }

  /* ---------- الشبكة: تحميل بالتدريج + بحث + صف «كملت من هنا» ---------- */
  var grid = $("#grid");
  if (grid) {
    var PAGE = 24;
    var cat = grid.getAttribute("data-cat") || "";
    var total = parseInt(grid.getAttribute("data-total"), 10) || 0;
    var countEl = $("#count");
    var emptyEl = $("#empty");
    var moreBtn = $("#more");
    var resumeSec = $("#resume");
    var resumeRow = $("#resumeRow");
    var input = $("#q");
    var staticHTML = grid.innerHTML;
    var rendered = {};
    var searching = false;

    var markRendered = function () {
      $$(".card", grid).forEach(function (c) {
        var m = /\/games\/([^\/]+)\//.exec(c.getAttribute("href") || "");
        if (m) rendered[m[1]] = 1;
      });
    };
    var renderedCount = function () { return Object.keys(rendered).length; };
    var setCount = function (n) { if (countEl) countEl.textContent = n + LANG_TXT.count; };

    markRendered();

    var syncMore = function () {
      if (!moreBtn) return;
      moreBtn.hidden = searching || renderedCount() >= total;
    };

    /* زرار «شوف المزيد» */
    if (moreBtn) {
      moreBtn.addEventListener("click", function () {
        moreBtn.disabled = true;
        loadIndex().then(function (idx) {
          if (!idx) return;
          var pool = idx.games.filter(function (g) { return (!cat || g.cat === cat) && !rendered[g.id]; });
          var chunk = pool.slice(0, PAGE);
          var html = chunk.map(function (g) { return cardHTML(g, idx.cats); }).join("");
          grid.insertAdjacentHTML("beforeend", html);
          chunk.forEach(function (g) { rendered[g.id] = 1; });
          moreBtn.disabled = false;
          syncMore();
          if (!chunk.length) moreBtn.hidden = true;
        });
      });
    }

    /* البحث: بيشتغل على كل الألعاب من الفهرس، مش على اللي ظاهر بس */
    var restoreStatic = function () {
      searching = false;
      grid.innerHTML = staticHTML;
      rendered = {};
      markRendered();
      setCount(total);
      if (emptyEl) emptyEl.hidden = true;
      if (resumeSec) resumeSec.hidden = false;
      syncMore();
    };

    var runSearch = function (term) {
      if (!term) { restoreStatic(); return; }
      searching = true;
      loadIndex().then(function (idx) {
        if (!idx) return;
        var hits = idx.games.filter(function (g) {
          return (g.title + " " + (idx.cats[g.cat] || "")).toLowerCase().indexOf(term) !== -1;
        }).slice(0, 60);
        grid.innerHTML = hits.map(function (g) { return cardHTML(g, idx.cats); }).join("");
        setCount(hits.length);
        if (emptyEl) emptyEl.hidden = hits.length !== 0;
        if (resumeSec) resumeSec.hidden = true;
        if (moreBtn) moreBtn.hidden = true;
      });
    };

    if (input && !cat) {
      var params = new URLSearchParams(location.search);
      var initial = (params.get("q") || "").trim();
      if (initial) { input.value = initial; runSearch(initial.toLowerCase()); }
      var t = null;
      input.addEventListener("input", function () {
        var term = input.value.trim().toLowerCase();
        clearTimeout(t);
        t = setTimeout(function () { runSearch(term); }, 140);
        history.replaceState(null, "", term ? "/?q=" + encodeURIComponent(term) : "/");
      });
      var form = $("#searchForm");
      if (form) form.addEventListener("submit", function (e) { e.preventDefault(); });
    }

    /* صف «كملت من هنا» */
    var last = store.get().last;
    if (resumeSec && resumeRow && last && last.id) {
      loadIndex().then(function (idx) {
        if (!idx) return;
        var game = null;
        for (var i = 0; i < idx.games.length; i++) {
          if (idx.games[i].id === last.id) { game = idx.games[i]; break; }
        }
        if (!game) return;
        resumeRow.innerHTML =
          '<a class="resume-card" href="' + LANG_BASE + '/games/' + esc(game.id) + '/">' +
          '<div class="resume-thumb"><img src="' + esc(game.thumb) + '" alt="' + esc(game.title) +
          '" width="512" height="384" loading="lazy" decoding="async"></div>' +
          '<div class="resume-txt"><b dir="ltr">' + esc(game.title) + '</b><small>' +
          esc(idx.cats[game.cat] || "") + '</small></div>' +
          '<span class="resume-go">' + LANG_TXT.resume + '</span></a>';
        resumeSec.hidden = searching;
      });
    }

    syncMore();
  }

  /* ---------- «الأكثر لعبًا اليوم»: ترتيب حسب اللي اتلعب على الجهاز ده ---------- */
  (function () {
    var row = $("#mostRow");
    if (!row) return;
    var plays = store.get().plays || {};
    var cards = $$(".mcard", row);
    cards.sort(function (a, b) {
      var pa = Number(plays[a.getAttribute("data-id")]) || 0;
      var pb = Number(plays[b.getAttribute("data-id")]) || 0;
      if (pa !== pb) return pb - pa;
      return 0;
    });
    cards.forEach(function (c, i) {
      var r = $(".mrank", c);
      if (r) r.textContent = String(i + 1);
      row.appendChild(c);
    });
  })();

  /* ---------- تشغيل اللعبة في صفحة اللعبة ---------- */
  var playBtn = $("#playBtn");
  if (playBtn) {
    var counted = false;
    playBtn.addEventListener("click", function () {
      var player = $("#player");
      if (!player || player.querySelector("iframe")) return;
      if (!counted) {
        counted = true;
        remember(playBtn.getAttribute("data-id"), playBtn.getAttribute("data-cat"));
      }
      var load = document.createElement("div");
      load.className = "loading";
      load.innerHTML = '<span class="spin"></span><span>' + esc(playBtn.getAttribute("data-title") || "") + '</span>';
      player.appendChild(load);
      var frame = document.createElement("iframe");
      frame.src = playBtn.getAttribute("data-src");
      frame.title = playBtn.getAttribute("data-title") || "";
      frame.setAttribute("allow", "gamepad *; fullscreen *; autoplay *; clipboard-write *; encrypted-media *; accelerometer *; gyroscope *; magnetometer *; picture-in-picture *");
      frame.setAttribute("allowfullscreen", "");
      frame.setAttribute("scrolling", "no");
      frame.setAttribute("frameborder", "0");
      frame.addEventListener("load", function () {
        var l = player.querySelector(".loading");
        if (l) l.parentNode.removeChild(l);
      });
      player.appendChild(frame);
      playBtn.style.display = "none";
      var poster = $("#poster"), scrim = player.querySelector(".scrim"), fs = $("#fsBtn");
      if (poster) poster.style.display = "none";
      if (scrim) scrim.style.display = "none";
      if (fs) fs.style.display = "block";
    });
  }

  var posterEl = $("#poster");
  if (posterEl && playBtn) {
    posterEl.addEventListener("click", function () { playBtn.click(); });
  }

  var fsBtn = $("#fsBtn");
  if (fsBtn) {
    fsBtn.addEventListener("click", function () {
      var player = $("#player");
      if (player && player.requestFullscreen) player.requestFullscreen();
    });
  }

  /* ---------- برومو البوت: لينك مؤقت ---------- */
  $$("[data-bot-link]").forEach(function (a) {
    a.addEventListener("click", function (e) {
      if (a.getAttribute("href") === "#") e.preventDefault();
    });
  });
})();
/* ---------- خانات الإعلانات: بتتحمّل من /ads.json، واحدة ورا التانية ---------- */
(function () {
  "use strict";
  // أدستيرا: كل بانر بيقرا متغير عام اسمه atOptions وقت ما سكربت التحميل بتاعه بيشتغل.
  // عشان كده بنشغّلهم واحد ورا التاني: ننفّذ الإعداد، نحمّل السكربت، نستنى يخلص، وبعدها اللي بعده.
  var split = function (code) {
    var cfg = "", srcs = [];
    var re = /<script([^>]*)>([\s\S]*?)<\/script>/gi, m;
    while ((m = re.exec(code || ""))) {
      var attrs = m[1] || "", body = m[2] || "";
      var sm = /src\s*=\s*["']([^"']+)["']/i.exec(attrs);
      if (sm) srcs.push({ src: sm[1], cfasync: /data-cfasync\s*=\s*["']?false/i.test(attrs) });
      else cfg += body + "\n";
    }
    return { cfg: cfg, srcs: srcs };
  };
  var runJob = function (job, done) {
    var where = job.pos();
    if (!where) { done(); return; }
    var parts = split(job.code);
    var el = document.createElement("div");
    el.className = "adslot adslot-" + job.kind;
    el.setAttribute("data-slot", job.kind);
    where.p.insertBefore(el, where.b || null);
    // نحجز مساحة البانر من الأول (مفيش قفزة في الصفحة)
    var h = 0;
    var hm = /['"]height['"]\s*:\s*(\d+)/.exec(parts.cfg);
    if (hm) h = parseInt(hm[1], 10) || 0;
    if (h) el.style.minHeight = h + "px";
    if (job.kind === "inline") el.style.margin = "26px 0";
    // نفضل نراقب الخانة: أي إعلان يظهر في أي وقت تفضل ظاهرة، والخانة الفاضية تتقفل بعد شوية
    var finished = false;
    var settledAt = 0;
    var hasAd = function () { return !!el.querySelector("iframe, ins, img"); };
    var tick = setInterval(function () {
      if (hasAd()) {
        el.style.display = "";
        el.style.minHeight = h ? h + "px" : "";
      } else if (settledAt && Date.now() - settledAt > 5000) {
        el.style.minHeight = "0px";
        el.style.display = "none";
      }
    }, 800);
    setTimeout(function () { clearInterval(tick); }, 120000);
    var finish = function () {
      if (finished) return;
      finished = true;
      settledAt = Date.now();
      setTimeout(done, 250);
    };
    // ١) إعداد atOptions بتاع البانر ده، قبل تحميل سكربته بالظبط
    if (parts.cfg) {
      var c = document.createElement("script");
      c.text = parts.cfg;
      el.appendChild(c);
    }
    // ٢) سكربت التحميل، واللي بعده يستنى لحد ما ده يخلص
    if (!parts.srcs.length) { finish(); return; }
    var pending = parts.srcs.length;
    parts.srcs.forEach(function (s) {
      var n = document.createElement("script");
      if (s.cfasync) n.setAttribute("data-cfasync", "false");
      n.src = s.src;
      n.async = false;
      n.onload = n.onerror = function () { pending--; if (pending <= 0) finish(); };
      el.appendChild(n);
    });
    setTimeout(finish, 20000);
  };
  var load = function () {
    fetch("/ads.json", { cache: "no-store" }).then(function (r) {
      return r.ok ? r.json() : null;
    }).then(function (cfg) {
      if (!cfg) return;
      var wrap = document.querySelector("main.wrap");
      if (!wrap) return;
      var isGamePage = !!document.querySelector(".playbar");
      var wideScreen = window.matchMedia("(min-width: 900px)").matches;
      var topCode = (cfg.top || cfg.topWide) ? (wideScreen ? (cfg.topWide || cfg.top) : (cfg.top || cfg.topWide)) : "";
      var jobs = [];
      if (topCode) jobs.push({ kind: "top", code: topCode, pos: function () { return { p: wrap, b: wrap.firstChild }; } });
      if (cfg.inline && !isGamePage) jobs.push({ kind: "inline", code: cfg.inline, pos: function () {
        // المربع ٣٠٠×٢٥٠ بين صف «الأكثر لعبًا اليوم» وشبكة الألعاب، مش لازق في البانر العلوي
        var g = document.getElementById("grid") || document.querySelector(".grid");
        if (g) return { p: g.parentNode, b: g };
        var m = document.querySelector(".most");
        return m ? { p: m.parentNode, b: m.nextSibling } : null;
      } });
      if (cfg.inline2) jobs.push({ kind: "inline", code: cfg.inline2, pos: function () {
        var g = document.querySelector(".grid");
        return g ? { p: g.parentNode, b: g.nextSibling } : null;
      } });
      if (cfg.game) jobs.push({ kind: "game", code: cfg.game, pos: function () {
        var pb = document.querySelector(".playbar");
        return pb ? { p: pb.parentNode, b: pb.nextSibling } : null;
      } });
      if (cfg.wide && !topCode) jobs.push({ kind: "wide", code: cfg.wide, pos: function () {
        var f = document.querySelector(".foot");
        return f ? { p: f.parentNode, b: f } : null;
      } });
      if (cfg.native) jobs.push({ kind: "native", code: cfg.native, pos: function () {
        var g = document.querySelector(".g-actions");
        if (g) return { p: g.parentNode, b: g.nextSibling };
        var grid = document.querySelector(".grid");
        return grid ? { p: grid.parentNode, b: grid.nextSibling } : null;
      } });
      if (cfg.mobile2 && window.innerWidth < 700) jobs.push({ kind: "inline", code: cfg.mobile2, pos: function () {
        var pr = document.querySelector(".promo");
        if (pr) return { p: pr.parentNode, b: pr };
        var tp = document.querySelector(".tp");
        return tp ? { p: tp.parentNode, b: tp.nextSibling } : null;
      } });
      if (cfg.native2 && window.innerWidth >= 700) jobs.push({ kind: "native", code: cfg.native2, pos: function () {
        var pr = document.querySelector(".promo");
        if (pr) return { p: pr.parentNode, b: pr };
        var tp = document.querySelector(".tp");
        return tp ? { p: tp.parentNode, b: tp.nextSibling } : null;
      } });
      if (cfg.socialbar) jobs.push({ kind: "social", code: cfg.socialbar, pos: function () {
        return { p: document.body, b: null };
      } });
      var next = function () {
        var job = jobs.shift();
        if (!job) return;
        runJob(job, next);
      };
      next();
    }).catch(function () {});
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", load);
  } else {
    load();
  }
})();
