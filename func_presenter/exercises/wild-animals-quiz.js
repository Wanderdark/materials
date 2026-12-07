/* A question bank can launch the same competition module from any presentation. */
window.exerciseModules = window.exerciseModules || [];
window.exerciseModules.push({
  id: "wild-animals-quiz",
  title: "QUIZ COMPETITION",
  activity: "mini-game",
  url: "../quiz_competition/index.html?bank=g7u4",
  supports(functionModule) {
    return functionModule?.id === "wild-animals" && functionModule.grade === 7 && functionModule.unit === 4;
  }
});
