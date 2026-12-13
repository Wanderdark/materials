(() => {
  "use strict";
  const L = window.LeagueListening = window.LeagueListening || {};
  const video = document.querySelector("#listening-video");
  const sliders = [...document.querySelectorAll("[data-video-speed]")];
  const levels = [85, 93, 100];
  let percent = 100, baseRate = 1;
  function apply() {
    video.defaultPlaybackRate = percent / 100;
    video.playbackRate = baseRate * percent / 100;
    video.preservesPitch = true;
  }
  function setVideoPlaybackBaseRate(rate) {
    baseRate = Number.isFinite(rate) && rate > 0 ? rate : 1;
    apply();
  }
  function setSpeed(value) {
    const numeric = Number(value);
    percent = Number.isFinite(numeric) ? levels.reduce((nearest, level) => Math.abs(level - numeric) < Math.abs(nearest - numeric) ? level : nearest, 100) : 100;
    sliders.forEach(slider => {
      slider.value = String(levels.indexOf(percent));
      slider.setAttribute("aria-valuetext", "%" + percent);
      slider.closest("label").querySelector("output").textContent = "%" + percent;
    });
    apply();
  }
  sliders.forEach(slider => slider.addEventListener("input", () => setSpeed(levels[Number(slider.value)])));
  video.addEventListener("loadedmetadata", apply);
  Object.assign(L, { setVideoPlaybackSpeed: setSpeed, setVideoPlaybackBaseRate, getVideoPlaybackBaseRate: () => baseRate, getVideoPlaybackSpeed: () => percent / 100 });
  setSpeed(100);
})();
