"use strict";

/* ============================================================
   BRAND CONFIG — yogames.io
   Re-skinning for a sister site? Change this object (and the
   :root variables at the top of styles.css). Nothing else in
   the engine hard-codes the brand.
   ============================================================ */
const BRAND = {
  name: "YoGames",
  nameHtml: 'Yo<span class="logo-accent">Games</span><span class="logo-sub">.io</span>',
  tagline: "Two minutes. One more game.",
  heroCta: "Play instantly",
  footerBlurb: "Instant .io and quick-hit games that load in seconds on your phone. No downloads, no waiting, no commitment.",
};

/* Categories this brand leads with (order = display order).
   A category appears on the home page if it exists in the data. */
const CATEGORY_ORDER = [".io", "Arcade", "Party", "Sports", "Racing", "Puzzle"];

const DATA_URL = "data/games.json";

/* ---------------- Catalog ---------------- */

let catalogPromise = null;
function loadCatalog() {
  if (!catalogPromise) {
    catalogPromise = fetch(DATA_URL)
      .then((r) => {
        if (!r.ok) throw new Error("catalog failed to load: " + r.status);
        return r.json();
      })
      .then((data) => (Array.isArray(data) ? data : data.games || []));
  }
  return catalogPromise;
}

function gameUrl(game) {
  return "game.html?slug=" + encodeURIComponent(game.slug);
}
function categoryUrl(cat) {
  return "category.html?cat=" + encodeURIComponent(cat);
}

function cardHtml(game, eager) {
  const badge = game.featured ? '<span class="badge-featured">Featured</span>' : "";
  /* Speed pass: the first featured card sits above the fold, so its
     thumbnail loads eagerly at high priority (it is the page's LCP
     candidate). Every other thumbnail stays lazy and decodes async —
     below-fold images load as the player scrolls, never blocking. */
  const imgAttrs = eager
    ? 'loading="eager" fetchpriority="high"'
    : 'loading="lazy"';
  return (
    '<article class="game-card">' +
      '<a class="thumb" href="' + gameUrl(game) + '">' +
        '<img src="' + game.thumbnail + '" alt="' + escapeHtml(game.title) + '" ' + imgAttrs + ' decoding="async">' +
        badge +
      "</a>" +
      '<div class="card-body">' +
        '<span class="card-cat">' + escapeHtml(game.category) + "</span>" +
        "<h3>" + escapeHtml(game.title) + "</h3>" +
        '<p class="card-desc">' + escapeHtml(game.description) + "</p>" +
        '<a class="play-btn" href="' + gameUrl(game) + '">▶ Play now</a>' +
      "</div>" +
    "</article>"
  );
}

function renderGrid(el, games, eagerFirst) {
  el.innerHTML = games.map((g, i) => cardHtml(g, eagerFirst && i === 0)).join("");
}

function escapeHtml(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function byNewest(games) {
  return games.slice().sort((a, b) => String(b.added || "").localeCompare(String(a.added || "")));
}

function categoriesIn(games) {
  const present = [...new Set(games.map((g) => g.category))];
  return present.sort((a, b) => {
    const ia = CATEGORY_ORDER.indexOf(a), ib = CATEGORY_ORDER.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b);
  });
}

/* ---------------- Shared chrome (header / footer) ---------------- */

function renderChrome(games) {
  document.querySelectorAll("[data-brand-name]").forEach((el) => { el.innerHTML = BRAND.nameHtml; });
  document.querySelectorAll("[data-brand-tagline]").forEach((el) => { el.textContent = BRAND.tagline; });
  document.querySelectorAll("[data-brand-blurb]").forEach((el) => { el.textContent = BRAND.footerBlurb; });
  const nav = document.querySelector("[data-category-nav]");
  if (nav && games) {
    nav.innerHTML = categoriesIn(games)
      .map((c) => '<a href="' + categoryUrl(c) + '">' + escapeHtml(c) + "</a>")
      .join("");
  }
  const year = document.querySelector("[data-year]");
  if (year) year.textContent = new Date().getFullYear();
}

/* ---------------- Home page ---------------- */

function initHome(games) {
  const heroCta = document.querySelector("[data-hero-cta]");
  if (heroCta) heroCta.textContent = BRAND.heroCta;

  const featured = byNewest(games.filter((g) => g.featured));
  const featuredEl = document.getElementById("featured-grid");
  if (featuredEl) {
    renderGrid(featuredEl, featured, true);
    if (heroCta && featured.length) heroCta.href = gameUrl(featured[0]);
  }

  const catEl = document.getElementById("category-grid");
  if (catEl) {
    catEl.innerHTML = categoriesIn(games)
      .map((c) => {
        const n = games.filter((g) => g.category === c).length;
        return '<a class="category-tile" href="' + categoryUrl(c) + '">' +
          escapeHtml(c) + '<span class="cat-count">' + n + " game" + (n === 1 ? "" : "s") + "</span></a>";
      })
      .join("");
  }

  const newestEl = document.getElementById("newest-grid");
  if (newestEl) renderGrid(newestEl, byNewest(games).slice(0, 8));

  /* Search: filters the full catalog client-side and swaps the
     home sections for a results grid while a query is present. */
  const searchInput = document.getElementById("search-input");
  const resultsSection = document.getElementById("search-results");
  const resultsGrid = document.getElementById("search-grid");
  const resultsTitle = document.getElementById("search-title");
  const browseSections = document.querySelectorAll("[data-browse-section]");
  if (searchInput && resultsSection && resultsGrid) {
    searchInput.addEventListener("input", () => {
      const q = searchInput.value.trim().toLowerCase();
      if (!q) {
        resultsSection.classList.add("hidden");
        browseSections.forEach((s) => s.classList.remove("hidden"));
        return;
      }
      const hits = games.filter((g) =>
        (g.title + " " + g.category + " " + g.description).toLowerCase().includes(q)
      );
      resultsTitle.textContent = hits.length
        ? 'Results for "' + searchInput.value.trim() + '"'
        : 'No games match "' + searchInput.value.trim() + '"';
      renderGrid(resultsGrid, hits);
      resultsSection.classList.remove("hidden");
      browseSections.forEach((s) => s.classList.add("hidden"));
    });
  }
}

/* ---------------- Category page ---------------- */

function initCategory(games) {
  const params = new URLSearchParams(location.search);
  const cat = params.get("cat") || "";
  const titleEl = document.getElementById("category-title");
  const gridEl = document.getElementById("category-grid-page");
  const emptyEl = document.getElementById("category-empty");
  if (!gridEl) return;
  if (titleEl) {
    titleEl.textContent = cat || "All games";
    document.title = (cat || "Games") + " Games — " + BRAND.name;
  }
  const filtered = cat
    ? byNewest(games.filter((g) => g.category.toLowerCase() === cat.toLowerCase()))
    : byNewest(games);
  renderGrid(gridEl, filtered);
  if (emptyEl) emptyEl.classList.toggle("hidden", filtered.length > 0);
}

/* ---------------- Game page ---------------- */

function initGame(games) {
  const shell = document.getElementById("player-shell");
  if (!shell) return;
  const params = new URLSearchParams(location.search);
  const slug = params.get("slug") || "";
  const game = games.find((g) => g.slug === slug);
  const missing = document.getElementById("game-missing");

  if (!game) {
    shell.classList.add("hidden");
    if (missing) missing.classList.remove("hidden");
    return;
  }

  document.title = game.title + " — Play free on " + BRAND.name;
  const titleEl = document.getElementById("game-title");
  const metaEl = document.getElementById("game-meta");
  const descEl = document.getElementById("game-desc");
  if (titleEl) titleEl.textContent = game.title;
  if (metaEl) metaEl.innerHTML = '<a class="cat-chip" href="' + categoryUrl(game.category) + '">' + escapeHtml(game.category) + "</a>";
  if (descEl) descEl.textContent = game.description;

  /* The iframe is only injected on Play click so the home of a
     feed embed doesn't load (or track) until the user opts in.
     For a one-click feel later, set AUTOPLAY_EMBED = true. */
  const AUTOPLAY_EMBED = false;
  function mountPlayer() {
    shell.innerHTML =
      '<iframe src="' + game.embedUrl + '" title="' + escapeHtml(game.title) +
      '" allowfullscreen loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>';
  }
  if (AUTOPLAY_EMBED) {
    mountPlayer();
  } else {
    shell.innerHTML =
      '<button class="play-btn" id="load-player" style="width:100%;height:100%;font-size:1.3rem;border:0;cursor:pointer;">▶ Play ' +
      escapeHtml(game.title) + "</button>";
    document.getElementById("load-player").addEventListener("click", mountPlayer);
  }

  const fsBtn = document.getElementById("fullscreen-btn");
  if (fsBtn) fsBtn.addEventListener("click", () => {
    if (shell.requestFullscreen) shell.requestFullscreen();
  });

  const relatedEl = document.getElementById("related-grid");
  if (relatedEl) {
    const related = byNewest(
      games.filter((g) => g.slug !== game.slug && g.category === game.category)
    ).slice(0, 4);
    const fill = byNewest(games.filter((g) => g.slug !== game.slug && g.category !== game.category));
    renderGrid(relatedEl, related.concat(fill).slice(0, 4));
  }
}

/* ---------------- Boot ---------------- */

document.addEventListener("DOMContentLoaded", () => {
  loadCatalog()
    .then((games) => {
      renderChrome(games);
      initHome(games);
      initCategory(games);
      initGame(games);
    })
    .catch((err) => {
      renderChrome(null);
      document.querySelectorAll("[data-catalog-error]").forEach((el) => el.classList.remove("hidden"));
      console.error(err);
    });
});
