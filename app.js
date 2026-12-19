/* ألعاب معلش — الصفحات متولّدة ثابتة، والجافاسكريبت بس بيحسّن التجربة */
(function () {
  "use strict";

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
      indexPromise = fetch("/games-index.json").then(function (r) { return r.json(); }).then(function (d) {
        var cats = {};
        (d.c || []).forEach(function (c) { cats[c.id] = c.ar; });
        IDX = { cats: cats, games: (d.g || []).map(function (a) {
          return { id: a[0], title: a[1], cat: a[2], thumb: a[3] };
        }) };
        return IDX;
      }).catch(function () { return null; });
    }
    return indexPromise;
  };

  var cardHTML = function (g, cats) {
    var hay = (g.title + " " + (cats[g.cat] || "")).toLowerCase();
    return '<a class="card" href="/games/' + esc(g.id) + '/" data-search="' + esc(hay) + '">' +
      '<div class="thumb"><img src="' + esc(g.thumb) + '" alt="' + esc(g.title) +
      '" width="512" height="384" loading="lazy" decoding="async">' +
      '<span class="play" aria-hidden="true"><i>▶</i></span></div>' +
      '<div class="name"><span dir="ltr">' + esc(g.title) + '</span></div>' +
      '<div class="cat">' + esc(cats[g.cat] || "") + '</div></a>';
  };

  /* ---------- التصنيف المفضّل أول الشرايط ---------- */
  var chipsNav = $(".chips");
  var fav = favouriteCat();
  if (chipsNav && fav) {
    var favChip = chipsNav.querySelector('a[href="/c/' + fav + '/"]');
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
    var setCount = function (n) { if (countEl) countEl.textContent = n + " لعبة"; };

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
          '<a class="resume-card" href="/games/' + esc(game.id) + '/">' +
          '<div class="resume-thumb"><img src="' + esc(game.thumb) + '" alt="' + esc(game.title) +
          '" width="512" height="384" loading="lazy" decoding="async"></div>' +
          '<div class="resume-txt"><b dir="ltr">' + esc(game.title) + '</b><small>' +
          esc(idx.cats[game.cat] || "") + '</small></div>' +
          '<span class="resume-go">▶ كمّل</span></a>';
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
      var frame = document.createElement("iframe");
      frame.src = playBtn.getAttribute("data-src");
      frame.title = playBtn.getAttribute("data-title") || "";
      frame.setAttribute("allow", "autoplay; fullscreen; gamepad; accelerometer; gyroscope; clipboard-write; encrypted-media");
      frame.setAttribute("allowfullscreen", "");
      frame.setAttribute("scrolling", "no");
      frame.setAttribute("frameborder", "0");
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
    var box = document.createElement("div");
    box.innerHTML = code;
    var scripts = Array.prototype.slice.call(box.querySelectorAll("script"));
    var cfg = scripts.filter(function (s) { return !s.src; });
    var src = scripts.filter(function (s) { return !!s.src; });
    scripts.forEach(function (s) { if (s.parentNode) s.parentNode.removeChild(s); });
    return { rest: box, cfg: cfg, src: src };
  };
  var runJob = function (job, done) {
    var where = job.pos();
    if (!where) { done(); return; }
    var parts = split(job.code);
    var el = document.createElement("div");
    el.className = "adslot adslot-" + job.kind;
    el.setAttribute("data-slot", job.kind);
    while (parts.rest.firstChild) el.appendChild(parts.rest.firstChild);
    where.p.insertBefore(el, where.b || null);
    // نحجز مساحة البانر من الأول (مفيش قفزة في الصفحة)، ولو مفيش إعلان نلغي الحجز
    var h = 0;
    parts.cfg.forEach(function (s) { var m = /['"]height['"]\s*:\s*(\d+)/.exec(s.text || ""); if (m) h = parseInt(m[1], 10) || 0; });
    if (h) el.style.minHeight = h + "px";
    var finished = false;
    var hasAd = function () { return !!el.querySelector("iframe, ins, img"); };
    // لو الإعلان ظهر بعد ما الخانة اتقفلت، نرجّعها تاني
    var mo = new MutationObserver(function () {
      if (hasAd()) { el.style.display = ""; el.style.minHeight = h ? h + "px" : ""; }
    });
    mo.observe(el, { childList: true, subtree: true });
    setTimeout(function () { mo.disconnect(); }, 90000);
    var finish = function () {
      if (finished) return;
      finished = true;
      setTimeout(function () {
        if (!hasAd()) { el.style.minHeight = "0px"; el.style.display = "none"; }
        done();
      }, 2500);
    };
    parts.cfg.forEach(function (s) {
      var c = document.createElement("script");
      c.text = s.text;
      el.appendChild(c);
    });
    if (!parts.src.length) { finish(); return; }
    var pending = parts.src.length;
    parts.src.forEach(function (s) {
      var n = document.createElement("script");
      for (var i = 0; i < s.attributes.length; i++) n.setAttribute(s.attributes[i].name, s.attributes[i].value);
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
        var h = document.querySelector(".most") || document.querySelector(".grid");
        return h ? { p: h.parentNode, b: h } : null;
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
