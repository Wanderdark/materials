(() => {
  "use strict";
  const L = window.LeagueListening;
  const types = ["translation", "word", "true-false", "correct-order"];
  const bagKey = "oliviasMovieMemoriesStudentQuestionTypesV1";
  const watchedKey = "oliviasMovieMemoriesWatchedV1";
  function createStudentMixedPicker(items) {
    const eligible = (item, type) => L.isMixedQuestionTypeAllowed(item, type) && L.canUseOmniType(item, type);
    const playable = L.getPlayableItems(items).filter(item => types.some(type => eligible(item, type)));
    const availableTypes = types.filter(type => playable.some(item => eligible(item, type)));
    const excluded = new Set();
    let watched = new Set(), bag = [], pendingType = null, selectedCharacterVideoId = null;
    try {
      const saved = JSON.parse(localStorage.getItem(watchedKey) || "[]");
      if (Array.isArray(saved)) watched = new Set(saved);
    } catch (_) {}
    try {
      const saved = JSON.parse(localStorage.getItem(bagKey) || "[]");
      if (Array.isArray(saved) && saved.every(type => types.includes(type)) && new Set(saved).size === saved.length) bag = saved;
    } catch (_) {}
    const saveBag = () => { try { localStorage.setItem(bagKey, JSON.stringify(bag)); } catch (_) {} };
    const saveWatched = () => { try { localStorage.setItem(watchedKey, JSON.stringify([...watched])); } catch (_) {} };
    function refill() {
      let remaining = playable.filter(item => !excluded.has(item.id) && !watched.has(item.id));
      if (!remaining.length && playable.some(item => !excluded.has(item.id))) {
        watched.clear(); saveWatched();
        remaining = playable.filter(item => !excluded.has(item.id));
      }
      return remaining;
    }
    let pool = refill();
    function compare(left, right, type) {
      if (type === "correct-order") {
        const tier = item => {
          const count = L.getCorrectOrderLines(item).length;
          return count >= 4 ? 0 : count === 3 ? 1 : 2;
        };
        const difference = tier(left) - tier(right);
        if (difference) return difference;
      }
      const priority = item => item.priority != null && String(item.priority).trim() !== "" &&
        Number.isInteger(Number(item.priority)) && Number(item.priority) >= 0 ? Number(item.priority) : Infinity;
      const leftPriority = priority(left), rightPriority = priority(right);
      if (leftPriority !== rightPriority) return leftPriority < rightPriority ? -1 : 1;
      return Number.isFinite(leftPriority) ? 0 : L.getVideoRating(right) - L.getVideoRating(left);
    }
    function prepareQuestionType() {
      if (!pool.length) pool = refill();
      const available = availableTypes.filter(type => playable.some(item => !excluded.has(item.id) && eligible(item, type)));
      if (!available.length) return null;
      if (!bag.some(type => available.includes(type))) bag = L.shuffleMiniGameItems(available);
      pendingType = pendingType && available.includes(pendingType) ? pendingType : bag.find(type => available.includes(type));
      return pendingType;
    }
    function candidatesFor(type) {
      let candidates = pool.filter(item => eligible(item, type));
      if (!candidates.length) candidates = playable.filter(item => !excluded.has(item.id) && eligible(item, type));
      return candidates;
    }
    function take(item, type, characterId = null) {
      if (!item) return null;
      const question = L.createOmniQuestion(item, type);
      if (!question) return null;
      pool = pool.filter(entry => entry.id !== item.id);
      bag = bag.filter(entry => entry !== type); saveBag();
      pendingType = null;
      selectedCharacterVideoId = characterId ? item.id : null;
      if (characterId) L.recordCharacterSelection(characterId);
      return question;
    }
    function pick() {
      const type = prepareQuestionType();
      return type ? take(L.shuffleMiniGameItems(candidatesFor(type)).sort((left, right) => compare(left, right, type))[0], type) : null;
    }
    pick.prepareQuestionType = prepareQuestionType;
    pick.canSelectCharacter = () => true;
    pick.availableCharacterIds = (type = prepareQuestionType()) => new Set(candidatesFor(type).flatMap(item => item.characterIds || []));
    pick.pickForQuestionType = type => take(L.shuffleMiniGameItems(candidatesFor(type)).sort((left, right) => compare(left, right, type))[0], type);
    pick.pickForCharacter = (characterId, type = prepareQuestionType()) => {
      const candidates = candidatesFor(type).filter(item => item.characterIds?.includes(characterId));
      return take(L.shuffleMiniGameItems(candidates).sort((left, right) => compare(left, right, type))[0], type, characterId);
    };
    pick.complete = id => {
      if (!playable.some(item => item.id === id)) return;
      if (selectedCharacterVideoId === id) { selectedCharacterVideoId = null; L.recordCharacterVideoCompletion(); }
      watched.add(id); pool = pool.filter(item => item.id !== id); saveWatched();
    };
    pick.remove = id => { if (selectedCharacterVideoId === id) selectedCharacterVideoId = null; excluded.add(id); pool = pool.filter(item => item.id !== id); };
    return pick;
  }
  Object.assign(L, { createStudentMixedPicker });
})();
