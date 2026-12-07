/* Competition UI. Team names, roster APIs, turn state and final awards reuse League of Listening. */
(() => {
  "use strict";
  const L = window.LeagueListening;
  const $ = id => document.getElementById(id);
  const escape = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));
  const key = student => String(typeof student === "string" ? student : student?.name || "").trim().replace(/\s+/g, " ").toLocaleLowerCase("tr-TR");
  const params = new URLSearchParams(location.search);
  const bank = window.QuizCompetitionBanks[params.get("bank") || "g7u4"];
  let groups = [[], [], []], names = ["TEAM 1", "TEAM 2", "TEAM 3"], groupCount = 2, classroomId = "";
  let game = null, timer = null, transferDone = false, transferring = false, temporaryQuickPlay = false;
  let revealPending = false;
  const isQuickPlay = () => temporaryQuickPlay || window.ClassQuickPlay?.isActive();
  const activeGroups = () => groups.slice(0, groupCount);
  const sounds = { correct: new Audio("../olivias_movie_memories/assets/sounds/correct.mp3"), wrong: new Audio("../olivias_movie_memories/assets/sounds/wrong.mp3"), final: new Audio("../olivias_movie_memories/assets/sounds/final.mp3") };
  const play = type => { sounds[type].currentTime = 0; sounds[type].play().catch(() => {}); };
  const status = message => { $("roster-status").textContent = message; };
  const scoreEffects = new Set();
  function clearScoreEffects() {
    for (const effect of scoreEffects) { effect.animation.cancel(); effect.element.remove(); }
    scoreEffects.clear();
  }
  function animatePoints(id, result) {
    const source = [...$("quiz-options").children].find(button => button.dataset.optionId === id) || $("quiz-question");
    const target = document.querySelector('.score-card[data-group-id="' + game.state.groupIndex + '"]');
    const start = source.getBoundingClientRect(), end = target.getBoundingClientRect();
    const x = start.x + start.width / 2, y = start.y + start.height / 2;
    const points = result.correct ? (game.attempt === 0 ? 100 : 50) : 0;
    const element = document.createElement("div");
    element.className = "quiz-point-float" + (result.correct ? "" : " quiz-point-zero");
    element.dataset.points = points; element.dataset.groupId = game.state.groupIndex;
    element.textContent = (points ? "+" : "") + points;
    element.setAttribute("aria-hidden", "true");
    if (result.points > points) {
      const bonus = document.createElement("small");
      bonus.textContent = "+" + (result.points - points) + " TIME";
      element.append(bonus);
    }
    element.style.left = x + "px"; element.style.top = y + "px";
    document.body.append(element);
    const frames = [];
    const finishX = end.x + end.width / 2, finishY = end.y + end.height / 2;
    const controlX = (x + finishX) / 2 - 90, controlY = Math.max(24, Math.min(y, finishY) - 140);
    for (let i = 0; i <= 30; i++) {
      const t = i / 30, u = 1 - t;
      const dx = result.correct ? u*u*x + 2*u*t*controlX + t*t*finishX - x : 20*t*t;
      const dy = result.correct ? u*u*y + 2*u*t*controlY + t*t*finishY - y : Math.max(320, window.innerHeight - y + 80)*t*t;
      const fadeStart = result.correct ? .8 : .95;
      frames.push({ offset:t, transform:"translate(-50%,-50%) translate(" + dx + "px," + dy + "px) scale(" + (result.correct ? 1.15 - .65*t : 1) + ")", opacity:t < fadeStart ? 1 : (1-t)/(1-fadeStart) });
    }
    const animation = element.animate(frames, { duration:result.correct ? 1100 : 1800, easing:result.correct ? "ease-in-out" : "ease-in" });
    const effect = { element, animation };
    scoreEffects.add(effect);
    animation.onfinish = () => {
      element.remove(); scoreEffects.delete(effect);
      if (result.correct && target.isConnected) target.animate([{transform:"scale(1)"},{transform:"scale(1.09)"},{transform:"scale(1)"}], {duration:320});
    };
  }
  function show(screen) {
    clearScoreEffects();
    clearInterval(timer); timer = null;
    $("quiz-game-header").hidden = screen !== "game";
    for (const name of ["entry", "setup", "game", "round", "final"]) $(name + "-screen").hidden = name !== screen;
    if (screen !== "final" && typeof FinalScreen !== "undefined") FinalScreen.stop();
  }
  if (!bank) {
    show("entry"); $("load-error").hidden = false; $("load-error").textContent = "This quiz could not be found.";
    $("entry-quick-play").disabled = $("entry-custom-teams").disabled = true;
    return;
  }
  $("bank-title").textContent = bank.title;
  $("question-count").textContent = bank.questions.length + " questions · " + bank.title;
  function syncSetup() {
    const selectedTeam = $("manual-student-team").value;
    $("group-name-fields").innerHTML = activeGroups().map((_, i) => '<label class="field-label">Team ' + (i + 1) + '<input data-group-name="' + i + '" maxlength="16" value="' + escape(names[i]) + '"></label>').join("");
    $("manual-student-team").innerHTML = activeGroups().map((_, i) => '<option value="' + i + '">' + escape(names[i]) + '</option>').join("");
    if ([...$("manual-student-team").options].some(option => option.value === selectedTeam)) $("manual-student-team").value = selectedTeam;
    const canPick = !isQuickPlay();
    $("team-editor").innerHTML = activeGroups().map((students, gi) => '<div class="team-edit-card team-' + gi + '"><div class="team-edit-header"><strong>' + escape(names[gi]) + ' (' + students.length + ' Players)</strong>' +
      (canPick ? '<button class="icon-button" type="button" data-pick-roster="' + gi + '" title="Choose from locked roster">👥</button>' : "") + '</div><div>' +
      (students.map((student, si) => '<button class="student-pill" type="button" data-remove-student="' + gi + ':' + si + '" title="Click to remove">' + escape(student.name) + ' ×</button>').join("") || '<span class="muted">No players yet</span>') + '</div></div>').join("");
    $("start-game-button").disabled = activeGroups().some(team => !team.length);
  }
  window.TeamNamePicker.attachInputs($("group-name-fields"), (index, name) => { names[index] = name; syncSetup(); });
  $("group-name-fields").addEventListener("input", event => {
    const index = Number(event.target.dataset.groupName);
    if (!Number.isInteger(index) || index < 0 || index >= groupCount) return;
    names[index] = event.target.value.trim() || "TEAM " + (index + 1);
    $("manual-student-team").options[index].textContent = names[index];
    $("team-editor").children[index].querySelector("strong").textContent = names[index] + " (" + groups[index].length + " Players)";
  });
  const quickPlayClass = {
    anchor: $("open-roster-button"), teamCount: () => groupCount,
    apply(teams) { temporaryQuickPlay = true; groups = teams.concat([[]]).slice(0, 3); classroomId = ""; status("QUICK PLAY CLASS - temporary students, no HUD transfer."); syncSetup(); }
  };
  window.ClassQuickPlay.register(quickPlayClass);
  function importRoster() {
    const room = L.getLockedClassroom();
    if (!room) return status("Lock a classroom from the Teacher HUD roster first.");
    if (!L.getPresentStudents(room).length) return status((room.name || "CLASS") + " has no present students today.");
    groups = L.distributeBalanced(room, groupCount).concat([[]]).slice(0, 3);
    classroomId = room.id;
    window.ClassQuickPlay.clear();
    temporaryQuickPlay = false;
    status(""); syncSetup();
  }
  function pickStudent(gi, originButton) {
    const room = L.getLockedClassroom();
    if (!room) return status("Lock a classroom from the Teacher HUD roster first.");
    if (classroomId && classroomId !== room.id && activeGroups().flat().length) return status("Remove the selected players before changing classrooms.");
    const excludeStudent = student => activeGroups().flat().some(selected => (selected.id && selected.id === student.id) || key(selected) === key(student));
    window.TeacherControl?.openStudentRosterPicker?.({
      originButton, excludeStudent,
      onSelect(student, selectedClassroomId) {
        if (gi >= groupCount || excludeStudent(student)) return;
        const teacher = window.TeacherControl;
        groups[gi].push({ id: student.id, name: student.name.trim(), avatarPath: teacher.getStudentAvatarPath?.(student) || "", level: teacher.getStudentLevel?.(student) || 1,
          hudScore: (Number(student.points) || 0) + Math.max(0, Math.floor(Number(student.stars) || 0)) * 10 });
        classroomId = selectedClassroomId;
        window.ClassQuickPlay.clear(); temporaryQuickPlay = false; status(""); syncSetup();
      }
    });
  }
  function reviewRoster() {
    if (activeGroups().some(team => !team.length)) { status("Choose at least one player for each team."); return false; }
    const selected = activeGroups().flat().filter(student => student.id);
    if (selected.length) {
      const room = L.getLockedClassroom();
      if (!room || room.id !== classroomId) { status("Restore the selected Teacher HUD classroom before starting."); return false; }
      const eligible = new Set(L.getPresentStudents(room).map(student => student.id)), assigned = new Set();
      let changed = false;
      groups = groups.map((team, gi) => gi >= groupCount ? team : team.filter(student => {
        if (!student.id) return true;
        if (!eligible.has(student.id) || assigned.has(student.id)) { changed = true; return false; }
        assigned.add(student.id); return true;
      }));
      if (changed) { syncSetup(); status("Roster or attendance changed. Please check the teams."); return false; }
    }
    if (new Set(names.slice(0, groupCount).map(name => key(name))).size !== groupCount) { status("Choose a different name for each team."); return false; }
    return true;
  }
  function beginGame() {
    if (!reviewRoster()) return;
    try { game = new window.QuizCompetition.Competition({ bank, groups: activeGroups(), names: names.slice(0, groupCount) }); }
    catch (error) { status(error.message); return; }
    transferDone = transferring = false; $("transfer-status").textContent = "";
    $("transfer-points-button").textContent = "⭐ TRANSFER ROSTER POINTS";
    $("transfer-points-button").disabled = false;
    show("game"); announce();
  }
  function renderScores() {
    const state = game.state;
    $("round-label").textContent = "ROUND " + state.round;
    $("turn-label").textContent = (state.turnsInRound + 1) + " / " + state.turnOrder.length;
    $("scoreboard").innerHTML = state.groups.map(group => '<div data-group-id="' + group.id + '" class="score-card ' + group.color + (group.id === state.groupIndex ? ' active' : '') + '"><span>' + escape(group.name) + '</span><strong>' + group.score + '</strong></div>').join("");
  }
  function announce() {
    revealPending = false;
    clearScoreEffects();
    clearInterval(timer); timer = null;
    const { group, student } = game.player();
    renderScores();
    $("active-team-chip").className = "team-chip " + group.color;
    $("active-team-chip").textContent = group.name;
    $("active-student-name").textContent = student.name;
    $("active-student-level").textContent = "LV. " + student.level;
    $("active-student-avatar").src = student.avatarPath || "../images/avatar_outline.webp";
    $("active-student-avatar").alt = student.name + " portrait";
    document.querySelector(".quiz-visual-panel").classList.add("is-ready");
    document.querySelector(".quiz-picture").hidden = true;
    $("question-image").removeAttribute("src");
    $("question-position").textContent = "QUESTION " + (game.completed + 1) + (game.current().maxAttempts === 1 ? " · 1 TRY" : "");
    $("quiz-question").textContent = student.name + ", are you ready?";
    $("ready-button").hidden = false;
    $("quiz-options").hidden = $("feedback-panel").hidden = $("answer-timer").hidden = true;
    $("quiz-options").replaceChildren();
    $("next-turn-button").hidden = true;
  }
  function startQuestion() {
    if (!game?.start()) return;
    const question = game.state.question;
    const stacked = question.optionLayout === "stacked" || (question.optionLayout !== "grid" && question.options.some(option => option.text.length > 24 || option.text.trim().split(/\s+/).length >= 4));
    $("quiz-options").classList.toggle("is-stacked", stacked);
    document.querySelector(".quiz-visual-panel").classList.remove("is-ready");
    const image = question.image || bank.image;
    if (image) $("question-image").src = image;
    else $("question-image").removeAttribute("src");
    $("question-image").alt = image ? question.imageAlt || bank.title : "";
    $("question-image").hidden = !image;
    document.querySelector(".quiz-picture").hidden = false;
    $("quiz-question").textContent = question.prompt;
    $("ready-button").hidden = true; $("quiz-options").hidden = $("answer-timer").hidden = false;
    for (const [i, option] of question.options.entries()) {
      const button = document.createElement("button");
      button.type = "button"; button.className = "quiz-option"; button.dataset.optionId = option.id;
      const letter = document.createElement("small"); letter.textContent = String.fromCharCode(65 + i) + ")";
      const text = document.createElement("span"); text.textContent = option.text;
      button.append(letter, text); button.addEventListener("click", () => answer(option.id));
      $("quiz-options").append(button);
    }
    const tick = () => { const seconds = game.secondsLeft(); $("answer-timer").textContent = seconds; $("answer-timer").classList.toggle("danger", seconds <= 5); if (!seconds) answer(null); };
    tick(); timer = setInterval(tick, 200);
  }
  function answer(id) {
    const result = game?.answer(id);
    if (!result) return;
    if (result.retry) {
      const wrong = [...$("quiz-options").children].find(button => button.dataset.optionId === id);
      wrong.disabled = true;
      wrong.classList.add("incorrect");
      animatePoints(id, result);
      $("feedback-panel").hidden = true;
      $("next-turn-button").hidden = true;
      play("wrong");
      return;
    }
    clearInterval(timer); timer = null;
    revealPending = !result.correct;
    for (const button of $("quiz-options").children) {
      button.disabled = true;
      button.classList.toggle("correct", result.correct && button.dataset.optionId === result.correctOptionId);
      button.classList.toggle("incorrect", game.rejectedOptions.has(button.dataset.optionId) || (button.dataset.optionId === id && !result.correct));
    }
    $("feedback-panel").hidden = false;
    $("next-turn-button").hidden = false;
    $("next-turn-button").textContent = revealPending ? "REVEAL" : "CONTINUE";
    renderScores(); play(result.correct ? "correct" : "wrong");
    animatePoints(id, result);
  }
  function roundScores(container, state) {
    container.innerHTML = state.groups.map(group => '<article class="round-score-team ' + group.color + '"><header><strong>' + escape(group.name) + '</strong><span>' + group.score + ' PTS</span></header><div>' +
      [...group.students].sort((a,b) => b.score-a.score || a.name.localeCompare(b.name)).map(student => '<div class="round-score-student"><strong>' + escape(student.name) + '</strong><span>' + student.score + ' PTS</span></div>').join("") + '</div></article>').join("");
  }
  function nextPlayer() {
    if (revealPending) {
      revealPending = false;
      for (const button of $("quiz-options").children) {
        button.classList.toggle("correct", button.dataset.optionId === game.state.question.correctOptionId);
      }
      $("next-turn-button").textContent = "CONTINUE";
      return;
    }
    const next = game?.next();
    if (!next) return;
    if (next === "roundComplete") {
      show("round"); $("round-complete-title").textContent = "ROUND " + game.state.round + " COMPLETE";
      $("round-complete-message").textContent = "Every player has had one turn. Continue for more random questions, or finish the game.";
      roundScores($("round-scoreboard"), game.state);
    } else announce();
  }
  function finishGame() {
    game.finish(); show("final");
    const state = game.state, awards = game.awards();
    const rankedGroups = [...state.groups].sort((a,b) => b.score-a.score);
    const score = rankedGroups[0].score, winners = rankedGroups.filter(group => group.score === score);
    $("winner-team-name").textContent = winners.length > 1 ? winners.map(group => group.name).join(" & ") + " DRAW!" : winners[0].name + " WINS!";
    $("winner-team-score").textContent = score + (winners.length > 1 ? " game points each" : " game points");
    $("final-team-scores").innerHTML = rankedGroups.map(group => '<div class="summary-row"><span>' + escape(group.name) + '</span><strong>' + group.score + '</strong></div>').join("");
    $("final-student-scores").innerHTML = state.groups.flatMap(group => group.students.map(student => ({...student, groupName:group.name}))).sort((a,b) => b.score-a.score || a.name.localeCompare(b.name)).map(student => {
      const award = awards.find(item => student.id ? item.studentId === student.id : item.name === student.name);
      return '<div class="summary-row"><span>' + escape(student.name) + '<small>' + escape(student.groupName) + ' · <b class="hud-award">+' + (award?.points || 0) + ' POINTS</b></small></span><strong>' + student.score + '</strong></div>';
    }).join("");
    $("transfer-points-button").disabled = !classroomId || isQuickPlay() || transferDone;
    if (!classroomId) $("transfer-status").textContent = "Temporary players: no HUD transfer.";
    play("final");
    if (typeof FinalScreen !== "undefined") { FinalScreen.start(); FinalScreen.applyRays(document.querySelector(".winner-ann")); }
  }
  function transferPoints() {
    if (!game?.finished || transferDone || transferring || !classroomId || isQuickPlay()) return;
    const room = L.getLockedClassroom();
    if (!room || room.id !== classroomId) { $("transfer-status").textContent = "Restore the selected Teacher HUD classroom before transferring."; return; }
    transferring = true; $("transfer-points-button").disabled = true;
    try {
      const result = L.transferRosterPoints(game.state.groups, classroomId, game.ratio());
      transferDone = Boolean(result.awarded?.length);
      $("transfer-points-button").textContent = transferDone ? "✓ POINTS TRANSFERRED" : "NO POINTS TO TRANSFER";
      $("transfer-status").textContent = result.missing?.length ? "Not found in roster: " + result.missing.join(", ") : "";
    } catch (_) { $("transfer-status").textContent = "Points could not be transferred. Please try again."; }
    finally { transferring = false; $("transfer-points-button").disabled = transferDone; }
  }
  $("entry-custom-teams").addEventListener("click", () => { show("setup"); syncSetup(); });
  $("entry-quick-play").addEventListener("click", () => {
    groupCount = 2; names = ["TEAM A","TEAM B","TEAM 3"];
    if (typeof window.ClassQuickPlay.start === "function") window.ClassQuickPlay.start(16, quickPlayClass);
    else quickPlayClass.apply(window.ClassQuickPlay.createTeams(16, groupCount));
    beginGame();
  });
  document.querySelectorAll("[data-group-count]").forEach(button => button.addEventListener("click", () => {
    const count = Number(button.dataset.groupCount);
    if (count === 2 && groupCount === 3) { groups[1].push(...groups[2]); groups[2] = []; }
    groupCount = count;
    document.querySelectorAll("[data-group-count]").forEach(b => b.classList.toggle("is-selected", b === button));
    syncSetup();
  }));
  $("open-roster-button").addEventListener("click", importRoster);
  $("team-editor").addEventListener("click", event => {
    const pick = event.target.closest("[data-pick-roster]");
    if (pick) return pickStudent(Number(pick.dataset.pickRoster), pick);
    const remove = event.target.closest("[data-remove-student]");
    if (remove) { const [gi,si] = remove.dataset.removeStudent.split(":").map(Number); groups[gi].splice(si,1); syncSetup(); }
  });
  function addStudent() {
    const name = $("manual-student-input").value.trim().replace(/\s+/g, " ");
    if (!name) return;
    if (activeGroups().flat().some(student => key(student) === key(name))) return status("This player is already on a team.");
    groups[Number($("manual-student-team").value) || 0].push({name, level:1, avatarPath:""});
    $("manual-student-input").value = ""; status(""); syncSetup();
  }
  $("add-student-button").addEventListener("click", addStudent);
  $("manual-student-input").addEventListener("keydown", event => { if (event.key === "Enter") addStudent(); });
  $("start-game-button").addEventListener("click", beginGame);
  $("ready-button").addEventListener("click", startQuestion);
  $("next-turn-button").addEventListener("click", nextPlayer);
  $("continue-round-button").addEventListener("click", () => { if (game.continueRound()) { show("game"); announce(); } });
  $("finish-game-button").addEventListener("click", finishGame);
  $("transfer-points-button").addEventListener("click", transferPoints);
  $("new-game-button").addEventListener("click", () => { Object.values(sounds).forEach(sound => sound.pause()); show("setup"); game = null; syncSetup(); });
  $("exit-game-button").addEventListener("click", () => { if (confirm("Exit the game and return to setup?")) { show("setup"); game = null; } });
  $("entry-screen").addEventListener("keydown", event => {
    if (event.key !== "Tab") return;
    const buttons = [...$("entry-screen").querySelectorAll("button")];
    const index = buttons.indexOf(document.activeElement);
    event.preventDefault();
    buttons[(index + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length].focus();
  });
  $("active-student-avatar").addEventListener("error", event => { if (!event.currentTarget.src.endsWith("/avatar_outline.webp")) event.currentTarget.src = "../images/avatar_outline.webp"; });
  window.addEventListener("pagehide", () => { clearInterval(timer); Object.values(sounds).forEach(sound => sound.pause()); if (typeof FinalScreen !== "undefined") FinalScreen.stop(); });
  syncSetup();
  $("entry-quick-play").focus();
})();
