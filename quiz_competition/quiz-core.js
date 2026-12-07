/* Reusable competition model. Turn order and HUD awards come from League of Listening. */
(() => {
  "use strict";
  class Competition {
    constructor({ bank, groups, names, now = Date.now, random = Math.random }) {
      if (!Array.isArray(bank?.questions) || !bank.questions.length) throw new Error("This quiz has no questions.");
      const ids = new Set();
      for (const question of bank.questions) {
        if (!question.id || ids.has(question.id) || !question.prompt || ![2,4].includes(question.options?.length) ||
            new Set(question.options.map(option => option.id)).size !== question.options.length ||
            ![1,2].includes(question.maxAttempts ?? 2) ||
            !question.options.some(option => option.id === question.correctOptionId)) throw new Error("Each question needs a unique ID, two or four choices, one correct answer and one or two attempts.");
        ids.add(question.id);
      }
      if (groups.length < 2 || groups.length > 3 || groups.some(group => !group.length)) throw new Error("Choose players for every team.");
      this.bank = bank;
      this.now = now;
      this.random = random;
      this.pool = [];
      this.currentQuestion = null;
      this.lastQuestionId = null;
      this.completed = 0;
      this.finished = false;
      this.deadline = 0;
      this.state = window.LeagueListening.createGameState({ groups, groupNames: names, itemPicker: () => this.current(), roundLimit: Infinity });
      this.state.gameMode = "quiz";
    }
    player() { return window.LeagueListening.activePlayer(this.state); }
    current() {
      if (!this.currentQuestion) {
        if (!this.pool.length) {
          this.pool = [...this.bank.questions];
          for (let i = this.pool.length - 1; i > 0; i--) {
            const j = Math.floor(this.random() * (i + 1));
            [this.pool[i], this.pool[j]] = [this.pool[j], this.pool[i]];
          }
          const last = this.pool.length - 1;
          if (last > 0 && this.pool[last].id === this.lastQuestionId) {
            [this.pool[0], this.pool[last]] = [this.pool[last], this.pool[0]];
          }
        }
        this.currentQuestion = this.pool.pop();
        this.lastQuestionId = this.currentQuestion.id;
      }
      return this.currentQuestion;
    }
    start() {
      if (this.finished || this.state.phase !== "announce") return false;
      window.LeagueListening.startQuestion(this.state, this.current());
      this.attempt = 0;
      this.rejectedOptions = new Set();
      this.state.phase = "answer";
      this.deadline = this.now() + window.LeagueListening.GAME_CONFIG.answerSeconds * 1000;
      return true;
    }
    secondsLeft() { return Math.max(0, Math.ceil((this.deadline - this.now()) / 1000)); }
    answer(optionId) {
      if (this.finished || this.state.phase !== "answer") return null;
      this.state.secondsLeft = this.secondsLeft();
      if (optionId !== null && (!this.state.question.options.some(option => option.id === optionId) || this.rejectedOptions.has(optionId))) return null;
      if (this.state.secondsLeft > 0 && optionId !== null && optionId !== this.state.question.correctOptionId && this.attempt === 0 && this.state.question.maxAttempts !== 1) {
        this.attempt = 1;
        this.rejectedOptions.add(optionId);
        return { correct: false, retry: true, points: 0 };
      }
      const result = window.LeagueListening.answerQuestion(this.state, this.state.secondsLeft > 0 ? optionId : null);
      if (!result) return null;
      if (result.correct) {
        const points = this.attempt === 0 ? 100 + this.state.secondsLeft : 50;
        const difference = points - result.points;
        const { group, student } = this.player();
        group.score += difference;
        student.score += difference;
        result.points = points;
      }
      this.completed += 1;
      return result;
    }
    next() {
      if (this.finished || this.state.phase !== "answered") return null;
      const result = window.LeagueListening.advanceTurn(this.state);
      this.currentQuestion = null;
      return result;
    }
    continueRound() {
      if (this.finished || this.state.phase !== "roundComplete") return false;
      return window.LeagueListening.continueRound(this.state);
    }
    finish() { this.finished = true; }
    ratio() {
      const completedRounds = this.state.round - (this.state.turnsInRound >= this.state.turnOrder.length ? 0 : 1);
      return { ...window.LeagueListening.GAME_CONFIG.rosterPointRatio, gamePoints: completedRounds >= 2 ? 250 : 500 };
    }
    awards() { return window.LeagueListening.getRosterPointAwards(this.state.groups, this.ratio()); }
  }
  window.QuizCompetition = { Competition };
})();
