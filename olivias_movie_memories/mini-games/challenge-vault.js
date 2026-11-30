(() => {
  "use strict";
  const L = window.LeagueListening;
  L.createVaultSelector = () => {
    const s = L.createMiniGameSession("mole", "CHALLENGE MOLE", "");
    const hitSound = new Audio("assets/sounds/dart.mp3");
    s.root.querySelectorAll(".cm-kicker, .cm-hint").forEach(node => node.remove());
    let holes = [], visible = new Map(), holeReadyAt = new Map(), lastHole = null, lifetime = 1600, keyboardStart = false, livePoints = null;
    const randomPoints = () => [50, 75, 100][Math.floor(Math.random() * 3)];
    function showMole(hole, slot) {
      hole.style.setProperty("--mole-color", slot.color);
      hole.querySelector(".wm-symbol").textContent = Number.isFinite(slot.points) ? `+${slot.points}` : s.symbol(slot);
      hole.querySelector(".wm-sign").textContent = s.label(slot);
      hole.setAttribute("aria-label", `Whack: ${s.label(slot)}`);
      hole.classList.add("is-up");
    }
    function choose(slot, hit) {
      if (!s.settle()) return;
      if (hit) { hitSound.currentTime = 0; hitSound.play().catch(() => {}); }
      const selection = s.resolve(slot?.id);
      const winner = hit || visible.keys().next().value || holes[0];
      if (livePoints) {
        const shownPoints = slot?.points ?? visible.get(winner)?.points;
        selection.type = { ...selection.type, points: Number.isFinite(shownPoints) ? shownPoints : randomPoints() };
        livePoints[selection.type.id] = selection.type.points;
      }
      holes.forEach(hole => { hole.disabled = true; if (hole !== winner) hole.classList.remove("is-up"); });
      visible.clear();
      showMole(winner, { ...selection.type, available: true, played: false, mystery: false });
      winner.classList.add("is-whacked");
      s.arena.classList.add("has-winner");
      s.startButton.hidden = true;
      s.finish(selection, 1500, winner);
    }
    function pop() {
      if (!s.active || s.settling) return;
      const candidates = s.slots.filter(slot => slot.available && ![...visible.values()].some(entry => entry.id === slot.id));
      const empty = holes.filter(hole => !visible.has(hole) && hole !== lastHole && performance.now() >= (holeReadyAt.get(hole) || 0));
      if (visible.size < 2 && candidates.length && empty.length) {
        const slot = { ...candidates[Math.floor(Math.random() * candidates.length)] };
        if (livePoints) slot.points = randomPoints();
        const hole = empty[Math.floor(Math.random() * empty.length)];
        visible.set(hole, slot); lastHole = hole;
        showMole(hole, slot); hole.disabled = false;
        if (keyboardStart && (document.activeElement === s.startButton || (s.root.contains(document.activeElement) && document.activeElement.disabled))) hole.focus({ preventScroll: true });
        s.later(() => {
          if (s.settling || visible.get(hole) !== slot) return;
          hole.classList.remove("is-up"); hole.disabled = true; hole.setAttribute("aria-label", "Empty mole hole");
          visible.delete(hole);
          holeReadyAt.set(hole, performance.now() + 1000);
        }, lifetime);
      }
      s.later(pop, lifetime * .7);
    }
    return {
      cancel: s.cancel,
      show(ids, callback, played, stage, rules = {}) {
        s.show(ids, callback, played, stage, rules);
        if (!s.active) return;
        s.root.classList.toggle("has-points", Boolean(rules.points));
        visible = new Map(); holeReadyAt = new Map(); lastHole = null; livePoints = rules.dynamicPoints !== false ? rules.points || null : null;
        s.arena.classList.remove("has-winner");
        s.arena.innerHTML = '<div class="wm-banner"><span>WHACK A CHALLENGE!</span><small>6 HOLES · QUICK HANDS · ONE PICK</small></div><div class="wm-field"></div>';
        holes = Array.from({ length: 6 }, (_, i) => {
          const hole = document.createElement("button");
          hole.type = "button"; hole.className = "wm-hole"; hole.dataset.hole = String(i);
          hole.disabled = true; hole.setAttribute("aria-label", "Empty mole hole");
          hole.innerHTML = '<span class="wm-burrow"><span class="wm-mole"><span class="wm-ear wm-ear-left"></span><span class="wm-ear wm-ear-right"></span><span class="wm-face"><span class="wm-eye wm-eye-left"></span><span class="wm-eye wm-eye-right"></span><span class="wm-cheeks"></span><span class="wm-nose"></span><span class="wm-teeth"></span></span><span class="wm-body"><b class="wm-symbol"></b></span><strong class="wm-sign"></strong><span class="wm-paw wm-paw-left"></span><span class="wm-paw wm-paw-right"></span></span></span><span class="wm-rim"></span><span class="wm-hit">BONK! ✦</span>';
          hole.onclick = () => { const slot = visible.get(hole); if (slot && hole.classList.contains("is-up")) choose(slot, hole); };
          s.arena.querySelector(".wm-field").append(hole);
          return hole;
        });
        s.status.textContent = "";
        const card = s.root.querySelector(".cm-card");
        card.style.height = "auto";
        card.style.height = card.getBoundingClientRect().height + "px";
        s.startButton.onclick = (event) => {
          if (!s.start(() => choose(null))) return;
          keyboardStart = event.detail === 0;
          const roundLifetime = rules.moleSpeedChance > 0 && Math.random() < rules.moleSpeedChance ? rules.moleLifetime : 1600;
          lifetime = Math.max(s.reduced() ? 1700 : 1200, roundLifetime);
          s.startButton.textContent = "WHACK A MOLE!"; s.startButton.disabled = true;
          s.status.textContent = "Tap the challenge you want!";
          pop();
        };
      }
    };
  };
})();
