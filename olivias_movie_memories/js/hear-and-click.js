(() => {
  "use strict";
  const L = window.LeagueListening = window.LeagueListening || {};
  const excluded = new Set(("a an the i me my mine myself you your yours yourself yourselves he him his himself she her hers herself it its itself we us our ours ours ourselves they them their theirs themselves this that these those who whom whose which what where when why how am is are was were be been being do does did done doing have has had having can could may might must shall should will would cannot ought needn't dare let's let lets not no nor neither either yes yeah yep nope okay ok oh ah uh um hey hi hello bye please thanks thank sorry well really very quite just so too also even still already yet again then than as if because although though while unless until whether and or but for of to in on at by from with without about into over under above below between through during before after since within around across against upon out up down off away back here there now today tomorrow yesterday tonight always usually often sometimes never ever every each any some all both few many much more most less least another other only such enough lot lots one two three four five six seven eight nine ten first second third next last something anything everything nothing someone anyone everyone nobody everybody somewhere anywhere everywhere gonna wanna gotta dont doesnt didnt isnt arent wasnt werent havent hasnt hadnt cant couldnt wont wouldnt shouldnt mustnt mrs mr ms miss sir madam dad mum mom dear maybe perhaps probably actually surely certainly basically exactly absolutely especially together apart rather almost instead indeed course bit little several own same ing est hmm wow ooh monday tuesday wednesday thursday friday saturday sunday january february march april june july august september october november december").split(/\s+/));
  const distractorWords = ("apple apron autumn bakery basket beach bedroom bicycle blanket bottle bread bridge brush butterfly camera candle carrot castle ceiling chair cheese chicken cinema clock cloud coat coffee computer cookie cousin cupboard curtain dancer desert dinner dolphin drawing dress driver elephant envelope farmer feather fence firefighter flower forest fork fountain fridge garden giraffe glove guitar hammer helicopter hill holiday homework honey hospital hotel jacket jeans jelly journey juice kettle kitchen ladder lake lamp laptop leaf lemon library lion lunch magazine market meal mirror monkey mountain museum mushroom necklace newspaper notebook ocean onion orange oven painter pancake paper park parrot passport pencil penguin pepper photograph picnic pillow pizza planet playground pocket potato present printer pumpkin puzzle rabbit radio rainbow recipe restaurant river robot rocket roof ruler salad sandwich scarf scissors scooter screen shampoo shark shelf shirt shoes shoulder skirt snow snowman soap socks sofa soup spoon squirrel station strawberry street suitcase sunflower sweater swimming table teacher telephone theatre ticket tiger tomato toothbrush towel tractor train trousers turtle umbrella uniform vegetable village violin wallet waterfall watermelon weather whale window winter wolf yoghurt zebra arrive bake borrow bring build buy carry catch change check choose clean climb close collect cook count cry cut dance draw drink drive drop eat enjoy enter fall feed feel fight find finish fix fly forget freeze get give grow guess happen hate hear help hide hike hit hold hope hurt invite join jump keep kick knock laugh learn leave lend lift like listen live look lose love make meet mix move open paint pass pay pick plant play point pour practice prepare protect pull push put read remember repair repeat ride ring rise run save say search see sell send serve share shout show sing sit skate ski sleep smile speak spend stand start stay steal stop study swim take talk teach tell think throw touch travel try turn understand use visit wait wake walk want wash watch wear win wish work worry write young old beautiful bright careful cloudy cold comfortable delicious different difficult dirty easy empty expensive famous favourite fresh friendly full funny gentle golden happy heavy hungry important interesting kind large late long loud lovely lucky modern narrow new noisy quiet quick ready red ripe round safe shiny short sick silent silver slow small soft special strange strong sunny sweet tall tasty thirsty tired warm wet white wild wooden yellow angry sad black blue green purple brown pink").split(/\s+/);
  const irregularGroups = ["go went gone", "eat ate eaten", "drink drank drunk", "see saw seen", "buy bought", "bring brought", "think thought", "catch caught", "teach taught", "take took taken", "give gave given", "write wrote written", "speak spoke spoken", "break broke broken", "choose chose chosen", "drive drove driven", "ride rode ridden", "run ran", "swim swam swum", "sing sang sung", "fly flew flown", "grow grew grown", "know knew known", "throw threw thrown", "wear wore worn", "forget forgot forgotten", "get got gotten", "make made", "find found", "hear heard", "say said", "tell told", "leave left", "keep kept", "sleep slept", "feel felt", "meet met", "lose lost", "win won", "sell sold", "pay paid", "send sent", "build built", "sit sat", "stand stood", "fall fell fallen", "hold held", "read read", "child children", "person people", "man men", "woman women", "tooth teeth", "foot feet", "mouse mice", "leaf leaves", "knife knives", "wife wives", "life lives", "good better best", "bad worse worst"];
  const irregular = new Map();
  irregularGroups.forEach(group => {
    const words = group.split(" ");
    words.forEach(word => irregular.set(word, words[0]));
  });
  function wordFamily(word) {
    let value = word.toLowerCase().replace(/[’‘]/g, "'");
    value = irregular.get(value) || value;
    if (value.endsWith("ies") || value.endsWith("ied")) value = value.slice(0, -3) + "y";
    else if (value.endsWith("ing") && value.length >= 5) {
      value = value.slice(0, -3);
      if (/([bdfgmnprt])\1$/.test(value)) value = value.slice(0, -1);
    } else if (value.endsWith("ed") && value.length >= 4) {
      value = value.slice(0, -2);
      if (/([bdfgmnprt])\1$/.test(value)) value = value.slice(0, -1);
    } else if (/(ches|shes|sses|xes|zes|oes)$/.test(value)) value = value.slice(0, -2);
    else if (value.endsWith("s") && !/(ss|us|is)$/.test(value) && value.length > 3) value = value.slice(0, -1);
    value = irregular.get(value) || value;
    if (value.endsWith("e") && value.length > 3) value = value.slice(0, -1);
    return value;
  }
  // Keep vocabulary such as location words and numbers; omit grammar and interjections.
  "in on at by into over under above below between through within around across against upon out up down off away back here there next one two three four five six seven eight nine ten first second third before after since until during".split(" ").forEach(word => excluded.delete(word));
  "whoever whomever whichever whatever anybody somebody noone oneself ones else supposed got gotten oops ouch ugh huh hurray hooray ahh umm mmm yikes whoa aha nah yup goodbye alas alright gosh gee jeez eek phew cheers".split(" ").forEach(word => excluded.add(word));
  const futureVerbs = new Set("be have do get take make buy play see visit leave eat rain need look start stay run help study work watch show open fall crash miss happen finish cook come bring go fly build win lose try give turn pay wear join use spend read sleep travel swim catch ask choose find put tell walk hurt clean ride dance say paint forget jump wait cry climb save die break water explore storm butter camp collect receive live wish sing snorkel".split(" "));
  const cache = new WeakMap();
  function hearAndClickWords(item) {
    if (!item || typeof item !== "object") return null;
    if (cache.has(item)) return cache.get(item);
    const transcript = String(item.transcript || "").replaceAll("/", "");
    const lines = L.getCorrectOrderLines?.(item) || [];
    if (lines.length > 5) { cache.set(item, null); return null; }
    const text = lines.length ? lines.map(line => line.text).join(" ") : transcript.replace(/^[^:\n]{1,50}:\s*/gm, "");
    const names = new Set((item.characterIds || []).flatMap(id => String(id).toLowerCase().split(/[_ -]/)));
    lines.forEach(line => line.speaker.toLowerCase().split(/\s+/).forEach(name => names.add(name)));
    const tokens = text.match(/[a-z]+(?:['’‘][a-z]+)*/gi) || [];
    const requested = Array.isArray(item.hearandclickwords) && item.hearandclickwords.length === 3 &&
      Array.from(item.hearandclickwords).every(word => typeof word === "string")
      ? item.hearandclickwords.map(word => word.trim().toLowerCase()) : null;
    const spokenWords = new Set(tokens.map(word => word.toLowerCase()));
    const manualWords = requested && new Set(requested).size === 3 &&
      requested.every(word => /^[a-z]+$/.test(word) && spokenWords.has(word)) ? requested : null;
    const answerText = text.replace(/\bused\s+to\b/gi, " to")
      .replace(/\bgoing\s+to\s+([a-z]+)\b/gi, (phrase, verb) => futureVerbs.has(verb.toLowerCase()) ? "to " + verb : phrase);
    const answerTokens = answerText.match(/[a-z]+(?:['’‘][a-z]+)*/gi) || [];
    // Exclude names and place names within sentences from answer words.
    for (const match of text.matchAll(/[^.!?]\s+([A-Z][a-z]{2,})\b/g)) names.add(match[1].toLowerCase());
    const families = new Set(tokens.map(wordFamily));
    const words = [], seen = new Set();
    answerTokens.forEach(token => {
      const word = token.toLowerCase(), family = wordFamily(word);
      if (!/^[a-z]{3,}$/.test(word) || excluded.has(word) || names.has(word) || seen.has(family)) return;
      seen.add(family); words.push(word);
    });
    const distractorFamilies = new Set(families);
    const distractors = distractorWords.filter(word => {
      const family = wordFamily(word);
      if (distractorFamilies.has(family) || names.has(word)) return false;
      distractorFamilies.add(family);
      return true;
    });
    const selectedWords = manualWords || words;
    const result = selectedWords.length >= 3 && distractors.length >= 2 ? { words: selectedWords, distractors } : null;
    cache.set(item, result);
    return result;
  }
  function shuffle(items) {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
  function createHearAndClickQuestion(item) {
    const source = hearAndClickWords(item);
    if (!source) return null;
    const words = shuffle(source.words).slice(0, 3), distractors = shuffle(source.distractors).slice(0, 2);
    return { ...item, omniQuestionType: "hear-click", hearAndClickWords: words, hearAndClickSelected: [],
      answerOptions: shuffle([...words, ...distractors]).map((text, index) => ({ id: "hear-" + index, text })),
      correctOptionId: "__hear_complete__", blankTranscript: "", explanation: "" };
  }
  function hearAndClickShares(total) {
    total = Math.max(0, Math.round(Number(total) || 0));
    if (total % 3 === 0) return [total / 3, total / 3, total / 3];
    const first = Math.floor(total / 15) * 5;
    const second = Math.floor((total - first) / 10) * 5;
    return [first, second, total - first - second];
  }
  function selectHearAndClickWord(state, id) {
    if (state?.question?.omniQuestionType !== "hear-click" || state.phase !== "answer" || state.answered) return null;
    const option = state.question.answerOptions.find(option => option.id === id);
    if (!option) return null;
    const progress = state.hearAndClick ||= { selected: state.question.hearAndClickSelected, points: 0, shares: null };
    if (progress.selected.includes(id)) return null;
    const correct = state.question.hearAndClickWords.includes(option.text);
    if (!correct) return { correct: false, points: 0, complete: true };
    if (!progress.shares) {
      const total = L.getMixedQuestionPoints?.(state) ?? 100;
      progress.shares = hearAndClickShares(total);
      progress.multiplier = state.doubleOrNothing ? 2 : 1;
    }
    const base = progress.shares[progress.selected.length];
    const points = base * progress.multiplier;
    const { group, student } = L.activePlayer(state);
    group.score += points; student.score += base;
    progress.selected.push(id); progress.points += points;
    return { correct: true, points, complete: progress.selected.length === 3 };
  }
  function finishHearAndClickQuestion(state) {
    if (state?.question?.omniQuestionType !== "hear-click" || state.phase !== "answer" || state.answered) return null;
    state.answered = true; state.phase = "answered";
    L.recordMixedVideoType?.(state);
    const progress = state.hearAndClick;
    return { correct: progress?.selected.length === 3, points: progress?.points || 0,
      correctOptionId: state.question.correctOptionId, doubleOrNothing: Boolean(progress?.multiplier === 2) };
  }
  function resetHearAndClickView(els) {
    if (!els.answers.classList.contains("hear-click-answers")) return;
    els.answers.classList.remove("hear-click-answers", "hear-complete", "hear-failed", "hear-exiting");
    els.answers.replaceChildren(...["a", "b"].map(id => {
      const button = document.createElement("button"); button.type = "button"; button.dataset.answer = id; return button;
    }));
  }
  function showHearAndClickAnswers(els, item) {
    els.transcript.hidden = true; els.decisionOverlay.hidden = true;
    els.answerOverlay.hidden = false; els.answers.hidden = false;
    els.answers.classList.remove("correct-option-answers", "correct-order-answers", "hear-complete", "hear-failed", "hear-exiting");
    els.answers.classList.add("hear-click-answers");
    els.videoWrap.classList.remove("is-dark-stage");
    els.answers.replaceChildren(...item.answerOptions.map((option, index) => {
      const button = document.createElement("button"); button.type = "button";
      button.dataset.answer = option.id;
      button.style.setProperty("--petal-angle", index * 72 + "deg");
      button.style.setProperty("--petal-color", ["#35c9bc", "#f477a2", "#49bce6", "#f6c948", "#aa88e2"][index]);
      const word = document.createElement("span");
      word.className = "hear-petal-word"; word.textContent = option.text;
      word.style.setProperty("--word-length", option.text.length);
      button.append(word);
      button.className = "answer-card hear-click-choice";
      button.disabled = item.hearAndClickSelected.includes(option.id);
      button.classList.toggle("correct", button.disabled);
      return button;
    }));
    const core = document.createElement("span");
    core.className = "hear-flower-core"; core.setAttribute("aria-hidden", "true");
    els.answers.append(core);
    els.videoStatus.textContent = "HEAR AND CLICK · Pick the 3 words you heard. (0/3)";
    els.replay.hidden = false; els.replay.disabled = true;
    els.answerNow.disabled = true; els.overrideReplay.disabled = true;
  }
  function showHearAndClickEvidence(els, item) {
    L.showEvidenceView(String(item.transcript || "").replaceAll("/", ""), true);
    const words = new Map(item.hearAndClickWords.map((word, index) => [word.toLowerCase(), index]));
    const walker = document.createTreeWalker(els.evidenceText, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      if (node.parentElement.closest(".evidence-speaker")) return;
      const fragment = document.createDocumentFragment();
      let offset = 0;
      for (const match of node.textContent.matchAll(/[a-z]+(?:['‘][a-z]+)*/gi)) {
        const index = words.get(match[0].toLowerCase());
        if (index === undefined) continue;
        fragment.append(document.createTextNode(node.textContent.slice(offset, match.index)));
        const mark = document.createElement("mark");
        mark.className = "hear-evidence-word hear-evidence-word-" + index;
        mark.textContent = match[0];
        fragment.append(mark);
        offset = match.index + match[0].length;
      }
      if (!offset) return;
      fragment.append(document.createTextNode(node.textContent.slice(offset)));
      node.replaceWith(fragment);
    });
  }
  async function playHearAndClickExit(els) {
    const flower = els.answers, core = flower.querySelector(".hear-flower-core");
    if (!flower.classList.contains("hear-click-answers") || els.answerOverlay.hidden || flower.hidden) return true;
    flower.style.setProperty("--hear-exit-angle", getComputedStyle(flower).rotate === "none" ? "0deg" : getComputedStyle(flower).rotate);
    flower.classList.add("hear-exiting");
    await Promise.allSettled(flower.getAnimations().filter(effect => effect.animationName === "hear-flower-exit").map(effect => effect.finished));
    return flower.isConnected && flower.classList.contains("hear-exiting") && flower.contains(core);
  }
  function showHearAndClickFeedback(els, item, result, timedOut) {
    els.answers.querySelectorAll("[data-answer]").forEach(button => {
      button.disabled = true;
    });
    els.answers.classList.toggle("hear-complete", result.correct);
    els.answers.classList.toggle("hear-failed", !result.correct);
    const core = els.answers.querySelector(".hear-flower-core");
    if (core) {
      const face = document.createElement("span");
      face.className = "hear-flower-face"; face.textContent = result.correct ? "😊" : "😢";
      core.replaceChildren(face);
    }
    els.feedbackTitle.textContent = (timedOut ? "TIME'S UP" : result.correct ? "CORRECT!" : "NOT THIS TIME") + " · +" + result.points;
    els.feedbackMessage.textContent = ""; els.feedbackMessage.hidden = true;
    els.feedback.classList.toggle("not-this-time", !result.correct); els.feedback.hidden = false;
    els.evidenceReplay.hidden = false; els.evidenceReplay.disabled = false;
    els.evidenceReplay.dataset.revealPending = ""; els.evidenceReplay.textContent = "▶ EVIDENCE REPLAY";
    els.next.hidden = false; els.next.disabled = false; els.next.textContent = "CONTINUE →";
    const leaves = [...els.answers.querySelectorAll(".hear-click-choice")];
    const effects = leaves.flatMap(leaf => leaf.getAnimations()).filter(effect => result.correct
      ? effect.transitionProperty === "filter"
      : effect.animationName === "hear-leaf-fall" || effect.animationName === "hear-leaf-wither");
    if (effects.length) {
      els.feedback.hidden = true;
      Promise.allSettled(effects.map(effect => effect.finished)).then(() => {
        if (leaves[0]?.isConnected && els.answers.contains(leaves[0])) els.feedback.hidden = false;
      });
    }
  }
  Object.assign(L, { hearAndClickWords, wordFamily, createHearAndClickQuestion, hearAndClickShares,
    selectHearAndClickWord, finishHearAndClickQuestion, resetHearAndClickView,
    showHearAndClickAnswers, showHearAndClickFeedback, showHearAndClickEvidence, playHearAndClickExit });
})();
