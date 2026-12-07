(() => {
  "use strict";
  const L = window.LeagueListening;
  const preferenceKey = "oliviasMovieMemoriesMiniGameV1";
  const bagKey = "oliviasMovieMemoriesMiniGameBagV1";
  const randomPlaysKey = "oliviasMovieMemoriesRandomMiniGamePlaysV1";
  const pointsProgressKey = "oliviasMovieMemoriesDynamicPointsProgressV1";
  const pointsProgress = { original: 0, vault: 0, pinball: 0 };
  function getPointsProgress() {
    try {
      const saved = JSON.parse(localStorage.getItem(pointsProgressKey) || "{}");
      Object.keys(pointsProgress).forEach(id => {
        if (Number.isSafeInteger(saved?.[id]) && saved[id] >= 0) pointsProgress[id] = Math.max(pointsProgress[id], saved[id]);
      });
    } catch (_) {}
    return pointsProgress;
  }
  function recordPointsPlay(id) {
    const progress = getPointsProgress();
    if (!Object.hasOwn(progress, id)) return;
    progress[id] = Math.min(Number.MAX_SAFE_INTEGER, progress[id] + 1);
    try { localStorage.setItem(pointsProgressKey, JSON.stringify(progress)); } catch (_) {}
  }
  const options = Object.freeze([
    { id: "original", name: "ORIGINAL SELECTOR", art: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="23"/><path d="M32 4V12M60 32H52M32 60V52M4 32H12M24 40L32 16L40 40L32 36Z"/></svg>', color: "#ffcf73", help: "Spin the pointer. Stop on your challenge." },
    { id: "vault", name: "CHALLENGE MOLE", art: '<svg viewBox="0 0 64 64"><ellipse cx="32" cy="53" rx="26" ry="7"/><path d="M14 51V33C14 13 50 13 50 33V51M17 23C5 11 24 8 24 19M47 23C59 11 40 8 40 19"/><circle cx="24" cy="32" r="2"/><circle cx="40" cy="32" r="2"/><ellipse cx="32" cy="39" rx="6" ry="4"/><path d="M27 45H37V51H27Z"/></svg>', color: "#63e5b2", help: "Whack a mole. Catch the challenge you want." },
    { id: "cups", name: "SHUFFLE CUPS", art: '<svg viewBox="0 0 64 64"><path d="M7 20H21L25 48H3ZM25 10H39L43 48H21ZM43 20H57L61 48H39ZM3 54H61"/><circle cx="32" cy="56" r="3"/></svg>', color: "#c8a0ff", help: "Follow the cups. Find your challenge." },
    { id: "pinball", name: "POWER SHOT", art: '<svg viewBox="0 0 64 64"><rect x="12" y="4" width="40" height="56" rx="8"/><circle cx="25" cy="19" r="5"/><circle cx="40" cy="32" r="5"/><path d="M20 48L29 52M44 48L35 52M46 52V12"/><circle cx="23" cy="37" r="3"/></svg>', color: "#84f5de", help: "Hold SHOOT. Release at the right power. Find your pocket." },
    { id: "random", name: "RANDOM", art: '<svg viewBox="0 0 64 64"><rect x="8" y="8" width="48" height="48" rx="10"/><circle cx="21" cy="21" r="3"/><circle cx="43" cy="21" r="3"/><circle cx="32" cy="32" r="3"/><circle cx="21" cy="43" r="3"/><circle cx="43" cy="43" r="3"/></svg>', color: "#ff93ba", help: "All four mini games, shuffled. No repeats until the bag is empty." }
  ]);
  const gameIds = options.filter(option => option.id !== "random").map(option => option.id);
  let fallbackPreference = "random", fallbackBag = null;
  let fallbackRandomPlays = 0;
  function getRandomPlays() {
    try {
      const raw = localStorage.getItem(randomPlaysKey), saved = Number(raw);
      if (raw !== null && Number.isSafeInteger(saved) && saved >= 0) fallbackRandomPlays = saved;
    } catch (_) {}
    return fallbackRandomPlays;
  }
  function recordRandomPlay() {
    fallbackRandomPlays = Math.min(Number.MAX_SAFE_INTEGER, getRandomPlays() + 1);
    try { localStorage.setItem(randomPlaysKey, String(fallbackRandomPlays)); } catch (_) {}
  }
  function getPreference() {
    try { const saved = localStorage.getItem(preferenceKey); if (options.some(option => option.id === saved)) return saved; } catch (_) {}
    return fallbackPreference;
  }
  function setPreference(id) {
    fallbackPreference = id;
    try { localStorage.setItem(preferenceKey, id); } catch (_) {}
  }
  function saveBag(bag) {
    fallbackBag = [...bag];
    try { localStorage.setItem(bagKey, JSON.stringify(bag)); } catch (_) {}
  }
  function getBag() {
    const count = getRandomPlays();
    const unlocked = gameIds.filter(id => id === "cups" || (id === "vault" && count >= 4) || (id === "pinball" && count >= 8) || (id === "original" && count >= 16));
    let saved = fallbackBag;
    try { const raw = localStorage.getItem(bagKey); if (raw !== null) saved = JSON.parse(raw); } catch (_) {}
    const bag = Array.isArray(saved) ? [...new Set(saved.filter(id => unlocked.includes(id)))] : [];
    if (bag.length) { if (JSON.stringify(saved) !== JSON.stringify(bag)) saveBag(bag); return bag; }
    const fresh = L.shuffleMiniGameItems(unlocked);
    saveBag(fresh);
    return fresh;
  }
  function installSettings() {
    if (window.__oliviasMovieMemoriesStudentMode || window.__oliviasMovieMemoriesFriendMode) return;
    const gameMode = document.querySelector("#game-mode");
    if (!gameMode || document.querySelector("#mini-game-select")) return;
    const field = document.createElement("div"); field.className = "mini-game-settings";
    const label = document.createElement("label"); label.className = "field-label"; label.htmlFor = "mini-game-select"; label.textContent = "Mini game";
    const select = document.createElement("select"); select.id = "mini-game-select";
    options.forEach(option => {
      const choice = document.createElement("option"); choice.value = option.id; choice.textContent = option.name;
      select.append(choice);
    });
    field.append(label, select); gameMode.insertAdjacentElement("afterend", field);
    function refresh() {
      select.value = getPreference();
      field.hidden = gameMode.value !== "omni";
    }
    select.addEventListener("change", () => { setPreference(select.value); refresh(); });
    gameMode.addEventListener("change", refresh);
    refresh();
  }
  L.createChallengeSelector = (preferenceOverride = null) => {
    const engines = new Map();
    let current = null, generation = 0;
    const factories = { original: () => L.createOmniSelector(), vault: () => L.createVaultSelector(), cups: () => L.createCupsSelector(), pinball: () => L.createPinballSelector(), "score-mole": () => L.createScoreMoleSelector() };
    function cancel() { generation++; current?.cancel(); current = null; }
    return {
      cancel,
      show(types, callback, played, stage, chaosEnabled = false, points = null, fixedPoints = false, fixedMole = false) {
        cancel();
        if (!types.length) { callback(null); return; }
        const token = generation, preference = options.some(option => option.id === preferenceOverride) ? preferenceOverride : getPreference();
        const randomBag = preference === "random" ? getBag() : null;
        const selected = randomBag ? randomBag[0] : preference;
        const engineId = selected === "vault" && !fixedMole ? "score-mole" : selected;
        if (!engines.has(engineId)) engines.set(engineId, factories[engineId]());
        current = engines.get(engineId);
        const rules = { ...L.getMiniGameRules(selected, chaosEnabled), points, dynamicPoints: !fixedPoints && getPointsProgress()[selected] >= 6 };
        current.show(types, type => {
          if (token !== generation) return;
          generation++;
          current = null;
          if (type && chaosEnabled) { L.recordMiniGame(selected); played?.add(type); }
          if (type && randomBag) { saveBag(randomBag.filter(id => id !== selected)); recordRandomPlay(); }
          if (type) recordPointsPlay(selected);
          callback(type);
        }, played, stage, rules);
      }
    };
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", installSettings, { once: true });
  else installSettings();
})();
