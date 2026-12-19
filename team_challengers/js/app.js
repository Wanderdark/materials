(() => {
  const TC = window.TeamChallengers;
  const $ = (selector) => document.querySelector(selector);
  let groupCount = TC.CONFIG.defaultGroupCount;
  let groupNames = [...TC.CONFIG.groupDefaults];
  let setupGroups = [[], [], []];
  let classroomId = "";
  let state = null;
  let finalAwards = [];
  let finalTransferred = false;
  let answerTimerId = null;
  let answerSecondsLeft = TC.CONFIG.answerTimerSeconds;
  let timerSoundMuted = false;
  let pendingWheelValue = null;
  let exhaustedAtRoundEnd = false;
  let pendingQuestion = null;
  const lgsQuestions = (window.TEAM_CHALLENGERS_QUESTIONS || []).filter((question) => Number(question.unit) === 1);
  const quizQuestions = window.TEAM_CHALLENGERS_QUIZ_QUESTIONS || [];
  let questionMode = "quiz";
  let allQuestions = lgsQuestions;
  let questionCatalog = TC.buildQuestionCatalog(allQuestions);
  let curriculumSelection = { grade: null, units: [] };
  let pickQuestion = TC.createQuestionPicker([]);
  const wheel = new TC.PointsWheel($("#points-wheel"), $("#spin-wheel-button"), TC.CONFIG.wheelSegments);
  const liteModeStorageKey = "teamChallengersLiteModeV1";
  const wheelEnabledStorageKey = "teamChallengersWheelEnabledV1";
  const quizWheelEnabledStorageKey = "teamChallengersQuizWheelEnabledV1";
  const curriculumStorageKey = `${TC.friendMode ? "studentFriend:" : ""}teamChallengersCurriculumV1`;
  let wheelEnabled = true;
  let alternativePointsEnabled = false;

  function setWheelEnabled(enabled) {
    wheelEnabled = TC.friendMode || enabled;
    const button = $("#wheel-enabled-switch");
    button.dataset.enabled = String(wheelEnabled); button.setAttribute("aria-checked", String(wheelEnabled));
    if (!TC.friendMode) { try { localStorage.setItem(questionMode === "quiz" ? quizWheelEnabledStorageKey : wheelEnabledStorageKey, enabled ? "1" : "0"); } catch {} }
  }

  function storedWheelEnabled() {
    try { return localStorage.getItem(questionMode === "quiz" ? quizWheelEnabledStorageKey : wheelEnabledStorageKey) !== "0"; } catch { return true; }
  }

  function setAlternateWheel(enabled) {
    if (!wheel.setAlternate(enabled)) return;
    const button = $("#alternate-wheel-switch");
    button.dataset.enabled = String(enabled); button.setAttribute("aria-checked", String(enabled));
    try { localStorage.setItem("teamChallengersAlternateWheelV1", enabled ? "1" : "0"); } catch {}
  }

  function storedAlternateWheel() {
    try { return localStorage.getItem("teamChallengersAlternateWheelV1") !== "0"; } catch { return true; }
  }

  function setAlternateMusic(enabled) {
    const button = $("#alternate-music-switch");
    button.dataset.enabled = String(enabled); button.setAttribute("aria-checked", String(enabled));
    TC.setAlternateMusic(enabled);
    try { localStorage.setItem("teamChallengersAlternateMusicV1", enabled ? "1" : "0"); } catch {}
  }

  function storedAlternateMusic() {
    try { return localStorage.getItem("teamChallengersAlternateMusicV1") !== "0"; } catch { return true; }
  }

  function setAlternativePointsWheel(enabled) {
    if (!wheel.setPointDistribution(enabled)) return;
    alternativePointsEnabled = Boolean(enabled);
    const button = $("#alternative-points-wheel-switch");
    button.dataset.enabled = String(alternativePointsEnabled); button.setAttribute("aria-checked", String(alternativePointsEnabled));
    try { localStorage.setItem("teamChallengersAlternativePointsWheelV1", enabled ? "1" : "0"); } catch {}
  }

  function storedAlternativePointsWheel() {
    try { return localStorage.getItem("teamChallengersAlternativePointsWheelV1") === "1"; } catch { return false; }
  }

  function currentQuestionPool() { return questionMode === "quiz" && !questionCatalog.length ? allQuestions : TC.filterQuestions(allQuestions, curriculumSelection); }

  function setQuestionMode(mode) {
    questionMode = mode === "quiz" ? "quiz" : "lgs";
    document.body.dataset.questionMode = questionMode;
    $("#wheel-enabled-switch").closest(".wheel-setting").hidden = TC.friendMode;
    setWheelEnabled(storedWheelEnabled());
    allQuestions = questionMode === "quiz" ? quizQuestions : lgsQuestions;
    questionCatalog = TC.buildQuestionCatalog(allQuestions);
    const button = $("#question-mode-switch");
    button.dataset.mode = questionMode;
    button.setAttribute("aria-checked", String(questionMode === "quiz"));
    $("#game-format-field").hidden = questionMode === "quiz";
    $("#selection-screen .curriculum-grid").hidden = !questionCatalog.length;
    $("#quiz-pool-status").hidden = questionMode !== "quiz" || questionCatalog.length > 0;
    if (!TC.friendMode) $("#selection-screen .hero-copy").textContent = questionMode === "quiz" ? "Select the grade and unit for Quiz Mode. No difficulty levels." : "Select the grade and unit for this game.";
    initializeCurriculumFilters();
  }

  function setLiteMode(enabled) {
    document.body.classList.toggle("lite-mode", enabled);
    const button = $("#lite-mode-button"); button.textContent = enabled ? "LITE ✓" : "LITE"; button.setAttribute("aria-pressed", String(enabled));
    try { localStorage.setItem(liteModeStorageKey, enabled ? "1" : "0"); } catch {}
    TC.refreshPortraitEffects?.();
  }

  function storedLiteMode() {
    try { return localStorage.getItem(liteModeStorageKey) === "1"; } catch { return false; }
  }

  function setQuestionTextScale(scale) {
    const safeScale = scale === 150 || scale === 200 ? 150 : 100;
    const button = $("#text-scale-button");
    TC.els.questionZone.dataset.textScale = "100";
    document.documentElement.style.zoom = String(safeScale / 100);
    document.documentElement.style.setProperty("--ui-scale", String(safeScale / 100));
    button.dataset.textScale = String(safeScale);
    button.textContent = `A+ ${safeScale}%`;
    button.title = `Interface size: ${safeScale}%`;
    button.setAttribute("aria-label", `Change interface size, current ${safeScale}%`);
    button.setAttribute("aria-pressed", String(safeScale !== 100));
    window.dispatchEvent(new Event("resize"));
  }

  function stopAnswerTimer() {
    clearInterval(answerTimerId); answerTimerId = null; timerSoundMuted = false; TC.stopTimerSound();
  }

  function resetAnswerTimer() {
    stopAnswerTimer(); answerSecondsLeft = TC.CONFIG.answerTimerSeconds; TC.resetAnswerTimerView();
  }

  function startAnswerTimer() {
    if (!state || state.phase !== "answer" || state.answered) return;
    if (answerTimerId) { timerSoundMuted = true; TC.stopTimerSound(); return; }
    timerSoundMuted = false; answerSecondsLeft = state.questionMode === "quiz" ? 20 : TC.CONFIG.answerTimerSeconds;
    if (state.questionMode !== "quiz") { TC.stopBackgroundMusic(); TC.playTimerSound(); }
    TC.startAnswerTimerView(); TC.updateAnswerTimerView(answerSecondsLeft);
    answerTimerId = setInterval(() => {
      answerSecondsLeft -= 1; TC.updateAnswerTimerView(answerSecondsLeft); if ((state.questionMode === "quiz" || timerSoundMuted) && answerSecondsLeft > 0 && answerSecondsLeft <= 5) TC.playTimerCountdownAlert(answerSecondsLeft);
      if (answerSecondsLeft > 0) return;
      stopAnswerTimer(); answerQuestion(-1, true);
    }, 1000);
  }

  function syncSetup() { TC.renderSetup(groupCount, groupNames, setupGroups); }
  window.TeamNamePicker.attachInputs(TC.els.groupNames, (index, name) => { groupNames[index] = name; syncSetup(); });
  window.ClassQuickPlay.register({ anchor: $("#open-roster-button"), teamCount: () => groupCount, apply(teams) { setupGroups = teams.concat([[]]).slice(0, 3); classroomId = ""; TC.els.rosterStatus.textContent = "QUICK PLAY CLASS - temporary students, no HUD transfer."; syncSetup(); } });

  function initializeFriendGame() {
    let profile = {}, session = {};
    try {
      profile = JSON.parse(localStorage.getItem("fpStudentProfile") || "{}") || {};
      session = JSON.parse(sessionStorage.getItem("szTeamChallengersFriendV1") || "{}") || {};
    } catch {}
    const playerName = String(profile.name || "").replace(/[<>&"]/g, "").trim().slice(0, 20);
    const friendName = String(session.friendName || "").trim();
    const avatars = ["Blaze", "Frost", "Grace", "Louis", "Mara", "Nova", "Orion", "Pixie", "Rex", "Terra"];
    if (!playerName || !avatars.includes(profile.avatar) || !/^[\p{L}\p{N} ._'’-]{1,20}$/u.test(friendName)
      || playerName.toLocaleLowerCase() === friendName.toLocaleLowerCase()) {
      location.replace("../student-zone/index.html"); return;
    }
    groupCount = 2;
    groupNames = [playerName, friendName];
    setupGroups = [[{ id: "student-player", name: playerName, avatarPath: `../word_overlord/avatars/AV_Anime_${profile.avatar}_head.webp`, level: profile.level }], [{ id: "friend-player", name: friendName }]];
    $("#wheel-enabled-switch").closest(".wheel-setting").hidden = true;
    $("#back-to-teams-button").textContent = "BACK TO STUDENT ZONE";
    $("#winner-transfer-stars").hidden = true;
    $("#winner-exit").textContent = "BACK TO STUDENT ZONE";
    $(".selection-heading .hero-copy").textContent = `${playerName} vs ${friendName}. Match scores only, no HUD points. One joker each, renewed every five rounds.`;
    TC.showScreen("selection"); armAutoFullscreen(TC.els.selection);
  }

  function fillSelect(select, items, valueFor, labelFor) {
    select.replaceChildren();
    items.forEach((item) => { const option = document.createElement("option"); option.value = valueFor(item); option.textContent = labelFor(item); select.appendChild(option); });
    select.disabled = !items.length;
  }

  function refreshQuestionPool() {
    if (questionCatalog.length) curriculumSelection = { grade: Number(TC.els.gradeSelect.value), units: [...TC.els.unitSelect.querySelectorAll("input:checked")].map((input) => Number(input.value)) };
    const count = currentQuestionPool().length;
    TC.els.poolStatus.textContent = !count && questionCatalog.length && !curriculumSelection.units.length ? "Select at least one unit." : questionMode === "quiz" ? (count ? `${count} questions ready in Quiz Mode.` : "No Quiz Mode questions have been added yet.") : count ? `${count} questions ready in the selected units.` : "No questions match this selection.";
    $("#quiz-pool-status").textContent = TC.els.poolStatus.textContent;
    TC.els.start.disabled = !count;
    if (questionCatalog.length) { try { localStorage.setItem(questionMode === "quiz" ? curriculumStorageKey + ":quiz" : curriculumStorageKey, JSON.stringify(curriculumSelection)); } catch {} }
  }

  function refreshUnits(preferredUnits) {
    const grade = questionCatalog.find((item) => item.grade === Number(TC.els.gradeSelect.value));
    const selected = new Set(Array.isArray(preferredUnits) ? preferredUnits.map(Number) : grade?.units.slice(0, 1).map((item) => item.unit));
    TC.els.unitSelect.replaceChildren();
    (grade?.units || []).forEach((item) => {
      const name = item.title || (grade?.grade === 8 ? ({ 1: "FRIENDSHIP", 2: "TEEN LIFE" })[item.unit] : "");
      const row = document.createElement("label"); row.className = "unit-option";
      const label = document.createElement("span"); label.textContent = `UNIT ${item.unit}${name ? " - " + name : ""}`;
      const input = document.createElement("input"); input.type = "checkbox"; input.value = String(item.unit); input.checked = selected.has(item.unit);
      row.append(label, input); TC.els.unitSelect.appendChild(row);
    });
    refreshQuestionPool();
  }

  function setAllUnits(checked) {
    TC.els.unitSelect.querySelectorAll("input").forEach((input) => { input.checked = checked; });
    refreshQuestionPool();
  }

  function initializeCurriculumFilters() {
    if (questionMode === "quiz" && !questionCatalog.length) { refreshQuestionPool(); return; }
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(questionMode === "quiz" ? curriculumStorageKey + ":quiz" : curriculumStorageKey)); } catch {}
    fillSelect(TC.els.gradeSelect, questionCatalog, (item) => item.grade, (item) => `GRADE ${item.grade}`);
    const savedGrade = questionCatalog.find((item) => item.grade === Number(saved?.grade));
    if (savedGrade) TC.els.gradeSelect.value = String(savedGrade.grade);
    refreshUnits(savedGrade ? (Array.isArray(saved.units) ? saved.units : [Number(saved.unit)]) : undefined);
  }

  function addManualStudent() {
    const name = TC.els.manualName.value.trim();
    const groupIndex = Number(TC.els.manualTeam.value);
    if (!name || !Number.isInteger(groupIndex) || groupIndex < 0 || groupIndex >= groupCount) return;
    setupGroups[groupIndex].push({ name, avatarPath: "", id: "" }); TC.els.manualName.value = ""; syncSetup(); TC.els.manualName.focus();
  }

  async function openRosterPicker() {
    await TC.dependenciesReady;
    const teacher = window.TeacherControl;
    const lockedClassroomId = teacher?.isActiveClassroomLocked?.() ? teacher.getActiveClassroomId?.() : "";
    const room = TC.getClassrooms().find((item) => item.id === lockedClassroomId);
    if (!room) { TC.showToast("Lock a classroom from the Teacher HUD roster first."); return; }
    const presentStudents = TC.getPresentStudents(room);
    if (!presentStudents.length) { TC.showToast("The locked Teacher HUD classroom has no present students."); return; }
    setupGroups = TC.distributeBalanced(room, groupCount).concat([[]]).slice(0, 3);
    classroomId = room.id;
    window.ClassQuickPlay.clear();
    TC.els.rosterStatus.textContent = `${room.name || "Class"}: ${presentStudents.length} present students balanced across teams.`;
    syncSetup();
  }

  function startGame() {
    const activeGroups = setupGroups.slice(0, groupCount);
    if (activeGroups.some((group) => !group.length)) { TC.showToast("Add at least one student to every team."); return; }
    const questionPool = currentQuestionPool();
    if (!questionPool.length) { TC.showToast(questionMode === "quiz" ? "No Quiz Mode questions have been added yet." : "Choose a grade and unit with available questions."); return; }
    pickQuestion = TC.createQuestionPicker(questionPool, questionMode === "quiz" ? { ...curriculumSelection, mode: "quiz" } : curriculumSelection);
    state = TC.createGameState(activeGroups, groupNames.slice(0, groupCount), questionMode === "quiz" ? "classic" : $("#game-mode-select").value, questionMode); finalTransferred = false; finalAwards = [];
    resetEndConfirmation(); if (questionMode === "quiz") TC.startQuizMusic(); else TC.stopQuizMusic();
    TC.showScreen("game"); armAutoFullscreen(TC.els.game); prepareTurn();
  }

  function proceedToCurriculum() {
    const activeGroups = setupGroups.slice(0, groupCount);
    if (activeGroups.some((group) => !group.length)) { TC.showToast("Add at least one student to every team."); return; }
    TC.showScreen("selection"); armAutoFullscreen(TC.els.selection);
  }

  function showQuestionsExhausted() {
    if (!state) return;
    $("#questions-exhausted-title").textContent = questionMode === "quiz" ? "NO QUESTIONS LEFT FOR QUIZ MODE" : "NO QUESTIONS LEFT FOR THE SELECTED UNIT";
    $("#questions-exhausted-overlay p").textContent = questionMode === "quiz" ? "Reset Quiz Mode question history to continue. Your scores will be kept." : "Reset this unit's question history to continue. Your scores will be kept.";
    exhaustedAtRoundEnd = state.phase === "roundComplete";
    resetAnswerTimer(); wheel.cancelCharge(); TC.stopWheelTicks(); TC.closeTeamScores();
    pendingWheelValue = null;
    state.phase = "exhausted";
    $("#difficulty-zone").hidden = true; TC.els.wheelZone.hidden = true;
    TC.els.questionZone.hidden = true; TC.els.questionControls.hidden = true; TC.els.nextTurn.hidden = true;
    TC.els.game.inert = true;
    $("#questions-exhausted-overlay").hidden = false;
    $("#reset-questions-button").focus();
  }

  function prepareTurn() {
    if (!pickQuestion.availableDifficulties().length) { showQuestionsExhausted(); return; }
    resetAnswerTimer(); $("#difficulty-zone").hidden = true;
    pendingQuestion = state.gameMode === "classic" ? pickQuestion() : null;
    if (state.gameMode === "difficulty") {
      const review = pickQuestion.peekReview();
      if (review) pendingQuestion = pickQuestion(review.difficulty);
    }
    if (!wheelEnabled) { openQuestionForWheelValue(state.questionMode === "quiz" ? 100 : 50); return; }
    if (pendingQuestion?.reviewFirst === true) { openQuestionForWheelValue(50); return; }
    TC.renderGame(state); TC.showWheel(); wheel.reset();
  }

  async function spinWheel(power, jokerRespin = false) {
    if (!state || state.phase !== "spin" || wheel.spinning) return;
    const spinningState = state;
    if (state.questionMode === "quiz") TC.duckQuizMusic();
    TC.startWheelTicks(TC.CONFIG.wheelSpinMs);
    const value = await wheel.spin(power);
    TC.stopWheelTicks();
    if (!value || state !== spinningState || state.phase !== "spin") return;
    if (wheelEnabled && value === 100) { TC.playFeedbackSound("cheer"); TC.launchJackpotConfetti(); }
    if (jokerRespin) {
      pendingWheelValue = value;
      TC.els.spinResultValue.textContent = `${value} POINTS`;
      await new Promise((resolve) => setTimeout(resolve, 2000));
      if (state !== spinningState || state.phase !== "spin") return;
      pendingWheelValue = null;
    }
    if (!TC.canUseJoker(state, "spinAgain")) { openQuestionForWheelValue(value); return; }
    pendingWheelValue = value; TC.renderGame(state); TC.showSpinResult(value);
  }

  function openQuestionForWheelValue(value, difficulty) {
    if (!state || !value || !["spin", "difficulty"].includes(state.phase)) return;
    if (state.gameMode === "difficulty" && difficulty === undefined && !pendingQuestion?.reviewFirst) { showDifficultyChoice(value); return; }
    const selected = pendingQuestion || pickQuestion(difficulty);
    if (!selected) { if (!pickQuestion.availableDifficulties().length) showQuestionsExhausted(); return; }
    const question = TC.shuffleQuestionOptions(selected);
    if (!TC.setWheelValue(state, value, question)) return;
    pendingQuestion = null; pendingWheelValue = null; $("#difficulty-zone").hidden = true;
    TC.renderGame(state); TC.showQuestion(question, TC.questionPoints(state), answerQuestion, state.gameMode, state.questionMode);
    if (state.questionMode === "quiz") { TC.setQuizMusicQuestion(true); TC.duckQuizMusic(); startAnswerTimer(); }
    if (!pickQuestion.recordShown(question)) TC.showToast("Question history could not be saved. Check browser storage settings.");
  }

  function showDifficultyChoice(value) {
    if (!pickQuestion.availableDifficulties().length) { showQuestionsExhausted(); return; }
    pendingWheelValue = value; state.phase = "difficulty";
    TC.showWheel(); TC.els.wheelZone.hidden = true; TC.renderGame(state);
    const available = pickQuestion.availableDifficulties();
    $("#difficulty-base-points").textContent = `WHEEL: ${value} POINTS`;
    document.querySelectorAll("[data-difficulty]").forEach((button) => {
      const difficulty = Number(button.dataset.difficulty);
      button.disabled = !available.includes(difficulty);
      button.textContent = difficulty === 1 ? `★ EASY · ×1 · ${value} POINTS` : `★★ MEDIUM · ×1.5 · ${value * 1.5} POINTS`;
    });
    $("#difficulty-zone").hidden = false;
  }

  function keepSpinResult() {
    if (!pendingWheelValue) return;
    openQuestionForWheelValue(pendingWheelValue);
  }

  function useSpinAgain() {
    if (!state || !pendingWheelValue || !TC.useJoker(state, "spinAgain")) return;
    pendingWheelValue = null; TC.renderGame(state); TC.showWheel(); wheel.reset(); spinWheel(undefined, true);
  }

  function closeJokerOverlay() {
    $("#tc-joker-overlay").hidden = true;
  }

  function openJokerOverlay() {
    if (!state) return;
    const canUseFifty = TC.canUseJoker(state, "fiftyFifty");
    const canUseDouble = TC.canUseJoker(state, "doublePoints");
    if (!canUseFifty && !canUseDouble) return;
    $("#tc-joker-fifty-button").disabled = !canUseFifty;
    $("#tc-joker-double-button").disabled = !canUseDouble;
    $("#tc-joker-overlay").hidden = false;
  }

  function useFiftyFifty() {
    if (!state || !TC.useJoker(state, "fiftyFifty")) return;
    const wrongAnswers = state.question.options.map((_, index) => index).filter((index) => index !== state.question.answer && !state.attemptedAnswers?.includes(index));
    for (let index = wrongAnswers.length - 1; index > 0; index -= 1) { const swapIndex = Math.floor(Math.random() * (index + 1)); [wrongAnswers[index], wrongAnswers[swapIndex]] = [wrongAnswers[swapIndex], wrongAnswers[index]]; }
    TC.eliminateAnswers(wrongAnswers.slice(0, Math.max(0, state.question.options.length - (state.attemptedAnswers?.length || 0) - 2))); closeJokerOverlay(); TC.renderGame(state);
  }

  function useDoublePoints() {
    if (!state || !TC.useJoker(state, "doublePoints")) return;
    TC.activateDoublePoints(TC.questionPoints(state) * 2); closeJokerOverlay(); TC.renderGame(state);
  }

  function answerQuestion(index, timedOut = false) {
    const groupId = TC.activeTurn(state).group.id;
    const result = TC.answerCurrentQuestion(state, index, timedOut); if (!result) return;
    if (result.retry) {
      TC.playFeedbackSound("wrong");
      TC.showSecondChance(index, result.remainingPoints);
      TC.renderGame(state);
      return;
    }
    stopAnswerTimer();
    TC.playFeedbackSound(wheelEnabled && result.correct && state.wheelValue === 100 && !(state.questionMode === "quiz" && state.secondChance) ? "cheer2" : result.correct ? "correct" : "wrong");
    if (state.questionMode === "quiz") { TC.setQuizMusicQuestion(false); TC.restoreQuizMusic(); }
    TC.renderGame(state); TC.showFeedback(result, index, state.question.answer, timedOut);
    if (result.correct) TC.celebrateActivePortrait();
    requestAnimationFrame(() => TC.animateScoreFlight(result.points, index, groupId));
  }

  function nextTurn() {
    pendingWheelValue = null;
    const result = TC.advanceTurn(state);
    if (result === "roundComplete") {
      if (!pickQuestion.availableDifficulties().length) { showQuestionsExhausted(); return; }
      TC.renderRound(state); TC.showScreen("round"); return;
    }
    prepareTurn();
  }

  function handleNextTurn() {
    if (!state || TC.els.nextTurn.disabled) return;
    if (TC.els.nextTurn.dataset.action === "reveal") { TC.revealAnswer(state?.question?.answer); return; }
    if (state.phase !== "score") return;
    TC.els.nextTurn.disabled = true;
    TC.showLeaderboard(state, nextTurn);
  }

  function closeAwardBreakdown() {
    const overlay = $("#award-breakdown-overlay");
    overlay.classList.remove("open"); overlay.setAttribute("aria-hidden", "true");
  }

  function continueRound() { TC.continueRound(state); TC.showScreen("game"); prepareTurn(); showJokerRenewal(); }

  function showJokerRenewal() {
    if (TC.friendMode && state.round > 1 && (state.round - 1) % 5 === 0) TC.showToast("Jokers renewed! Each player has 1 joker for the next five rounds.");
  }

  let endConfirmTimer = null;
  let endConfirmState = "";
  function resetEndConfirmation() {
    clearTimeout(endConfirmTimer); endConfirmTimer = null; endConfirmState = "";
    const button = $("#finish-game-button"); button.textContent = "END"; button.disabled = false;
    button.setAttribute("aria-label", "Finish game");
  }
  function requestEndGame() {
    if (!state) return;
    if (endConfirmState === "ready") { resetEndConfirmation(); finishGame(); return; }
    if (endConfirmState) return;
    endConfirmState = "cooldown";
    const button = $("#finish-game-button"); button.textContent = "WAIT…"; button.disabled = true;
    endConfirmTimer = setTimeout(() => {
      endConfirmState = "ready"; button.textContent = "SURE?"; button.disabled = false;
      button.setAttribute("aria-label", "Confirm finish game");
      endConfirmTimer = setTimeout(resetEndConfirmation, 2000);
    }, 2000);
  }

  async function finishGame() {
    if (!state) return;
    resetEndConfirmation(); state.phase = "finished"; TC.stopQuizMusic();
    $("#questions-exhausted-overlay").hidden = true; TC.els.game.inert = false;
    if (exhaustedAtRoundEnd) state.phase = "roundComplete";
    exhaustedAtRoundEnd = false;
    TC.hideLeaderboard();
    TC.closeTeamScores();
    wheel.cancelCharge();
    stopAnswerTimer();
    await TC.dependenciesReady;
    TC.stopPortraitEffects();
    finalAwards = TC.renderFinalScores(state); finalTransferred = false; updateTransferButton(); TC.playFeedbackSound("final"); TC.els.winner.classList.add("open"); TC.els.winner.setAttribute("aria-hidden", "false");
    if (typeof FinalScreen !== "undefined") { FinalScreen.start(); FinalScreen.applyRays(document.querySelector(".winner-ann")); }
  }

  function updateTransferButton() { const button = $("#winner-transfer-stars"); button.disabled = finalTransferred; button.textContent = finalTransferred ? "✓ PUANLAR AKTARILDI" : "⭐ YILDIZLARI PUANA AKTAR"; }

  function transferPoints() {
    if (TC.friendMode) return;
    if (finalTransferred) return;
    if (typeof window.TeacherControl?.awardFinalPoints !== "function") { TC.showToast("Teacher roster is not ready."); return; }
    const result = TC.transferStarAwards(finalAwards, classroomId);
    if (!result?.awarded?.length) { TC.showToast("No matching roster students were found."); return; }
    finalTransferred = true; updateTransferButton(); TC.showToast(`${result.awarded.length} student point award transferred.`);
  }

  function requestFullscreen() {
    const root = document.documentElement;
    const request = root.requestFullscreen || root.webkitRequestFullscreen || root.msRequestFullscreen;
    if (request && !document.fullscreenElement && !document.webkitFullscreenElement) {
      const result = request.call(root);
      result?.catch?.(() => {});
    }
  }

  async function exitFullscreen() {
    if (!document.fullscreenElement && !document.webkitFullscreenElement && !document.msFullscreenElement) {
      TC.showToast("For browser full screen, press F11 or Esc.");
      return;
    }
    const exit = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
    try {
      if (!exit) throw new Error("Fullscreen exit is unavailable");
      await exit.call(document);
    } catch {
      TC.showToast("Could not exit full screen. Press Esc or F11.");
    }
  }

  function toggleFullscreen() {
    if (document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement) {
      exitFullscreen();
      return;
    }
    requestFullscreen();
  }

  function armAutoFullscreen(screen) {
    const onFirstInteraction = (event) => {
      screen.removeEventListener("click", onFirstInteraction, true);
      if (event.target.closest(".fullscreen-button")) return;
      requestFullscreen();
    };
    screen.addEventListener("click", onFirstInteraction, true);
  }

  document.querySelectorAll("[data-group-count]").forEach((button) => button.addEventListener("click", () => { groupCount = Number(button.dataset.groupCount); document.querySelectorAll("[data-group-count]").forEach((item) => item.classList.toggle("is-selected", item === button)); syncSetup(); }));
  TC.els.gradeSelect.addEventListener("change", () => refreshUnits()); TC.els.unitSelect.addEventListener("change", refreshQuestionPool);
  $("#select-all-units").addEventListener("click", () => setAllUnits(true));
  $("#clear-units").addEventListener("click", () => setAllUnits(false));
  TC.els.groupNames.addEventListener("input", (event) => {
    const index = Number(event.target.dataset.groupName); if (!Number.isInteger(index)) return;
    groupNames[index] = event.target.value || TC.CONFIG.groupDefaults[index];
    const heading = TC.els.teamEditor.children[index]?.querySelector("h3"); if (heading) heading.textContent = groupNames[index];
    const option = TC.els.manualTeam.options[index]; if (option) option.textContent = groupNames[index];
  });
  TC.els.teamEditor.addEventListener("click", (event) => { const move = event.target.closest("[data-move-student]");
    if (move) {
      const group = Number(move.dataset.moveGroup), index = Number(move.dataset.moveStudent);
      const source = setupGroups[group], target = setupGroups[(group + 1) % groupCount];
      if (target[index]) [source[index], target[index]] = [target[index], source[index]];
      else target.push(source.splice(index, 1)[0]);
      syncSetup(); return;
    }
    const button = event.target.closest("[data-remove-student]"); if (!button) return; setupGroups[Number(button.dataset.removeGroup)].splice(Number(button.dataset.removeStudent), 1); syncSetup(); });
  $("#add-student-button").addEventListener("click", addManualStudent); TC.els.manualName.addEventListener("keydown", (event) => { if (event.key === "Enter") addManualStudent(); });
  $("#open-roster-button").addEventListener("click", openRosterPicker); document.querySelectorAll("[data-close-roster]").forEach((button) => button.addEventListener("click", () => { TC.els.rosterDialog.hidden = true; })); document.querySelectorAll("[data-close-award-breakdown]").forEach((button) => button.addEventListener("click", closeAwardBreakdown));
TC.els.proceed.addEventListener("click", proceedToCurriculum); TC.els.start.addEventListener("click", startGame); $("#back-to-teams-button").addEventListener("click", () => TC.friendMode ? location.assign("../student-zone/index.html") : TC.showScreen("setup")); $("#keep-spin-button").addEventListener("click", keepSpinResult); $("#spin-again-button").addEventListener("click", useSpinAgain); $("#use-joker-button").addEventListener("click", openJokerOverlay); $("#tc-joker-fifty-button").addEventListener("click", useFiftyFifty); $("#tc-joker-double-button").addEventListener("click", useDoublePoints); $("#tc-joker-cancel-button").addEventListener("click", closeJokerOverlay); $("#tc-joker-overlay").addEventListener("click", (event) => { if (event.target.id === "tc-joker-overlay") closeJokerOverlay(); }); $("#next-turn-button").addEventListener("click", handleNextTurn); $("#continue-round-button").addEventListener("click", continueRound); $("#end-round-button").addEventListener("click", finishGame);
  $("#finish-game-button").addEventListener("click", requestEndGame);
  document.addEventListener("click", (event) => { if (!$("#finish-game-button").contains(event.target)) resetEndConfirmation(); }, true);
  $("#reset-questions-button").addEventListener("click", () => {
    if (!state || $("#questions-exhausted-overlay").hidden) return;
    if (!pickQuestion.resetHistory()) { TC.showToast("Question history could not be reset. Check browser storage settings."); return; }
    $("#questions-exhausted-overlay").hidden = true; TC.els.game.inert = false;
    if (exhaustedAtRoundEnd) { TC.continueRound(state); showJokerRenewal(); }
    else { state.phase = "spin"; state.wheelValue = 0; state.question = null; state.answered = false; }
    exhaustedAtRoundEnd = false;
    pendingWheelValue = null;
    prepareTurn();
    (state.phase === "answer" ? TC.els.answers.querySelector("button") : state.phase === "difficulty" ? $("#difficulty-zone button:not(:disabled)") : $("#spin-wheel-button"))?.focus();
  });
  $("#end-exhausted-game-button").addEventListener("click", finishGame);
  document.addEventListener("keydown", (event) => {
    if ($("#questions-exhausted-overlay").hidden) return;
    if (event.key === "Escape") event.preventDefault();
    if (event.key !== "Tab") return;
    event.preventDefault();
    const reset = $("#reset-questions-button"), end = $("#end-exhausted-game-button");
    (document.activeElement === reset ? end : reset).focus();
  });
  $("#scores-button").addEventListener("click", () => {
    if (!state || state.phase !== "spin" || TC.els.wheelZone.hidden || wheel.spinning) return;
    wheel.cancelCharge(); TC.showTeamScores(state);
  });
  const closeScores = () => { TC.closeTeamScores(); $("#scores-button").focus(); };
  document.querySelectorAll("[data-close-team-scores]").forEach((button) => button.addEventListener("click", closeScores));
  document.addEventListener("keydown", (event) => {
    if ($("#team-scores-overlay").hidden) return;
    if (event.key === "Escape") { event.preventDefault(); closeScores(); }
    else if (event.key === "Tab") { event.preventDefault(); $("#team-scores-close").focus(); }
  });
  $("#start-timer-button").addEventListener("click", startAnswerTimer);
  wheel.bindSpin(spinWheel, () => !!state && state.phase === "spin" && !pendingWheelValue);
  document.querySelectorAll("[data-difficulty]").forEach((button) => button.addEventListener("click", () => {
    if (state?.phase !== "difficulty" || button.disabled) return;
    openQuestionForWheelValue(pendingWheelValue, Number(button.dataset.difficulty));
  }));
  $("#lite-mode-button").addEventListener("click", () => setLiteMode(!document.body.classList.contains("lite-mode")));
  $("#text-scale-button").addEventListener("click", () => { const current = Number($("#text-scale-button").dataset.textScale) || 100; setQuestionTextScale(current === 100 ? 150 : 100); });
  $("#fullscreen-button").addEventListener("click", toggleFullscreen);
  $("#setup-fullscreen-button").addEventListener("click", toggleFullscreen);
  $("#selection-fullscreen-button").addEventListener("click", toggleFullscreen);
  $("#winner-transfer-stars").addEventListener("click", transferPoints); $("#winner-play-again").addEventListener("click", () => location.reload()); $("#winner-exit").addEventListener("click", () => TC.friendMode ? location.assign("../student-zone/index.html") : exitFullscreen());
  const templateErrors = TC.validateQuestionTemplates([...lgsQuestions, ...quizQuestions]); if (templateErrors.length) console.error("Question template errors:", templateErrors);
  armAutoFullscreen(TC.els.setup);
  setLiteMode(storedLiteMode());
  $("#alternate-wheel-switch").addEventListener("click", () => setAlternateWheel(!wheel.alternate));
  setAlternateWheel(storedAlternateWheel());
  $("#alternative-points-wheel-switch").addEventListener("click", () => {
    setAlternativePointsWheel(!alternativePointsEnabled);
    if (alternativePointsEnabled) setWheelEnabled(true);
  });
  setAlternativePointsWheel(storedAlternativePointsWheel());
  $("#alternate-music-switch").addEventListener("click", () => setAlternateMusic($("#alternate-music-switch").dataset.enabled !== "true"));
  setAlternateMusic(storedAlternateMusic());
  $("#wheel-enabled-switch").addEventListener("click", () => setWheelEnabled(!wheelEnabled));
  setWheelEnabled(storedWheelEnabled());
  setQuestionTextScale(100);
  syncSetup();
  $("#question-mode-switch").addEventListener("click", () => setQuestionMode(questionMode === "lgs" ? "quiz" : "lgs"));
  setQuestionMode("quiz");
  if (TC.friendMode) initializeFriendGame();
})();
