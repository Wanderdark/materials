(() => {
  "use strict";
  const L = window.LeagueListening;
  const pockets = [{ x: 310, y: 440 }, { x: 310, y: 330 }, { x: 310, y: 220 }, { x: 310, y: 110 }];
  L.createPinballSelector = () => {
    const s = L.createMiniGameSession("pinball", "POWER SHOT", "");
    s.root.querySelectorAll(".cm-kicker, .cm-hint").forEach(node => node.remove());
    let holding = false, frame = 0, power = 0, startedAt = 0, slots = [];
    let ball, shadow, flight, trails, meter, readout, targets, machine;
    let audioContext = null, chargeTone = null, chargeGain = null;
    let scoreFrame = 0, scoreStartedAt = 0, scoreSpeeds = [], scorePhases = [], livePoints = null, roundPoints = null;
    const scorePattern = [50, 75, 100, 75];
    function cyclePoints(now) {
      if (!s.active || s.settling || !livePoints) return;
      slots.forEach((slot, index) => {
        const step = Math.floor(Math.max(0, now - scoreStartedAt) * scoreSpeeds[index] / 1000);
        const points = scorePattern[(scorePhases[index] + step) % scorePattern.length];
        const label = targets[index].querySelector(".pb-pocket-points");
        if (slot.points !== points) { slot.points = points; label.textContent = `+${points}`; }
        label.classList.toggle("is-jackpot", points === 100);
      });
      scoreFrame = requestAnimationFrame(cyclePoints);
    }
    function stopChargeSound() {
      const tone = chargeTone, gain = chargeGain;
      chargeTone = chargeGain = null;
      if (!tone) return;
      try {
        gain.gain.cancelScheduledValues(audioContext.currentTime);
        gain.gain.setTargetAtTime(0, audioContext.currentTime, .012);
        tone.stop(audioContext.currentTime + .06);
      } catch (_) { try { tone.disconnect(); gain.disconnect(); } catch (_) {} }
    }
    function startChargeSound() {
      stopChargeSound();
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      try {
        audioContext ||= new AudioContext();
        if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
        const tone = audioContext.createOscillator(), gain = audioContext.createGain();
        tone.type = "triangle"; tone.frequency.setValueAtTime(220, audioContext.currentTime);
        gain.gain.setValueAtTime(0, audioContext.currentTime);
        gain.gain.linearRampToValueAtTime(.035, audioContext.currentTime + .04);
        tone.connect(gain); gain.connect(audioContext.destination);
        tone.onended = () => { tone.disconnect(); gain.disconnect(); };
        chargeTone = tone; chargeGain = gain; tone.start();
      } catch (_) { stopChargeSound(); }
    }
    function setPower(value) {
      power = Math.max(0, Math.min(1, value));
      meter.style.setProperty("--power", power);
      meter.style.setProperty("--power-color", `hsl(${120 * (1 - power)} 85% 55%)`);
      if (chargeTone) chargeTone.frequency.setTargetAtTime(220 * Math.pow(2, power * 2.6), audioContext.currentTime, .025);
      meter.setAttribute("aria-valuenow", String(Math.round(power * 100)));
      readout.textContent = String(Math.round(power * 100)).padStart(2, "0");
      machine.style.setProperty("--charge", power);
    }
    function tick(now) {
      if (!holding || !s.active || s.settling) return;
      const cycle = ((now - startedAt) / 1600) % 2;
      setPower(cycle <= 1 ? cycle : 2 - cycle);
      frame = requestAnimationFrame(tick);
    }
    function charge() {
      if (!s.active || s.settling || holding) return;
      if (!s.started) return;
      holding = true; startedAt = performance.now();
      s.root.classList.add("is-charging");
      s.status.textContent = "";
      s.startButton.setAttribute("aria-pressed", "true");
      setPower(0); startChargeSound();
      frame = requestAnimationFrame(tick);
    }
    function autoShoot() {
      if (!s.active || s.settling) return;
      setPower(0); holding = true;
      shoot();
    }
    function shoot(random = false) {
      if (!s.active || s.settling || (!holding && !random)) return;
      cancelAnimationFrame(scoreFrame);
      holding = false; cancelAnimationFrame(frame); stopChargeSound();
      s.root.classList.remove("is-charging");
      s.startButton.setAttribute("aria-pressed", "false");
      if (!s.settle()) return;
      const powerIndex = power < .375 ? 0 : power < .625 ? 1 : power <= .75 ? 2 : 3;
      const selection = s.resolve(random ? null : slots[powerIndex].id);
      const index = random ? slots.findIndex(slot => slot.id === selection.type.id) : powerIndex;
      if (roundPoints) {
        slots.forEach(slot => { roundPoints[slot.id] = slot.points; });
        selection.type = { ...selection.type, points: slots[index].points };
        roundPoints[selection.type.id] = selection.type.points;
      }
      const pocket = pockets[index], target = targets[index];
      s.status.textContent = random ? "AUTO SHOT" : "BALL IN PLAY";
      s.startButton.textContent = "BALL IN PLAY";
      const peakY = 550 - Math.max(.25, power) * 440;
      const nudged = pocket.y < peakY - 1;
      const reduced = s.reduced();
      function position(progress) {
        if (progress < .55) {
          const rise = progress / .55;
          return { x: 310, y: 550 + (peakY - 550) * (1 - (1 - rise) ** 2), lift: Math.sin(rise * Math.PI) * 7 };
        }
        const settle = (progress - .55) / .45;
        const decay = 1 - settle;
        const travel = nudged ? 1 - decay ** 3 : settle ** 2;
        const bounce = reduced ? 0 : Math.abs(Math.sin(settle * Math.PI * 3)) * decay * 19;
        return {
          x: 310 + (reduced ? 0 : Math.sin(settle * Math.PI * 4) * decay * (nudged ? 12 : 7)),
          y: peakY + (pocket.y - peakY) * travel - bounce,
          lift: bounce
        };
      }
      const path = Array.from({ length: 49 }, (_, i) => {
        const point = position(i / 48);
        return `${i ? "L" : "M"}${point.x} ${point.y}`;
      }).join(" ");
      flight.setAttribute("d", path);
      trails.forEach(trail => trail.setAttribute("d", path));
      const length = flight.getTotalLength(), duration = reduced ? 350 : 2300 + power * 350;
      const launchedAt = performance.now();
      let landed = false, shakeStarted = false;
      function land() {
        if (landed || !s.active) return;
        landed = true; cancelAnimationFrame(frame);
        ball.style.opacity = "0"; shadow.style.opacity = "0";
        trails.forEach(trail => { trail.style.opacity = "0"; });
        target.classList.add("is-winner");
        target.style.opacity = "0";
        const prize = document.createElement("div"); prize.className = "pb-prize";
        prize.style.left = `${pocket.x / 620 * 100}%`; prize.style.top = `${pocket.y / 660 * 100}%`;
        prize.style.setProperty("--prize-color", selection.type.color);
        const name = document.createElement("span"); name.textContent = selection.type.short;
        const points = document.createElement("strong"); points.textContent = Number.isFinite(selection.type.points) ? `+${selection.type.points}` : "";
        prize.append(points, name); machine.append(prize);
        s.finish(selection, 1500, prize);
      }
      function move(now) {
        if (!s.active || landed) return;
        const progress = Math.max(0, Math.min(1, (now - launchedAt) / duration));
        const point = position(progress), distance = length * progress;
        if (nudged && progress >= .55 && !shakeStarted) {
          shakeStarted = true;
          if (!reduced) s.animate(machine, [
            { transform: "translate(0,0) rotate(0)" },
            { transform: "translate(-4px,2px) rotate(-.6deg)" },
            { transform: "translate(5px,-3px) rotate(.7deg)" },
            { transform: "translate(-3px,1px) rotate(-.35deg)" },
            { transform: "translate(0,0) rotate(0)" }
          ], { duration: 420, easing: "ease-out" });
        }
        const scale = (1 + point.lift / 100) * (progress > .92 ? (1 - progress) / .08 : 1);
        ball.setAttribute("transform", `translate(${point.x} ${point.y}) scale(${scale})`);
        shadow.setAttribute("transform", `translate(${point.x} ${point.y + 5 + point.lift}) scale(${1 - point.lift / 80})`);
        trails.forEach((trail, i) => {
          const tail = Math.min(distance, length * (.05 + i * .05));
          trail.setAttribute("stroke-dasharray", `${tail} ${length + tail}`);
          trail.setAttribute("stroke-dashoffset", String(-Math.max(0, distance - tail)));
        });
        if (progress === 1) land(); else frame = requestAnimationFrame(move);
      }
      frame = requestAnimationFrame(move);
      // Complete the flight even when a background tab pauses animation frames.
      s.later(land, duration + 250);
    }
    return {
      cancel: s.cancel,
      show(ids, callback, played, stage, rules = {}) {
        s.show(ids, callback, played, stage, rules);
        if (!s.active) return;
        holding = false; power = 0;
        slots = L.shuffleMiniGameItems(s.slots);
        s.root.classList.remove("is-charging");
        const pocketArt = slots.map((slot, i) => {
          const { x, y } = pockets[i];
          return `<g class="pb-target${slot.available ? "" : " is-unavailable"}" transform="translate(${x} ${y})" style="--pocket-color:${slot.color}" aria-label="${s.label(slot)}"><ellipse class="pb-pocket-aura" rx="64" ry="50"/><ellipse class="pb-pocket-rim" rx="54" ry="40"/><ellipse class="pb-pocket-inner" rx="49" ry="35"/><path class="pb-pocket-lip" d="M-48 12Q0 49 48 12"/><text class="pb-pocket-points" y="1">${Number.isFinite(slot.points) ? "+" + slot.points : s.symbol(slot)}</text><path class="pb-pocket-accent" d="M68 -8V8"/><text class="pb-pocket-label" x="82" y="1">${s.label(slot)}</text></g>`;
        }).join("");
        s.arena.innerHTML = `<div class="pb-machine"><svg class="pb-table" viewBox="0 0 620 660" aria-label="Straight shooting lane with four holes above the launcher." role="img"><defs><linearGradient id="pb-floor" x2="1" y2="1"><stop stop-color="#1c3047"/><stop offset=".5" stop-color="#101c2d"/><stop offset="1" stop-color="#16263c"/></linearGradient><linearGradient id="pb-metal" x2="1" y2="0"><stop stop-color="#3c5570"/><stop offset=".35" stop-color="#b4cbe1"/><stop offset=".65" stop-color="#718eab"/><stop offset="1" stop-color="#273f59"/></linearGradient><radialGradient id="pb-steel" cx=".3" cy=".25"><stop stop-color="#fff"/><stop offset=".2" stop-color="#e6f6ff"/><stop offset=".55" stop-color="#7994ae"/><stop offset=".85" stop-color="#233c56"/><stop offset="1" stop-color="#051326"/></radialGradient><radialGradient id="pb-hole" cx=".5" cy=".2"><stop stop-color="#000205"/><stop offset=".7" stop-color="#020711"/><stop offset="1" stop-color="#172a3a"/></radialGradient></defs><rect class="pb-floor" x="30" y="18" width="560" height="624" rx="22"/><rect class="pb-runway" x="235" y="52" width="150" height="472" rx="70"/><path class="pb-lane-edge" d="M222 74V505M398 74V505"/><path class="pb-lane-seam" d="M60 52H206M414 52H560M60 524H206M414 524H560"/><text class="pb-floor-title" x="310" y="623">HOLD / RELEASE</text><g class="pb-launcher"><path class="pb-launcher-shell" d="M264 586L281 563H339L356 586V610H264Z"/><rect class="pb-launcher-slot" x="295" y="566" width="30" height="40" rx="8"/><path class="pb-launcher-head" d="M288 585L310 564L332 585V593H288Z"/></g><path class="pb-launch-mark" d="M247 579L238 590L247 601M373 579L382 590L373 601"/>${pocketArt}<path class="pb-flight" fill="none"/><g class="pb-trails"><path/><path/><path/></g><ellipse class="pb-ball-shadow" rx="12" ry="5" transform="translate(310 555)"/><g class="pb-ball" transform="translate(310 550)"><circle r="12" fill="url(#pb-steel)"/><circle cx="-4" cy="-5" r="3" fill="#fff9"/></g></svg></div><div class="pb-power-console"><div class="pb-power-caption"><span>SHOT POWER</span><strong><b class="pb-power-value">00</b><small>%</small></strong></div><div class="pb-power-meter" role="meter" aria-label="Shot power" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="pb-power-fill"></div></div></div>`;
        machine = s.arena.querySelector(".pb-machine");
        ball = s.arena.querySelector(".pb-ball"); shadow = s.arena.querySelector(".pb-ball-shadow"); flight = s.arena.querySelector(".pb-flight");
        trails = [...s.arena.querySelectorAll(".pb-trails path")];
        meter = s.arena.querySelector(".pb-power-meter"); readout = s.arena.querySelector(".pb-power-value");
        targets = [...s.arena.querySelectorAll(".pb-target")];
        roundPoints = rules.points || null;
        livePoints = rules.dynamicPoints !== false ? roundPoints : null;
        if (livePoints) {
          scoreSpeeds = L.shuffleMiniGameItems([.25, .5, .75, 1]);
          scorePhases = L.shuffleMiniGameItems([0, 1, 2, 3]);
          scoreStartedAt = performance.now();
          cyclePoints(scoreStartedAt);
        }
        setPower(0);
        s.status.textContent = "";
        const button = s.startButton;
        button.textContent = "SHOOT"; button.setAttribute("aria-pressed", "false");
        button.title = "Hold to charge, release to shoot. Keyboard: Space or Enter.";
        button.onpointerdown = event => {
          if (event.button !== 0 || event.isPrimary === false) return;
          event.preventDefault(); button.focus({ preventScroll: true });
          charge();
          try { button.setPointerCapture(event.pointerId); } catch (_) {}
        };
        button.onpointerup = button.onpointercancel = button.onlostpointercapture = () => shoot();
        button.onkeydown = event => {
          if (![" ", "Enter"].includes(event.key)) return;
          event.preventDefault(); if (!event.repeat) charge();
        };
        button.onkeyup = event => {
          if (![" ", "Enter"].includes(event.key)) return;
          event.preventDefault(); shoot();
        };
        button.onclick = event => event.preventDefault();
        button.oncontextmenu = event => event.preventDefault();
        const release = () => shoot();
        window.addEventListener("blur", release);
        const silenceWhenHidden = () => { if (document.hidden) stopChargeSound(); };
        document.addEventListener("visibilitychange", silenceWhenHidden);
        s.cleanup(() => {
          cancelAnimationFrame(scoreFrame); livePoints = roundPoints = null;
          holding = false; cancelAnimationFrame(frame); stopChargeSound();
          window.removeEventListener("blur", release);
          document.removeEventListener("visibilitychange", silenceWhenHidden);
        });
        s.fitCard();
        s.start(autoShoot);
        s.later(autoShoot, 10000);
      }
    };
  };
})();
