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
    var searchCat = "";
    var popBox = document.createElement("div");
    popBox.className = "popsearch";
    popBox.hidden = true;
    var formEl = $("#searchForm");
    if (formEl && formEl.parentNode) formEl.parentNode.insertBefore(popBox, formEl.nextSibling);
    var catBox = document.createElement("div");
    catBox.className = "searchcats";
    catBox.hidden = true;
    if (grid && grid.parentNode) grid.parentNode.insertBefore(catBox, grid);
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
      searchCat = "";
      grid.innerHTML = staticHTML;
      rendered = {};
      markRendered();
      setCount(total);
      if (emptyEl) emptyEl.hidden = true;
      if (resumeSec) resumeSec.hidden = false;
      if (catBox) { catBox.hidden = true; catBox.innerHTML = ""; }
      syncMore();
    };

    var STOP = {the:1,and:1,for:1,with:1,game:1,games:1,online:1,free:1,play:1,html5:1,vs:1,my:1,new:1,super:1,adventure:1,world:1,simulator:1,sim:1,run:1};
    var topTerms = function (idx) {
      var freq = {};
      idx.games.forEach(function (g) {
        (g.title || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).forEach(function (w) {
          if (w.length > 3 && !STOP[w]) freq[w] = (freq[w] || 0) + 1;
        });
      });
      return Object.keys(freq).sort(function (x, y) { return freq[y] - freq[x]; }).slice(0, 10);
    };

    var showPopular = function () {
      if (!popBox) return;
      if (input.value.trim()) { popBox.hidden = true; return; }
      loadIndex().then(function (idx) {
        if (!idx) return;
        if (popBox.getAttribute("data-ready")) { popBox.hidden = false; return; }
        var terms = topTerms(idx);
        popBox.innerHTML = '<span class="plabel">' + (LANG_EN ? "Popular searches:" : "أشهر عمليات البحث:") + '</span>' +
          terms.map(function (t) { return '<button type="button" class="pchip" data-t="' + esc(t) + '">' + esc(t) + '</button>'; }).join("");
        popBox.setAttribute("data-ready", "1");
        popBox.hidden = false;
      });
    };

    var runSearch = function (term, keepCat) {
      if (!keepCat) searchCat = "";
      if (!term) { restoreStatic(); return; }
      searching = true;
      loadIndex().then(function (idx) {
        if (!idx) return;
        var all = idx.games.filter(function (g) {
          return (g.title + " " + (idx.cats[g.cat] || "")).toLowerCase().indexOf(term) !== -1;
        });
        if (catBox) {
          var counts = {};
          all.forEach(function (g) { counts[g.cat] = (counts[g.cat] || 0) + 1; });
          var catsIn = Object.keys(counts).sort(function (x, y) { return counts[y] - counts[x]; });
          if (catsIn.length > 1) {
            catBox.innerHTML = catsIn.map(function (c) {
              var on = c === searchCat ? " on" : "";
              return '<button type="button" class="pchip' + on + '" data-cat="' + esc(c) + '">' +
                esc(idx.cats[c] || c) + ' <span>' + counts[c] + '</span></button>';
            }).join("");
            catBox.hidden = false;
          } else { catBox.hidden = true; catBox.innerHTML = ""; }
        }
        var filtered = searchCat ? all.filter(function (g) { return g.cat === searchCat; }) : all;
        var hits = filtered.slice(0, 60);
        grid.innerHTML = hits.map(function (g) { return cardHTML(g, idx.cats); }).join("");
        setCount(filtered.length);
        if (emptyEl) emptyEl.hidden = filtered.length !== 0;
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
        showPopular();
      });
      input.addEventListener("focus", showPopular);
      var form = $("#searchForm");
      if (form) form.addEventListener("submit", function (e) { e.preventDefault(); });
      if (popBox) popBox.addEventListener("click", function (e) {
        var b = e.target.closest(".pchip");
        if (!b) return;
        input.value = b.getAttribute("data-t");
        runSearch(input.value.toLowerCase());
        popBox.hidden = true;
      });
      if (catBox) catBox.addEventListener("click", function (e) {
        var b = e.target.closest(".pchip");
        if (!b) return;
        var c = b.getAttribute("data-cat");
        searchCat = (c === searchCat) ? "" : c;
        runSearch(input.value.trim().toLowerCase(), true);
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
      var gbar = $("#gamebar");
      if (gbar) gbar.hidden = false;
      var poster = $("#poster"), scrim = player.querySelector(".scrim"), fs = $("#fsBtn");
      if (poster) poster.style.display = "none";
      if (scrim) scrim.style.display = "none";
      if (fs) fs.style.display = "block";
    });
  }

  /* تحرير الماوس / إغلاق اللعبة */
  (function () {
    var player = $("#player");
    var free = $("#freeMouse"), stop = $("#exitGame"), gbar = $("#gamebar");
    if (!player) return;
    var toast = null;
    var say = function (msg) {
      if (!toast) {
        toast = document.createElement("div");
        toast.className = "gtoast";
        player.appendChild(toast);
      }
      toast.textContent = msg;
      toast.hidden = false;
      clearTimeout(toast._t);
      toast._t = setTimeout(function () { toast.hidden = true; }, 4200);
    };
    if (free) free.addEventListener("click", function () {
      var f = player.querySelector("iframe");
      if (!f) return;
      var done = false;
      try {
        if (f.contentDocument && f.contentDocument.exitPointerLock) { f.contentDocument.exitPointerLock(); done = true; }
      } catch (err) { done = false; }
      try { f.blur(); } catch (err) {}
      try { window.focus(); document.body.focus(); } catch (err) {}
      if (done) say(LANG_EN ? "Mouse released." : "الماوس اتحرر.");
      else say(LANG_EN ? "Press Esc, or click inside the game again to continue." : "دوس Esc، أو دوس جوه اللعبة عشان تكمل.");
    });
    if (stop) stop.addEventListener("click", function () {
      var f = player.querySelector("iframe");
      if (f && f.parentNode) f.parentNode.removeChild(f);
      var l = player.querySelector(".loading");
      if (l && l.parentNode) l.parentNode.removeChild(l);
      if (gbar) gbar.hidden = true;
      var pb = $("#playBtn"), po = $("#poster"), sc = player.querySelector(".scrim"), fsb = $("#fsBtn");
      if (pb) pb.style.display = "";
      if (po) po.style.display = "";
      if (sc) sc.style.display = "";
      if (fsb) fsb.style.display = "none";
      if (document.fullscreenElement) { try { document.exitFullscreen(); } catch (err) {} }
    });
  })();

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
