(() => {
window.LeagueListening = window.LeagueListening || {};

const tracks = window.LeagueListening.backgroundTracks || [];
const backgroundMusicEnabled = true;
const musicPreferenceKey = "oliviasMovieMemoriesBackgroundMusicMutedV1";
const normalVolume = 0.18;
const duckedVolume = 0.04;
let musicVolume = 1;
function currentMusicVolume() { return musicVolume * (ducked ? duckedVolume : normalVolume); }
const karaokeMusic = new Audio();
const vocalMusic = new Audio();
const players = [karaokeMusic, vocalMusic];
let audio = karaokeMusic;
let alternateMusic = false, musicQuestion = false, switchRun = 0, pendingPosition = null;
karaokeMusic.preload = "auto"; vocalMusic.preload = "none";
let queue = [];
let previousTracks = [];
let started = false;
let currentTrack = "";
let ducked = false;
let muted = false;
try { muted = localStorage.getItem(musicPreferenceKey) === "1"; } catch (_) {}
players.forEach(player => { player.muted = muted; });

function switchMusic(target) {
  if (audio === target) return;
  const position = pendingPosition ?? (audio.currentTime || 0);
  pendingPosition = position;
  players.forEach(player => { player.onloadedmetadata = null; player.onseeked = null; });
  audio.pause(); audio = target;
  const run = ++switchRun;
  const play = () => {
    if (run !== switchRun || audio !== target) return;
    pendingPosition = null;
    target.volume = currentMusicVolume();
    if (started) target.play().catch(() => {});
  };
  const resume = () => {
    if (run !== switchRun || audio !== target) return;
    target.onloadedmetadata = null;
    try { target.currentTime = Math.min(position, Number.isFinite(target.duration) ? Math.max(0, target.duration - .05) : position); } catch (_) {}
    if (target.seeking) target.onseeked = () => { target.onseeked = null; play(); };
    else play();
  };
  if (target.readyState >= 1) resume(); else target.onloadedmetadata = resume;
}
function syncMusicVariant() { switchMusic(alternateMusic && !musicQuestion ? vocalMusic : karaokeMusic); }
function setAlternateBackgroundMusic(enabled) { alternateMusic = Boolean(enabled); vocalMusic.preload = alternateMusic ? "auto" : "none"; syncMusicVariant(); }
function setBackgroundMusicQuestion(question) { musicQuestion = Boolean(question); syncMusicVariant(); }

function refillQueue() { queue = [...tracks].sort(() => Math.random() - 0.5); }
function playTrack(track) {
  if (!track) return;
  currentTrack = track;
  switchRun += 1; pendingPosition = null;
  players.forEach(player => { player.pause(); player.onloadedmetadata = null; player.onseeked = null; });
  karaokeMusic.src = track === "sidebyside.mp3" ? "assets/sounds/sidebyside-karaoke.mp3" : `../song_presenter/kareoke/${track}`;
  vocalMusic.src = `../song_presenter/songs/${track}`;
  audio = alternateMusic && !musicQuestion ? vocalMusic : karaokeMusic;
  audio.volume = currentMusicVolume();
  audio.play().catch(() => {});
}
function playNext() {
  if (!started) return;
  if (!queue.length) refillQueue();
  if (currentTrack) previousTracks.push(currentTrack);
  playTrack(queue.pop());
}
function startBackgroundMusic() {
  if (!backgroundMusicEnabled) return;
  started = true;
  if (audio.src) audio.play().catch(() => {});
  else playNext();
}
function duckBackgroundMusic() { ducked = true; audio.volume = currentMusicVolume(); }
function restoreBackgroundMusic() { ducked = false; audio.volume = currentMusicVolume(); }
function cycleBackgroundMusicVolume() {
  musicVolume = [.25, .5, .75, 1].find(level => level > musicVolume) ?? .25;
  players.forEach(player => { player.volume = currentMusicVolume(); });
  return Math.round(musicVolume * 100);
}
function previousBackgroundTrack() {
  if (!previousTracks.length) return;
  if (currentTrack) queue.push(currentTrack);
  playTrack(previousTracks.pop());
}
function nextBackgroundTrack() { if (!started) { startBackgroundMusic(); return; } playNext(); }
function toggleBackgroundMusic() { muted = !muted; players.forEach(player => { player.muted = muted; }); try { localStorage.setItem(musicPreferenceKey, muted ? "1" : "0"); } catch (_) {} return muted; }
function isBackgroundMusicMuted() { return muted; }

players.forEach(player => {
  player.addEventListener("ended", () => { if (audio === player) playNext(); });
  player.addEventListener("error", () => {
    if (!started || audio !== player) return;
    if (player === vocalMusic) switchMusic(karaokeMusic);
    else if (queue.length) playNext();
  });
});
window.addEventListener("pagehide", () => {
  started = false; switchRun += 1; pendingPosition = null;
  players.forEach(player => { player.pause(); player.onloadedmetadata = null; player.onseeked = null; });
});
Object.assign(window.LeagueListening, { duckBackgroundMusic, nextBackgroundTrack, previousBackgroundTrack, restoreBackgroundMusic, startBackgroundMusic, toggleBackgroundMusic, isBackgroundMusicMuted, setAlternateBackgroundMusic, setBackgroundMusicQuestion, cycleBackgroundMusicVolume });
})();
