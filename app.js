/* ألعاب معلش — الصفحات متولّدة ثابتة، والجافاسكريبت بس بيحسّن التجربة */
(function () {
  "use strict";

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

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

  /* ---------- التصنيف المفضّل أول الشرايط ---------- */
  var chipsNav = $(".chips");
  var fav = favouriteCat();
  if (chipsNav && fav) {
    var favChip = chipsNav.querySelector('a[href="/c/' + fav + '/"]');
    if (favChip && chipsNav.firstElementChild !== favChip) {
      chipsNav.insertBefore(favChip, chipsNav.firstElementChild);
    }
  }

  /* ---------- بحث في الرئيسية + صف «كملت من هنا» ---------- */
  var grid = $("#grid");
  if (grid) {
    var input = $("#q");
    var cards = $$(".card", grid);
    var countEl = $("#count");
    var emptyEl = $("#empty");
    var resumeSec = $("#resume");
    var resumeRow = $("#resumeRow");
    var hasResume = false;

    /* آخر لعبة لعبها: بنعيد استخدام الكارت الموجود في الشبكة بدل ما نكرر بيانات */
    var last = store.get().last;
    if (resumeSec && resumeRow && last && last.id) {
      var lastCard = null;
      cards.forEach(function (c) {
        if (!lastCard && c.getAttribute("href") === "/games/" + last.id + "/") lastCard = c;
      });
      if (lastCard) {
        var srcImg = lastCard.querySelector("img");
        var srcName = lastCard.querySelector(".name");
        var srcCat = lastCard.querySelector(".cat");

        var a = document.createElement("a");
        a.className = "resume-card";
        a.href = lastCard.getAttribute("href");

        var thumb = document.createElement("div");
        thumb.className = "resume-thumb";
        var im = document.createElement("img");
        im.src = srcImg ? srcImg.getAttribute("src") : "";
        im.alt = srcImg ? srcImg.getAttribute("alt") || "" : "";
        im.width = 512;
        im.height = 384;
        im.loading = "lazy";
        im.decoding = "async";
        thumb.appendChild(im);

        var txt = document.createElement("div");
        txt.className = "resume-txt";
        var b = document.createElement("b");
        b.setAttribute("dir", "ltr");
        b.textContent = srcName ? srcName.textContent : last.id;
        var small = document.createElement("small");
        small.textContent = srcCat ? srcCat.textContent : "";
        txt.appendChild(b);
        if (small.textContent) txt.appendChild(small);

        var go = document.createElement("span");
        go.className = "resume-go";
        go.textContent = "▶ كمّل";

        a.appendChild(thumb);
        a.appendChild(txt);
        a.appendChild(go);
        resumeRow.appendChild(a);

        hasResume = true;
        resumeSec.hidden = false;
      }
    }

    var apply = function (q) {
      var term = (q || "").trim().toLowerCase();
      var shown = 0;
      cards.forEach(function (c) {
        var hay = c.getAttribute("data-search") || "";
        var ok = !term || hay.indexOf(term) !== -1;
        c.hidden = !ok;
        if (ok) shown++;
      });
      if (countEl) countEl.textContent = shown + " لعبة";
      if (emptyEl) emptyEl.hidden = shown !== 0;
      if (resumeSec && hasResume) resumeSec.hidden = !!term;
    };

    if (input) {
      var params = new URLSearchParams(location.search);
      var initial = params.get("q") || "";
      if (initial) { input.value = initial; apply(initial); }

      input.addEventListener("input", function () {
        apply(input.value);
        var q = input.value.trim();
        history.replaceState(null, "", q ? "/?q=" + encodeURIComponent(q) : "/");
      });
    }

    var form = $("#searchForm");
    if (form) form.addEventListener("submit", function (e) { e.preventDefault(); });
  }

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
