const KEY_ENABLED = "nvt_enabled";
const KEY_DIM = "nvt_dim_enabled";
const KEY_WHITELIST = "nvt_whitelist";
const KEY_BLACKLIST = "nvt_blacklist";

function norm(h) {
  if (!h) return null;
  return h.replace(/^@/, "").trim().toLowerCase();
}

function setStatus(enabled) {
  const status = document.getElementById("status");
  status.textContent = enabled ? "Açık" : "Kapalı";
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function sendToActiveXTab(message) {
  const tab = await getActiveTab();
  if (!tab?.id) return;
  if (!tab.url || !(tab.url.startsWith("https://x.com/") || tab.url.startsWith("https://twitter.com/"))) return;
  try {
    await chrome.tabs.sendMessage(tab.id, message);
  } catch {}
}

function renderChips(container, items, onRemove) {
  container.innerHTML = "";
  for (const it of items) {
    const chip = document.createElement("div");
    chip.className = "chip";
    chip.textContent = `@${it}`;

    const x = document.createElement("button");
    x.textContent = "×";
    x.title = "Kaldır";
    x.addEventListener("click", () => onRemove(it));

    chip.appendChild(x);
    container.appendChild(chip);
  }
}

async function loadLists() {
  const data = await chrome.storage.sync.get({ [KEY_WHITELIST]: [], [KEY_BLACKLIST]: [] });
  const wl = (data[KEY_WHITELIST] || []).map(norm).filter(Boolean);
  const bl = (data[KEY_BLACKLIST] || []).map(norm).filter(Boolean);
  return {
    wl: Array.from(new Set(wl)),
    bl: Array.from(new Set(bl)),
  };
}

async function saveLists(wl, bl) {
  await chrome.storage.sync.set({ [KEY_WHITELIST]: wl, [KEY_BLACKLIST]: bl });
  await sendToActiveXTab({ type: "NVT_LISTS_UPDATED" });
}

document.addEventListener("DOMContentLoaded", async () => {
  const toggle = document.getElementById("toggle");
  const dimToggle = document.getElementById("dimToggle");

  const wlInput = document.getElementById("wlInput");
  const wlAdd = document.getElementById("wlAdd");
  const wlList = document.getElementById("wlList");

  const blInput = document.getElementById("blInput");
  const blAdd = document.getElementById("blAdd");
  const blList = document.getElementById("blList");

  // Load enabled + dim
  const base = await chrome.storage.sync.get({ [KEY_ENABLED]: true, [KEY_DIM]: false });
  toggle.checked = Boolean(base[KEY_ENABLED]);
  dimToggle.checked = Boolean(base[KEY_DIM]);
  setStatus(toggle.checked);

  toggle.addEventListener("change", async () => {
    const enabled = toggle.checked;
    await chrome.storage.sync.set({ [KEY_ENABLED]: enabled });
    setStatus(enabled);
    await sendToActiveXTab({ type: "NVT_SET_ENABLED", enabled });
  });

  dimToggle.addEventListener("change", async () => {
    const dimEnabled = dimToggle.checked;
    await chrome.storage.sync.set({ [KEY_DIM]: dimEnabled });
    await sendToActiveXTab({ type: "NVT_SET_DIM", dimEnabled });
  });

  async function refreshUI() {
    const { wl, bl } = await loadLists();

    renderChips(wlList, wl, async (h) => {
      const nextWl = wl.filter((x) => x !== h);
      await saveLists(nextWl, bl);
      refreshUI();
    });

    renderChips(blList, bl, async (h) => {
      const nextBl = bl.filter((x) => x !== h);
      await saveLists(wl, nextBl);
      refreshUI();
    });
  }

  wlAdd.addEventListener("click", async () => {
    const h = norm(wlInput.value);
    wlInput.value = "";
    if (!h) return;

    const { wl, bl } = await loadLists();
    const nextBl = bl.filter((x) => x !== h);
    const nextWl = Array.from(new Set([...wl, h]));
    await saveLists(nextWl, nextBl);
    refreshUI();
  });

  blAdd.addEventListener("click", async () => {
    const h = norm(blInput.value);
    blInput.value = "";
    if (!h) return;

    const { wl, bl } = await loadLists();
    const nextWl = wl.filter((x) => x !== h);
    const nextBl = Array.from(new Set([...bl, h]));
    await saveLists(nextWl, nextBl);
    refreshUI();
  });

  await refreshUI();
});