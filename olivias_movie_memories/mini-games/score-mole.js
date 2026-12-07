(() => {
  "use strict";
  const L = window.LeagueListening;
  L.createScoreMoleSelector = () => {
    const s = L.createMiniGameSession("mole", "CHALLENGE MOLE", "");
    s.root.classList.add("cm-score-mole", "has-points");
    s.root.querySelectorAll(".cm-kicker, .cm-hint").forEach(node => node.remove());
    const hitSound = new Audio("assets/sounds/dart.mp3");
    let holes = [], available = [], visible = new Map(), readyAt = new Map(), votes = new Map();
    let score = 25, deadline = 0, lastHit = null, keyboardStart = false, rules = {};
    let focusType = null, weightedTypes = [];
    let countingDown = false;
    const random = list => list[Math.floor(Math.random() * list.length)];
    const signed = value => value > 0 ? "+" + value : String(value);
    function updateScore() {
      s.arena.querySelector(".sm-total").textContent = String(score);
      const highest = Math.max(0, ...votes.values());
      s.arena.querySelectorAll(".sm-vote").forEach(node => {
        const count = votes.get(node.dataset.type) || 0;
        node.querySelector("b").textContent = String(count);
        node.classList.toggle("is-leading", highest > 0 && count === highest);
      });
    }
    function paint(hole, entry) {
      hole.style.setProperty("--mole-color", entry.color);
      hole.querySelector(".wm-symbol").textContent = signed(entry.delta);
      hole.querySelector(".wm-sign").textContent = entry.label;
      hole.dataset.value = String(entry.delta);
      hole.dataset.type = entry.id;
      hole.classList.toggle("is-negative", entry.delta < 0);
      hole.classList.toggle("is-ten", entry.delta === 10);
      hole.classList.toggle("sm-focused", entry.id === focusType);
      hole.setAttribute("aria-label", entry.label + ", " + signed(entry.delta) + " points");
      hole.classList.add("is-up");
    }
    function hide(hole) {
      hole.classList.remove("is-up");
      hole.disabled = true;
      hole.setAttribute("aria-label", "Empty mole hole");
      visible.delete(hole);
      readyAt.set(hole, performance.now() + 1000);
    }
    function finishRound() {
      if (!s.settle()) return;
      const highest = Math.max(0, ...votes.values());
      const chosen = random(available.filter(slot => (votes.get(slot.id) || 0) === highest));
      const selection = { type: { ...chosen, points: score }, random: highest === 0 };
      if (rules.points) rules.points[chosen.id] = score;
      holes.forEach(hole => { hole.disabled = true; hole.classList.remove("is-up", "sm-hit"); });
      visible.clear();
      const winner = lastHit || holes[1];
      paint(winner, { ...chosen, delta: score });
      winner.classList.add("is-whacked");
      s.arena.classList.add("has-winner");
      s.startButton.hidden = true;
      s.finish(selection, 1500, winner);
    }
    function spawn() {
      if (!s.active || !s.started || s.settling || performance.now() >= deadline || visible.size >= 3) return;
      const empty = holes.filter(hole => !visible.has(hole) && performance.now() >= (readyAt.get(hole) || 0));
      if (!empty.length) return;
      const hole = random(empty), slot = random(weightedTypes);
      const entry = { ...slot, delta: random(slot.id === focusType ? [5, 5, 5, -5, 10] : [5, 5, -5, -5, 10]) };
      hole.classList.remove("sm-hit");
      paint(hole, entry); hole.disabled = false; visible.set(hole, entry);
      if (keyboardStart && (document.activeElement === s.startButton || document.activeElement?.disabled)) hole.focus({ preventScroll: true });
      s.later(() => {
        if (!s.settling && visible.get(hole) === entry) hide(hole);
      }, 1300);
    }
    function wave() {
      if (!s.active || s.settling || performance.now() >= deadline) return;
      spawn();
      s.later(wave, 550);
    }
    function hit(hole) {
      if (!s.active || !s.started || s.settling) return;
      if (performance.now() >= deadline) { finishRound(); return; }
      const entry = visible.get(hole);
      if (!entry) return;
      score = Math.min(100, Math.max(25, score + entry.delta));
      votes.set(entry.id, (votes.get(entry.id) || 0) + 1);
      lastHit = hole;
      hide(hole);
      hole.querySelector(".wm-hit").textContent = signed(entry.delta);
      hole.classList.add("sm-hit");
      updateScore();
      hitSound.currentTime = 0; hitSound.play().catch(() => {});
      if (keyboardStart) holes.find(node => visible.has(node))?.focus({ preventScroll: true });
    }
    function selectFocus(hole, event) {
      if (!s.active || s.started || s.settling || countingDown) return;
      const choice = available.find(slot => slot.id === hole.dataset.type);
      if (!choice) return;
      focusType = choice.id;
      weightedTypes = available.flatMap(slot => Array(slot.id === choice.id ? 17 : 11).fill(slot));
      s.arena.querySelectorAll(".sm-vote").forEach(node => node.classList.toggle("is-focus-target", node.dataset.type === focusType));
      holes.filter(node => node.classList.contains("sm-focus-choice")).forEach(node => {
        const selected = node.dataset.type === focusType;
        node.classList.toggle("sm-focused", selected);
        node.setAttribute("aria-pressed", String(selected));
        node.querySelector(".wm-symbol").textContent = selected ? "✓" : "◎";
      });
      countingDown = true;
      holes.forEach(node => { node.disabled = true; });
      const countdown = document.createElement("div"); countdown.className = "sm-countdown";
      countdown.setAttribute("role", "status"); countdown.setAttribute("aria-live", "assertive");
      const number = document.createElement("strong"); countdown.append(number); s.root.append(countdown);
      s.cleanup(() => countdown.remove());
      const step = remaining => {
        if (!s.active || s.settling) return;
        number.textContent = remaining ? String(remaining) : "GO!";
        if (remaining) s.later(() => step(remaining - 1), 1000);
        else {
          countdown.classList.add("is-go");
          s.startButton.onclick(event);
          s.later(() => countdown.remove(), 500);
        }
      };
      step(3);
    }
    return {
      cancel: s.cancel,
      show(ids, callback, played, stage, incomingRules = {}) {
        rules = incomingRules;
        s.show(ids, callback, null, stage, { ...rules, mysteryChance: 0, playedEnabled: false });
        if (!s.active) return;
        score = 25; deadline = 0; lastHit = null; keyboardStart = false;
        focusType = null; weightedTypes = []; countingDown = false;
        visible = new Map(); readyAt = new Map();
        available = s.slots.filter(slot => slot.available).map(slot => ({ ...slot, played: false, mystery: false }));
        votes = new Map(available.map(slot => [slot.id, 0]));
        s.arena.classList.remove("has-winner");
        s.arena.innerHTML = '<div class="wm-banner sm-banner"><div><small>QUESTION POINTS</small><strong class="sm-total">25</strong></div><span>10 SECONDS<br><small>MOST HITS CHOOSES THE CHALLENGE</small></span></div><div class="sm-votes"></div><div class="wm-field"></div>';
        available.forEach(slot => {
          const vote = document.createElement("div"); vote.className = "sm-vote"; vote.dataset.type = slot.id;
          vote.style.setProperty("--vote-color", slot.color);
          const label = document.createElement("span"); label.textContent = slot.label;
          const count = document.createElement("b"); count.textContent = "0";
          vote.append(label, count); s.arena.querySelector(".sm-votes").append(vote);
        });
        holes = Array.from({ length: 6 }, (_, index) => {
          const hole = document.createElement("button");
          hole.type = "button"; hole.className = "wm-hole"; hole.dataset.hole = String(index); hole.disabled = true;
          hole.setAttribute("aria-label", "Empty mole hole");
          hole.innerHTML = '<span class="wm-burrow"><span class="wm-mole"><span class="wm-ear wm-ear-left"></span><span class="wm-ear wm-ear-right"></span><span class="wm-face"><span class="wm-eye wm-eye-left"></span><span class="wm-eye wm-eye-right"></span><span class="wm-cheeks"></span><span class="wm-nose"></span><span class="wm-teeth"></span></span><span class="wm-body"><b class="wm-symbol"></b></span><strong class="wm-sign"></strong><span class="wm-paw wm-paw-left"></span><span class="wm-paw wm-paw-right"></span></span></span><span class="wm-rim"></span><span class="wm-hit"></span>';
          hole.onclick = event => s.started ? hit(hole) : selectFocus(hole, event);
          s.arena.querySelector(".wm-field").append(hole);
          return hole;
        });
        L.shuffleMiniGameItems(available).forEach((slot, index) => {
          const hole = holes[[1, 3, 4, 5][index]];
          paint(hole, { ...slot, delta: 0 });
          hole.classList.add("sm-focus-choice"); hole.disabled = false;
          hole.querySelector(".wm-symbol").textContent = "◎";
          hole.setAttribute("aria-label", "Focus on " + slot.label);
          hole.setAttribute("aria-pressed", "false");
        });
        s.status.textContent = "CHOOSE YOUR FOCUS";
        s.startButton.hidden = true;
        s.startButton.disabled = true;
        updateScore();
        s.startButton.onclick = event => {
          if (!focusType || !s.start(finishRound)) return;
          countingDown = false;
          keyboardStart = event.detail === 0;
          deadline = performance.now() + 10000;
          holes.forEach(hole => {
            hole.classList.remove("is-up", "sm-focus-choice", "sm-focused");
            hole.removeAttribute("aria-pressed"); hole.disabled = true;
          });
          s.startButton.textContent = "WHACK!"; s.startButton.disabled = true;
          s.status.textContent = "FOCUS: " + available.find(slot => slot.id === focusType).label + " · Most hits wins.";
          spawn(); wave();
          s.later(finishRound, 10000);
        };
        s.cleanup(() => { hitSound.pause(); hitSound.currentTime = 0; visible.clear(); });
        const card = s.root.querySelector(".cm-card");
        card.style.height = "auto"; card.style.height = card.getBoundingClientRect().height + "px";
      }
    };
  };
})();
