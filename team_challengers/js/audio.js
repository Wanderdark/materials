(() => {
  const TC = window.TeamChallengers;
  const feedbackSounds = {
    correct: new Audio("sounds/correct.mp3"),
    wrong: new Audio("sounds/wrong.mp3"),
    cheer: new Audio("sounds/cheer.mp3"),
    cheer2: new Audio("sounds/cheer2.mp3"),
    final: new Audio("sounds/final.mp3"),
    selection: new Audio("../sounds/randomselected.wav")
  };
  const timerSound = new Audio("sounds/timer.mp3");
  Object.values(feedbackSounds).concat(timerSound).forEach((sound) => { sound.preload = "auto"; });
  let audioContext = null;
  let powerTone = null;
  let tickTimer = 0;
  let tickRun = 0;
  const karaokeMusic = new Audio();
  const vocalMusic = new Audio();
  const musicPlayers = [karaokeMusic, vocalMusic];
  musicPlayers.forEach((player) => { player.preload = "auto"; });
  let music = karaokeMusic;
  let alternateMusic = false;
  let musicQuestion = false;
  let musicSwitchRun = 0;
  let pendingMusicPosition = null;
  vocalMusic.preload = "none";
  const musicTracks = window.LeagueListening?.backgroundTracks || [];
  let musicQueue = [];
  let musicStarted = false;
  let previousTrack = "";
  let musicDucked = false;
  const musicVolume = 0.18;
  TC.backgroundMusic = music;

  function switchQuizMusic(target) {
    if (music === target) return;
    const position = pendingMusicPosition ?? (music.currentTime || 0);
    pendingMusicPosition = position;
    music.pause(); music = target; TC.backgroundMusic = music;
    const run = ++musicSwitchRun;
    const play = () => {
      if (run !== musicSwitchRun || music !== target) return;
      pendingMusicPosition = null;
      target.volume = musicVolume * (musicDucked ? 0.5 : 1);
      if (musicStarted) target.play().catch(() => {});
    };
    const resume = () => {
      if (run !== musicSwitchRun || music !== target) return;
      target.onseeked = null;
      try { target.currentTime = Math.min(position, Number.isFinite(target.duration) ? Math.max(0, target.duration - .05) : position); } catch {}
      if (target.seeking) target.onseeked = () => { target.onseeked = null; play(); };
      else play();
    };
    target.onloadedmetadata = null;
    if (target.readyState >= 1) resume();
    else target.onloadedmetadata = resume;
  }
  function syncQuizMusicVariant() { switchQuizMusic(alternateMusic && !musicQuestion ? vocalMusic : karaokeMusic); }
  function setAlternateMusic(enabled) { alternateMusic = Boolean(enabled); vocalMusic.preload = alternateMusic ? "auto" : "none"; syncQuizMusicVariant(); }
  function setQuizMusicQuestion(question) { musicQuestion = Boolean(question); syncQuizMusicVariant(); }

  function nextQuizTrack() {
    if (!musicStarted || !musicTracks.length) return;
    if (!musicQueue.length) {
      musicQueue = [...musicTracks];
      for (let i = musicQueue.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [musicQueue[i], musicQueue[j]] = [musicQueue[j], musicQueue[i]];
      }
      if (musicQueue.length > 1 && musicQueue[musicQueue.length - 1] === previousTrack) [musicQueue[0], musicQueue[musicQueue.length - 1]] = [musicQueue[musicQueue.length - 1], musicQueue[0]];
    }
    previousTrack = musicQueue.pop();
    musicSwitchRun += 1; pendingMusicPosition = null;
    musicPlayers.forEach((player) => { player.pause(); player.onloadedmetadata = null; player.onseeked = null; });
    karaokeMusic.src = previousTrack === "sidebyside.mp3" ? "assets/audio/sidebyside-karaoke.mp3" : "../song_presenter/kareoke/" + previousTrack;
    vocalMusic.src = "../song_presenter/songs/" + previousTrack;
    music = alternateMusic && !musicQuestion ? vocalMusic : karaokeMusic;
    TC.backgroundMusic = music;
    music.volume = musicVolume * (musicDucked ? 0.5 : 1);
    music.play().catch(() => {});
  }

  function startQuizMusic() {
    musicStarted = true; musicDucked = false; musicQuestion = false; syncQuizMusicVariant(); music.volume = musicVolume;
    if (music.src) music.play().catch(() => {});
    else nextQuizTrack();
  }
  function duckQuizMusic() { musicDucked = true; music.volume = musicVolume * 0.5; }
  function restoreQuizMusic() { musicDucked = false; music.volume = musicVolume; }
  function stopQuizMusic() { musicStarted = false; musicSwitchRun += 1; pendingMusicPosition = null; musicPlayers.forEach((player) => { player.pause(); player.onloadedmetadata = null; player.onseeked = null; }); }
  musicPlayers.forEach((player) => {
    player.addEventListener("ended", () => { if (music === player) nextQuizTrack(); });
    player.addEventListener("error", () => {
      if (!musicStarted || music !== player) return;
      if (player === vocalMusic) switchQuizMusic(karaokeMusic);
      else if (musicQueue.length) nextQuizTrack();
    });
  });
  Object.assign(TC, { startQuizMusic, duckQuizMusic, restoreQuizMusic, stopQuizMusic, setAlternateMusic, setQuizMusicQuestion });
  window.addEventListener("pagehide", stopQuizMusic);

  function getAudioContext() {
    if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
    return audioContext;
  }

  function prepareSpinPowerSound() {
    try { getAudioContext(); } catch {}
  }

  function updateSpinPowerSound(power) {
    try {
      const context = getAudioContext();
      const now = context.currentTime;
      if (!powerTone) {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(220, now);
        gain.gain.setValueAtTime(0, now); gain.gain.linearRampToValueAtTime(0.045, now + 0.025);
        oscillator.connect(gain); gain.connect(context.destination);
        oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
        oscillator.start(now); powerTone = { oscillator, gain, context };
      }
      powerTone.oscillator.frequency.setTargetAtTime(220 * Math.pow(4, Math.max(0, Math.min(1, power))), now, 0.025);
    } catch {}
  }

  function stopSpinPowerSound() {
    const tone = powerTone; powerTone = null;
    if (!tone) return;
    const now = tone.context.currentTime;
    tone.gain.gain.cancelScheduledValues(now);
    tone.gain.gain.setTargetAtTime(0, now, 0.008);
    tone.oscillator.stop(now + 0.035);
  }

  function playFeedbackSound(type) {
    const sound = feedbackSounds[type];
    if (!sound) return;
    sound.currentTime = 0;
    sound.play().catch(() => {});
  }

  function stopBackgroundMusic() {
    TC.backgroundMusic?.pause?.();
  }

  function playTimerSound() {
    getAudioContext();
    timerSound.currentTime = 0;
    timerSound.play().catch(() => {});
  }

  function stopTimerSound() {
    timerSound.pause();
    timerSound.currentTime = 0;
  }

  function playTimerCountdownAlert(secondsLeft) {
    const context = getAudioContext();
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(secondsLeft === 1 ? 1180 : 880, now);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    oscillator.connect(gain); gain.connect(context.destination);
    oscillator.start(now); oscillator.stop(now + 0.15);
  }

  function playWheelTick(progress) {
    const context = getAudioContext();
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "square";
    oscillator.frequency.setValueAtTime(980 - progress * 260, now);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    oscillator.connect(gain); gain.connect(context.destination);
    oscillator.start(now); oscillator.stop(now + 0.03);
  }

  function startWheelTicks(duration) {
    stopWheelTicks();
    const runId = ++tickRun;
    const startedAt = performance.now();
    const tick = () => {
      if (runId !== tickRun) return;
      const progress = Math.min(1, (performance.now() - startedAt) / duration);
      playWheelTick(progress);
      if (progress >= 1) return;
      const delay = 42 + Math.pow(progress, 2.15) * 390;
      tickTimer = window.setTimeout(tick, delay);
    };
    tick();
  }

  function stopWheelTicks() {
    tickRun += 1;
    clearTimeout(tickTimer);
    tickTimer = 0;
  }

  Object.assign(TC, { prepareSpinPowerSound, updateSpinPowerSound, stopSpinPowerSound, playFeedbackSound, playTimerCountdownAlert, playTimerSound, startWheelTicks, stopBackgroundMusic, stopTimerSound, stopWheelTicks });
})();
