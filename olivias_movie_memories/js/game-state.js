(() => {
window.LeagueListening = window.LeagueListening || {};
const { GAME_CONFIG, teamColors, createJokerState, resetRoundJokers } = window.LeagueListening;

function createTurnOrder(groups) {
  const order = [];
  const longestTeam = Math.max(0, ...groups.map((students) => students.length));
  for (let studentIndex = 0; studentIndex < longestTeam; studentIndex += 1) {
    groups.forEach((students, groupIndex) => {
      if (students[studentIndex]) order.push({ groupIndex, studentIndex });
    });
  }
  return order;
}

function createGameState({ groups, groupNames, itemPicker, roundLimit }) {
  const turnOrder = createTurnOrder(groups);
  return {
    groups: groups.map((students, index) => ({ id: index, name: groupNames[index] || `GRUP ${index + 1}`, color: teamColors[index], score: 0, streak: 0, jokers: createJokerState(), students: students.map((student) => ({ id: typeof student === "string" ? "" : student.id || "", name: typeof student === "string" ? student : student.name, avatarPath: typeof student === "string" ? "" : student.avatarPath || "", level: typeof student === "string" ? 1 : Math.max(1, Number(student.level) || 1), hudScore: typeof student === "string" || !Number.isFinite(student.hudScore) ? null : student.hudScore, score: 0 })) })),
    itemPicker, round: 1, roundLimit, turnOrder, groupIndex: turnOrder[0]?.groupIndex || 0, studentIndexes: groups.map(() => 0), turnsInRound: 0,
    question: null, difficulty: null, videoPlays: 0, subtitlesShown: false, answered: false, doubleOrNothing: false, slowTime: false, phase: "announce", timerId: null, secondsLeft: GAME_CONFIG.answerSeconds
  };
}

function activePlayer(state) {
  const group = state.groups[state.groupIndex];
  return { group, student: group.students[state.studentIndexes[state.groupIndex]] };
}

function getQuestionAnswerSeconds(item) {
  if (item?.omniQuestionType !== "correct-order") return GAME_CONFIG.answerSeconds;
  return 10 + 5 * Math.min(5, Math.max(2, item.correctOrderLines?.length || 2));
}

function startQuestion(state, item = state.itemPicker()) {
  state.question = item; state.difficulty = null; state.videoPlays = 0; state.subtitlesShown = false; state.answered = false; state.doubleOrNothing = false; state.slowTime = false; state.secondsLeft = getQuestionAnswerSeconds(item); state.phase = "video";
  return state.question;
}

  function recordVideoPlay(state) {
   if (state.videoPlays >= GAME_CONFIG.maxVideoPlays || (state.videoPlays > 0 && state.subtitlesShown && isSingleHelpTranslation(state))) return false;
   state.videoPlays += 1;
   return true;
 }

function setDifficulty(state, difficulty) { if (!state || !["easy", "medium"].includes(difficulty) || state.phase !== "video") return false; state.difficulty = difficulty; return true; }

function revealSubtitles(state) { if (state.subtitlesShown || (isSingleHelpTranslation(state) && state.videoPlays > 1)) return false; state.subtitlesShown = true; state.phase = "answer"; return true; }
function chooseNoSubtitles(state) { if (state.subtitlesShown) return false; state.phase = "answer"; return true; }

function isSingleHelpTranslation(state) {
  return state?.gameMode === "omni" && (state.question?.omniQuestionType || state.omniType) === "translation" && state.mixedTypePoints?.translation === 50 && getMixedQuestionPoints(state) !== null;
}

function getMixedQuestionPoints(state) {
  if (window.__oliviasMovieMemoriesStudentMode || window.__oliviasMovieMemoriesFriendMode || state.gameMode !== "omni") return null;
  const points = state.mixedTypePoints?.[state.question?.omniQuestionType || state.omniType];
  return Number.isSafeInteger(points) && points >= 0 ? Math.max(0, points - (state.videoPlays > 1 ? 25 : 0) - (state.subtitlesShown && (state.question?.omniQuestionType || state.omniType) === "translation" ? 25 : 0)) : null;
}
function recordMixedVideoType(state) {
  const types = { translation: "translation", word: "missingword", "true-false": "truefalse", "correct-order": "correctorder" };
  const id = state.question?.id, type = types[state.question?.omniQuestionType || state.omniType];
  if (window.__oliviasMovieMemoriesStudentMode || state.gameMode !== "omni" || state.question?.isBonusQuestion || typeof id !== "string" || !id.trim() || !Object.values(types).includes(type)) return;
  try {
    const key = "oliviasMovieMemoriesMixedVideoTypesV1";
    let history;
    try { history = JSON.parse(localStorage.getItem(key) || "{}"); } catch (_) { history = {}; }
    if (!history || typeof history !== "object" || Array.isArray(history)) history = {};
    const previous = Object.hasOwn(history, id) ? history[id] : null;
    const counts = Object.fromEntries(Object.values(types).map(name => [name, Number.isSafeInteger(previous?.[name]) && previous[name] >= 0 ? previous[name] : 0]));
    counts[type] = Math.min(Number.MAX_SAFE_INTEGER, counts[type] + 1);
    localStorage.setItem(key, JSON.stringify({ ...history, [id]: counts }));
  } catch (_) {}
}

function answerQuestion(state, optionId) {
  if (state.answered || state.phase !== "answer") return null;
  state.answered = true; state.phase = "answered";
  const correct = optionId === state.question.correctOptionId;
  const basePoints = state.subtitlesShown ? GAME_CONFIG.score.withSubtitles : GAME_CONFIG.score.withoutSubtitles;
  const correctOptionMode = !window.__oliviasMovieMemoriesStudentMode && state.gameMode === "correct-option";
  const omniType = !window.__oliviasMovieMemoriesStudentMode && (state.gameMode === "omni" || state.gameMode === "correct-order") ? state.question.omniQuestionType : null;
  const mixedPoints = getMixedQuestionPoints(state);
  const studentPoints = correct ? (mixedPoints !== null ? mixedPoints : omniType ? (omniType === "translation" ? (state.subtitlesShown ? 100 : 125) : state.videoPlays > 1 ? 50 : 75) : correctOptionMode ? (state.videoPlays > 1 ? 50 : 100) : basePoints * (GAME_CONFIG.score.difficultyMultiplier[state.difficulty] || 1)) : 0;
  const points = studentPoints * (state.doubleOrNothing ? 2 : 1);
  if (correct) { const { group, student } = activePlayer(state); group.score += points; student.score += studentPoints; }
  recordMixedVideoType(state);
  return { correct, points, correctOptionId: state.question.correctOptionId, doubleOrNothing: state.doubleOrNothing };
}

function advanceTurn(state) {
  state.turnsInRound += 1;
  if (state.turnsInRound >= state.turnOrder.length) { state.phase = "roundComplete"; return "roundComplete"; }
  const nextTurn = state.turnOrder[state.turnsInRound];
  state.groupIndex = nextTurn.groupIndex;
  state.studentIndexes[nextTurn.groupIndex] = nextTurn.studentIndex;
  state.phase = "announce";
  return "next";
}

function continueRound(state) { state.round += 1; state.turnsInRound = 0; state.phase = "announce"; state.groupIndex = state.turnOrder[0]?.groupIndex || 0; state.studentIndexes = state.groups.map(() => 0); resetRoundJokers(state); return state.round <= state.roundLimit; }

Object.assign(window.LeagueListening, { activePlayer, advanceTurn, answerQuestion, getMixedQuestionPoints, isSingleHelpTranslation, getQuestionAnswerSeconds, chooseNoSubtitles, continueRound, createGameState, recordVideoPlay, revealSubtitles, setDifficulty, startQuestion });
})();
