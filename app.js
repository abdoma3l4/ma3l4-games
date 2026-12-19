/* ألعاب معلش — بيانات الألعاب كلها من data/games.json */
(function () {
  "use strict";

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };

  function loadData() {
    return fetch("games.json", { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    });
  }

  function catMap(data) {
    var m = {};
    (data.categories || []).forEach(function (c) { m[c.id] = c.ar; });
    return m;
  }

  function cardHTML(g, cats) {
    return '<a class="card" href="game.html?id=' + encodeURIComponent(g.id) + '">' +
      '<div class="thumb">' +
        '<img src="' + esc(g.thumb) + '" alt="' + esc(g.title) + '" width="512" height="384" loading="lazy" decoding="async">' +
        '<span class="play" aria-hidden="true"><i>▶</i></span>' +
      '</div>' +
      '<div class="name"><span dir="ltr">' + esc(g.title) + "</span></div>" +
      '<div class="cat">' + esc(cats[g.cat] || "") + "</div>" +
    "</a>";
  }

  function fixImages(root) {
    Array.prototype.forEach.call(root.querySelectorAll(".thumb img"), function (img) {
      img.addEventListener("error", function () {
        img.style.display = "none";
        img.parentNode.style.background = "linear-gradient(150deg,#1b2a21,#101a14)";
      });
    });
  }

  /* ================= الرئيسية ================= */
  function initHome() {
    var grid = $("#grid"), chipsEl = $("#chips"), countEl = $("#count"), emptyEl = $("#empty");
    var input = $("#q");

    grid.innerHTML = new Array(9).join('<div class="skeleton"></div>');

    loadData().then(function (data) {
      var cats = catMap(data);
      var games = (data.games || []).filter(function (g) { return g && g.id && g.embed; });
      var params = new URLSearchParams(location.search);
      var state = { cat: params.get("cat") || "all", q: (params.get("q") || "").trim() };
      if (input) input.value = state.q;

      // شرائح التصنيفات: كل التصنيفات اللي فيها ألعاب
      var used = {};
      games.forEach(function (g) { used[g.cat] = (used[g.cat] || 0) + 1; });
      var chips = [{ id: "all", ar: "الكل" }].concat(
        (data.categories || []).filter(function (c) { return used[c.id]; })
      );
      chipsEl.innerHTML = chips.map(function (c) {
        return '<button class="chip' + (c.id === state.cat ? " on" : "") + '" type="button" data-cat="' + esc(c.id) + '">' + esc(c.ar) + "</button>";
      }).join("");

      function syncUrl() {
        var qs = [];
        if (state.cat !== "all") qs.push("cat=" + encodeURIComponent(state.cat));
        if (state.q) qs.push("q=" + encodeURIComponent(state.q));
        history.replaceState(null, "", "index.html" + (qs.length ? "?" + qs.join("&") : ""));
      }

      function render() {
        var q = state.q.toLowerCase();
        var list = games.filter(function (g) {
          if (state.cat !== "all" && g.cat !== state.cat) return false;
          if (!q) return true;
          var hay = (g.title + " " + (g.tags || []).join(" ") + " " + (cats[g.cat] || "")).toLowerCase();
          return hay.indexOf(q) !== -1;
        });
        grid.innerHTML = list.map(function (g) { return cardHTML(g, cats); }).join("");
        fixImages(grid);
        countEl.textContent = list.length + " لعبة";
        emptyEl.hidden = list.length > 0;
      }

      chipsEl.addEventListener("click", function (e) {
        var b = e.target.closest(".chip");
        if (!b) return;
        state.cat = b.getAttribute("data-cat");
        Array.prototype.forEach.call(chipsEl.children, function (c) { c.classList.toggle("on", c === b); });
        render();
        syncUrl();
      });

      if (input) {
        input.addEventListener("input", function () {
          state.q = input.value.trim();
          render();
          syncUrl();
        });
      }

      render();
    }).catch(function (err) {
      grid.innerHTML = "";
      countEl.textContent = "";
      emptyEl.hidden = false;
      emptyEl.textContent = "مش قادر أحمّل قائمة الألعاب (" + err.message + "). جرّب تحدّث الصفحة.";
    });
  }

  /* ================= صفحة اللعبة ================= */
  function initGame() {
    var player = $("#player"), body = $("#gameBody"), related = $("#related"),
        relatedWrap = $("#relatedWrap"), titleEl = $("#gTitle"), catEl = $("#gCat"),
        descEl = $("#gDesc"), crumb = $("#crumb");

    var id = new URLSearchParams(location.search).get("id");

    loadData().then(function (data) {
      var cats = catMap(data);
      var games = (data.games || []).filter(function (g) { return g && g.id && g.embed; });
      var game = null;
      for (var i = 0; i < games.length; i++) if (games[i].id === id) { game = games[i]; break; }

      if (!game) {
        body.hidden = true;
        relatedWrap.hidden = true;
        $("#missing").hidden = false;
        return;
      }

      document.title = game.title + " | ألعاب معلش";
      titleEl.textContent = game.title;
      catEl.textContent = cats[game.cat] || "";
      descEl.textContent = game.desc || "";
      crumb.textContent = game.title;

      var poster = $("#poster"), playBtn = $("#playBtn"), started = false;

      if (poster) {
        poster.src = game.thumb;
        poster.alt = game.title;
      }

      function startGame() {
        if (started) return;
        started = true;
        var frame = document.createElement("iframe");
        frame.src = game.embed;
        frame.title = game.title;
        frame.setAttribute("allow", "autoplay; fullscreen; gamepad; accelerometer; gyroscope; clipboard-write; encrypted-media");
        frame.setAttribute("allowfullscreen", "");
        frame.setAttribute("scrolling", "no");
        frame.setAttribute("frameborder", "0");
        player.appendChild(frame);
        if (poster) poster.style.display = "none";
        if (playBtn) playBtn.style.display = "none";
        var sc = player.querySelector(".scrim");
        if (sc) sc.style.display = "none";
        var fsb = $("#fsBtn");
        if (fsb) fsb.style.display = "block";
      }

      if (playBtn) playBtn.addEventListener("click", startGame);

      var openTab = $("#openTab");
      if (openTab) openTab.href = game.embed;

      var fs = $("#fsBtn");
      if (fs) fs.addEventListener("click", function () {
        if (player.requestFullscreen) player.requestFullscreen();
      });

      // ألعاب شبهها: نفس التصنيف الأول، وبعدين الباقي
      var same = games.filter(function (g) { return g.cat === game.cat && g.id !== game.id; });
      var others = games.filter(function (g) { return g.cat !== game.cat && g.id !== game.id; });
      var picks = same.concat(others).slice(0, 8);
      related.innerHTML = picks.map(function (g) { return cardHTML(g, cats); }).join("");
      fixImages(related);
      if (!picks.length) relatedWrap.hidden = true;
    }).catch(function (err) {
      body.hidden = true;
      $("#missing").hidden = false;
      $("#missing").textContent = "مش قادر أحمّل بيانات اللعبة (" + err.message + ").";
    });
  }

  var sf = document.getElementById("searchForm");
  if (sf) sf.addEventListener("submit", function (e) {
    if (document.getElementById("grid")) {
      e.preventDefault();
      var i = document.getElementById("q");
      if (i) i.blur();
    }
  });

  Array.prototype.forEach.call(document.querySelectorAll("[data-bot-link]"), function (a) {
    a.addEventListener("click", function (e) {
      if (a.getAttribute("href") === "#") e.preventDefault();
    });
  });

  if ($("#grid")) initHome();
  if ($("#player")) initGame();
})();
