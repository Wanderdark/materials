(() => {
  "use strict";
  const L = window.LeagueListening = window.LeagueListening || {};
  const types = Object.freeze([
    { id: "hear-click", label: "HEAR AND CLICK", short: "HEAR & CLICK", symbol: "♪", color: "#ffbd69" },
    { id: "word", label: "FILL IN BLANK", short: "FILL IN BLANK", symbol: "Aa", color: "#65c7ff" },
    { id: "true-false", label: "TRUE / FALSE", short: "TRUE / FALSE", symbol: "✓ ×", color: "#c8a0ff" },
    { id: "correct-order", label: "CORRECT ORDER", short: "CORRECT ORDER", symbol: "1·2·3", color: "#63e5b2" }
  ]);
  const shuffle = (items) => {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  };
  const progressKey = "oliviasMovieMemoriesMiniGameProgressV1";
  let progress = { original: 0, vault: 0, cups: 0, pinball: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(progressKey) || "{}");
    Object.keys(progress).forEach(id => { if (Number.isSafeInteger(saved?.[id]) && saved[id] >= 0) progress[id] = saved[id]; });
  } catch (_) {}
  function saveProgress() { try { localStorage.setItem(progressKey, JSON.stringify(progress)); } catch (_) {} }
  function getMiniGameRules(id, enabled) {
    const count = progress[id] || 0, total = Object.values(progress).reduce((sum, value) => sum + value, 0);
    const level = count >= 19 ? 5 : count >= 14 ? 4 : count >= 10 ? 3 : count >= 6 ? 2 : count >= 4 ? 1 : 0;
    return {
      mysteryChance: enabled ? count >= 15 ? .6 : count >= 10 ? .4 : count >= 5 ? .2 : 0 : 0,
      playedEnabled: Boolean(enabled && total >= 10),
      moleSpeedChance: enabled && level ? .1 + level * .1 : 0,
      moleLifetime: 1600 - level * 80
    };
  }
  function recordMiniGame(id) { if (Object.hasOwn(progress, id)) { progress[id] += 1; saveProgress(); } }
  function resetMiniGameProgress() { Object.keys(progress).forEach(id => { progress[id] = 0; }); saveProgress(); }
  Object.assign(L, { getMiniGameRules, recordMiniGame, resetMiniGameProgress });
  function createSession(id, title, hint) {
    const root = document.createElement("div");
    root.className = `cm-overlay cm-${id}`;
    root.hidden = true;
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", title);
    root.innerHTML = `<section class="cm-card"><header class="cm-header"><div><p class="cm-kicker">CHOOSE YOUR CHALLENGE</p><h2>${title}</h2><p class="cm-hint">${hint}</p></div><div class="cm-clock" hidden><svg viewBox="0 0 60 60" aria-hidden="true"><circle class="cm-clock-track" cx="30" cy="30" r="25"/><circle class="cm-clock-line" cx="30" cy="30" r="25" pathLength="100" transform="rotate(-90 30 30)"/></svg><strong>10</strong></div></header><div class="cm-arena"></div><div class="cm-status" role="status" aria-live="polite"></div><div class="cm-actions"><button type="button" class="cm-start">START</button></div></section>`;
    document.body.append(root);
    const arena = root.querySelector(".cm-arena"), status = root.querySelector(".cm-status"), startButton = root.querySelector(".cm-start");
    const clock = root.querySelector(".cm-clock"), ring = root.querySelector(".cm-clock-line");
    const pointsPreview = document.createElement("div"); pointsPreview.className = "cm-points-preview"; pointsPreview.hidden = true;
    root.querySelector(".cm-header").after(pointsPreview);
    let callback = null, played = null, available = [], slots = [], stage = 0;
    let active = false, started = false, settling = false, deadline = 0, clockFrame = 0, restoreFocus = null;
    let timers = new Set(), animations = new Set(), cleanups = [], timeoutAction = null, sessionId = 0;
    const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lite = () => document.body.classList.contains("lite-mode");
    function fitCard() {
      const card = root.querySelector(".cm-card");
      const update = () => {
        card.style.removeProperty("height");
        const hole = arena.querySelector(".wm-hole");
        if (hole) arena.style.setProperty("--wm-scale", String(Math.max(.2, Math.min(1, hole.clientWidth / 150, (hole.clientHeight - 18) / 150))));
        card.style.height = card.getBoundingClientRect().height + "px";
        card.scrollTop = 0;
      };
      update();
      const observer = new ResizeObserver(update);
      observer.observe(arena);
      cleanups.push(() => observer.disconnect());
    }
    function later(action, delay) {
      const timer = setTimeout(() => { timers.delete(timer); if (active) action(); }, delay);
      timers.add(timer);
      return timer;
    }
    function cancel() {
      sessionId += 1;
      active = started = settling = false;
      callback = null;
      cancelAnimationFrame(clockFrame);
      timers.forEach(clearTimeout); timers.clear();
      animations.forEach(animation => animation.cancel()); animations.clear();
      cleanups.forEach(cleanup => cleanup()); cleanups = [];
      root.hidden = true;
      root.querySelector(".cm-selection-zoom")?.remove();
      root.classList.remove("is-settling");
      arena.replaceChildren();
      if (restoreFocus?.isConnected && !restoreFocus.closest("[hidden]")) restoreFocus.focus({ preventScroll: true });
    }
    function show(ids, onChoose, used = null, chaosStage = 0, rules = {}) {
      cancel();
      available = types.filter(type => ids.includes(type.id)).map(type => ({ ...type, points: rules.points?.[type.id] }));
      if (!available.length) { onChoose(null); return; }
      restoreFocus = document.activeElement;
      active = true; callback = onChoose; stage = chaosStage; played = rules.playedEnabled ? used : null;
      if (played && available.every(type => played.has(type.id))) played.clear();
      const mysteries = rules.mysteryChance > 0 && Math.random() < rules.mysteryChance ? new Set(shuffle(available.filter(type => !played?.has(type.id))).slice(0, 2).map(type => type.id)) : new Set();
      slots = (stage >= 1 ? shuffle(types) : [...types]).map(type => ({ ...type,
        available: ids.includes(type.id), played: Boolean(played?.has(type.id)), mystery: mysteries.has(type.id), points: rules.points?.[type.id]
      }));
      started = settling = false;
      pointsPreview.hidden = !rules.points;
      pointsPreview.replaceChildren(...(rules.points ? slots.map(slot => {
        const card = document.createElement("div"); card.className = "cm-points-item" + (slot.available ? "" : " is-unavailable");
        const name = document.createElement("span"); name.textContent = label(slot);
        const score = document.createElement("strong"); score.textContent = `+${slot.points}`;
        card.append(name, score); return card;
      }) : []));
      root.classList.toggle("cm-lite", lite());
      root.classList.toggle("cm-reduced", reduced());
      clock.hidden = true; status.textContent = "Ready when you are.";
      status.style.removeProperty("--chosen-color");
      startButton.hidden = false; startButton.disabled = false; startButton.textContent = "START";
      root.hidden = false;
      startButton.focus({ preventScroll: true });
    }
    function stopClock() { cancelAnimationFrame(clockFrame); clock.hidden = true; }
    function start(onTimeout) {
      if (!active || started || settling) return false;
      started = true; timeoutAction = onTimeout; deadline = performance.now() + 10000;
      clock.hidden = false;
      function tick(now) {
        if (!active || settling) return;
        const remaining = Math.max(0, deadline - now);
        clock.querySelector("strong").textContent = String(Math.ceil(remaining / 1000));
        ring.style.strokeDashoffset = String((1 - remaining / 10000) * 100);
        if (!remaining) { stopClock(); timeoutAction?.(); return; }
        clockFrame = requestAnimationFrame(tick);
      }
      clockFrame = requestAnimationFrame(tick);
      return true;
    }
    function resolve(id) {
      const direct = available.find(type => type.id === id && !played?.has(type.id));
      const unplayed = window.__oliviasMovieMemoriesFriendMode ? available.filter(type => !played?.has(type.id)) : available;
      const choices = unplayed.length ? unplayed : available;
      return { type: direct || choices[Math.floor(Math.random() * choices.length)], random: !direct };
    }
    function settle() {
      if (!active || !started || settling) return false;
      settling = true; stopClock(); root.classList.add("is-settling");
      startButton.disabled = true;
      return true;
    }
    function finish(selection, delay = 1100, source = null) {
      const chosen = selection.type;
      const finishingSession = sessionId;
      status.textContent = `${selection.random ? "RANDOM → " : ""}${chosen.label}`;
      status.style.setProperty("--chosen-color", chosen.color);
      if (Number.isFinite(chosen.points)) status.textContent += ` · +${chosen.points} PTS`;
      const complete = () => {
        if (!active || !settling || sessionId !== finishingSession) return;
        const resume = callback;
        played?.add(chosen.id);
        cancel();
        resume?.(chosen.id);
      };
      later(() => {
        if (!source || reduced()) { complete(); return; }
        const rect = source.getBoundingClientRect();
        const zoom = document.createElement("div"); zoom.className = "cm-selection-zoom";
        zoom.setAttribute("aria-hidden", "true"); zoom.inert = true;
        const enlarged = source.cloneNode(true);
        Object.assign(enlarged.style, { position: "relative", left: "0", top: "0", bottom: "auto", width: "100%", height: "100%", transform: "none", margin: "0" });
        Object.assign(zoom.style, { left: rect.left + "px", top: rect.top + "px", width: rect.width + "px", height: rect.height + "px" });
        zoom.style.setProperty("--prize-color", chosen.color);
        zoom.append(enlarged); root.append(zoom); (source.closest(".cs-cup") || source).classList.add("cm-zoom-origin");
        const x = innerWidth / 2 - rect.left - rect.width / 2, y = innerHeight / 2 - rect.top - rect.height / 2;
        const scale = Math.max(3, Math.hypot(innerWidth, innerHeight) / Math.max(1, rect.width) * 1.05);
        const options = { duration: 900, easing: "cubic-bezier(.3,.15,.25,1)", fill: "forwards" };
        animate(root.querySelector(".cm-card"), [{ opacity: 1 }, { opacity: 0 }], options);
        const motion = animate(zoom, [{ transform: "translate(0,0) scale(1)", opacity: 1 }, { transform: `translate(${x}px,${y}px) scale(${scale})`, opacity: 0 }], options);
        if (motion) {
          motion.finished.then(complete, complete);
          later(() => { try { motion.finish(); } catch (_) {} complete(); }, 1200);
        }
        else later(complete, 900);
      }, source ? delay : reduced() ? 350 : delay);
    }
    function animate(node, frames, options) {
      if (!node.animate) return null;
      const animation = node.animate(frames, { ...options, duration: reduced() ? 1 : options.duration });
      animations.add(animation);
      // Finished fill effects still affect reused panels; cancel them with the session.
      animation.finished.then(() => { if (!["forwards", "both"].includes(animation.effect.getTiming().fill)) animations.delete(animation); }, () => animations.delete(animation));
      return animation;
    }
    function label(slot) { return !slot.available ? "UNAVAILABLE" : slot.played ? "!" : slot.mystery ? "?" : slot.label; }
    function symbol(slot) { return !slot.available ? "—" : slot.played ? "!" : slot.mystery ? "?" : slot.symbol; }
    function randomType() { return available[Math.floor(Math.random() * available.length)]; }
    function speed() { const roll = stage >= 5 ? Math.random() : 1; return roll < .1 ? 2 : roll < .2 ? 1.5 : 1; }
    root.addEventListener("keydown", event => {
      if (event.key !== "Tab") return;
      const buttons = [...root.querySelectorAll("button:not(:disabled)")].filter(button => !button.hidden);
      const first = buttons[0], last = buttons.at(-1);
      if (!first) { event.preventDefault(); return; }
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    });
    return { root, arena, status, startButton, show, cancel, start, settle, finish, resolve, label, symbol, animate, later, reduced, lite, speed, randomType, fitCard,
      get slots() { return slots; }, get stage() { return stage; }, get active() { return active; }, get started() { return started; }, get settling() { return settling; },
      cleanup(action) { cleanups.push(action); }
    };
  }
  Object.assign(L, { MINI_GAME_TYPES: types, shuffleMiniGameItems: shuffle, createMiniGameSession: createSession });
})();
