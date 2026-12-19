(() => {
  "use strict";
  const L = window.LeagueListening = window.LeagueListening || {};
  function parseWarmupStartFrame(value) {
    if (typeof value === "number") return Number.isFinite(value) && value >= 0 ? value : 0;
    const text = String(value ?? "").trim();
    if (/^\d+(?:\.\d{1,3})?$/.test(text)) return Number(text);
    const match = text.match(/^(?:(\d+):)?(\d+):(\d{2})(?:\.(\d{1,3}))?$/);
    if (!match || Number(match[3]) >= 60 || (match[1] && Number(match[2]) >= 60)) return 0;
    return Number(match[1] || 0) * 3600 + Number(match[2]) * 60 + Number(match[3]) + Number((match[4] || "").padEnd(3, "0")) / 1000;
  }
  function getWordWarmupQuestion(item) {
    const source = [...new Set([item?.correctOptionQuestion, ...(Array.isArray(item?.correctOptionQuestions) ? item.correctOptionQuestions : [])].filter(Boolean))];
    const questions = source.flatMap(question => {
      const bonus = question.bonus;
      if (typeof bonus?.target !== "string" || !Array.isArray(bonus.choices) || bonus.choices.length !== 4 || !bonus.choices.every(choice => typeof choice === "string" && choice.trim())) return [];
      const choices = bonus.choices.map(choice => choice.trim()), target = bonus.target.trim();
      const word = typeof bonus.word === "string" && bonus.word.trim() ? bonus.word.trim() : typeof question.target === "string" ? question.target.trim() : "";
      if (!word || !choices.includes(target) || new Set(choices.map(choice => choice.normalize("NFKC").toLocaleLowerCase("tr"))).size !== 4) return [];
      return [{ word, choices, target }];
    });
    return questions.length ? questions[Math.floor(Math.random() * questions.length)] : null;
  }
  L.createWordWarmup = els => {
    let root = null, footer = null, background = null, timers = new Set(), ticker = 0, motions = [], blocked = [];
    let answered = false, revealed = false, deadline = 0, action, result, options, question, onContinue, award;
    const later = (fn, delay) => {
      const id = setTimeout(() => { timers.delete(id); if (root) fn(); }, delay);
      timers.add(id); return id;
    };
    function cancel() {
      clearInterval(ticker); ticker = 0;
      timers.forEach(clearTimeout); timers.clear();
      motions.forEach(motion => motion.cancel()); motions = [];
      if (background) {
        background.onloadedmetadata = background.onloadeddata = background.onseeked = background.onerror = null;
        background.pause(); background.removeAttribute("src"); background.load(); background = null;
      }
      footer?.remove(); footer = null;
      root?.remove(); root = null;
      blocked.forEach(([node, disabled]) => { node.disabled = disabled; }); blocked = [];
      onContinue = award = null;
    }
    function reveal(correct = false) {
      if (!root || revealed) return;
      revealed = true;
      motions.forEach(motion => motion.cancel()); motions = [];
      const winner = options.find(button => button.dataset.correct === "true");
      winner.classList.remove("is-exiting");
      winner.classList.add("is-correct");
      root.classList.add("is-revealed");
      options.filter(button => button !== winner).forEach(button => button.classList.add("is-exiting"));
      action.hidden = false; action.textContent = "CONTINUE"; action.disabled = true;
      if (correct) {
        let points = 0;
        try {
          const earned = award?.(winner.getBoundingClientRect());
          points = earned === true ? 1 : Number.isFinite(earned) && earned > 0 ? earned : 0;
        } catch (_) {}
        result.textContent = points ? "CORRECT! · +" + points : "CORRECT!";
      }
      later(() => { action.disabled = false; action.focus({ preventScroll: true }); }, 1000);
    }
    function finish(button = null, timedOut = false) {
      if (!root || answered) return;
      answered = true; clearInterval(ticker); ticker = 0;
      options.forEach(option => { option.disabled = true; });
      const correct = !timedOut && button?.dataset.correct === "true";
      if (!correct) L.playAnswerSound(false);
      if (timedOut) {
        motions.forEach(motion => motion.cancel()); motions = [];
        options.forEach(option => option.classList.add("is-exiting"));
      }
      if (correct) reveal(true);
      else {
        button?.classList.add("is-wrong");
        result.textContent = timedOut ? "TIME'S UP" : "NOT THIS TIME";
        action.hidden = false; action.disabled = false; action.textContent = "REVEAL";
        action.focus({ preventScroll: true });
      }
    }
    function show(item, complete, onAward) {
      cancel();
      question = getWordWarmupQuestion(item);
      if (!question) return false;
      answered = revealed = false; onContinue = complete; award = onAward;
      root = document.createElement("section"); root.className = "word-warmup is-preview";
      root.setAttribute("role", "region"); root.setAttribute("aria-label", "Word meaning challenge");
      root.innerHTML = '<header class="ww-heading"><span>WORD CHALLENGE</span><h2></h2></header><div class="ww-clock" role="timer" aria-label="Seconds remaining"><b>10</b></div><div class="ww-options"></div><footer class="ww-footer"><strong class="ww-result" role="status" aria-live="polite"></strong><button type="button" class="ww-action" hidden>REVEAL</button></footer>';
      root.querySelector("h2").textContent = question.word.toUpperCase();
      const countdown = document.createElement("div"); countdown.className = "ww-preview-countdown";
      countdown.hidden = true; countdown.setAttribute("role", "timer"); root.append(countdown);
      let previewStarted = false;
      function startPreview() {
        if (previewStarted) return;
        previewStarted = true; countdown.hidden = false; countdown.textContent = "3";
        later(() => { countdown.textContent = "2"; }, 1000);
        later(() => { countdown.textContent = "1"; }, 2000);
        later(startQuestion, 3000);
      }
      action = root.querySelector(".ww-action"); result = root.querySelector(".ww-result");
      footer = root.querySelector(".ww-footer");
      const controls = els.videoWrap.closest(".listening-stage")?.querySelector(".video-controls");
      if (controls) controls.insertBefore(footer, controls.querySelector(".video-status-controls"));
      const choices = [...question.choices];
      for (let index = choices.length - 1; index > 0; index -= 1) {
        const swap = Math.floor(Math.random() * (index + 1));
        [choices[index], choices[swap]] = [choices[swap], choices[index]];
      }
      options = choices.map((choice, index) => {
        const button = document.createElement("button"); button.type = "button"; button.className = "ww-option ww-option-" + index;
        button.disabled = true;
        button.dataset.correct = String(choice === question.target);
        const letter = document.createElement("span"); letter.className = "ww-letter"; letter.textContent = String.fromCharCode(65 + index);
        const text = document.createElement("strong"); text.textContent = choice;
        button.append(letter, text);
        button.onclick = () => {
          if (button.disabled) return;
          if (performance.now() >= deadline) finish(null, true); else finish(button);
        };
        root.querySelector(".ww-options").append(button); return button;
      });
      action.onclick = () => {
        if (action.disabled) return;
        if (!revealed) reveal();
        else { const next = onContinue; cancel(); next?.(); }
      };
      blocked = [els.playVideo, els.replay, els.overrideReplay, els.answerNow].filter(Boolean).map(node => [node, node.disabled]);
      blocked.forEach(([node]) => { node.disabled = true; });
      background = document.createElement("video"); background.className = "ww-scene"; background.muted = true; background.playsInline = true; background.preload = "auto";
      background.setAttribute("aria-hidden", "true");
      background.style.opacity = "0";
      background.onloadeddata = background.onseeked = () => {
        const position = background && Number.isFinite(background.duration) && startAt >= background.duration ? 0 : startAt;
        if (background && !background.seeking && background.readyState >= 2 && Math.abs(background.currentTime - position) < .15) {
          background.style.opacity = "1";
          startPreview();
        }
      };
      const startKey = Object.keys(item).find(key => key.toLowerCase() === "startframe");
      const hasStartFrame = startKey && item[startKey] != null && String(item[startKey]).trim() !== "";
      const startAt = parseWarmupStartFrame(startKey ? item[startKey] : 0);
      const sources = [...new Set([els.video.getAttribute("src") || item.videoSrc || els.video.currentSrc, els.video.dataset.remoteFallbackSrc].filter(Boolean))];
      let sourceIndex = 0;
      background.onloadedmetadata = () => {
        if (!background) return;
        const position = Number.isFinite(background.duration) && startAt >= background.duration ? 0 : startAt;
        try { background.currentTime = position; } catch (_) {}
      };
      background.onerror = () => {
        if (background && ++sourceIndex < sources.length) { background.src = sources[sourceIndex]; background.load(); }
      };
      if (sources.length) background.src = sources[0];
      root.prepend(background); els.videoWrap.append(root);
      els.videoStatus.textContent = "";
      if (!hasStartFrame) { previewStarted = true; startQuestion(); }
      else if (!sources.length) startPreview();
      else later(startPreview, 5000);
      function startQuestion() {
        root.classList.remove("is-preview"); countdown.remove();
        options.forEach(button => { button.disabled = false; });
        const reduced = document.body.classList.contains("lite-mode") || matchMedia("(prefers-reduced-motion: reduce)").matches;
        options.forEach((button, index) => {
          const rect = button.getBoundingClientRect(), right = index % 2 === 1, bottom = index >= 2;
          const x = right ? innerWidth - rect.left + 32 : -rect.right - 32;
          const y = bottom ? innerHeight - rect.top + 32 : -rect.bottom - 32;
          button.style.setProperty("--ww-origin-x", x + "px"); button.style.setProperty("--ww-origin-y", y + "px");
          if (reduced || !button.animate) return;
          motions.push(button.animate([{ opacity: 0, transform: "translate(" + x + "px," + y + "px) scale(.7)" }, { opacity: 1, transform: "translate(0,0) scale(1)" }], { duration: 650, delay: index * 55, easing: "cubic-bezier(.16,.8,.22,1)", fill: "backwards" }));
        });
        deadline = performance.now() + 10000;
        const clock = root.querySelector(".ww-clock");
        const tick = () => {
          if (!root || answered) return;
          const remaining = Math.max(0, deadline - performance.now());
          clock.querySelector("b").textContent = String(Math.ceil(remaining / 1000));
          clock.style.setProperty("--remaining", String(remaining / 100));
          clock.classList.toggle("is-urgent", remaining <= 3000);
          if (!remaining) finish(null, true);
        };
        tick(); ticker = setInterval(tick, 100); later(() => finish(null, true), 10000);
        options[0].focus({ preventScroll: true });
      }
      return true;
    }
    return { show, cancel, get active() { return Boolean(root); } };
  };
  Object.assign(L, { getWordWarmupQuestion, parseWarmupStartFrame });
})();
