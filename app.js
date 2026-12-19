/* ألعاب معلش — الصفحات متولّدة ثابتة، والجافاسكريبت بس بيحسّن التجربة */
(function () {
  "use strict";

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- بحث في الرئيسية ---------- */
  var grid = $("#grid");
  if (grid) {
    var input = $("#q");
    var cards = $$(".card", grid);
    var countEl = $("#count");
    var emptyEl = $("#empty");
    var total = cards.length;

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
    playBtn.addEventListener("click", function () {
      var player = $("#player");
      if (!player || player.querySelector("iframe")) return;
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
