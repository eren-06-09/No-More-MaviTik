(() => {
  const KEY_ENABLED = "nvt_enabled";
  const KEY_WHITELIST = "nvt_whitelist";
  const KEY_BLACKLIST = "nvt_blacklist";
  const KEY_DIM = "nvt_dim_enabled";

  const TWEET_SELECTOR = 'article[data-testid="tweet"]';
  const VERIFIED_BADGE_SELECTOR = 'svg[data-testid="icon-verified"]';
  const VERIFIED_ARIA_TR = 'svg[aria-label="Onaylanmış hesap"]';

  const PROCESSED_ATTR = "data-nvt-processed";
  const HANDLE_ATTR = "data-nvt-handle";
  const STATE_ATTR = "data-nvt-state"; // "blur" | "hidden" | "normal" | "revealed"

  let enabled = true;
  let whitelist = new Set();
  let blacklist = new Set();

  // ---------------------------
  // DIM (Loş) THEME
  // ---------------------------
  const DIM_STYLE_ID = "nvt-dim-style";

  function applyDimTheme(on) {
    const existing = document.getElementById(DIM_STYLE_ID);
    if (!on) {
      if (existing) existing.remove();
      return;
    }
    if (existing) return;

    const style = document.createElement("style");
    style.id = DIM_STYLE_ID;
   style.textContent = `
  :root{
    --nvt-dim-bg: #15202b;
    --nvt-dim-card: #192734;
    --nvt-dim-card-2: #1e2f3d;
    --nvt-dim-border: rgba(255,255,255,0.10);
    --nvt-dim-text: #e7e9ea;
    --nvt-dim-muted: #8b98a5;
    --nvt-dim-link: #1d9bf0;
  }

  /* Genel arkaplan */
  html, body, #react-root {
    background-color: var(--nvt-dim-bg) !important;
    color: var(--nvt-dim-text) !important;
  }

  /* X ana kolonlar / paneller */
  main, [role="main"],
  [data-testid="primaryColumn"],
  [data-testid="sidebarColumn"],
  header[role="banner"],
  nav[role="navigation"],
  aside {
    background-color: var(--nvt-dim-bg) !important;
    color: var(--nvt-dim-text) !important;
  }

  /* Settings sayfasındaki büyük paneller vs */
  [role="region"],
  [role="dialog"],
  [data-testid="sheetDialog"],
  [data-testid="DMDrawer"],
  [data-testid="app-bar"],
  [data-testid="settingsDetailPane"],
  [data-testid="settingsPane"]{
    background-color: var(--nvt-dim-bg) !important;
    color: var(--nvt-dim-text) !important;
  }

  /* Tweet kartları + “card” hissi */
  article[data-testid="tweet"],
  [data-testid="cellInnerDiv"],
  [data-testid="placementTracking"],
  section,
  [role="tabpanel"]{
    background-color: var(--nvt-dim-card) !important;
    color: var(--nvt-dim-text) !important;
    border-color: var(--nvt-dim-border) !important;
  }

  /* Bazı iç kutular tamamen siyah geliyor -> ikinci kart rengi */
  [data-testid="card.layoutLarge.detail"],
  [data-testid="card.layoutSmall.detail"],
  [data-testid="trend"],
  [data-testid="UserCell"],
  [data-testid="typeaheadRecentSearches"],
  [data-testid="Dropdown"]{
    background-color: var(--nvt-dim-card-2) !important;
    color: var(--nvt-dim-text) !important;
    border-color: var(--nvt-dim-border) !important;
  }

  /* EN KRİTİK: Inline background-color ile gelen siyah/gri alanları ez */
  [style*="background-color: rgb(0, 0, 0)"],
  [style*="background-color: rgb(15, 20, 25)"],
  [style*="background-color: rgb(22, 24, 28)"],
  [style*="background-color: rgb(32, 35, 39)"]{
    background-color: var(--nvt-dim-bg) !important;
  }

  /* Inline background-color ile gelen “kart” tonlarını da dim karta çek */
  [style*="background-color: rgb(39, 51, 64)"],
  [style*="background-color: rgb(25, 39, 52)"]{
    background-color: var(--nvt-dim-card) !important;
  }

  /* Border’lar */
  *{
    border-color: var(--nvt-dim-border) !important;
  }

  /* Metin: muted */
  [style*="color: rgb(113, 118, 123)"],
  [style*="color: rgb(83, 100, 113)"],
  [style*="color: rgb(120, 86, 255)"]{
    color: var(--nvt-dim-muted) !important;
  }

  /* Linkler */
  a{
    color: var(--nvt-dim-link) !important;
  }

  /* Input / arama kutuları */
  input, textarea, [role="textbox"]{
    background-color: rgba(255,255,255,0.06) !important;
    color: var(--nvt-dim-text) !important;
    border-color: var(--nvt-dim-border) !important;
  }
`;
    document.documentElement.appendChild(style);
  }

  // ---------------------------
  // BLUR / WL / BL FILTER
  // ---------------------------

  // Inject CSS once
  const STYLE_ID = "nvt-style";
  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      ${TWEET_SELECTOR}[${STATE_ATTR}="blur"] {
        position: relative;
      }
      ${TWEET_SELECTOR}[${STATE_ATTR}="blur"] .nvt-blur-target {
        filter: blur(6px);
        user-select: none;
      }

      .nvt-overlay {
        position: absolute;
        left: 10px;
        right: 10px;
        top: 10px;
        z-index: 9999;
        display: flex;
        gap: 8px;
        align-items: center;
        justify-content: space-between;
        padding: 8px 10px;
        border-radius: 12px;
        background: rgba(15, 22, 32, 0.92);
        border: 1px solid rgba(255,255,255,0.10);
        backdrop-filter: blur(6px);
        font: 12px/1.2 system-ui, -apple-system, Segoe UI, Roboto, Arial;
        color: #e7e9ea;
      }
      .nvt-overlay .nvt-left {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
      }
      .nvt-overlay .nvt-title {
        font-weight: 650;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 220px;
      }
      .nvt-overlay .nvt-sub {
        color: rgba(231,233,234,0.75);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 220px;
      }
      .nvt-overlay .nvt-actions {
        display: flex;
        gap: 6px;
        flex-shrink: 0;
      }
      .nvt-btn {
        border: 1px solid rgba(255,255,255,0.14);
        background: rgba(255,255,255,0.06);
        color: #e7e9ea;
        padding: 6px 8px;
        border-radius: 10px;
        cursor: pointer;
        font-weight: 600;
      }
      .nvt-btn:hover { background: rgba(255,255,255,0.10); }
      .nvt-btn.nvt-danger {
        border-color: rgba(255, 77, 79, 0.55);
        background: rgba(255, 77, 79, 0.10);
      }
    `;
    document.documentElement.appendChild(style);
  }

  function isVerifiedTweet(tweetEl) {
    return (
      tweetEl.querySelector(VERIFIED_BADGE_SELECTOR) ||
      tweetEl.querySelector(VERIFIED_ARIA_TR)
    );
  }

  function normalizeHandle(h) {
    if (!h) return null;
    return h.replace(/^@/, "").trim().toLowerCase();
  }

  function extractHandle(tweetEl) {
    const userName = tweetEl.querySelector('[data-testid="User-Name"] a[href^="/"]');
    if (userName) {
      const href = userName.getAttribute("href") || "";
      const h = href.split("?")[0].replace(/^\/+/, "").split("/")[0];
      return normalizeHandle(h);
    }

    const any = tweetEl.querySelector('a[href^="/"][role="link"]');
    if (any) {
      const href = any.getAttribute("href") || "";
      const h = href.split("?")[0].replace(/^\/+/, "").split("/")[0];
      if (h && !["i", "home", "search", "explore", "notifications", "messages"].includes(h)) {
        return normalizeHandle(h);
      }
    }
    return null;
  }

  function ensureBlurTarget(tweetEl) {
    if (tweetEl.querySelector(":scope > .nvt-blur-target")) return;

    const target = document.createElement("div");
    target.className = "nvt-blur-target";

    while (tweetEl.firstChild) {
      target.appendChild(tweetEl.firstChild);
    }
    tweetEl.appendChild(target);
  }

  function removeOverlay(tweetEl) {
    const ov = tweetEl.querySelector(":scope > .nvt-overlay");
    if (ov) ov.remove();
  }

  function setTweetNormal(tweetEl) {
    removeOverlay(tweetEl);
    tweetEl.setAttribute(STATE_ATTR, "normal");
    tweetEl.style.display = "";
  }

  function setTweetRevealed(tweetEl) {
    removeOverlay(tweetEl);
    tweetEl.setAttribute(STATE_ATTR, "revealed");
    tweetEl.style.display = "";
  }

  function hideTweet(tweetEl) {
    removeOverlay(tweetEl);
    tweetEl.setAttribute(STATE_ATTR, "hidden");
    tweetEl.style.display = "none";
  }

  async function addToWhitelist(handle) {
    handle = normalizeHandle(handle);
    if (!handle) return;

    blacklist.delete(handle);
    whitelist.add(handle);

    await chrome.storage.sync.set({
      [KEY_WHITELIST]: Array.from(whitelist),
      [KEY_BLACKLIST]: Array.from(blacklist),
    });
  }

  async function addToBlacklist(handle) {
    handle = normalizeHandle(handle);
    if (!handle) return;

    whitelist.delete(handle);
    blacklist.add(handle);

    await chrome.storage.sync.set({
      [KEY_WHITELIST]: Array.from(whitelist),
      [KEY_BLACKLIST]: Array.from(blacklist),
    });
  }

  function blurTweet(tweetEl, handle) {
    ensureStyle();
    ensureBlurTarget(tweetEl);

    tweetEl.style.display = "";
    tweetEl.setAttribute(STATE_ATTR, "blur");

    if (tweetEl.querySelector(":scope > .nvt-overlay")) return;

    const overlay = document.createElement("div");
    overlay.className = "nvt-overlay";

    const left = document.createElement("div");
    left.className = "nvt-left";

    const title = document.createElement("div");
    title.className = "nvt-title";
    title.textContent = "Onaylı hesap gönderisi";

    const sub = document.createElement("div");
    sub.className = "nvt-sub";
    sub.textContent = handle ? `@${handle}` : "Hesap bulunamadı";

    left.appendChild(title);
    left.appendChild(sub);

    const actions = document.createElement("div");
    actions.className = "nvt-actions";

    const btnShow = document.createElement("button");
    btnShow.className = "nvt-btn";
    btnShow.type = "button";
    btnShow.textContent = "Göster";
    btnShow.addEventListener("click", (e) => {
      e.stopPropagation();
      setTweetRevealed(tweetEl);
    });

    const btnWL = document.createElement("button");
    btnWL.className = "nvt-btn";
    btnWL.type = "button";
    btnWL.textContent = "Whitelist";
    btnWL.addEventListener("click", async (e) => {
      e.stopPropagation();
      const h = normalizeHandle(tweetEl.getAttribute(HANDLE_ATTR));
      if (!h) return;
      await addToWhitelist(h);
      applyRulesToTweet(tweetEl);
    });

    const btnBL = document.createElement("button");
    btnBL.className = "nvt-btn nvt-danger";
    btnBL.type = "button";
    btnBL.textContent = "Blacklist";
    btnBL.addEventListener("click", async (e) => {
      e.stopPropagation();
      const h = normalizeHandle(tweetEl.getAttribute(HANDLE_ATTR));
      if (!h) return;
      await addToBlacklist(h);
      applyRulesToTweet(tweetEl);
    });

    actions.appendChild(btnShow);
    actions.appendChild(btnWL);
    actions.appendChild(btnBL);

    overlay.appendChild(left);
    overlay.appendChild(actions);

    tweetEl.insertBefore(overlay, tweetEl.firstChild);
  }

  function applyRulesToTweet(tweetEl) {
    const handle = normalizeHandle(tweetEl.getAttribute(HANDLE_ATTR));
    const verified = isVerifiedTweet(tweetEl);

    if (!enabled) {
      setTweetNormal(tweetEl);
      return;
    }

    if (!verified) {
      setTweetNormal(tweetEl);
      return;
    }

    if (handle && blacklist.has(handle)) {
      hideTweet(tweetEl);
      return;
    }

    if (handle && whitelist.has(handle)) {
      setTweetNormal(tweetEl);
      return;
    }

    const state = tweetEl.getAttribute(STATE_ATTR);
    if (state === "revealed") {
      tweetEl.style.display = "";
      return;
    }

    blurTweet(tweetEl, handle);
  }

  function scan(root = document) {
    const tweets = root.querySelectorAll(`${TWEET_SELECTOR}:not([${PROCESSED_ATTR}])`);
    for (const tweet of tweets) {
      tweet.setAttribute(PROCESSED_ATTR, "1");

      const handle = extractHandle(tweet);
      if (handle) tweet.setAttribute(HANDLE_ATTR, handle);

      applyRulesToTweet(tweet);
    }
  }

  function rescanAll() {
    const tweets = document.querySelectorAll(TWEET_SELECTOR);
    for (const tweet of tweets) {
      if (!tweet.getAttribute(HANDLE_ATTR)) {
        const handle = extractHandle(tweet);
        if (handle) tweet.setAttribute(HANDLE_ATTR, handle);
      }
      applyRulesToTweet(tweet);
    }
  }

  let scheduled = false;
  function scheduleScan() {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      scan(document);
    });
  }

  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.addedNodes && m.addedNodes.length) {
        scheduleScan();
        break;
      }
    }
  });

  function applyEnabledState(next) {
    enabled = Boolean(next);
    if (!enabled) {
      const tweets = document.querySelectorAll(TWEET_SELECTOR);
      for (const tweet of tweets) setTweetNormal(tweet);
      return;
    }
    rescanAll();
  }

  // Messages from popup
  chrome.runtime.onMessage.addListener((msg) => {
    if (!msg?.type) return;

    if (msg.type === "NVT_SET_ENABLED") {
      applyEnabledState(msg.enabled);
    }

    if (msg.type === "NVT_SET_DIM") {
      applyDimTheme(msg.dimEnabled);
    }

    if (msg.type === "NVT_LISTS_UPDATED") {
      chrome.storage.sync.get(
        { [KEY_WHITELIST]: [], [KEY_BLACKLIST]: [] },
        (data) => {
          whitelist = new Set((data[KEY_WHITELIST] || []).map(normalizeHandle).filter(Boolean));
          blacklist = new Set((data[KEY_BLACKLIST] || []).map(normalizeHandle).filter(Boolean));
          rescanAll();
        }
      );
    }
  });

  // Boot
  chrome.storage.sync.get(
    { [KEY_ENABLED]: true, [KEY_WHITELIST]: [], [KEY_BLACKLIST]: [], [KEY_DIM]: false },
    (data) => {
      enabled = Boolean(data[KEY_ENABLED]);
      whitelist = new Set((data[KEY_WHITELIST] || []).map(normalizeHandle).filter(Boolean));
      blacklist = new Set((data[KEY_BLACKLIST] || []).map(normalizeHandle).filter(Boolean));

      applyDimTheme(Boolean(data[KEY_DIM]));

      ensureStyle();
      scan(document);

      observer.observe(document.body, { childList: true, subtree: true });
      window.addEventListener("popstate", scheduleScan);
    }
  );
})();