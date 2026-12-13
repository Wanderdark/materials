(() => {
  const TC = window.TeamChallengers;

  function shuffle(items) {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function shuffleQuestionOptions(question) {
    if (question.template === "quizTrueFalse") return { ...question, options: [...question.options] };
    const shuffled = shuffle(question.options.map((text, originalIndex) => ({ text, originalIndex, portrait: question.optionPortraits?.[originalIndex] })));
    const answer = shuffled.findIndex((option) => option.originalIndex === question.answer);
    return {
      ...question,
      options: shuffled.map((option) => option.text),
      answer,
      ...(question.optionPortraits ? { optionPortraits: shuffled.map((option) => option.portrait) } : {})
    };
  }

  function createQuestionPicker(questions, selection = questions[0]) {
    function questionHistoryKey(question) {
      const scope = `${TC.friendMode ? "studentFriend:" : ""}teamChallengers${selection?.mode === "quiz" ? "Quiz" : ""}SeenQuestionIdsV1`;
      const grade = Number(selection?.grade ?? question?.grade), unit = Number(question?.unit ?? selection?.unit);
      return Number.isInteger(grade) && Number.isInteger(unit) ? `${scope}:${grade}:${unit}` : selection?.mode === "quiz" ? scope : `${scope}:${selection?.grade}:${selection?.unit}`;
    }
    const historyKeys = [...new Set((questions.length ? questions : [selection]).map(questionHistoryKey))];
    const seenByKey = new Map();
    const seenIds = new Set();
    const consumedIds = new Set();
    function readHistory() {
      historyKeys.forEach((key) => {
        try {
          const saved = JSON.parse(localStorage.getItem(key) || "[]");
          if (Array.isArray(saved)) { const ids = new Set(saved.filter((id) => typeof id === "string")); seenByKey.set(key, ids); ids.forEach((id) => seenIds.add(id)); }
        } catch {}
      });
    }
    readHistory();
    let reviewQueue = [];
    let priorityOneQueue = [];
    let priorityTwoQueue = [];
    let regularQueue = [];
    let previousId = "";

    function shuffleQueue(items) {
      const queue = shuffle(items);
      if (queue.length > 1 && queue[0].id === previousId) [queue[0], queue[1]] = [queue[1], queue[0]];
      return queue;
    }

    function activeQueue() {
      readHistory();
      const unseen = (question) => question.reviewFirst === true || !seenIds.has(question.id);
      priorityOneQueue = priorityOneQueue.filter(unseen); priorityTwoQueue = priorityTwoQueue.filter(unseen); regularQueue = regularQueue.filter(unseen);
      if (!reviewQueue.length && !priorityOneQueue.length && !priorityTwoQueue.length && !regularQueue.length) {
        const remaining = questions.filter((question) => unseen(question) && (question.reviewFirst === true || !consumedIds.has(question.id)));
        reviewQueue = remaining.filter((question) => question.reviewFirst === true);
        priorityOneQueue = shuffleQueue(remaining.filter((question) => (question.priority === 1 || question.priority === true) && question.reviewFirst !== true));
        priorityTwoQueue = shuffleQueue(remaining.filter((question) => question.priority === 2 && question.reviewFirst !== true));
        regularQueue = shuffleQueue(remaining.filter((question) => question.priority !== 1 && question.priority !== 2 && question.priority !== true && question.reviewFirst !== true));
      }
      return reviewQueue.length ? reviewQueue : priorityOneQueue.length ? priorityOneQueue : priorityTwoQueue.length ? priorityTwoQueue : regularQueue;
    }

    const pick = (difficulty, eligible) => {
      activeQueue();
      const matches = (question) => (difficulty === undefined || question.difficulty === difficulty) && (!eligible || eligible(question));
      const queue = [reviewQueue, priorityOneQueue, priorityTwoQueue, regularQueue].find((items) => items.some(matches)) || [];
      const index = queue.findIndex(matches);
      if (index < 0) return undefined;
      const [question] = queue.splice(index, 1);
      if (question) consumedIds.add(question.id);
      previousId = question?.id || "";
      return question;
    };
    pick.hasEligible = (eligible) => {
      activeQueue();
      return [reviewQueue, priorityOneQueue, priorityTwoQueue, regularQueue].some((items) => items.some(eligible));
    };
    pick.availableDifficulties = () => {
      activeQueue();
      return [...new Set([...reviewQueue, ...priorityOneQueue, ...priorityTwoQueue, ...regularQueue].map((question) => question.difficulty))];
    };
    pick.peekReview = () => activeQueue().find((question) => question.reviewFirst === true);
    pick.recordShown = (question) => {
      if (question.reviewFirst === true) return true;
      readHistory(); seenIds.add(question.id);
      const key = questionHistoryKey(question), ids = seenByKey.get(key) || new Set(); ids.add(question.id); seenByKey.set(key, ids);
      try { localStorage.setItem(key, JSON.stringify([...ids])); return true; } catch { return false; }
    };
    pick.resetHistory = () => {
      try { historyKeys.forEach((key) => localStorage.removeItem(key)); } catch { return false; }
      seenIds.clear(); seenByKey.clear(); consumedIds.clear(); previousId = "";
      reviewQueue = []; priorityOneQueue = []; priorityTwoQueue = []; regularQueue = [];
      return true;
    };
    return pick;
  }

  function buildQuestionCatalog(questions) {
    const ids = new Set();
    questions.forEach((question) => {
      if (typeof question.id !== "string" || !question.id.trim() || ids.has(question.id)) throw new Error("Every question must have a unique, non-empty ID.");
      ids.add(question.id);
    });
    const grades = new Map();
    questions.forEach((question) => {
      const grade = Number(question.grade);
      const unit = Number(question.unit);
      if (!Number.isInteger(grade) || !Number.isInteger(unit)) return;
      if (!grades.has(grade)) grades.set(grade, new Map());
      const units = grades.get(grade);
      if (!units.has(unit)) units.set(unit, { unit, count: 0, title: question.unitTitle || "" });
      units.get(unit).count += 1;
    });
    return [...grades.entries()].sort(([a], [b]) => a - b).map(([grade, units]) => ({
      grade,
      units: [...units.values()].sort((a, b) => a.unit - b.unit)
    }));
  }

  function filterQuestions(questions, selection) {
    const units = new Set((Array.isArray(selection.units) ? selection.units : [selection.unit]).map(Number));
    return questions.filter((question) => Number(question.grade) === Number(selection.grade)
      && units.has(Number(question.unit)));
  }

  Object.assign(TC, { buildQuestionCatalog, createQuestionPicker, filterQuestions, shuffleQuestionOptions });
})();
