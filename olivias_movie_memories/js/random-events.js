(() => {
  window.LeagueListening = window.LeagueListening || {};
  const setPlaybackRate = rate => window.LeagueListening.setVideoPlaybackBaseRate(rate);
  const EVENTS = Object.freeze([
    { id: "complete-silence", unlockAt: 12, name: "COMPLETE SILENCE", description: "The video has NO SOUND" },
    { id: "one-shot", unlockAt: 0, name: "ONE LIFE", description: "One chance. Watch carefully! No regular video replay." },
    { id: "rapid-time", unlockAt: 3, name: "RAPID TIME", description: "This video plays faster." },
    { id: "hidden-word", unlockAt: 6, name: "HIDDEN WORD", description: "The answer words are hidden! Click to reveal one word. Click it again to answer. Opening another word hides the previous one." },
    { id: "double-jeopardy", unlockAt: 9, name: "DOUBLE JEOPARDY", description: "CORRECT : YOU and TEAM get DOUBLE points\nWRONG : TEAM LOSES 100 points.\nRefuse to play normally." }
  ]);
  function createRandomEventProgress(storage = localStorage, key = "oliviasMovieMemoriesRandomEventsCompletedV1") {
    let count = 0;
    function read() {
      try { const saved = Number(storage.getItem(key)); if (Number.isFinite(saved)) count = Math.max(count, Math.max(0, Math.floor(saved))); } catch (_) {}
      return count;
    }
    return { getCount: read, complete() { read(); count += 1; try { storage.setItem(key, String(count)); } catch (_) {} } };
  }
  function createRandomEventPicker(config, getCompleted = () => 0, getTriggered = () => 0) {
    const bags = new Map();
    return (mode) => {
      if (!config.enabled || mode === "student" || getCompleted() < 7) return null;
      const key = mode === "omni-hear-click" ? "hear-click" : mode === "correct-option" || mode === "omni-word" ? "correct-option" : mode === "omni-translation" ? "omni-translation" : "classic";
      const eligible = EVENTS.filter((event) => getTriggered() >= event.unlockAt && (key === "correct-option" || event.id !== "hidden-word") && (key !== "omni-translation" || event.id !== "complete-silence") && (key !== "hear-click" || !["complete-silence", "double-jeopardy"].includes(event.id)));
      if (!eligible.length) return null;
      const chance = config.testMode ? config.testChance : config.normalChance;
      if (Math.random() >= chance) return null;
      let bag = bags.get(key);
      if (!bag) { bag = { remaining: [], unlocked: new Set() }; bags.set(key, bag); }
      const additions = eligible.filter((event) => !bag.unlocked.has(event.id));
      additions.forEach((event) => { bag.unlocked.add(event.id); bag.remaining.push(event); });
      if (!bag.remaining.length || additions.length) {
        if (!bag.remaining.length) bag.remaining = [...eligible];
        for (let i = bag.remaining.length - 1; i > 0; i -= 1) {
          const swap = Math.floor(Math.random() * (i + 1));
          [bag.remaining[i], bag.remaining[swap]] = [bag.remaining[swap], bag.remaining[i]];
        }
      }
      return bag.remaining.shift();
    };
  }
  function createRandomEventController(els, config) {
    const dialog = document.querySelector("#random-event-dialog");
    const name = document.querySelector("#random-event-name");
    const description = document.querySelector("#random-event-description");
    const continueButton = document.querySelector("#random-event-continue");
    const acceptButton = document.querySelector("#random-event-accept");
    const refuseButton = document.querySelector("#random-event-refuse");
    let jeopardyAccepted = false;
    const progress = window.__oliviasMovieMemoriesStudentMode || window.__oliviasMovieMemoriesFriendMode ? null : createRandomEventProgress();
    const triggeredProgress = progress ? createRandomEventProgress(localStorage, "oliviasMovieMemoriesRandomEventsTriggeredV1") : null;
    const getCompleted = () => progress?.getCount() || 0;
    const getTriggered = () => triggeredProgress?.getCount() || 0;
    let pick = createRandomEventPicker(config, getCompleted, getTriggered);
    let current = null;
    let continueTurn = null;
    let blackoutTimer = 0;
    let effectsPlaying = false;
    let originalMuted = els.video.muted;
    const stopBlackout = () => {
      clearTimeout(blackoutTimer);
      blackoutTimer = 0;
      els.videoWrap.classList.remove("event-blackout");
    };
    function startBlackout() {
      stopBlackout();
      if (current?.id !== "blackout" || !effectsPlaying || els.video.paused) return;
      const flash = () => {
        if (!effectsPlaying || els.video.paused || current?.id !== "blackout") return stopBlackout();
        els.videoWrap.classList.add("event-blackout");
        blackoutTimer = setTimeout(() => {
          els.videoWrap.classList.remove("event-blackout");
          blackoutTimer = setTimeout(flash, 1400 + Math.random() * 600);
        }, 1000);
      };
      blackoutTimer = setTimeout(flash, 1200);
    }
    function clearAnswerMask() {
      els.answers.querySelectorAll("button").forEach((button) => {
        button.classList.remove("hidden-word-card", "hidden-word-open");
        delete button.dataset.hiddenWordOpen;
        button.removeAttribute("aria-label");
      });
    }
    function resetTurn() {
      stopBlackout();
      clearAnswerMask();
      effectsPlaying = false;
      current = null;
      jeopardyAccepted = false;
      continueTurn = null;
      dialog.hidden = true;
      els.video.muted = originalMuted;
      setPlaybackRate(1);
    }
    function startTurn(mode, onContinue) {
      resetTurn();
      originalMuted = els.video.muted;
      current = pick(mode);
      if (!current) return onContinue();
      triggeredProgress?.complete();
      name.textContent = current.name;
      description.replaceChildren(...current.description.split("\n").flatMap((line, index) => index ? [document.createElement("br"), document.createTextNode(line)] : [document.createTextNode(line)]));
      continueTurn = onContinue;
      const jeopardy = current.id === "double-jeopardy";
      continueButton.hidden = jeopardy;
      acceptButton.hidden = refuseButton.hidden = !jeopardy;
      dialog.hidden = false;
      (jeopardy ? acceptButton : continueButton).focus();
    }
    continueButton.addEventListener("click", () => {
      if (current?.id === "double-jeopardy") return;
      const resume = continueTurn;
      if (!resume) return;
      continueTurn = null;
      dialog.hidden = true;
      resume();
    });
    function decideJeopardy(accepted) {
      if (current?.id !== "double-jeopardy" || !continueTurn) return;
      jeopardyAccepted = accepted;
      const resume = continueTurn;
      continueTurn = null;
      dialog.hidden = true;
      resume();
    }
    acceptButton.addEventListener("click", () => decideJeopardy(true));
    refuseButton.addEventListener("click", () => decideJeopardy(false));
    function applyMainScore(state, result, timeBonus = 0) {
      if (!result || !jeopardyAccepted || state.question?.isBonusQuestion || window.__oliviasMovieMemoriesStudentMode) return;
      const { group, student } = window.LeagueListening.activePlayer(state);
      result.doubleJeopardy = true;
      if (result.correct) {
        group.score += result.points;
        student.score += (result.points - timeBonus) / (result.doubleOrNothing ? 2 : 1) + timeBonus;
        result.points *= 2;
      } else {
        group.score -= 100;
        result.teamPenalty = 100;
        const score = els.scoreboard.querySelector(`[data-group-id="${state.groupIndex}"] strong`);
        if (score) score.textContent = group.score;
      }
    }
    els.video.addEventListener("play", startBlackout);
    els.video.addEventListener("pause", stopBlackout);
    els.video.addEventListener("ended", stopBlackout);
    function startPlayback(baseRate = 1, slowTimeJoker = false) {
      effectsPlaying = true;
      els.video.muted = current?.id === "complete-silence" || originalMuted;
      setPlaybackRate(current?.id === "rapid-time" ? (slowTimeJoker ? 1 : 1.3) : baseRate);
    }
    function suspendPlayback() {
      effectsPlaying = false;
      stopBlackout();
      els.video.muted = originalMuted;
      setPlaybackRate(1);
    }
    function prepareAnswers(item) {
      clearAnswerMask();
      if (current?.id !== "hidden-word" || item.isBonusQuestion) return;
      els.answers.querySelectorAll("button").forEach((button) => {
        button.classList.add("hidden-word-card");
        button.dataset.hiddenWordOpen = "false";
        button.setAttribute("aria-label", "Hidden word. Click to reveal.");
      });
    }
    function acceptAnswerClick(button, item) {
      if (current?.id !== "hidden-word" || item.isBonusQuestion) return true;
      if (button.dataset.hiddenWordOpen === "true") return true;
      els.answers.querySelectorAll("button").forEach((choice) => {
        choice.classList.remove("hidden-word-open");
        choice.dataset.hiddenWordOpen = "false";
        choice.setAttribute("aria-label", "Hidden word. Click to reveal.");
      });
      button.classList.add("hidden-word-open");
      button.dataset.hiddenWordOpen = "true";
      button.setAttribute("aria-label", button.textContent + ". Click again to answer.");
      return false;
    }
    return { startTurn, resetTurn, startPlayback, suspendPlayback, prepareAnswers, acceptAnswerClick, clearAnswerMask, applyMainScore,
      resetGame() { resetTurn(); pick = createRandomEventPicker(config, getCompleted, getTriggered); },
      recordVideoCompletion() { progress?.complete(); },
      getCompletedVideoCount: getCompleted,
      getEventId: () => current?.id || "",
      hasSpeedEvent: () => current?.id === "rapid-time" };
  }
  Object.assign(window.LeagueListening, { createRandomEventPicker, createRandomEventController, createRandomEventProgress });
})();
