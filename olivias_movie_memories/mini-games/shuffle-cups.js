(() => {
  "use strict";
  const L = window.LeagueListening;
  L.createCupsSelector = () => {
    const s = L.createMiniGameSession("cups", "SHUFFLE CUPS", "");
    const shuffleSound = new Audio("assets/sounds/shuffle.mp3");
    shuffleSound.loop = true;
    function stopShuffleSound() { shuffleSound.pause(); shuffleSound.currentTime = 0; }
    s.root.querySelectorAll(".cm-kicker, .cm-hint").forEach(node => node.remove());
    let order = [], swapping = false, roundPoints = null;
    function pick(id) {
      if (!s.settle()) return;
      stopShuffleSound();
      swapping = false;
      const selection = s.resolve(id);
      const slot = s.slots.find(slot => slot.id === id);
      if (Number.isFinite(slot?.points)) {
        selection.type = { ...selection.type, points: slot.points };
        if (roundPoints) roundPoints[selection.type.id] = slot.points;
      }
      const winner = s.arena.querySelector(`[data-cup="${slot ? slot.id : selection.type.id}"]`);
      winner.style.setProperty("--prize-color", selection.type.color);
      s.arena.querySelectorAll(".cs-cup").forEach(cup => { cup.disabled = true; cup.classList.add("is-muted"); });
      winner.classList.remove("is-muted"); winner.classList.add("is-lifted", "is-winning");
      winner.querySelector(".cs-token b").textContent = Number.isFinite(selection.type.points) ? `+${selection.type.points}` : selection.type.symbol;
      winner.querySelector(".cs-prize-name").textContent = selection.type.label;
      s.startButton.hidden = true;
      s.finish(selection, 1500, winner.querySelector(".cs-token"));
    }
    function shuffleRound(index, total, speed) {
      if (!s.active || s.settling || !swapping) return;
      if (index === total) {
        stopShuffleSound();
        swapping = false;
        s.startButton.textContent = "PICK A CUP";
        s.status.textContent = "Trust your eyes. Choose a cup.";
        s.arena.querySelectorAll(".cs-cup").forEach((cup, i) => { cup.disabled = !s.slots[i].available; });
        s.arena.querySelector("button:not(:disabled)")?.focus({ preventScroll: true });
        return;
      }
      if (index === 0) shuffleSound.play().catch(() => {});
      const a = Math.floor(Math.random() * 4), b = (a + 1 + Math.floor(Math.random() * 3)) % 4;
      const first = s.arena.querySelector(`[data-cup="${order[a]}"]`), second = s.arena.querySelector(`[data-cup="${order[b]}"]`);
      const from = (a + .5) * 25, to = (b + .5) * 25;
      const duration = s.reduced() ? 1 : (s.lite() ? 420 : 560) / speed;
      const firstMotion = s.animate(first, [{ left: `${from}%`, transform: "translate(-50%,0)" }, { left: `${(from + to) / 2}%`, transform: "translate(-50%,-32px)" }, { left: `${to}%`, transform: "translate(-50%,0)" }], { duration, easing: "ease-in-out", fill: "forwards" });
      const secondMotion = s.animate(second, [{ left: `${to}%`, transform: "translate(-50%,0)" }, { left: `${(from + to) / 2}%`, transform: "translate(-50%,20px)" }, { left: `${from}%`, transform: "translate(-50%,0)" }], { duration, easing: "ease-in-out", fill: "forwards" });
      s.later(() => {
        first.style.left = `${to}%`; second.style.left = `${from}%`;
        firstMotion?.cancel(); secondMotion?.cancel();
        [order[a], order[b]] = [order[b], order[a]];
        shuffleRound(index + 1, total, speed);
      }, duration + (s.reduced() ? 1 : 70));
    }
    return {
      cancel: s.cancel,
      show(ids, callback, played, stage, rules = {}) {
        s.show(ids, callback, played, stage, rules);
        if (!s.active) return;
        roundPoints = rules.points || null;
        s.cleanup(() => { stopShuffleSound(); roundPoints = null; });
        swapping = false;
        order = s.slots.map(slot => slot.id);
        s.arena.innerHTML = '<div class="cs-table"><div class="cs-spotlight"></div><div class="cs-cups"></div><div class="cs-positions"><span>1</span><span>2</span><span>3</span><span>4</span></div><div class="cs-table-edge"></div></div>';
        const cups = s.arena.querySelector(".cs-cups");
        s.slots.forEach((slot, i) => {
          const cup = document.createElement("button");
          cup.type = "button"; cup.className = "cs-cup is-lifted" + (!slot.available ? " is-unavailable" : "");
          cup.dataset.cup = slot.id; cup.disabled = true; cup.style.left = `${(i + .5) * 25}%`; cup.style.setProperty("--prize-color", slot.color);
          cup.setAttribute("aria-label", `Cup: ${s.label(slot)}`);
          cup.innerHTML = `<span class="cs-token"><b>${Number.isFinite(slot.points) ? `+${slot.points}` : s.symbol(slot)}</b></span><strong class="cs-prize-name">${s.label(slot)}</strong><span class="cs-cover"><span class="cs-cup-star">✦</span></span>`;
          cup.onclick = () => { if (!swapping) pick(slot.id); };
          cups.append(cup);
        });
        s.status.textContent = "Take a good look before you start.";
        const card = s.root.querySelector(".cm-card");
        const fitCard = () => {
          card.style.height = "auto";
          card.style.height = card.getBoundingClientRect().height + "px";
          card.scrollTop = 0;
        };
        fitCard();
        const layoutObserver = new ResizeObserver(fitCard);
        layoutObserver.observe(s.arena.querySelector(".cs-table"));
        s.cleanup(() => layoutObserver.disconnect());
        s.startButton.onclick = () => {
          if (!s.start(() => pick(null))) return;
          swapping = true;
          s.startButton.disabled = true; s.startButton.textContent = "WATCH CLOSELY…";
          s.status.textContent = "Remember where your challenge is hiding.";
          const speed = s.speed() * (.8 + Math.random() * .7);
          s.later(() => {
            cups.querySelectorAll(".cs-cup").forEach(cup => { cup.classList.remove("is-lifted"); cup.setAttribute("aria-label", "Choose this cup"); });
            s.later(() => shuffleRound(0, 6, speed), s.reduced() ? 0 : 500);
          }, s.reduced() ? 100 : 850);
        };
      }
    };
  };
})();
