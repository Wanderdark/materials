(() => {
  "use strict";
  const L = window.LeagueListening;
  const preferenceKey = window.__oliviasMovieMemoriesFriendMode ? "oliviasMovieMemoriesFriendMiniGameV1" : "oliviasMovieMemoriesMiniGameV1";
  const bagKey = window.__oliviasMovieMemoriesFriendMode ? "oliviasMovieMemoriesFriendMiniGameBagV1" : "oliviasMovieMemoriesMiniGameBagV1";
  const randomPlaysKey = window.__oliviasMovieMemoriesFriendMode ? "oliviasMovieMemoriesFriendRandomMiniGamePlaysV1" : "oliviasMovieMemoriesRandomMiniGamePlaysV1";
  const pointsProgressKey = window.__oliviasMovieMemoriesFriendMode ? "oliviasMovieMemoriesFriendDynamicPointsProgressV1" : "oliviasMovieMemoriesDynamicPointsProgressV1";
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
    let current = null, generation = 0, friendGame = null, friendIndex = 0;
    const friendSequence = ["cups", "vault", "pinball", "original"];
    const factories = { original: () => L.createOmniSelector(), vault: () => L.createVaultSelector(), cups: () => L.createCupsSelector(), pinball: () => L.createPinballSelector(), "score-mole": () => L.createScoreMoleSelector() };
    function cancel() { generation++; current?.cancel(); current = null; }
    return {
      cancel,
      show(types, callback, played, stage, chaosEnabled = false, points = null, fixedPoints = false, fixedMole = false, adminOverride = false) {
        cancel();
        if (adminOverride && !window.__oliviasMovieMemoriesStudentMode && !window.__oliviasMovieMemoriesFriendMode) {
          if (!engines.has("admin")) engines.set("admin", L.createMiniGameSession("admin", "CHOOSE GAME TYPE", ""));
          const session = engines.get("admin"), token = generation;
          current = session;
          session.show(L.MINI_GAME_TYPES.map(type => type.id), callback);
          session.root.querySelector(".cm-kicker").textContent = "ADMIN OVERRIDE";
          session.root.querySelector(".cm-hint").hidden = true;
          session.startButton.hidden = true; session.status.textContent = "";
          let specificItem = null;
          const typeButtons = [];
          L.MINI_GAME_TYPES.forEach(type => {
            const button = document.createElement("button"); button.type = "button";
            button.className = "cm-admin-type"; button.dataset.type = type.id;
            button.textContent = type.label; button.style.setProperty("--type-color", type.color);
            button.disabled = !types.includes(type.id);
            button.onclick = () => {
              if (button.disabled || token !== generation) return;
              if (points) points[type.id] = L.shuffleMiniGameItems([50, 75, 75, 100])[0];
              played?.add(type.id);
              const selectedItem = specificItem;
              cancel(); callback(type.id, selectedItem);
            };
            session.arena.append(button);
            typeButtons.push({ button, type });
          });
          const specific = document.createElement("div"); specific.className = "cm-admin-specific";
          const specificButton = document.createElement("button"); specificButton.type = "button"; specificButton.className = "cm-admin-specific-button";
          specificButton.textContent = "START SPECIFIC VIDEO"; specificButton.setAttribute("aria-expanded", "false");
          const input = document.createElement("input"); input.type = "text"; input.hidden = true; input.placeholder = "Video ID";
          input.setAttribute("aria-label", "Video ID"); input.autocomplete = "off"; input.spellcheck = false;
          const pasteButton = document.createElement("button"); pasteButton.type = "button"; pasteButton.className = "cm-admin-specific-button"; pasteButton.hidden = true;
          pasteButton.textContent = "PASTE CLIPBOARD";
          const message = document.createElement("span"); message.className = "cm-admin-video-message"; message.setAttribute("role", "status");
          specificButton.onclick = () => { input.hidden = pasteButton.hidden = false; specificButton.setAttribute("aria-expanded", "true"); input.focus({ preventScroll: true }); };
          pasteButton.onclick = async () => {
            pasteButton.disabled = true;
            try {
              const text = await navigator.clipboard.readText();
              if (token !== generation) return;
              input.value = text.trim(); input.dispatchEvent(new Event("input")); input.focus({ preventScroll: true });
            } catch (_) {
              if (token !== generation) return;
              message.textContent = "Clipboard unavailable. Paste into Video ID with Ctrl+V."; input.focus({ preventScroll: true });
            } finally { pasteButton.disabled = false; }
          };
          input.addEventListener("input", () => {
            const id = input.value.trim(), item = (window.LEAGUE_OF_LISTENING_ITEMS || []).find(item => item.id === id);
            specificItem = id && L.getPlayableItems([item]).length ? item : null;
            specificButton.classList.toggle("is-valid", Boolean(specificItem));
            input.setAttribute("aria-invalid", String(Boolean(id && !specificItem)));
            message.textContent = !id ? "" : specificItem ? "Video ID verified. Choose a game type." : "Video ID not found or video is not playable.";
            typeButtons.forEach(({ button, type }) => { button.disabled = id ? !specificItem || !L.canUseOmniType(specificItem, type.id) : !types.includes(type.id); });
          });
          specific.append(specificButton, input, pasteButton, message); session.arena.append(specific);
          session.arena.querySelector("button:not(:disabled)")?.focus({ preventScroll: true });
          return;
        }
        if (!types.length) { callback(null); return; }
        const token = generation, preference = window.__oliviasMovieMemoriesFriendMode ? "random" : options.some(option => option.id === preferenceOverride) ? preferenceOverride : getPreference();
        const randomBag = !window.__oliviasMovieMemoriesFriendMode && preference === "random" ? getBag() : null;
        const selected = window.__oliviasMovieMemoriesFriendMode ? friendGame || friendSequence[friendIndex] : randomBag ? randomBag[0] : preference;
        const engineId = selected === "vault" && !fixedMole ? "score-mole" : selected;
        if (!engines.has(engineId)) engines.set(engineId, factories[engineId]());
        current = engines.get(engineId);
        const rules = { ...L.getMiniGameRules(selected, chaosEnabled), points, dynamicPoints: !fixedPoints && getPointsProgress()[selected] >= 6 };
        if (window.__oliviasMovieMemoriesFriendMode) rules.playedEnabled = true;
        current.show(types, type => {
          if (token !== generation) return;
          generation++;
          current = null;
          if (type && chaosEnabled) { L.recordMiniGame(selected); played?.add(type); }
          if (type && window.__oliviasMovieMemoriesFriendMode) {
            played?.add(type);
            if (!friendGame) friendGame = selected;
            else { friendGame = null; friendIndex = (friendIndex + 1) % friendSequence.length; }
          }
          if (type && randomBag) {
            saveBag(randomBag.filter(id => id !== selected));
            recordRandomPlay();
          }
          if (type) recordPointsPlay(selected);
          callback(type);
        }, played, stage, rules);
      }
    };
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", installSettings, { once: true });
  else installSettings();
})();
