(() => {
window.LeagueListening = window.LeagueListening || {};

function getPlayableItems(items) {
  return (Array.isArray(items) ? items : []).filter((item) =>
    item?.status === "published" && item.videoSrc && item.transcript
  );
}

function isTopRatedVideo(item) {
  return getVideoRating(item) === 10;
}

function getVideoRating(item) {
  const rating = Number(item?.rating);
  return Number.isInteger(rating) && rating >= 1 && rating <= 10 ? rating : 1;
}
const mixedQuestionTypes = { "hear-click": "hearandclick", translation: "translation", word: "missingword", "true-false": "truefalse", "correct-order": "correctorder" };
function isMixedQuestionTypeAllowed(item, type) {
  if (!Object.hasOwn(item, "questiontype")) return true;
  const allowed = Array.isArray(item.questiontype) ? item.questiontype : [item.questiontype];
  return allowed.some(value => typeof value === "string" && value.trim().toLowerCase() === mixedQuestionTypes[type]);
}
function createRandomItemPicker(items, options = {}) {
  if (window.__oliviasMovieMemoriesStudentMode && options.omni) return window.LeagueListening.createStudentMixedPicker(items);
  if (window.__oliviasMovieMemoriesStudentMode) {
    const storageKey = "oliviasMovieMemoriesWatchedV1";
    const playable = getPlayableItems(items).filter(item => window.LeagueListening.canUseOmniType(item, "translation"));
    const shuffle = (list) => {
      const shuffled = [...list];
      for (let index = shuffled.length - 1; index > 0; index -= 1) {
        const swapIndex = Math.floor(Math.random() * (index + 1));
        [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
      }
      return shuffled;
    };
    const orderStudentItems = (list) => shuffle(list).sort((left, right) => {
      const leftPriority = isTopRatedVideo(left), rightPriority = isTopRatedVideo(right);
      if (leftPriority || rightPriority) return leftPriority === rightPriority ? 0 : leftPriority ? -1 : 1;
      return getVideoRating(right) - getVideoRating(left);
    });
    let watched = new Set();
    try { watched = new Set(JSON.parse(localStorage.getItem(storageKey) || "[]")); } catch (_) {}
    if (playable.length && playable.every((item) => watched.has(item.id))) {
      watched.clear();
      localStorage.removeItem(storageKey);
    }
    let pool = orderStudentItems(playable.filter((item) => !watched.has(item.id)));
    const pick = () => {
      if (!pool.length) {
        if (playable.length && playable.every((item) => watched.has(item.id))) {
          watched.clear();
          localStorage.removeItem(storageKey);
        }
        pool = orderStudentItems(playable.filter((item) => !watched.has(item.id)));
      }
      const item = pool.shift() || null;
      return item;
    };
    pick.complete = (id) => {
      if (!playable.some((item) => item.id === id)) return;
      watched.add(id);
      pool = pool.filter((item) => item.id !== id);
      localStorage.setItem(storageKey, JSON.stringify([...watched]));
    };
    pick.remove = (id) => { pool = pool.filter((item) => item.id !== id); };
    return pick;
  }
  const storageKey = window.__oliviasMovieMemoriesFriendMode ? "oliviasMovieMemoriesFriendHistoryV1" : "oliviasMovieMemoriesTeacherHistoryV1";
  const friendMode = Boolean(window.__oliviasMovieMemoriesFriendMode);
  const selectedGrades = Array.isArray(options.grades) ? new Set(options.grades.map(Number)) : null;
  const playable = getPlayableItems(items).filter((item) => (!selectedGrades || (Array.isArray(item.grades) && item.grades.some((grade) => selectedGrades.has(Number(grade))))) && (!options.correctOrder || Number.isFinite(window.LeagueListening.correctOrderPreference(item))))
    .filter(item => options.omni ? Object.keys(mixedQuestionTypes).some(type => isMixedQuestionTypeAllowed(item, type) && window.LeagueListening.canUseOmniType(item, type)) : options.correctOption || options.correctOrder || window.LeagueListening.canUseOmniType(item, "translation"));
  const priorityItems = playable.filter(isTopRatedVideo);
  const regularItems = playable.filter((item) => !priorityItems.includes(item));
  const shuffle = (list) => {
    const shuffled = [...list];
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
    }
    return shuffled;
  };
  let shown = new Set();
  let priorityShown = new Set();
  let shownVideoIds = new Set();
  const characterSelections = Object.create(null);
  let excluded = new Set();
  try {
    const history = JSON.parse(localStorage.getItem(storageKey) || "{}");
    shown = new Set(history.shown || []);
    priorityShown = new Set(history.priorityShown || []);
    shownVideoIds = new Set([...(history.shownVideoIds || []), ...shown, ...priorityShown]);
    excluded = new Set(history.excluded || []);
    Object.entries(history.characterSelections || {}).forEach(([id, count]) => {
      if (Number.isSafeInteger(count) && count >= 0) characterSelections[id] = count;
    });
  } catch (_) {}
  const saveHistory = () => localStorage.setItem(storageKey, JSON.stringify({
    shown: [...shown],
    priorityShown: [...priorityShown],
    shownVideoIds: [...shownVideoIds],
    characterSelections,
    excluded: [...excluded]
  }));
  const availableRegularItems = () => regularItems.filter((item) => !excluded.has(item.id));
  const correctOptionMode = options.correctOption === true;
  const ratingSelectionEnabled = window.LeagueListening.GAME_CONFIG.characterRatingSelectionEnabled;
  const ratingScriptOrderEnabled = window.LeagueListening.GAME_CONFIG.teacherRatingScriptOrderEnabled === true;
  const orderRegularItems = (list) => ratingScriptOrderEnabled ? [...list].sort((left, right) => getVideoRating(right) - getVideoRating(left)) : selectedGrades ? shuffle(list).sort((left, right) => getVideoRating(right) - getVideoRating(left)) : shuffle(list);
  let selectedCharacterVideoId = null;
  const correctOptionScriptOrder = !selectedGrades && !ratingSelectionEnabled && !ratingScriptOrderEnabled;
  const trialItems = playable.filter((item) => window.LeagueListening.getCorrectOptionQuestions(item).length);
  const watched = (item) => shown.has(item.id) || priorityShown.has(item.id);
  const trialAvailable = () => trialItems.filter((item) => !excluded.has(item.id));
  const correctOptionPool = () => {
    const unused = trialAvailable().filter((item) => !watched(item));
    const regular = unused.filter((item) => !priorityItems.includes(item));
    return [...shuffle(priorityItems.filter((item) => unused.includes(item))), ...(correctOptionScriptOrder ? regular : orderRegularItems(regular))];
  };
  if (correctOptionMode && trialAvailable().length && trialAvailable().every(watched)) {
    trialItems.forEach((item) => { shown.delete(item.id); priorityShown.delete(item.id); });
    saveHistory();
  }
  let priorityPool = shuffle(priorityItems.filter((item) => !excluded.has(item.id) && !watched(item)));
  let pool = correctOptionMode ? correctOptionPool() : orderRegularItems(availableRegularItems().filter((item) => !watched(item)));
  const refillRegularPool = () => {
    if (pool.length || priorityPool.length || correctOptionMode) return;
    const available = playable.filter((item) => !excluded.has(item.id));
    if (available.length && available.every(watched)) {
      playable.forEach((item) => { shown.delete(item.id); priorityShown.delete(item.id); });
      saveHistory();
    }
    priorityPool = shuffle(priorityItems.filter((item) => !excluded.has(item.id) && !watched(item)));
    pool = orderRegularItems(availableRegularItems().filter((item) => !watched(item)));
  };
  const refillCorrectOptionPool = () => {
      if (!pool.length) {
        if (trialAvailable().length && trialAvailable().every(watched)) {
          trialItems.forEach((item) => { shown.delete(item.id); priorityShown.delete(item.id); });
          saveHistory();
        }
        pool = correctOptionPool();
      }
  };
  const pick = () => {
    if (options.correctOrder) return pick.pickForQuestionType("correct-order");
    selectedCharacterVideoId = null;
    if (correctOptionMode) {
      refillCorrectOptionPool();
      const item = pool.shift() || null;
      return item;
    }
    refillRegularPool();
    const priorityItem = priorityPool.shift();
    if (priorityItem) {
      return priorityItem;
    }
    refillRegularPool();
    const item = (ratingScriptOrderEnabled || selectedGrades ? pool.shift() : pool.pop()) || null;
    return item;
  };

  pick.canSelectCharacter = () => options.characterSelection === true || (options.characterSelection !== false && shownVideoIds.size >= 50);
  const canonicalCandidates = (characterId, candidates) => pick.canSelectCharacter() && ((characterSelections[characterId] || 0) + 1) % 4 === 0
    ? candidates.filter(item => item.canonical === true && item.characterIds?.includes(characterId) && !shownVideoIds.has(item.id) && !watched(item)) : [];
  const recordCharacterSelection = (characterId, selectionOptions) => {
    if (pick.canSelectCharacter()) {
      characterSelections[characterId] = Math.min(Number.MAX_SAFE_INTEGER, (characterSelections[characterId] || 0) + 1);
      try { saveHistory(); } catch (_) {}
    }
    window.LeagueListening.recordCharacterSelection(characterId, selectionOptions);
  };
  pick.recordShown = (id) => {
    if (!playable.some((item) => item.id === id) || excluded.has(id)) return false;
    if (!shownVideoIds.has(id)) {
      shownVideoIds.add(id);
      try { saveHistory(); } catch (_) {}
    }
    return true;
  };
  pick.complete = (id) => {
    const item = playable.find((candidate) => candidate.id === id);
    if (!item || excluded.has(id)) return;
    if (selectedCharacterVideoId === id) {
      selectedCharacterVideoId = null;
      window.LeagueListening.recordCharacterVideoCompletion();
    }
    shown.add(id);
    if (priorityItems.includes(item)) priorityShown.add(id);
    pool = pool.filter((candidate) => candidate.id !== id);
    priorityPool = priorityPool.filter((candidate) => candidate.id !== id);
    saveHistory();
  };
  pick.remove = (id) => {
    if (selectedCharacterVideoId === id) selectedCharacterVideoId = null;
    pool = pool.filter((item) => item.id !== id);
    priorityPool = priorityPool.filter((item) => item.id !== id);
    excluded.add(id);
    saveHistory();
  };
  pick.hasPendingPriority = () => { if (correctOptionMode) { if (!ratingSelectionEnabled) return false; refillCorrectOptionPool(); return pool.some((item) => priorityItems.includes(item)); } refillRegularPool(); return priorityPool.length > 0; };
  pick.availableCharacterIds = () => {
    if (correctOptionMode) refillCorrectOptionPool(); else refillRegularPool();
    return new Set([...priorityPool, ...pool].flatMap((item) => Array.isArray(item.characterIds) ? item.characterIds : []));
  };
  pick.pickForCharacter = (characterId, type, selectionOptions) => {
    if (correctOptionMode) refillCorrectOptionPool(); else refillRegularPool();
    const matchingItems = [...new Set([...priorityPool, ...pool])].filter((item) => item.characterIds?.includes(characterId));
    const canonical = canonicalCandidates(characterId, matchingItems);
    const priorityMatches = matchingItems.filter(isTopRatedVideo);
    const highestRating = Math.max(...matchingItems.map(getVideoRating));
    const candidates = priorityMatches.length ? priorityMatches : ratingSelectionEnabled ? matchingItems.filter((item) => getVideoRating(item) === highestRating) : matchingItems;
    const choices = canonical.length ? canonical : candidates;
    const item = choices[Math.floor(Math.random() * choices.length)] || null;
    if (!item) return null;
    selectedCharacterVideoId = item.id;
    recordCharacterSelection(characterId, selectionOptions);
    pool = pool.filter((candidate) => candidate.id !== item.id);
    priorityPool = priorityPool.filter((candidate) => candidate.id !== item.id);
    return item;
  };

  if (options.omni || options.correctOrder) {
    const compareOrderItems = (left, right) => {
      const lineCount = window.LeagueListening.correctOrderPreference(left) - window.LeagueListening.correctOrderPreference(right);
      if (lineCount) return lineCount;
      const leftPriority = priorityItems.includes(left), rightPriority = priorityItems.includes(right);
      if (leftPriority !== rightPriority) return leftPriority ? -1 : 1;
      if (leftPriority) return 0;
      return getVideoRating(right) - getVideoRating(left);
    };
    const compareTranslationItems = (left, right) => {
      const leftPriority = priorityItems.includes(left), rightPriority = priorityItems.includes(right);
      if (leftPriority !== rightPriority) return leftPriority ? -1 : 1;
      if (leftPriority) return 0;
      const preferred = item => [2, 3].includes(window.LeagueListening.getCorrectOrderLines(item).length);
      return getVideoRating(right) - getVideoRating(left) || Number(preferred(right)) - Number(preferred(left));
    };
    const compareHearItems = (left, right) => getVideoRating(right) - getVideoRating(left) ||
      [2, 3, 1, 4, 5].indexOf(Math.max(1, window.LeagueListening.getCorrectOrderLines(left).length)) - [2, 3, 1, 4, 5].indexOf(Math.max(1, window.LeagueListening.getCorrectOrderLines(right).length));
    const omniCandidates = (type = options.correctOrder ? "correct-order" : undefined, unfiltered = false) => {
      refillRegularPool();
      const matchesType = item => (!options.omni || isMixedQuestionTypeAllowed(item, type)) && window.LeagueListening.canUseOmniType(item, type);
      let candidates = [...priorityPool, ...pool].filter(matchesType);
      if (friendMode && !candidates.length) {
        const replayable = playable.filter(item => !excluded.has(item.id) && matchesType(item));
        if (replayable.length) {
          replayable.forEach(item => { shown.delete(item.id); priorityShown.delete(item.id); });
          priorityPool = shuffle(priorityItems.filter(item => !excluded.has(item.id) && !watched(item)));
          pool = orderRegularItems(availableRegularItems().filter(item => !watched(item)));
          saveHistory();
          candidates = [...priorityPool, ...pool].filter(matchesType);
        }
      }
      if (unfiltered) return candidates;
      if (options.omni && !window.__oliviasMovieMemoriesFriendMode && type !== "correct-order" && type !== "translation" && type !== "hear-click") {
        const shorterItems = candidates.filter((item) => ![4, 5].includes(window.LeagueListening.getCorrectOrderLines(item).length));
        if (shorterItems.length) candidates = candidates.filter(item => isTopRatedVideo(item) || shorterItems.includes(item));
      }
      const available = candidates;
      return (window.__oliviasMovieMemoriesFriendMode ? available : shuffle(available)).sort((left, right) => {
        if (type === "correct-order") return compareOrderItems(left, right);
        if (type === "hear-click") return compareHearItems(left, right);
        if (type === "translation" && !window.__oliviasMovieMemoriesFriendMode) return compareTranslationItems(left, right);
        const leftPriority = priorityItems.includes(left), rightPriority = priorityItems.includes(right);
        if (leftPriority || rightPriority) return Number(rightPriority) - Number(leftPriority);
        return getVideoRating(right) - getVideoRating(left) || (type === "correct-order" ? window.LeagueListening.correctOrderPreference(left) - window.LeagueListening.correctOrderPreference(right) : 0) || (window.__oliviasMovieMemoriesFriendMode ? playable.indexOf(left) - playable.indexOf(right) : 0);
      });
    };
    pick.availableQuestionTypes = () => ["hear-click", "word", "true-false", "correct-order"].filter((type) => omniCandidates(type).length);
    const takeOmniItem = (item) => {
      if (item) { pool = pool.filter((candidate) => candidate.id !== item.id); priorityPool = priorityPool.filter((candidate) => candidate.id !== item.id); }
      return item;
    };
    pick.hasPendingPriority = (type = options.correctOrder ? "correct-order" : undefined) => omniCandidates(type).some((item) => priorityItems.includes(item));
    pick.availableCharacterIds = (type = options.correctOrder ? "correct-order" : undefined) => new Set([...omniCandidates(type), ...omniCandidates(type, true).filter(item => item.characterIds?.some(id => canonicalCandidates(id, [item]).length))].flatMap((item) => Array.isArray(item.characterIds) ? item.characterIds : []));
    pick.pickForQuestionType = (type) => {
      selectedCharacterVideoId = null;
      return takeOmniItem(omniCandidates(type)[0] || null);
    };
    pick.pickForCharacter = (characterId, type = options.correctOrder ? "correct-order" : undefined, selectionOptions) => {
      const matching = omniCandidates(type).filter((item) => item.characterIds?.includes(characterId));
      const canonical = canonicalCandidates(characterId, omniCandidates(type, true)).filter(item => type !== "correct-order" || window.LeagueListening.correctOrderPreference(item) === window.LeagueListening.correctOrderPreference(matching[0]));
      if (!matching.length && !canonical.length) return null;
      const highestRating = getVideoRating(matching[0]);
      const priorityMatches = matching.filter(isTopRatedVideo);
      let candidates = priorityMatches.length ? priorityMatches : ratingSelectionEnabled ? matching.filter((item) => getVideoRating(item) === highestRating) : matching;
      if (type === "correct-order") candidates = matching.filter((item) => compareOrderItems(item, matching[0]) === 0);
      if (type === "hear-click") candidates = matching.filter((item) => compareHearItems(item, matching[0]) === 0);
      if (type === "translation" && !window.__oliviasMovieMemoriesFriendMode) candidates = matching.filter(item => compareTranslationItems(item, matching[0]) === 0);
      const choices = canonical.length ? canonical : candidates;
      const item = choices[Math.floor(Math.random() * choices.length)];
      selectedCharacterVideoId = item.id;
      recordCharacterSelection(characterId, selectionOptions);
      return takeOmniItem(item);
    };
  }
  return pick;
}

Object.assign(window.LeagueListening, { getPlayableItems, createRandomItemPicker, getVideoRating, isMixedQuestionTypeAllowed, isTopRatedVideo });
})();
