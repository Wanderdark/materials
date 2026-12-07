# Quiz Competition

Reusable two- or four-choice classroom competition. Open index.html?bank=g7u4, or Wild Animals > EXERCISES > QUIZ COMPETITION.

## Shared League of Listening behavior

The page imports the repository's existing modules rather than changing or duplicating them:
- modules/team-name-pool.js: the same team-name fields and random name dice.
- modules/class-quick-play.js: QUICK PLAY and temporary classroom teams.
- modules/balanced-team-distribution.js and olivias_movie_memories/js/roster-adapter.js: locked-class import, today's attendance, balanced teams, HUD identities/avatars, final award calculation and TeacherControl.awardFinalPoints.
- olivias_movie_memories/js/game-state.js: interleaved team/player turns, one turn for every player per round, round continuation and scoring.
- modules/finalscreen.js and League of Listening styles.css: final effects and setup/result layouts.

Roster selection also permits choosing students individually through the same TeacherControl.openStudentRosterPicker API. Removing a player changes only the competition lineup.

First-try correct answers earn 100 plus remaining seconds. After a first incorrect selection, that option is disabled and the student gets one more selection within the original 20-second deadline. A second-try correct answer earns exactly 50 without a time bonus. A second wrong answer or timeout ends the question with zero points. HUD conversion uses the League final ratio (500 game points in the first round, 250 after two completed rounds), team/individual bonuses and repository-specific roster adapter. No HUD write happens until TRANSFER ROSTER POINTS is clicked. Transfers are guarded against repeated clicks per match. Temporary classes cannot transfer.

The entry menu is a centered overlay. The ready stage shows only the student name and portrait in the left panel; the question image appears when START QUESTION is pressed. The header uses the existing AdilHoca logo. QUICK PLAY also supports shared ClassQuickPlay versions without a start() method, using createTeams() and the competition's temporary-player guard.

Questions are shuffled and drawn without replacement. An exhausted pool is refilled and shuffled, avoiding an immediate repeat at the boundary when possible. The game continues until the teacher chooses FINISH GAME at a round boundary. A round visits students by team, then the next student from each team, exactly as the shared League state does.

## Question bank format

banks/g7u4.js contains 57 four-choice questions, 10 two-choice should/shouldn't questions and 20 True/False questions. All 30 two-choice questions allow only one attempt. All 87 questions have repository illustrations.

Register another bank on window.QuizCompetitionBanks and load its file before quiz.js. Launch with ?bank=the-bank-id. The core/UI do not need to change.

Each bank has id, title, grade, unit and questions. Each question has:
- id: unique stable ID within the bank.
- prompt: question text.
- image, imageAlt: optional illustration URL and alternative text.
- options: two or four objects, each with unique id and text.
- correctOptionId: the ID of the correct option.
- maxAttempts: 1 or 2 (default 2). A single-attempt wrong answer earns zero and goes directly to REVEAL. A correct answer still earns 100 plus remaining seconds.
- optionLayout: optional "stacked" for full-width answer rows, or "grid" for two columns. Without an override, any option longer than 24 characters or containing at least four words automatically selects stacked rows. Short answers keep the grid.

The presentation integration is an ordinary mini-game exercise descriptor, func_presenter/exercises/wild-animals-quiz.js. Add a similar descriptor for another presentation and list its ID in that presentation's exercises.

No listening videos, joker controls or mini-games are loaded into this quiz interface.

## Checks

Run node quiz_competition/tests/core.test.cjs from either repository. Tests exercise three complete random pools with unequal three-team rosters, single-attempt questions, round order, duplicate answer/next protection, timeouts, ties, awards and image existence. Browser checks use an isolated context with sound muted and a mock HUD award API; they do not change a real class roster.
