(() => {
  window.LeagueListening = window.LeagueListening || {};
  const STORAGE_KEY = "oliviasMovieMemoriesCharacterPopularityV1";
  const count = (value) => Number.isFinite(Number(value)) ? Math.max(0, Math.floor(Number(value))) : 0;
  function readPopularity() {
    try {
      const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return { completedVideos: count(data?.completedVideos), selections: data?.selections && typeof data.selections === "object" && !Array.isArray(data.selections) ? data.selections : {},
        randomSelections: data?.randomSelections && typeof data.randomSelections === "object" && !Array.isArray(data.randomSelections) ? data.randomSelections : {} };
    } catch (_) { return { completedVideos: 0, selections: {}, randomSelections: {} }; }
  }
  function savePopularity(data) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (_) {}
  }
  function recordCharacterSelection(id, { random = false } = {}) {
    if (typeof id !== "string" || !/^[a-z]+$/.test(id)) return;
    const data = readPopularity();
    const selections = random ? data.randomSelections : data.selections;
    selections[id] = count(selections[id]) + 1;
    savePopularity(data);
  }
  function getCharacterSelectionCount(id) {
    const data = readPopularity();
    return count(data.selections[id]) + count(data.randomSelections[id]);
  }
  function recordCharacterVideoCompletion() {
    const data = readPopularity();
    data.completedVideos += 1;
    savePopularity(data);
  }
  function getCharacterPopularity(id) {
    const data = readPopularity();
    const selections = count(data.selections[id]);
    const visible = data.completedVideos >= 50, progress = Math.min(36, Math.floor(selections / 5));
    const purpleStars = visible ? Math.max(0, progress - 24) : 0;
    return { selections, visible, stars: visible ? Math.min(12, progress) : 0,
      purpleStars, blueStars: visible ? Math.min(12, Math.max(0, progress - 12)) - purpleStars : 0 };
  }
  function resetCharacterPopularity() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
  }
  function renderCharacterPopularityStars(id) {
    const { stars, blueStars, purpleStars } = getCharacterPopularity(id);
    return Array.from({ length: stars }, (_, index) => {
      const angle = (45 - index * 30) * Math.PI / 180;
      const left = (50 + 50 * Math.cos(angle)).toFixed(2);
      const top = (50 + 50 * Math.sin(angle)).toFixed(2);
      const color = index < purpleStars ? " is-purple" : index < purpleStars + blueStars ? " is-blue" : "";
      return '<span class="character-popularity-star' + color + '" aria-hidden="true" style="left:' + left + '%;top:' + top + '%">★</span>';
    }).join("");
  }
  Object.assign(window.LeagueListening, { recordCharacterSelection, getCharacterSelectionCount, recordCharacterVideoCompletion, getCharacterPopularity, renderCharacterPopularityStars, resetCharacterPopularity });
})();
