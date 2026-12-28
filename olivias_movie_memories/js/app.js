(() => {
const { GAME_CONFIG, createRandomItemPicker, getPlayableItems, distributeBalanced, getLockedClassroom, getPresentStudents, getRosterPointAwards, transferRosterPoints, activePlayer, advanceTurn, answerQuestion, applyListeningStreak, canUseJoker, chooseNoSubtitles, consumeJoker, continueRound, createGameState, getEvidenceLine, hasCompleteEvidence, recordVideoPlay, revealSubtitles, setDifficulty, startQuestion, activateAnswerEvidenceHighlight, activateTranscriptEvidenceHighlight, animateScoreAward, celebrateActivePortrait, concealVideo, els, hideEvidenceView, loadQuestion, playEchoSegment, playEvidenceSegment, renderFinal, renderGame, renderJokers, renderRoundScores, renderSetup, resetQuestionView, restoreQuestionOverlays, setDifficultySelection, setTimer, showAnswers, showDecision, showEvidenceView, showFeedback: renderFeedback, showScreen, showTranscript, showVideoPlayback, suspendQuestionOverlays, updateWatchCounter, playAnswerSound, showLeaderboard, duckBackgroundMusic, nextBackgroundTrack, previousBackgroundTrack, restoreBackgroundMusic, startBackgroundMusic, toggleBackgroundMusic } = window.LeagueListening;

const $ = (selector) => document.querySelector(selector);
const studentMode = Boolean(window.__oliviasMovieMemoriesStudentMode);
const friendMode = Boolean(window.__oliviasMovieMemoriesFriendMode);
const randomEvents = window.LeagueListening.createRandomEventController(els, friendMode ? { ...GAME_CONFIG.randomEvents, enabled: false } : GAME_CONFIG.randomEvents);
window.LeagueListening.randomEvents = randomEvents;
const publishedVideoCount = (window.LEAGUE_OF_LISTENING_ITEMS || []).filter((item) => item?.status === "published").length;
$("#published-video-count").textContent = publishedVideoCount;
let groupCount = studentMode ? 1 : 2;
let groupNames = studentMode ? ["STUDENT", "TEAM 2", "TEAM 3"] : ["TEAM 1", "TEAM 2", "TEAM 3"];
let setupGroups = [[], [], []];
let classroomId = "";
let state = null;
let wordWarmup = null, wordWarmupQuestion = null;
let omniSelector = null;
let quickPlayEntry = false, quickPlaySettings = null;
const characterRandomSelector = window.LeagueListening.createCharacterRandomSelector(els);
let evidencePlayed = false;
let evidenceAdvancePending = false;
let evidenceSkipRequested = false;
let answerRevealTimer = 0;
const teacherHistoryStorageKey = friendMode ? "oliviasMovieMemoriesFriendHistoryV1" : "oliviasMovieMemoriesTeacherHistoryV1";
const liteModeStorageKey = "oliviasMovieMemoriesLiteModeV1";
const finalAudio = new Audio("assets/sounds/final.mp3");
const characterChoices = ["ava", "benjamin", "chloe", "daniel", "david", "ella", "emma", "ethan", "hannah", "jack", "lucas", "mia", "noah", "olivia", "victoria", "zoe"];

const teacherSettingsEnabled = !studentMode && !window.__oliviasMovieMemoriesFriendMode;
const chaosProgress = teacherSettingsEnabled ? window.LeagueListening.createOmniChaosProgress() : null;
const teacherPreferenceKeys = { chaos: "oliviasMovieMemoriesChaosEnabledV1", evidence: "oliviasMovieMemoriesEvidenceReplayV1", fixedPoints: "oliviasMovieMemoriesFixedPointsV1", fixedMole: "oliviasMovieMemoriesFixedMoleV1", characterSelection: "oliviasMovieMemoriesCharacterSelectionV1", alternateMusic: "oliviasMovieMemoriesAlternateMusicV1", adminOverride: "oliviasMovieMemoriesAdminOverrideV1", dynamicDifficulty: "oliviasMovieMemoriesDynamicDifficultyV1" };
let speedTurnState = null, speedTurnKey = "";
function applyStudentVideoSpeed(force = false) {
  if (!state || !teacherSettingsEnabled) return;
  const key = [state.round, state.turnsInRound, state.groupIndex, state.studentIndexes[state.groupIndex]].join(":");
  if (!force && speedTurnState === state && speedTurnKey === key) return;
  speedTurnState = state; speedTurnKey = key;
  if (!$("#dynamic-difficulty-enabled").checked) return;
  const student = activePlayer(state).student;
  window.LeagueListening.setVideoPlaybackSpeed(window.LeagueListening.getStudentVideoSpeed(classroomId, student.id));
}
function installSettingHelp() {
  const descriptions = {
    "chaos-enabled": "Enable random events and progressive mini-game variations.",
    "evidence-enabled": "Offer a video replay with highlighted dialogue after answering.",
    "fixed-mole-enabled": "Use the original one-pick Mole game instead of the 10-second points game.",
    "fixed-points-enabled": "Keep question points fixed instead of enabling changing points.",
    "lite-enabled": "Reduce visual effects for smoother performance on slower devices.",
    "alternate-music-enabled": "Use vocals between questions and karaoke during questions.",
    "admin-override-enabled": "Skip mini-games and choose a game type or a specific video.",
    "character-selection-enabled": "Let players choose a character before selecting their video.",
    "settings-video-playback-speed": "Choose 85%, 93% or 100% video speed. Starts at 100% on page reload.",
    "dynamic-difficulty-enabled": "Set video speed by class rank: top 20% at 100%, middle 50% at 93%, bottom 30% at 85%. Teachers can override the current turn."
  };
  Object.entries(descriptions).forEach(([id, description]) => {
    const label = $("#" + id)?.closest("label"), title = label?.querySelector("span");
    if (!title || label.querySelector(".setting-help")) return;
    const help = document.createElement("span"); help.className = "setting-help"; help.textContent = "❓";
    help.tabIndex = 0; help.setAttribute("role", "img"); help.setAttribute("aria-label", description);
    const tooltip = document.createElement("span"); tooltip.className = "setting-tooltip"; tooltip.textContent = description;
    tooltip.id = "setting-help-" + id; tooltip.setAttribute("role", "tooltip"); help.setAttribute("aria-describedby", tooltip.id);
    help.append(tooltip);
    const positionTooltip = () => {
      const rect = help.getBoundingClientRect();
      tooltip.style.left = Math.max(8, Math.min(innerWidth - tooltip.offsetWidth - 8, rect.left)) + "px";
      tooltip.style.top = (rect.bottom + 6 + tooltip.offsetHeight > innerHeight ? Math.max(8, rect.top - tooltip.offsetHeight - 6) : rect.bottom + 6) + "px";
    };
    help.addEventListener("mouseenter", positionTooltip); help.addEventListener("focus", positionTooltip);
    title.insertBefore(help, title.querySelector("small"));
  });
}
function prepareTeacherSettings() {
  els.game.classList.toggle("stable-player-layout", teacherSettingsEnabled);
  $("#teacher-playback-settings").hidden = !teacherSettingsEnabled;
  $("#open-game-settings").hidden = !teacherSettingsEnabled;
  if (!teacherSettingsEnabled) return;
  installSettingHelp();
  for (const [name, selector] of [["chaos", "#chaos-enabled"], ["evidence", "#evidence-enabled"], ["fixedPoints", "#fixed-points-enabled"], ["fixedMole", "#fixed-mole-enabled"], ["characterSelection", "#character-selection-enabled"], ["alternateMusic", "#alternate-music-enabled"], ["adminOverride", "#admin-override-enabled"], ["dynamicDifficulty", "#dynamic-difficulty-enabled"]]) {
    const input = $(selector);
    try {
      const saved = localStorage.getItem(teacherPreferenceKeys[name]);
      input.checked = name === "fixedPoints" ? (saved === null ? localStorage.getItem("oliviasMovieMemoriesDynamicPointsV1") !== "1" : saved === "1") : (name === "fixedMole" || name === "adminOverride") ? saved === "1" : saved !== "0";
    } catch (_) {}
    const update = () => { input.closest("label").querySelector(".toggle-state").textContent = input.checked ? "ON" : "OFF"; if (name === "alternateMusic") window.LeagueListening.setAlternateBackgroundMusic?.(input.checked); if (name === "dynamicDifficulty") applyStudentVideoSpeed(true); };
    update();
    input.addEventListener("change", () => {
      update();
      try { localStorage.setItem(teacherPreferenceKeys[name], input.checked ? "1" : "0"); } catch (_) {}
    });
  }
}
const settingsDialog = $("#game-settings-dialog");
$("#open-game-settings").addEventListener("click", () => { if (!settingsDialog.open) settingsDialog.showModal(); });
$("#close-game-settings").addEventListener("click", () => settingsDialog.close());
settingsDialog.addEventListener("click", event => {
  if (event.target !== settingsDialog) return;
  const rect = settingsDialog.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) settingsDialog.close();
});
function configureTeacherGame() {
  window.LeagueListening.setAlternateBackgroundMusic(friendMode || (teacherSettingsEnabled && $("#alternate-music-enabled").checked));
  state.evidenceReplayEnabled = !teacherSettingsEnabled || $("#evidence-enabled").checked;
  state.chaosEnabled = teacherSettingsEnabled && $("#chaos-enabled").checked;
  state.fixedPointsEnabled = (teacherSettingsEnabled || friendMode) && $("#fixed-points-enabled").checked;
  state.fixedMoleEnabled = teacherSettingsEnabled && $("#fixed-mole-enabled").checked;
  if (teacherSettingsEnabled && !state.chaosEnabled) { chaosProgress.reset(); window.LeagueListening.resetMiniGameProgress?.(); }
}
function completeVideo() {
  state.itemPicker.complete?.(state.question.id);
  recordRandomEventCompletion();
  if (teacherSettingsEnabled && state.gameMode === "omni" && state.chaosEnabled && !state.chaosTurnCounted) {
    state.chaosTurnCounted = true;
    chaosProgress.complete();
  }
}
function recordRandomEventCompletion() {
  if (!teacherSettingsEnabled || state.randomEventTurnCounted) return;
  state.randomEventTurnCounted = true;
  randomEvents.recordVideoCompletion();
}
function evidenceReplayAllowed() { return !teacherSettingsEnabled || state?.evidenceReplayEnabled !== false; }
function showFeedback(item, result, timedOut = false) {
  window.LeagueListening.setBackgroundMusicQuestion(false);
  renderFeedback(item, result, timedOut);
  els.next.hidden = false;
  els.next.disabled = false;
  els.next.textContent = "CONTINUE →";
  if (evidenceReplayAllowed()) return;
  window.LeagueListening.revealCorrectOption(item);
  evidencePlayed = true;
  els.evidenceReplay.hidden = true;
}

function selectedVideoGrades() { return [...document.querySelectorAll("[data-video-grade]:checked")].map((box) => Number(box.value)); }
function activeSetupGroups() { return setupGroups.slice(0, groupCount); }

function openTeamRosterPicker(groupIndex, originButton) {
  if (!teacherSettingsEnabled || groupIndex < 0 || groupIndex >= groupCount) return;
  const room = getLockedClassroom();
  if (!room) { els.rosterStatus.textContent = "Lock a classroom from the Teacher HUD roster first."; return; }
  if (classroomId && classroomId !== room.id && activeSetupGroups().some(team => team.length)) {
    els.rosterStatus.textContent = "Remove the selected players before changing classrooms.";
    return;
  }
  const nameKey = student => String(typeof student === "string" ? student : student?.name || "").trim().replace(/\s+/g, " ").toLocaleLowerCase("tr-TR");
  const excludeStudent = student => activeSetupGroups().flat().some(selected =>
    (typeof selected === "object" && selected.id && selected.id === student.id) || nameKey(selected) === nameKey(student));
  window.TeacherControl?.openStudentRosterPicker?.({
    originButton,
    excludeStudent,
    onSelect: (student, selectedClassroomId) => {
      if (groupIndex >= groupCount || excludeStudent(student)) return;
      const teacher = window.TeacherControl;
      setupGroups[groupIndex].push({
        id: student.id, name: student.name.trim(),
        avatarPath: teacher.getStudentAvatarPath?.(student) || "",
        level: teacher.getStudentLevel?.(student) || 1,
        hudScore: (Number(student.points) || 0) + Math.max(0, Math.floor(Number(student.stars) || 0)) * 10
      });
      classroomId = selectedClassroomId;
      window.ClassQuickPlay?.clear?.();
      els.rosterStatus.textContent = "";
      syncSetup();
    }
  });
}

function reviewSelectedRoster() {
  if (!teacherSettingsEnabled) return true;
  const selected = activeSetupGroups().flat().filter(student => typeof student === "object" && student.id);
  if (selected.length) {
    const room = getLockedClassroom();
    if (!room || room.id !== classroomId) {
      els.rosterStatus.textContent = "Restore the selected Teacher HUD classroom before starting.";
      return false;
    }
    const eligibleIds = new Set(getPresentStudents(room).map(student => student.id));
    const assigned = new Set();
    let changed = false;
    setupGroups = setupGroups.map((team, gi) => gi >= groupCount ? team : team.filter(student => {
      if (typeof student === "string" || !student.id) return true;
      if (!eligibleIds.has(student.id) || assigned.has(student.id)) { changed = true; return false; }
      assigned.add(student.id);
      return true;
    }));
    if (changed) {
      syncSetup();
      els.rosterStatus.textContent = "Roster or attendance changed. Please check the teams.";
      return false;
    }
  }
  if (activeSetupGroups().some(team => !team.length)) {
    els.rosterStatus.textContent = "Choose at least one player for each team.";
    return false;
  }
  return true;
}
function isDirectAnswerMode() { if (studentMode) return Boolean(state?.question?.omniQuestionType && state.question.omniQuestionType !== "translation"); return !studentMode && (state?.gameMode === "correct-option" || state?.gameMode === "correct-order" || (state?.gameMode === "omni" && state.omniType !== "translation")); }
function syncSetup() { renderSetup(activeSetupGroups(), groupNames.slice(0, groupCount)); els.start.disabled = activeSetupGroups().some((group) => !group.length) || (!studentMode && !selectedVideoGrades().length); }
window.TeamNamePicker.attachInputs(els.groupNameFields, (index, name) => { groupNames[index] = name; syncSetup(); });
const quickPlayClass = { anchor: $("#open-roster-button"), teamCount: () => groupCount, apply(teams) { setupGroups = teams.concat([[]]).slice(0, 3); classroomId = ""; els.rosterStatus.textContent = "QUICK PLAY CLASS - temporary students, no HUD transfer."; syncSetup(); } };
window.ClassQuickPlay.register(quickPlayClass);
function playableItemsOrWarn() {
  const grades = selectedVideoGrades();
  if (!studentMode && !grades.length) { alert("Choose at least one grade."); return false; }
  const items = getPlayableItems(window.LEAGUE_OF_LISTENING_ITEMS).filter((item) => studentMode || (Array.isArray(item.grades) && item.grades.some((grade) => grades.includes(Number(grade)))));
  if (items.some((item) => studentMode || (els.gameMode.value === "correct-order" ? Number.isFinite(window.LeagueListening.correctOrderPreference(item)) : els.gameMode.value !== "correct-option" || window.LeagueListening.getCorrectOptionQuestions(item).length))) return true;
  alert(studentMode ? "There are no playable listening items yet. Complete the transcript, options and correct answer in scripts.js." : "No playable videos match the selected grades and game mode.");
  return false;
}
function syncOmniSettings() {
  if (studentMode) return;
  if (friendMode) { els.gameMode.querySelectorAll('option:not([value="omni"])').forEach(option => option.remove()); els.gameMode.value = "omni"; }
  const omni = els.gameMode.value === "omni";
  $(".settings-card > .muted").textContent = omni ? "Hear and Click, True/False, correct option and correct order modes mixed." : els.gameMode.value === "correct-option" ? "Watch video and choose the correct option." : els.gameMode.value === "correct-order" ? "Watch video and arrange the dialogue lines in the correct order." : "Watch video and choose the correct translation option.";
}
function requestGameFullscreen() { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {}); }
els.setup.addEventListener("click", (event) => {
  if (teacherSettingsEnabled && event.isTrusted && !els.setup.hidden && event.target.closest("button:not(:disabled)")) requestGameFullscreen();
}, true);
function setLiteMode(enabled, persist = true) { document.body.classList.toggle("lite-mode", enabled); $("#lite-mode-button").textContent = enabled ? "LITE ✓" : "LITE"; $("#lite-mode-button").setAttribute("aria-pressed", String(enabled)); $("#lite-enabled").checked = enabled; $("#lite-enabled").closest("label").querySelector(".toggle-state").textContent = enabled ? "ON" : "OFF"; if (persist) localStorage.setItem(liteModeStorageKey, enabled ? "1" : "0"); }

function setEntryCheckbox(input, checked) {
  input.checked = checked;
  const label = input.closest("label")?.querySelector(".toggle-state");
  if (label) label.textContent = checked ? "ON" : "OFF";
}
function beginQuickPlay() {
  if (!teacherSettingsEnabled || els.entry.hidden) return;
  quickPlaySettings ||= {
    mode: els.gameMode.value, miniGame: $("#mini-game-select")?.value,
    lite: document.body.classList.contains("lite-mode"),
    inputs: [...document.querySelectorAll("[data-video-grade], #teacher-playback-settings input")].map(input => [input, input.checked])
  };
  quickPlayEntry = true; omniSelector?.cancel(); omniSelector = null;
  groupCount = 2; groupNames = ["TEAM A", "TEAM B", "TEAM 3"];
  document.querySelectorAll("[data-group-count]").forEach(button => button.classList.toggle("is-selected", button.dataset.groupCount === "2"));
  window.ClassQuickPlay.start(16, quickPlayClass);
  document.querySelectorAll("[data-video-grade]").forEach(input => { input.checked = true; });
  for (const [selector, checked] of [["#chaos-enabled", true], ["#evidence-enabled", true], ["#fixed-mole-enabled", false], ["#character-selection-enabled", true], ["#alternate-music-enabled", true]]) setEntryCheckbox($(selector), checked);
  setLiteMode(false, false);
  els.gameMode.value = "omni"; els.gameMode.dispatchEvent(new Event("change"));
  if ($("#mini-game-select")) $("#mini-game-select").value = "random";
  syncSetup(); beginGame();
}
function enterCustomTeams() {
  if (!teacherSettingsEnabled || els.entry.hidden) return;
  quickPlayEntry = false; omniSelector?.cancel(); omniSelector = null;
  if (quickPlaySettings) {
    quickPlaySettings.inputs.forEach(([input, checked]) => setEntryCheckbox(input, checked));
    els.gameMode.value = quickPlaySettings.mode; els.gameMode.dispatchEvent(new Event("change"));
    if ($("#mini-game-select") && quickPlaySettings.miniGame) $("#mini-game-select").value = quickPlaySettings.miniGame;
    setLiteMode(quickPlaySettings.lite, false); quickPlaySettings = null;
  }
  showScreen("setup"); requestGameFullscreen();
}

function prepareStudentMode() {
  if (!studentMode) return;
  let profile = {};
  try { profile = JSON.parse(localStorage.getItem("fpStudentProfile") || "{}"); } catch (_) {}
  const avatarName = String(profile.avatar || "").trim();
  const avatarPath = avatarName ? `../word_overlord/avatars/AV_Anime_${avatarName}_head.webp` : "";
  const studentName = String(profile.name || "STUDENT").trim() || "STUDENT";
  groupNames[0] = studentName.toUpperCase();
  setupGroups[0] = [{ name: studentName, avatarPath }];
  document.querySelectorAll("[data-group-count]").forEach((button) => { button.hidden = true; });
  const groupCard = document.querySelector(".setup-card:first-child");
  if (groupCard) groupCard.hidden = true;
  const rosterCard = document.querySelector(".setup-card:nth-child(2)");
  if (rosterCard) rosterCard.hidden = true;
  $("#reset-video-history-button").hidden = true;
  $("#scores-button").hidden = true;
  $("#lite-mode-button").hidden = true;
  const settingsCard = document.querySelector(".settings-card");
  if (settingsCard) {
    settingsCard.querySelector(".eyebrow").textContent = "OLIVIA'S MOVIE MEMORIES";
    settingsCard.querySelector("h2").textContent = "Start watching";
    settingsCard.querySelector(".muted").textContent = "Watch a memory, listen closely, then choose your answer.";
    settingsCard.querySelector('[for="game-mode"]').hidden = true;
    els.gameMode.hidden = true;
    $("#grade-selection").hidden = true;
    settingsCard.querySelector(".rules-list").hidden = false;
  }
}

function openRosterPicker() { const room = getLockedClassroom(); if (!room) { els.rosterStatus.textContent = "Lock a classroom from the Teacher HUD roster first."; return; } const present = getPresentStudents(room).length; if (!present) { els.rosterStatus.textContent = `${room.name || "CLASS"} has no present students today.`; return; } setupGroups = distributeBalanced(room, groupCount).concat([[]]).slice(0, 3); classroomId = room.id; window.ClassQuickPlay.clear(); els.rosterStatus.textContent = ""; syncSetup(); }

function prepareFriendMode() {
  if (!friendMode) return;
  document.body.classList.add("omm-friend-mode");
  $("#video-playback-speed")?.closest("label")?.remove();
  let profile = {}, session = {};
  try {
    profile = JSON.parse(localStorage.getItem("fpStudentProfile") || "{}") || {};
    session = JSON.parse(sessionStorage.getItem("szLeagueListeningFriendV1") || "{}") || {};
  } catch (_) {}
  const playerName = String(profile.name || "").replace(/[<>&"]/g, "").trim().slice(0, 20);
  const friendName = String(session.friendName || "").trim();
  const avatars = ["Blaze", "Frost", "Grace", "Louis", "Mara", "Nova", "Orion", "Pixie", "Rex", "Terra"];
  if (!playerName || !avatars.includes(profile.avatar) || !/^[\p{L}\p{N} ._'’-]{1,20}$/u.test(friendName)
    || playerName.toLocaleLowerCase() === friendName.toLocaleLowerCase()) {
    location.replace("../student-zone/index.html"); return;
  }
  groupCount = 2;
  groupNames = [playerName, friendName];
  setupGroups = [[{ name: playerName, avatarPath: `../word_overlord/avatars/AV_Anime_${profile.avatar}_head.webp`, level: profile.level }], [{ name: friendName }], []];
  $("#setup-title").insertAdjacentHTML("beforebegin", '<p class="eyebrow">AdilHoca - Student Multiplayer</p>');
  document.querySelectorAll(".setup-card").forEach((card) => { if (!card.classList.contains("settings-card")) card.hidden = true; });
  $(".settings-card > .eyebrow").textContent = `${playerName} vs ${friendName}`;
  $(".rules-list").hidden = false;
  $(".rules-list").replaceChildren();
  const rules = document.createElement("span");
  rules.textContent = "Match scores only, no HUD points. One joker per player, renewed every five rounds.";
  $(".rules-list").append(rules);
  els.overrideReplay.hidden = true;
  $("#transfer-points-button").hidden = true;
  $("#new-game-button").textContent = "BACK TO STUDENT ZONE";
  $(".history-reset-dialog .eyebrow").textContent = "Student Multiplayer";
  const back = document.createElement("a");
  back.className = "secondary-button"; back.href = "../student-zone/index.html"; back.textContent = "BACK TO STUDENT ZONE";
  $(".settings-card").append(back);
}

function isCharacterBasedMode() { return Boolean(state?.itemPicker.canSelectCharacter?.()); }
function beginGame() { if (!reviewSelectedRoster()) return; if (studentMode && !window.OliviaMemoryJourney?.begin?.()) return; if (!playableItemsOrWarn()) return; requestGameFullscreen(); const correctOptionMode = !studentMode && els.gameMode.value === "correct-option"; const picker = createRandomItemPicker(window.LEAGUE_OF_LISTENING_ITEMS, { correctOption: correctOptionMode, correctOrder: !studentMode && els.gameMode.value === "correct-order", omni: studentMode || els.gameMode.value === "omni", grades: studentMode ? undefined : selectedVideoGrades(), characterSelection: teacherSettingsEnabled ? $("#character-selection-enabled").checked : true }); state = createGameState({ groups: activeSetupGroups(), groupNames: groupNames.slice(0, groupCount), itemPicker: picker, roundLimit: Infinity }); state.gameMode = studentMode ? "omni" : els.gameMode.value; configureTeacherGame(); randomEvents.resetGame(); showScreen("game"); showAnnouncement(); startBackgroundMusic(); }
function showCharacterSelection(statusMessage = "") { if (studentMode || friendMode) renderGame(state, activePlayer(state)); $("#video-rating").hidden = true; const availableCharacters = state.itemPicker.availableCharacterIds?.(state.gameMode === "omni" ? state.omniType : undefined) || new Set(); const player = activePlayer(state).student; els.characterMessage.textContent = statusMessage || `${player.name}, choose a character for this video.`; els.characterGrid.innerHTML = characterChoices.map((id) => `<button class="character-choice" type="button" data-character-id="${id}" ${availableCharacters.has(id) ? "" : 'disabled title="No unused videos remaining"'}><span class="character-avatar-ring"><img src="../func_presenter/images/avatars/v3/${id}.webp" alt="${id}">${window.LeagueListening.renderCharacterPopularityStars(id)}</span><strong>${id.toUpperCase()}</strong></button>`).join(""); els.characterDialog.hidden = false; }
function showMiniGameReady(onReady) {
  const ready = $("#mini-game-ready-button"), waitingState = state;
  clearInterval(state.timerId); state.timerId = null;
  clearTimeout(answerRevealTimer);
  stopSegmentMonitor(); els.video.pause();
  state.phase = "announce"; state.question = null;
  els.videoWrap.append(els.difficultySelector);
  els.videoWrap.querySelector(".video-character-intro")?.remove();
  els.dialogueCharacters.closest(".turn-panel")?.classList.remove("character-intro-active");
  els.videoWrap.querySelector(".video-timeline")?.setAttribute("hidden", "");
  els.video.hidden = true; els.fallback.hidden = true; els.difficultySelector.hidden = true;
  els.videoWrap.classList.add("is-black-stage");
  $("#video-rating").hidden = true; $("#video-grade").hidden = true;
  showScreen("game"); renderGame(state, activePlayer(state));
  els.instruction.textContent = "Get ready.";
  els.watchCounter.textContent = "NEXT PLAYER";
  els.videoStatus.textContent = "Press READY to choose your challenge.";
  ready.disabled = false; ready.hidden = false;
  ready.onclick = () => {
    if (ready.hidden || ready.disabled || state !== waitingState || els.game.hidden) return;
    ready.disabled = true; ready.hidden = true;
    requestGameFullscreen();
    onReady();
  };
}
function showAnnouncement(statusMessage = "", eventReady = false) {
  applyStudentVideoSpeed();
  window.LeagueListening.setBackgroundMusicQuestion(false);
  $("#mini-game-ready-button").hidden = true;
  if (studentMode) {
    state.omniType = state.itemPicker.prepareQuestionType();
    if (state.omniType && isCharacterBasedMode()) return showCharacterSelection(statusMessage);
    return loadCurrentQuestion(startQuestion(state), statusMessage);
  }
  if (!studentMode && state.gameMode === "omni" && !state.omniType) {
    resetQuestionView();
    const selectType = () => {
      const points = teacherSettingsEnabled || friendMode ? window.LeagueListening.shuffleMiniGameItems([50, 75, 75, 100]) : [];
      state.mixedTypePoints = teacherSettingsEnabled || friendMode ? Object.fromEntries(["hear-click", "word", "true-false", "correct-order"].map((type, index) => [type, points[index]])) : null;
      if (!omniSelector) omniSelector = window.LeagueListening.createChallengeSelector(quickPlayEntry ? "random" : null);
      return omniSelector.show(state.itemPicker.availableQuestionTypes(), (type, specificItem = null) => {
        if (!type) { els.videoStatus.textContent = "No playable videos are available."; return; }
        state.omniType = type;
        state.adminVideoOverride = specificItem;
        showAnnouncement();
      }, (state.omniPlayedTypes ||= state.groups.map(() => new Set()))[state.groupIndex], state.chaosEnabled ? chaosProgress.getStage() : 0, state.chaosEnabled, state.mixedTypePoints, state.fixedPointsEnabled, state.fixedMoleEnabled, teacherSettingsEnabled && $("#admin-override-enabled").checked);
    };
    if (friendMode || (teacherSettingsEnabled && !$("#admin-override-enabled").checked)) return showMiniGameReady(selectType);
    return selectType();
  }
  if (!studentMode && !eventReady && !statusMessage) return randomEvents.startTurn(state.gameMode === "omni" ? "omni-" + state.omniType : state.gameMode, () => showAnnouncement(statusMessage, true));
  if (state.gameMode === "omni") {
    if (state.adminVideoOverride) {
      const item = state.adminVideoOverride; state.adminVideoOverride = null;
      els.characterDialog.hidden = true;
      return loadCurrentQuestion(startQuestion(state, item), statusMessage);
    }
    if (isCharacterBasedMode()) return showCharacterSelection(statusMessage);
    const item = state.itemPicker.pickForQuestionType(state.omniType);
    if (!item) { state.omniType = null; randomEvents.resetTurn(); return showAnnouncement(); }
    return loadCurrentQuestion(startQuestion(state, item), statusMessage);
  }
  if (isCharacterBasedMode()) return showCharacterSelection(statusMessage);
  loadCurrentQuestion(startQuestion(state), statusMessage);
}
function loadCurrentQuestion(item, statusMessage = "") { cancelPendingVideoStart(); if (!studentMode && state.gameMode === "omni" && item) item = startQuestion(state, window.LeagueListening.createOmniQuestion(item, state.omniType)); if (!studentMode && state.gameMode === "correct-option" && item) item = startQuestion(state, window.LeagueListening.createCorrectOptionQuestion(item)); if (!studentMode && state.gameMode === "correct-order" && item) item = startQuestion(state, window.LeagueListening.createCorrectOrderQuestion(item)); clearTimeout(answerRevealTimer); answerRevealTimer = 0; evidencePlayed = false; evidenceAdvancePending = false; evidenceSkipRequested = false; if (!item) { els.videoStatus.textContent = "No playable videos are available."; $("#video-rating").hidden = true; els.fallback.hidden = false; els.fallback.querySelector("strong").textContent = "No playable videos are available."; els.playVideo.hidden = true; return; } state.chaosTurnCounted = false; state.randomEventTurnCounted = false; if (!studentMode) { item = { ...item, randomEventId: randomEvents.getEventId() }; state.question = item; } $("#video-grade").hidden = studentMode; if (!studentMode) $("#video-grade").textContent = `GRADE: ${(Array.isArray(item.grades) ? item.grades : []).join(", ") || "—"}`; renderGame(state, activePlayer(state)); els.instruction.textContent = "Listen carefully."; loadQuestion(item); if (studentMode) { setDifficulty(state, "medium"); setDifficultySelection("medium"); els.playVideo.hidden = false; els.playVideo.disabled = false; els.videoStatus.textContent = "Start the first listen."; } updateWatchCounter(0); if (statusMessage) els.videoStatus.textContent = statusMessage; }
function replaceMissingVideo() { const failedId = state?.question?.id; if (!failedId || state.phase !== "video") return; state.itemPicker.remove?.(failedId); showAnnouncement("Video unavailable. Choose another character."); }
function retryVideoFromR2() { const remoteSrc = els.video.dataset.remoteFallbackSrc; if (location.protocol !== "file:" || !remoteSrc || els.video.dataset.remoteFallbackUsed) return false; els.video.dataset.remoteFallbackUsed = "true"; els.video.src = remoteSrc; els.video.load(); els.videoStatus.textContent = "Local video unavailable. Loading from R2…"; return true; }
function closeVideoHistoryResetDialog() { $("#reset-video-history-dialog").hidden = true; }
function resetVideoHistory() { localStorage.removeItem(teacherHistoryStorageKey); window.LeagueListening.resetCharacterPopularity(); location.reload(); }
let segmentFinished = false;
let segmentFrameId = 0;
let pendingVideoStart = null;
function cancelPendingVideoStart() { wordWarmup?.cancel(); pendingVideoStart?.(); }
function beginFirstListen() {
  if (wordWarmup?.active) return;
  window.LeagueListening.setBackgroundMusicQuestion(true);
  const currentState = state, currentQuestion = state.question;
  const resume = () => {
    if (state !== currentState || state.question !== currentQuestion || els.game.hidden) return;
    state.phase = "video"; renderJokers(state); playVideo();
  };
  if ((!teacherSettingsEnabled && !studentMode && !friendMode) || state.gameMode !== "omni" || wordWarmupQuestion === currentQuestion) return resume();
  const student = activePlayer(state).student, roomId = classroomId;
  wordWarmup ||= window.LeagueListening.createWordWarmup(els);
  if (wordWarmup.show(currentQuestion, resume, rect => {
    if (state !== currentState || state.question !== currentQuestion || els.game.hidden) return false;
    if (friendMode) {
      const { group, student } = activePlayer(currentState);
      group.score += 25; student.score += 25;
      animateScoreAward({ getBoundingClientRect: () => rect }, currentState.groupIndex, 25, group.score);
      playAnswerSound(true);
      return 25;
    }
    if (studentMode) {
      if (!window.StudentGame?.awardListeningBonus) return false;
      window.StudentGame.awardListeningBonus(1);
      window.OliviaMemoryJourney?.recordWordBonus?.();
      playAnswerSound(true);
      return true;
    }
    return Boolean(student.id && roomId) && window.TeacherControl?.awardQuickPoint?.(student.id, roomId, rect) === true;
  })) {
    wordWarmupQuestion = currentQuestion; state.phase = "wordWarmup"; renderJokers(state);
  } else resume();
}
function waitForVideoReady(startAt) {
  cancelPendingVideoStart();
  return new Promise((resolve, reject) => {
    const video = els.video;
    let positionSet = false, timeoutId = 0, settled = false;
    const events = ["loadedmetadata", "loadeddata", "canplay", "seeked"];
    const finish = (error) => {
      if (settled) return;
      settled = true;
      events.forEach((name) => video.removeEventListener(name, check));
      video.removeEventListener("error", failed);
      clearTimeout(timeoutId);
      if (pendingVideoStart === abort) pendingVideoStart = null;
      if (error) reject(error); else resolve();
    };
    const abort = () => finish(new DOMException("Video start cancelled.", "AbortError"));
    const failed = () => finish(new Error("Video data could not be loaded."));
    const check = () => {
      if (video.error) return failed();
      if (video.readyState < HTMLMediaElement.HAVE_METADATA) return;
      if (!positionSet) {
        positionSet = true;
        if (Math.abs(video.currentTime - startAt) > .01) {
          try { video.currentTime = startAt; } catch (error) { finish(error); }
          return;
        }
      }
      if (!video.seeking && video.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) finish();
    };
    pendingVideoStart = abort;
    events.forEach((name) => video.addEventListener(name, check));
    video.addEventListener("error", failed);
    timeoutId = setTimeout(() => finish(new Error("Video loading timed out.")), 15000);
    video.preload = "auto";
    check();
  });
}
function parseVideoTime(value) { if (typeof value === "number" && Number.isFinite(value)) return value; const match = String(value ?? "").trim().match(/^(\d+):(\d{2}(?:\.\d{1,3})?)$/); return match ? Number(match[1]) * 60 + Number(match[2]) : null; }
function stopSegmentMonitor() { if (segmentFrameId) cancelAnimationFrame(segmentFrameId); segmentFrameId = 0; }
function getField(object, name) { return Object.entries(object || {}).find(([key]) => key.toLowerCase() === name.toLowerCase())?.[1]; }
function monitorVideoSegment() { stopSegmentMonitor(); const endAt = parseVideoTime(getField(state?.question, "videoEnd")); if (endAt == null) return; const checkEnd = () => { if (els.video.currentTime >= endAt) return finishVideoSegment(); segmentFrameId = requestAnimationFrame(checkEnd); }; segmentFrameId = requestAnimationFrame(checkEnd); }
function finishVideoSegment() { if (segmentFinished || state?.phase !== "video") return; segmentFinished = true; stopSegmentMonitor(); els.video.pause(); restoreBackgroundMusic(); concealVideo(); updateWatchCounter(state.videoPlays); els.answerNow.hidden = true; els.answerNow.disabled = true; els.overrideReplay.disabled = false; if (isDirectAnswerMode()) beginAnswerPhase(false); else showDecision(state.question, window.LeagueListening.getMixedQuestionPoints(state), state); renderJokers(state); }
function playVideo(isOverride = false) { if (wordWarmup?.active) return; if (state?.subtitlesShown && window.LeagueListening.isSingleHelpTranslation(state)) return; if (!isOverride && randomEvents.getEventId() === "one-shot" && state?.videoPlays >= 1) return; if (friendMode && isOverride) return; if (!studentMode && pendingVideoStart) return; if (!state || !state.difficulty || (!isOverride && !recordVideoPlay(state))) return; if (isDirectAnswerMode() && state.phase === "answer") { clearInterval(state.timerId); state.timerId = null; state.phase = "video"; els.answerOverlay.hidden = true; els.timer.hidden = true; } segmentFinished = false; els.decisionOverlay.hidden = true; els.replay.hidden = true; els.replay.disabled = true; els.answerNow.hidden = false; els.answerNow.disabled = !studentMode; els.overrideReplay.disabled = true; updateWatchCounter(state.videoPlays); els.replay.disabled = true; showVideoPlayback(); els.fallback.hidden = true; els.playVideo.hidden = true; const startAt = parseVideoTime(getField(state.question, "videoStart")) ?? 0; window.LeagueListening.setBackgroundMusicQuestion(true); const slowTimeActive = state.slowTime && state.groups[state.groupIndex]?.jokers?.used.includes("slowTime"); els.videoStatus.textContent = slowTimeActive ? (randomEvents.getEventId() === "rapid-time" ? "Video playing at normal speed…" : "Video playing in slow mode…") : isOverride ? "Override replay in use." : "Video playing…"; const playState = state, playQuestion = state.question, playingStatus = els.videoStatus.textContent; const startSegment = () => { if (state !== playState || state.question !== playQuestion || els.game.hidden) return; if (studentMode) els.video.currentTime = startAt; const currentSlowTime = state.slowTime && state.groups[state.groupIndex]?.jokers?.used.includes("slowTime"); els.videoStatus.textContent = currentSlowTime ? (randomEvents.getEventId() === "rapid-time" ? "Video playing at normal speed…" : "Video playing in slow mode…") : playingStatus; randomEvents.startPlayback(currentSlowTime ? .8 : 1, currentSlowTime); els.video.play().then(monitorVideoSegment).catch(handleStartError); }; const handleStartError = (error) => { if (error?.name === "AbortError" || state !== playState || state.question !== playQuestion || els.game.hidden) return; restoreBackgroundMusic(); if (!isOverride) state.videoPlays -= 1; updateWatchCounter(state.videoPlays); els.answerNow.hidden = true; els.answerNow.disabled = true; els.playVideo.hidden = false; els.fallback.hidden = false; els.videoStatus.textContent = "The video could not start. Try again."; }; if (!studentMode) { els.videoStatus.textContent = "Loading video…"; waitForVideoReady(Math.max(0, startAt)).then(startSegment).catch(handleStartError); } else if (els.video.readyState >= HTMLMediaElement.HAVE_METADATA) startSegment(); else els.video.addEventListener("loadedmetadata", startSegment, { once: true }); }
function handleCorrectOrderPick(id, button) {
  const hit = window.LeagueListening.selectCorrectOrderLine(state, id);
  if (!hit) return null;
  if (hit.points > 0) animateScoreAward(button, state.groupIndex, hit.points, () => activePlayer(state).group.score);
  renderJokers(state);
  return hit;
}
function dismissWordAttempt(button, animate = true) {
  if (!button || button.classList.contains("word-attempt-exiting")) return;
  button.disabled = true; button.classList.add("incorrect");
  const index = [...els.answers.querySelectorAll("button[data-answer]")].indexOf(button);
  const rect = button.getBoundingClientRect();
  button.classList.add("word-attempt-exiting");
  if (!animate || document.body.classList.contains("lite-mode") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const flight = document.createElement("div"), copy = button.cloneNode(true);
  flight.className = "word-attempt-flight"; flight.setAttribute("aria-hidden", "true");
  copy.classList.remove("word-attempt-exiting"); copy.removeAttribute("data-answer"); copy.removeAttribute("data-ll-motion-panel");
  Object.assign(copy.style, { position: "absolute", left: rect.left + "px", top: rect.top + "px", width: rect.width + "px", height: rect.height + "px", margin: "0", scale: "none", transition: "none" });
  flight.append(copy); document.body.append(flight);
  const x = index % 2 ? Math.max(32, innerWidth - rect.left + 32) : -Math.max(32, rect.right + 32);
  const y = index >= 2 ? Math.max(32, innerHeight - rect.top + 32) : -Math.max(32, rect.bottom + 32);
  const animation = copy.animate([{ transform: "translate(0,0) scale(1)", opacity: 1 }, { transform: `translate(${x}px,${y}px) scale(.7)`, opacity: 0 }], { duration: 650, easing: "cubic-bezier(.7,0,.84,.2)", fill: "forwards" });
  animation.finished.then(() => flight.remove(), () => flight.remove());
}
function restoreWordAttempts() {
  if (!teacherSettingsEnabled || state?.answered) return;
  state?.wordAttempts?.forEach(id => {
    const button = els.answers.querySelector(`[data-answer="${id}"]`);
    dismissWordAttempt(button, false);
  });
}
function beginAnswerPhase(withSubtitles) { if (withSubtitles) { if (!revealSubtitles(state)) return; if (window.LeagueListening.isSingleHelpTranslation(state)) { els.replay.disabled = true; els.overrideReplay.disabled = true; } showTranscript(state.question.blankTranscript || state.question.transcript); } else chooseNoSubtitles(state); els.decisionOverlay.hidden = true; els.answerOverlay.hidden = false; els.answers.hidden = true; els.videoStatus.textContent = "Get ready…"; clearTimeout(answerRevealTimer); answerRevealTimer = setTimeout(() => { answerRevealTimer = 0; if (!state || state.phase !== "answer" || state.answered) return; showAnswers(state.question, state.difficulty, teacherSettingsEnabled ? handleCorrectOrderPick : null); restoreWordAttempts(); if (isDirectAnswerMode()) updateWatchCounter(state.videoPlays); startTimer(); }, 1000); }
function announceToast(message, type) { window.ToastManager?.show(message, type, 3600); }
function announceStreak(group, streakResult) { if (streakResult.bonusPoints) announceToast(`🔥 ${group.name}: 3 LISTENING STREAK · +${streakResult.bonusPoints} BONUS!`); if (streakResult.freeJoker) announceToast(`⚡ ${group.name}: 5 LISTENING STREAK · ONE FREE JOKER!`); }
function startTimer(reset = true) { clearInterval(state.timerId); if (reset) state.secondsLeft = state.phase === "bonus" ? 10 : window.LeagueListening.getQuestionAnswerSeconds(state.question); setTimer(state.secondsLeft); state.timerId = setInterval(() => { state.secondsLeft -= 1; setTimer(state.secondsLeft); if (state.secondsLeft <= 0) { clearInterval(state.timerId); state.timerId = null; if (state.question?.omniQuestionType === "hear-click") return finishHearAndClick(true); if (state.phase === "bonus") return finishBonusAnswer("__timeout__", true); const result = answerQuestion(state, "__timeout__"); randomEvents.applyMainScore(state, result); state.itemPicker.complete?.(state.question.id); const streakResult = applyListeningStreak(state, result); if (studentMode) { window.StudentGame?.onListeningWrong?.(); window.OliviaMemoryJourney?.recordResult?.({ correct: false, subtitlesShown: state.subtitlesShown, points: 0, bonusPoints: 0, streak: activePlayer(state).group.streak }); } playAnswerSound(false); showFeedback(state.question, result, true); renderJokers(state); announceStreak(activePlayer(state).group, streakResult); if (!studentMode) setTimeout(() => showLeaderboard(state), 2000); } }, 1000); renderJokers(state); }
async function runEvidenceReplay() { if (!evidenceReplayAllowed()) return; window.LeagueListening.setBackgroundMusicQuestion(true); const snapshot = suspendQuestionOverlays(); const fullTranscriptEvidence = state.question?.evidenceStart == null && state.question?.evidenceEnd == null && state.question?.evidenceSentence == null; const playbackRate = window.LeagueListening.getVideoPlaybackBaseRate(); els.evidenceReplay.disabled = true; els.next.hidden = true; if (state.question.omniQuestionType === "hear-click") window.LeagueListening.showHearAndClickEvidence(els, state.question); else showEvidenceView(getEvidenceLine(state.question), fullTranscriptEvidence, state.question.correctOptionQuestion?.target); els.videoStatus.textContent = !hasCompleteEvidence(state.question) ? "Full video evidence replay…" : "Evidence replay…"; randomEvents.suspendPlayback(); window.LeagueListening.setVideoPlaybackBaseRate(1); await playEvidenceSegment(els.video, state.question); window.LeagueListening.setVideoPlaybackBaseRate(playbackRate); restoreBackgroundMusic(); hideEvidenceView(); restoreQuestionOverlays(snapshot); activateTranscriptEvidenceHighlight(state.question); activateAnswerEvidenceHighlight(state.question, state.question.correctOptionId); els.evidenceReplay.disabled = false; els.evidenceReplay.textContent = "▶ EVIDENCE REPLAY"; els.next.hidden = false; els.next.disabled = false; els.next.textContent = "CONTINUE →"; els.videoStatus.textContent = "Evidence replay complete."; window.LeagueListening.setBackgroundMusicQuestion(false); }

function handleHearAndClickClick(button) {
  const hit = window.LeagueListening.selectHearAndClickWord(state, button.dataset.answer);
  if (!hit) return;
  button.disabled = true;
  button.classList.add(hit.correct ? "correct" : "incorrect");
  if (hit.correct) {
    const { group } = activePlayer(state);
    playAnswerSound(true);
    animateScoreAward(button, state.groupIndex, hit.points, () => group.score);
    els.videoStatus.textContent = `HEAR AND CLICK · Pick the 3 words you heard. (${state.hearAndClick.selected.length}/3)`;
    renderJokers(state);
  }
  if (hit.complete) finishHearAndClick();
}
function finishHearAndClick(timedOut = false) {
  const result = window.LeagueListening.finishHearAndClickQuestion(state);
  if (!result) return;
  clearInterval(state.timerId); state.timerId = null;
  evidencePlayed = false; evidenceAdvancePending = false;
  if (!result.correct) playAnswerSound(false);
  const group = activePlayer(state).group;
  const streak = applyListeningStreak(state, result);
  showFeedback(state.question, result, timedOut);
  renderJokers(state); announceStreak(group, streak);
  completeVideo();
}

function selectAnswer(event) { if (state?.question?.omniQuestionType === "hear-click") return handleHearAndClickClick(event.currentTarget); if (state?.phase === "bonus") return finishBonusAnswer(event.currentTarget.dataset.answer, false, event.currentTarget); if (!state || state.phase !== "answer" || state.answered) return; const optionId = event.currentTarget.dataset.answer; const result = answerQuestion(state, optionId); if (!result) return; if (result.retry) { dismissWordAttempt(event.currentTarget); playAnswerSound(false); els.videoStatus.textContent = "One try left. A correct answer earns half points."; renderJokers(state); return; } clearInterval(state.timerId); state.timerId = null; if (result) { result.selectedOptionId = optionId; evidencePlayed = false; evidenceAdvancePending = false; const group = activePlayer(state).group; const timeBonus = !studentMode && result.correct && result.timeBonusAllowed !== false ? Math.max(0, state.secondsLeft) : 0; if (studentMode && result.correct) { const teacherPoints = result.points; result.points = result.doubleOrNothing ? 2 : 1; group.score += result.points - teacherPoints; activePlayer(state).student.score += result.points - teacherPoints / (result.doubleOrNothing ? 2 : 1); } else if (result.correct) { result.points += timeBonus; group.score += timeBonus; activePlayer(state).student.score += timeBonus; } randomEvents.applyMainScore(state, result, timeBonus); const streakResult = applyListeningStreak(state, result); if (studentMode) { if (result.correct) window.StudentGame?.onListeningCorrect?.(result.points); else window.StudentGame?.onListeningWrong?.(); if (streakResult.bonusPoints) { group.score -= streakResult.bonusPoints; streakResult.bonusPoints = 1; window.StudentGame?.awardListeningBonus?.(1); } window.OliviaMemoryJourney?.recordResult?.({ correct: result.correct, subtitlesShown: state.subtitlesShown, points: result.points, bonusPoints: streakResult.bonusPoints || 0, streak: group.streak }); } playAnswerSound(result.correct); if (result.correct) { animateScoreAward(event.currentTarget, state.groupIndex, result.incrementalOrder ? result.points - state.correctOrderProgress.points : result.points, () => group.score); celebrateActivePortrait(); } showFeedback(state.question, result); renderJokers(state); announceStreak(group, streakResult); if (!studentMode && state.gameMode === "correct-option" && result.correct) beginBonusPhase(result.points); else completeVideo(); } }
function beginBonusPhase(normalPoints) {
  const question = window.LeagueListening.createCorrectOptionBonus(state.question);
  if (!question) return;
  state.question = question;
  state.phase = "bonusWaiting";
  window.LeagueListening.setBackgroundMusicQuestion(true);
  state.answered = false;
  state.doubleOrNothing = false;
  els.feedback.hidden = true;
  els.evidenceReplay.hidden = true;
  els.next.hidden = true;
  showAnswers(question, state.difficulty);
  els.answers.hidden = true;
  els.answers.querySelectorAll("button").forEach((button) => { button.disabled = true; });
  els.timer.hidden = true;
  els.videoStatus.textContent = `+${normalPoints} POINTS earned · BONUS! Correct answer +50`;
  renderJokers(state);
  clearTimeout(answerRevealTimer);
  answerRevealTimer = setTimeout(() => {
    answerRevealTimer = 0;
    if (!state || state.question !== question || state.phase !== "bonusWaiting" || els.game.hidden) return;
    state.phase = "bonus";
    els.answers.hidden = false;
    els.answers.querySelectorAll("button").forEach((button) => { button.disabled = false; });
    startTimer();
  }, 500);
}
function finishBonusAnswer(optionId, timedOut = false, source = null) {
  if (!state || state.phase !== "bonus" || state.answered) return;
  clearInterval(state.timerId);
  state.timerId = null;
  state.answered = true;
  state.phase = "answered";
  state.itemPicker.complete?.(state.question.id);
  if (!timedOut) recordRandomEventCompletion();
  const correct = !timedOut && optionId === state.question.correctOptionId;
  const points = correct ? 50 : 0;
  const { group, student } = activePlayer(state);
  group.score += points;
  student.score += points;
  playAnswerSound(correct);
  if (correct) { if (source) animateScoreAward(source, state.groupIndex, points, group.score); celebrateActivePortrait(); }
  showFeedback(state.question, { correct, points, correctOptionId: state.question.correctOptionId, doubleOrNothing: false }, timedOut);
  renderJokers(state);
}
async function handleEvidenceControl() { if (!evidenceReplayAllowed()) return; if (!state?.answered || evidenceAdvancePending) return; if (window.LeagueListening.revealCorrectOption(state.question)) return; evidenceSkipRequested = false; await runEvidenceReplay(); evidencePlayed = true; if (evidenceSkipRequested) { evidenceSkipRequested = false; handleNextControl(); } }
async function handleNextControl() { if (!state?.answered || evidenceAdvancePending) return; evidenceAdvancePending = true; els.evidenceReplay.disabled = true; els.next.disabled = true; if (!await window.LeagueListening.playHearAndClickExit(els)) return; els.feedback.hidden = true; if (studentMode) return nextTurn(); showLeaderboard(state, nextTurn); }
async function useEchoJoker() { if (pendingVideoStart || !canUseJoker(state, "echo") || state.videoPlays < 1 || !["video", "answer"].includes(state.phase)) return; const previousPhase = state.phase; const timerWasRunning = previousPhase === "answer" && Boolean(state.timerId); if (!consumeJoker(state, "echo")) return; if (timerWasRunning) { clearInterval(state.timerId); state.timerId = null; } els.overrideReplay.disabled = true; const snapshot = suspendQuestionOverlays(); state.phase = "jokerEcho"; renderJokers(state); showVideoPlayback(); randomEvents.startPlayback(window.LeagueListening.getVideoPlaybackBaseRate(), state.slowTime); els.videoStatus.textContent = "Echo Joker replay…"; announceToast(`🔊 ${activePlayer(state).group.name}: ECHO JOKER!`); await playEchoSegment(els.video, state.question); restoreBackgroundMusic(); concealVideo(); state.phase = previousPhase; restoreQuestionOverlays(snapshot); if (previousPhase === "video") els.overrideReplay.disabled = false; els.videoStatus.textContent = previousPhase === "answer" ? "Choose your answer." : "Choose how to answer."; if (timerWasRunning) startTimer(false); else renderJokers(state); }
function useTimeFreezeJoker() { if (state?.phase !== "answer" || !state.timerId || !consumeJoker(state, "timeFreeze")) return; state.secondsLeft += GAME_CONFIG.timeFreezeSeconds; setTimer(state.secondsLeft); renderJokers(state); announceToast(`⏱ ${activePlayer(state).group.name}: TIME FREEZE · +${GAME_CONFIG.timeFreezeSeconds} SECONDS!`); }
function useDoubleOrNothingJoker() { if (state?.phase !== "answer" || state.answered || state.hearAndClick?.selected.length || state.correctOrderProgress?.selected.length || !consumeJoker(state, "doubleOrNothing")) return; state.doubleOrNothing = true; renderJokers(state); announceToast(`×2 ${activePlayer(state).group.name}: DOUBLE OR NOTHING!`); }
function useSlowTimeJoker() { if (!state || state.answered || state.slowTime || !(state.phase === "video" || (!studentMode && state.phase === "answer")) || !els.video.paused || !consumeJoker(state, "slowTime")) return; state.slowTime = true; const speed = randomEvents.getEventId() === "rapid-time" ? 1 : .8; window.LeagueListening.setVideoPlaybackBaseRate(speed); renderJokers(state); announceToast(`◔ ${activePlayer(state).group.name}: SLOW TIME · ${Math.round(speed * 100)}% VIDEO SPEED!`); }
let roundButtonsTimer = 0;
function lockRoundButtons() {
  clearTimeout(roundButtonsTimer);
  const buttons = [$("#continue-round-button"), $("#finish-game-button")];
  const roundState = state, round = state.round;
  buttons.forEach(button => { button.disabled = true; button.style.visibility = "hidden"; });
  roundButtonsTimer = setTimeout(() => {
    roundButtonsTimer = 0;
    if (state !== roundState || state.round !== round || els.round.hidden) return;
    buttons.forEach(button => { button.disabled = false; button.style.visibility = ""; });
  }, 1000);
}
function nextTurn() { cancelPendingVideoStart(); randomEvents.resetTurn(); if (state?.gameMode === "omni") state.omniType = null; if (studentMode) { if (window.OliviaMemoryJourney?.shouldComplete?.()) { clearInterval(state?.timerId); restoreBackgroundMusic(); showScreen("setup"); window.OliviaMemoryJourney.complete(); return; } showAnnouncement(); return; } const next = advanceTurn(state); if (next === "roundComplete") { showScreen("round"); els.roundTitle.textContent = `ROUND ${state.round} COMPLETE`; els.roundMessage.textContent = "Every player has had one turn. Start another round or finish the game."; renderRoundScores(state); if (friendMode) lockRoundButtons(); } else showAnnouncement(); }
function finalRosterPointRatio() { const completedRounds = state.round - (state.turnsInRound >= state.turnOrder.length ? 0 : 1); return { ...GAME_CONFIG.rosterPointRatio, gamePoints: completedRounds >= 2 ? 250 : 500 }; }
function finishGame() { window.LeagueListening.setBackgroundMusicQuestion(false); cancelPendingVideoStart(); omniSelector?.cancel(); randomEvents.resetTurn(); showScreen("final"); renderFinal(state, getRosterPointAwards(state.groups, finalRosterPointRatio())); duckBackgroundMusic(); finalAudio.currentTime = 0; finalAudio.play().catch(() => {}); if (typeof FinalScreen !== "undefined") { FinalScreen.start(); FinalScreen.applyRays(document.querySelector(".winner-ann")); } }

document.querySelectorAll("[data-group-count]").forEach((button) => button.addEventListener("click", () => { groupCount = Number(button.dataset.groupCount); document.querySelectorAll("[data-group-count]").forEach((item) => item.classList.toggle("is-selected", item === button)); syncSetup(); }));
els.groupNameFields.addEventListener("change", (event) => { if (!event.target.matches("[data-group-name]")) return; groupNames[Number(event.target.dataset.groupName)] = event.target.value.toUpperCase() || `TEAM ${Number(event.target.dataset.groupName) + 1}`; syncSetup(); });
els.teamEditor.addEventListener("click", (event) => { const picker = event.target.closest("[data-pick-roster]"); if (picker) { openTeamRosterPicker(Number(picker.dataset.pickRoster), picker); return; } const move = event.target.closest("[data-move-student]");
  if (move) {
    const [group, index] = move.dataset.moveStudent.split(":").map(Number);
    const source = setupGroups[group], target = setupGroups[(group + 1) % groupCount];
    if (target[index]) [source[index], target[index]] = [target[index], source[index]];
    else target.push(source.splice(index, 1)[0]);
    syncSetup(); return;
  }
  const target = event.target.closest("[data-remove-student]"); if (!target) return; const [groupIndex, studentIndex] = target.dataset.removeStudent.split(":").map(Number); setupGroups[groupIndex].splice(studentIndex, 1); syncSetup(); });
$("#open-roster-button").addEventListener("click", openRosterPicker); document.querySelectorAll("[data-close-roster]").forEach((button) => button.addEventListener("click", () => { els.rosterDialog.hidden = true; }));
$("#add-student-button").addEventListener("click", () => { const name = els.manualName.value.trim(); const team = Number(els.manualTeam.value); if (!name) return; setupGroups[team].push(name); els.manualName.value = ""; syncSetup(); });
els.start.addEventListener("click", beginGame); els.difficultyButtons.forEach((button) => button.addEventListener("click", () => { if (setDifficulty(state, button.dataset.difficulty)) { window.LeagueListening.dismissCharacterIntro(() => { setDifficultySelection(state.difficulty); beginFirstListen(); }); } })); els.playVideo.addEventListener("click", () => state?.videoPlays ? playVideo() : beginFirstListen()); els.replay.addEventListener("click", () => playVideo()); els.answerNow.addEventListener("click", finishVideoSegment); els.overrideReplay.addEventListener("click", () => { if (state?.phase === "video" && els.video.paused && !els.decisionOverlay.hidden) playVideo(true); }); els.video.addEventListener("play", () => { duckBackgroundMusic(); els.playVideo.hidden = true; els.fallback.hidden = true; els.replay.disabled = true; els.answerNow.disabled = false; els.overrideReplay.disabled = true; renderJokers(state); }); els.video.addEventListener("ended", finishVideoSegment); els.video.addEventListener("error", () => { stopSegmentMonitor(); restoreBackgroundMusic(); if (!retryVideoFromR2()) replaceMissingVideo(); });
els.videoVolume.addEventListener("input", () => { els.video.volume = Number(els.videoVolume.value); });
const shownCharacterQuestions = new WeakSet();
els.video.addEventListener("playing", () => {
  if (studentMode || !state?.question || state.phase !== "video" || els.game.hidden || shownCharacterQuestions.has(state.question)) return;
  if (state.itemPicker.recordShown?.(state.question.id)) shownCharacterQuestions.add(state.question);
});
els.characterGrid.addEventListener("click", (event) => { const choice = event.target.closest("[data-character-id]"); if (!choice || !state || !isCharacterBasedMode()) return; const item = state.itemPicker.pickForCharacter?.(choice.dataset.characterId, state.gameMode === "omni" ? state.omniType : undefined); if (!item) return showCharacterSelection("No unused videos remain for that character. Choose another one."); els.characterDialog.hidden = true; loadCurrentQuestion(startQuestion(state, item)); });
els.characterRandom.addEventListener("click", () => {
  if (!state || !isCharacterBasedMode() || els.characterDialog.hidden || characterRandomSelector.isActive()) return;
  const candidates = [...els.characterGrid.querySelectorAll("[data-character-id]:not(:disabled)")].map(button => ({
    id: button.dataset.characterId, name: button.querySelector("strong").textContent, avatarPath: button.querySelector("img").src,
    selections: window.LeagueListening.getCharacterSelectionCount(button.dataset.characterId)
  }));
  if (!candidates.length) return;
  const lowestCounts = [...new Set(candidates.map(entry => entry.selections))].sort((a, b) => a - b).slice(0, 5);
  const pool = candidates.filter(entry => lowestCounts.includes(entry.selections));
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  const type = state.gameMode === "omni" ? state.omniType : undefined;
  const item = state.itemPicker.pickForCharacter?.(chosen.id, type, { random: true });
  if (!item) return showCharacterSelection("No unused videos remain for that character. Choose another one.");
  els.characterDialog.hidden = true;
  if (window.__oliviasMovieMemoriesFriendMode) return loadCurrentQuestion(startQuestion(state, item));
  const selectionState = state;
  els.videoWrap.scrollIntoView({ block: "center", behavior: "instant" });
  characterRandomSelector.show(chosen, pool, () => {
    if (state === selectionState && !els.game.hidden) loadCurrentQuestion(startQuestion(state, item));
  });
});
els.characterScores.addEventListener("click", () => { if (!state) return; renderRoundScores(state, els.liveScores); els.scoreDialog.hidden = false; });
$("#reset-video-history-button").addEventListener("click", () => { $("#reset-video-history-dialog").hidden = false; }); document.querySelectorAll("[data-close-video-history-reset]").forEach((button) => button.addEventListener("click", closeVideoHistoryResetDialog)); $("#confirm-video-history-reset").addEventListener("click", resetVideoHistory);
$("#lite-mode-button").addEventListener("click", () => setLiteMode(!document.body.classList.contains("lite-mode")));
$("#lite-enabled").addEventListener("change", (event) => setLiteMode(event.target.checked));
$("#scores-button").addEventListener("click", () => { if (!state) return; renderRoundScores(state, els.liveScores); els.scoreDialog.hidden = false; }); document.querySelectorAll("[data-close-score-dialog]").forEach((button) => button.addEventListener("click", () => { els.scoreDialog.hidden = true; }));
els.jokerButtons.forEach((button) => button.addEventListener("click", () => { if (button.dataset.joker === "echo") useEchoJoker(); else if (button.dataset.joker === "timeFreeze") useTimeFreezeJoker(); else if (button.dataset.joker === "slowTime") useSlowTimeJoker(); else useDoubleOrNothingJoker(); }));
function renderMusicControl(isMuted) { const button = $("#mute-music-button"); button.textContent = isMuted ? "🔇" : "♫"; button.setAttribute("aria-label", isMuted ? "Unmute background music" : "Mute background music"); button.setAttribute("aria-pressed", String(isMuted)); button.title = isMuted ? "Unmute music" : "Mute music"; }
$("#previous-track-button").addEventListener("click", previousBackgroundTrack); $("#next-track-button").addEventListener("click", nextBackgroundTrack); $("#mute-music-button").addEventListener("click", () => renderMusicControl(toggleBackgroundMusic()));
let musicVolumeFeedback = null, musicVolumeFeedbackTimer = 0;
$("#mute-music-button").addEventListener("contextmenu", event => {
  event.preventDefault();
  const volume = window.LeagueListening.cycleBackgroundMusicVolume();
  if (!musicVolumeFeedback) {
    musicVolumeFeedback = document.createElement("span"); musicVolumeFeedback.className = "music-volume-feedback";
    musicVolumeFeedback.setAttribute("role", "status"); document.body.append(musicVolumeFeedback);
  }
  musicVolumeFeedback.textContent = "MUSIC VOLUME : %" + volume;
  musicVolumeFeedback.hidden = false;
  const rect = event.currentTarget.getBoundingClientRect();
  musicVolumeFeedback.style.left = Math.max(8, Math.min(innerWidth - musicVolumeFeedback.offsetWidth - 8, rect.left + rect.width / 2 - musicVolumeFeedback.offsetWidth / 2)) + "px";
  musicVolumeFeedback.style.top = rect.bottom + 8 + "px";
  clearTimeout(musicVolumeFeedbackTimer);
  musicVolumeFeedbackTimer = setTimeout(() => { musicVolumeFeedback.hidden = true; }, 1000);
});
$("#no-subtitle-button").addEventListener("click", () => beginAnswerPhase(false)); $("#show-subtitle-button").addEventListener("click", () => beginAnswerPhase(true)); els.answers.addEventListener("click", (event) => { const button = event.target.closest("[data-answer]"); if (button && els.answers.contains(button) && !button.disabled) { if (state?.phase === "answer" && !randomEvents.acceptAnswerClick(button, state.question)) return; selectAnswer({ currentTarget: button }); } }); els.evidenceReplay.addEventListener("click", handleEvidenceControl); els.next.addEventListener("click", handleNextControl);
els.evidence.addEventListener("click", (event) => { if (event.button !== 0 || els.evidence.hidden || !state?.answered) return; evidenceSkipRequested = true; els.video.dispatchEvent(new Event("evidence-skip")); });
$("#continue-round-button").addEventListener("click", () => { if (continueRound(state)) { showScreen("game"); showAnnouncement(); if (friendMode && (state.round - 1) % 5 === 0) announceToast("Jokers renewed! Each player has 1 joker for the next five rounds."); } else finishGame(); }); $("#finish-game-button").addEventListener("click", finishGame); $("#transfer-points-button").addEventListener("click", (event) => { if (friendMode) return; const result = transferRosterPoints(state.groups, classroomId, finalRosterPointRatio()); event.currentTarget.disabled = true; event.currentTarget.textContent = result.awarded?.length ? "✓ POINTS TRANSFERRED" : "NO POINTS TO TRANSFER"; }); $("#new-game-button").addEventListener("click", () => friendMode ? location.assign("../student-zone/index.html") : location.reload()); $("#exit-game-button").addEventListener("click", () => { if (friendMode) { location.assign("../student-zone/index.html"); return; } if (confirm("Exit the game and return to the menu?")) { clearInterval(state?.timerId); clearTimeout(answerRevealTimer); cancelPendingVideoStart(); els.video.pause(); omniSelector?.cancel(); randomEvents.resetTurn(); window.LeagueListening.setBackgroundMusicQuestion(false); showScreen(teacherSettingsEnabled ? "entry" : "setup"); } });

let previousBorderShine = null;
function shineSetupBorder() {
  if (!els.setup.hidden && !document.hidden && !document.body.classList.contains("ll-mini-game-active") && !studentMode && !window.__oliviasMovieMemoriesFriendMode && !document.body.classList.contains("lite-mode") && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const panels = [...els.setup.querySelectorAll(".setup-grid > .setup-card")].filter(panel => !panel.hidden && panel !== previousBorderShine && !panel.classList.contains("is-border-shining"));
    const panel = panels[Math.floor(Math.random() * panels.length)];
    if (panel && els.setup.querySelectorAll(".is-border-shining").length < 2) {
      panel.classList.add("is-border-shining");
      previousBorderShine = panel;
      setTimeout(() => panel.classList.remove("is-border-shining"), 2400);
    }
  }
  setTimeout(shineSetupBorder, (4000 + Math.random() * 3000) / 3);
}
setTimeout(shineSetupBorder, 500);

let previousGameBorderPanel = null;
function shineGameBorder() {
  if (!els.game.hidden && !document.hidden && !document.body.classList.contains("ll-mini-game-active") && !studentMode && !window.__oliviasMovieMemoriesFriendMode && !document.body.classList.contains("lite-mode") && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const panels = [...els.game.querySelectorAll(".game-layout > .turn-panel, .game-layout > .listening-stage")].filter(panel => panel !== previousGameBorderPanel && !panel.querySelector(".game-border-spark"));
    const panel = previousGameBorderPanel ? panels[Math.floor(Math.random() * panels.length)] : panels.find(panel => panel.classList.contains("turn-panel"));
    if (panel) {
      previousGameBorderPanel = panel;
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.classList.add("game-border-spark");
      svg.setAttribute("aria-hidden", "true");
      const glow = document.createElementNS(svg.namespaceURI, "path");
      const light = document.createElementNS(svg.namespaceURI, "path");
      const trail = document.createElementNS(svg.namespaceURI, "path");
      trail.classList.add("game-border-trail");
      const defs = document.createElementNS(svg.namespaceURI, "defs");
      const gradient = document.createElementNS(svg.namespaceURI, "linearGradient");
      gradient.id = "game-border-gradient-" + (panel.classList.contains("turn-panel") ? "player" : "video");
      gradient.setAttribute("gradientUnits", "userSpaceOnUse");
      gradient.innerHTML = '<stop offset="0" stop-color="#ffd84d" stop-opacity="0"/><stop offset=".35" stop-color="#f4a940"/><stop offset=".7" stop-color="#fff0a6"/><stop offset="1" stop-color="#ffffff"/>';
      const trailGradient = gradient.cloneNode(false);
      trailGradient.id += "-trail";
      trailGradient.innerHTML = '<stop offset="0" stop-color="#f4a940" stop-opacity="0"/><stop offset=".45" stop-color="#f4a940" stop-opacity=".12"/><stop offset=".8" stop-color="#ffe18a" stop-opacity=".35"/><stop offset="1" stop-color="#fff4be" stop-opacity=".6"/>';
      defs.append(gradient, trailGradient);
      glow.classList.add("game-border-glow");
      for (const path of [trail, glow, light]) { path.setAttribute("pathLength", "1000"); path.style.stroke = `url(#${path === trail ? trailGradient.id : gradient.id})`; }
      svg.append(defs, trail, glow, light);
      let length = 1;
      const fit = () => {
        const width = panel.offsetWidth, height = panel.offsetHeight;
        const radius = Math.min(parseFloat(getComputedStyle(panel).borderTopRightRadius) || 24, width / 2, height / 2);
        svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
        for (const path of [trail, glow, light]) path.setAttribute("d", `M ${radius} .5 H ${width - radius - .5} A ${radius} ${radius} 0 0 1 ${width - .5} ${radius + .5} V ${height - radius - .5}`);
        length = light.getTotalLength();
      };
      panel.append(svg);
      fit();
      const resize = new ResizeObserver(fit);
      resize.observe(panel);
      const started = performance.now();
      let gradientFrame = 0;
      const moveGradient = (now) => {
        if (!svg.isConnected || els.game.hidden || document.hidden || document.body.classList.contains("ll-mini-game-active") || document.body.classList.contains("lite-mode")) return;
        const progress = Math.min(1.12, (now - started) / 1500);
        const tail = (-35 + progress * 1035) * length / 1000;
        const from = light.getPointAtLength(Math.max(0, tail)), to = light.getPointAtLength(Math.min(length, Math.max(0, tail + 35 * length / 1000)));
        for (const [key, value] of Object.entries({ x1: from.x, y1: from.y, x2: to.x, y2: to.y })) gradient.setAttribute(key, String(value));
        const head = progress * 1035 * length / 1000;
        const trailFrom = light.getPointAtLength(Math.max(0, head - 160 * length / 1000)), trailTo = light.getPointAtLength(Math.min(length, head));
        for (const [key, value] of Object.entries({ x1: trailFrom.x, y1: trailFrom.y, x2: trailTo.x, y2: trailTo.y })) trailGradient.setAttribute(key, String(value));
        if (progress < 1.12) gradientFrame = requestAnimationFrame(moveGradient);
      };
      gradientFrame = requestAnimationFrame(moveGradient);
      setTimeout(() => { cancelAnimationFrame(gradientFrame); resize.disconnect(); svg.remove(); }, 1850);
    }
  }
  setTimeout(shineGameBorder, (4000 + Math.random() * 3000) * 8 / 3);
}
setTimeout(shineGameBorder, 4000);

prepareStudentMode();
prepareFriendMode();
prepareTeacherSettings();
document.querySelectorAll("[data-video-grade]").forEach((box) => box.addEventListener("change", syncSetup));
els.gameMode.addEventListener("change", syncOmniSettings);
syncOmniSettings();
renderMusicControl(window.LeagueListening.isBackgroundMusicMuted());
setLiteMode(localStorage.getItem(liteModeStorageKey) === "1");
syncSetup();
$("#entry-quick-play").addEventListener("click", beginQuickPlay);
$("#entry-custom-teams").addEventListener("click", enterCustomTeams);
showScreen(teacherSettingsEnabled && new URLSearchParams(location.search).get("password-reset") !== "1" ? "entry" : "setup");
if (friendMode && activeSetupGroups().every(team => team.length)) beginGame();
})();
