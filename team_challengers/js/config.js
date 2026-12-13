window.TeamChallengers = window.TeamChallengers || {};

window.TeamChallengers.CONFIG = Object.freeze({
  defaultGroupCount: 2,
  groupColors: Object.freeze(["purple", "cyan", "pink"]),
  groupDefaults: Object.freeze(["TEAM A", "TEAM B", "TEAM C"]),
  wheelSegments: Object.freeze([20, 40, 10, 30, 50, 20, 40, 30, 10, 20, 100, 40, 30, 20, 50, 10, 30, 40, 20, 30]),
  alternativeWheelSegments: Object.freeze([40, 50, 30, 40, 50, 40, 20, 50, 40, 30, 100, 50, 40, 50, 40, 30, 50, 40, 50, 40]),
  alternativeWheelJackpotChance: 0.01,
  wheelSpinMs: 4800,
  answerTimerSeconds: 32,
  rosterPointsPerStar: 2
});
