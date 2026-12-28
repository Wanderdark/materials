// G7U5 Television — existing G8U2 preference layouts and G8U3 picture matching.
(() => {
  const image = (key) => `images/television-preferences/${key}.${key === "news" ? "png" : "webp"}`;
  const scene = "images/television-preferences/ava-olivia-tv.png";
  const portrait = (name) => `../olivias_movie_memories/assets/portraits/${name.toLowerCase()}.webp`;
  const programme = (label, key, tone = "blue") => ({ label, imagePath: image(key), tone });
  const pair = (first, second) => [
    programme(first[0], first[1]), programme(second[0], second[1], "amber")
  ];
  const documentaries = ["DOCUMENTARIES", "documentary"];
  const sitcoms = ["SITCOMS", "sit-com"];
  const comedies = ["COMEDIES", "comedy"];
  const soapOperas = ["SOAP OPERAS", "soap-opera"];
  const compare = (id, data) => ({
    id,
    preferenceComparison: { scenePath: scene, sceneAlt: "Ava and Olivia choosing a TV programme", ...data }
  });
  const sentence = (id, subject, first, second, watching = false) => compare(id, {
    layout: "sentence",
    options: pair(first, second),
    sentenceTiles: [
      { text: subject, tone: "intro" },
      { text: (watching ? "WATCHING " : "") + first[0], tone: "choice", result: "correct" },
      { text: "TO", tone: "connector" },
      { text: (watching ? "WATCHING " : "") + second[0], tone: "other", result: "wrong" }
    ]
  });
  const dialogue = (id, question, speaker, answer) => compare(id, {
    layout: "dialogue",
    dialogues: [
      { name: question[0].toUpperCase(), portraitPath: portrait(question[0]), text: question[1] },
      { name: speaker.toUpperCase(), portraitPath: portrait(speaker), text: answer }
    ]
  });
  const studentQuestion = (id, first, second, forms) => ({
    id, noVisual: true,
    preferenceComparison: {
      layout: "student-question",
      question: "Which one do you prefer?",
      options: pair(first, second).map((option, index) => ({ ...option, preferForm: forms[index] })),
      answers: ["I prefer {preferredGerund} to {otherGerund}."]
    }
  });
  const matching = (id, items) => ({
    id, presenceSlide: true,
    splitImageWordMatch: {
      title: "TV PROGRAMMES",
      items: items.map(([key, label]) => ({ id: key, label, imagePath: image(key) }))
    }
  });

  const slides = [
    matching("tv-programmes-match", [
      ["news", "news"], ["documentary", "documentary"],
      ["sit-com", "sitcom"], ["soap-opera", "soap opera"],
      ["quiz-show", "quiz show"], ["talk-show", "talk show"],
      ["reality-show", "reality show"], ["commercial", "commercial"]
    ]),
    matching("tv-programmes-and-movies-match", [
      ["cartoon", "cartoon"], ["cookery", "cookery programme"],
      ["comedy", "comedy"], ["adventure", "adventure"],
      ["discussion", "discussion"], ["series", "series"],
      ["movie", "movie"], ["horror", "horror"]
    ]),
    compare("television-prefer-introduction", {
      options: pair(comedies, soapOperas),
      expressions: ["PREFER"]
    }),
    sentence("i-prefer-comedies", "I PREFER", comedies, soapOperas),
    sentence("she-prefers-comedies", "SHE PREFERS", comedies, soapOperas),
    sentence("ava-prefers-documentaries", "AVA PREFERS", documentaries, sitcoms),
    sentence("prefer-watching-programmes", "I PREFER", comedies, soapOperas, true),
    compare("question-documentaries-or-sitcoms", {
      layout: "question",
      question: "Do you prefer documentaries or sitcoms?",
      options: pair(documentaries, sitcoms)
    }),
    dialogue("ava-television-dialogue",
      ["Olivia", "Do you prefer documentaries or sitcoms?"], "Ava",
      "I prefer documentaries to sitcoms."),
    compare("question-comedies-or-soap-operas", {
      layout: "question",
      question: "Do you prefer comedies or soap operas?",
      options: pair(comedies, soapOperas)
    }),
    dialogue("olivia-television-dialogue",
      ["Ava", "Which programmes do you prefer watching?"], "Olivia",
      "I prefer watching comedies to watching soap operas."),
    studentQuestion("your-choice-news-or-cartoons",
      ["NEWS", "news"], ["CARTOONS", "cartoon"], ["the news", "cartoons"]),
    studentQuestion("your-choice-documentaries-or-reality-shows",
      documentaries, ["REALITY SHOWS", "reality-show"],
      ["watching documentaries", "watching reality shows"]),
    studentQuestion("your-choice-quiz-or-cookery",
      ["QUIZ SHOWS", "quiz-show"], ["COOKERY PROGRAMMES", "cookery"],
      ["watching quiz shows", "watching cookery programmes"])
  ];

  // First choices are copied from adilhoca_characters.yaml / viewing_preferences.primary.
  // Crosses mean other options, never a canonical dislike.
  const firstChoices = {
    Ava: "Documentary", Benjamin: "Comedies", Chloe: "Soap operas",
    Daniel: "Adventure", David: "Adventure", Hannah: "Adventure",
    Jack: "Adventure", Lucas: "Sports", Olivia: "Comedies"
  };
  const spoken = {
    Documentary: "documentaries", Comedies: "comedies", "Soap operas": "soap operas",
    Adventure: "adventure movies", Sports: "sports programmes",
    Sitcoms: "sitcoms", "Reality shows": "reality shows"
  };
  const tables = [
    { id: "class-tv", columns: ["Documentary", "Comedies", "Soap operas", "Adventure"],
      questionNames: ["Ava", "Benjamin"],
      names: ["Ava", "Benjamin", "Chloe", "Daniel"] },
    { id: "weekend-tv", columns: ["Documentary", "Adventure", "Sports", "Reality shows"],
      questionNames: ["David", "Lucas"],
      names: ["David", "Hannah", "Jack", "Lucas"] },
    { id: "friends-tv", columns: ["Documentary", "Comedies", "Soap operas", "Sports"],
      questionNames: ["Olivia", "Chloe"],
      names: ["Ava", "Olivia", "Chloe", "Lucas"] }
  ];
  tables.forEach((table, tableIndex) => {
    table.questionNames.forEach((correctName, questionIndex) => {
      const watching = (tableIndex + questionIndex) % 2 === 1;
      const choiceText = (name, first, second) =>
        watching
          ? `${name} prefers watching ${spoken[first]} to watching ${spoken[second]}.`
          : `${name} prefers ${spoken[first]} to ${spoken[second]}.`;
      slides.push({
        id: `television-table-${table.id}-${questionIndex + 1}`,
        ruleNote: "✓ = first choice · ✕ = other options",
        preferenceTableTest: {
          tableLabel: "Canonical TV preferences: ticks show first choices; crosses show other options",
          markLabels: { positive: "first choice", negative: "other option" },
          columns: table.columns,
          columnFontSize: "clamp(9px, .8vw, 11px)",
          rows: table.names.map((name) => ({
            name,
            preferences: Object.fromEntries(table.columns.map((column) => [column, column === firstChoices[name]]))
          })),
          prompt: "CHOOSE THE CORRECT SENTENCE",
          choices: table.names.map((name, rowIndex) => {
            const preferred = firstChoices[name];
            const alternatives = table.columns.filter((column) => column !== preferred);
            const other = alternatives[(questionIndex + rowIndex) % alternatives.length];
            return {
              text: name === correctName ? choiceText(name, preferred, other) : choiceText(name, other, preferred),
              correct: name === correctName
            };
          })
        }
      });
    });
  });

  const reasonImage = (name) => `images/television-preferences/${name}.png`;
  const reasonParts = (name, programmes, negative) => [
    { text: `${name} `, className: "presence-white" },
    { text: negative ? "doesn't prefer " : "prefers ", className: negative ? "presence-red" : "presence-mint" },
    { text: `watching ${programmes} `, className: "presence-white" },
    { text: "because", className: "presence-yellow" },
    { text: " they are ", className: "presence-white" }
  ];
  const reasonModels = [
    { id: "hannah", name: "Hannah", programmes: "reality shows", answer: "adventurous", image: reasonImage("hannah-reality"),
      translation: "Hannah, macera dolu oldukları için reality show izlemeyi tercih eder." },
    { id: "ava", name: "Ava", programmes: "documentaries", answer: "educational", image: reasonImage("ava-educational"),
      translation: "Ava, eğitici oldukları için belgesel izlemeyi tercih eder." },
    { id: "mia", name: "Mia", programmes: "horror movies", answer: "scary", negative: true, image: reasonImage("mia-scary"),
      translation: "Mia, korkutucu oldukları için korku filmi izlemeyi tercih etmez." }
  ];
  reasonModels.forEach((model) => slides.push({
    id: `television-because-${model.id}`, presenceSlide: true,
    kicker: "PREFERENCES AND REASONS", title: "WHY? · BECAUSE...", compactTitle: true,
    imagePath: model.image, visualBrief: `${model.name}: ${model.programmes}`,
    imageAspect: "1", imageFit: "contain", imageClass: "internet-activity-image",
    noteClass: "rule-note", note: model.negative
      ? "Bu örnekte olumsuz tercih + olumsuz gerekçe: doesn't prefer → scary. because = çünkü."
      : `Olumlu tercih + olumlu gerekçe: prefers → ${model.answer}. because = çünkü.`,
    items: [{
      parts: [...reasonParts(model.name, model.programmes, model.negative),
        { text: `${model.answer}.`, className: model.negative ? "presence-red" : "presence-mint" }],
      answerReveal: true, answerParts: [{ text: model.translation }]
    }]
  }));

  const reasonPractice = [
    { name: "Hannah", programmes: "reality shows", answer: "adventurous", other: "boring", image: reasonImage("hannah-reality") },
    { name: "Ava", programmes: "documentaries", answer: "educational", other: "terrible", image: reasonImage("ava-educational") },
    { name: "Ava", programmes: "documentaries", answer: "interesting", other: "ridiculous", image: reasonImage("ava-educational") },
    { name: "Olivia", programmes: "comedies", answer: "amusing", other: "scary", image: image("comedy") },
    { name: "Benjamin", programmes: "comedies", answer: "entertaining", other: "boring", image: image("comedy") },
    { name: "Lucas", programmes: "sports programmes", answer: "exciting", other: "terrible", image: "images/expressing-preferences/football.webp" },
    { name: "Mia", programmes: "horror movies", answer: "scary", other: "amusing", negative: true, image: reasonImage("mia-scary") },
    { name: "Olivia", programmes: "commercials", answer: "boring", other: "interesting", negative: true, image: image("commercial") },
    { name: "Chloe", programmes: "commercials", answer: "ridiculous", other: "educational", negative: true, image: image("commercial") },
    { name: "Daniel", programmes: "commercials", answer: "terrible", other: "entertaining", negative: true, image: image("commercial") },
    { name: "Hannah", programmes: "reality shows", answer: "interesting", other: "ridiculous", image: reasonImage("hannah-reality") }
  ];
  for (let offset = 0; offset < reasonPractice.length; offset += 4) {
    const examples = reasonPractice.slice(offset, offset + 4);
    slides.push({
      id: `television-because-popup-${offset / 4 + 1}`, presenceSlide: true,
      kicker: "PREFERENCES AND REASONS", title: "COMPLETE THE REASON", compactTitle: true,
      imagePath: examples[0].image, visualBrief: `${examples[0].name}: ${examples[0].programmes}`,
      imageAspect: "1", imageFit: "contain", imageClass: "internet-activity-image",
      noteClass: "rule-note", note: "Bu alıştırmalarda: olumlu tercih → olumlu sıfat; olumsuz tercih → olumsuz sıfat.",
      listClass: "inline-choice-list", showAllItems: false, replaceCurrentItem: true,
      items: examples.map((example) => ({
        kind: "inline-choice", speaker: example.name, speakerImage: portrait(example.name),
        imagePathOnShow: example.image,
        segments: [...reasonParts(example.name, example.programmes, example.negative),
          { answer: example.answer, options: [example.answer, example.other] }, { text: "." }]
      }))
    });
  }

  const dialogueLine = (speaker, text) => ({ speaker, text, speakerImage: portrait(speaker) });
  const dialogueQuestions = [
    {
      id: "ava-because", lines: [
        dialogueLine("Emma", "Why do you prefer watching documentaries?"),
        dialogueLine("Ava", "I prefer watching documentaries ____ they are educational.")
      ],
      choices: ["because", "or", "to", "but"], answer: "because"
    },
    {
      id: "hannah-adventurous", lines: [
        dialogueLine("Mia", "Why do you prefer watching reality shows?"),
        dialogueLine("Hannah", "I enjoy the outdoor challenges. I prefer watching them because they are ____.")
      ],
      choices: ["adventurous", "boring", "terrible", "ridiculous"], answer: "adventurous"
    },
    {
      id: "mia-negative", lines: [
        dialogueLine("Chloe", "Do you prefer watching horror movies?"),
        dialogueLine("Mia", "No, I ____ watching horror movies because they are scary.")
      ],
      choices: ["don't prefer", "prefer", "really enjoy", "love"], answer: "don't prefer"
    },
    {
      id: "benjamin-why", lines: [
        dialogueLine("David", "____"),
        dialogueLine("Benjamin", "I prefer watching comedies because they are amusing.")
      ],
      choices: [
        "Why do you prefer watching comedies?",
        "What time does the news start?",
        "How often do you watch TV?",
        "Who is the quiz show host?"
      ],
      answer: "Why do you prefer watching comedies?"
    },
    {
      id: "lucas-exciting", lines: [
        dialogueLine("Daniel", "Why do you prefer watching sports programmes?"),
        dialogueLine("Lucas", "I get excited during the matches. I prefer watching them because they are ____.")
      ],
      choices: ["exciting", "boring", "ridiculous", "terrible"], answer: "exciting"
    },
    {
      id: "chloe-negative-reason", lines: [
        dialogueLine("Victoria", "Do you prefer watching commercials?"),
        dialogueLine("Chloe", "No, I don't prefer watching them because they are ____. They are silly.")
      ],
      choices: ["ridiculous", "educational", "interesting", "entertaining"], answer: "ridiculous"
    }
  ];
  dialogueQuestions.forEach(({ id, ...question }) => slides.push({
    id: "television-reasons-dialogue-" + id, presenceSlide: true,
    testQuestion: {
      promptLabel: "COMPLETE THE DIALOGUE",
      randomizeChoices: true,
      ...question
    }
  }));

  const watchChoice = (answer, other) => ({
    answer, choices: Math.random() < .5 ? [answer, other] : [other, answer]
  });
  const watchItems = [
    {
      id: "g7u5-watch-ella-olivia", speakers: ["ELLA", "OLIVIA"],
      file: "6_life_in_the_city_ella_olivia7",
      lines: [{ speaker: "OLIVIA", parts: [{ text: "I prefer " }, watchChoice("listening", "singing"), { text: "." }] }]
    },
    {
      id: "g7u5-watch-mia-zoe", speakers: ["MIA", "ZOE"],
      file: "8_preferences_mia_zoe",
      lines: [{ speaker: "MIA", hideSpeaker: true, parts: [{ text: "Mia prefers " }, watchChoice("comedies", "horror movies"), { text: "." }] }]
    },
    {
      id: "g7u5-watch-victoria", speakers: ["VICTORIA"],
      file: "8_preferences_victoria_14", videoStopAt: 4,
      lines: [{ speaker: "VICTORIA", hideSpeaker: true, parts: [{ text: "Victoria prefers " }, watchChoice("coding", "hanging out with friends"), { text: "." }] }]
    },
    {
      id: "g7u5-watch-zoe", speakers: ["ZOE"],
      file: "8_preferences_zoe_14", videoStartAt: 10,
      lines: [{ speaker: "ZOE", hideSpeaker: true, parts: [{ text: "Zoe prefers " }, watchChoice("stargazing", "watching TV"), { text: "." }] }]
    },
    {
      id: "g7u5-watch-emma", speakers: ["EMMA"],
      file: "8_preferences_emma_14", videoStopAt: 4,
      lines: [{ speaker: "EMMA", hideSpeaker: true, parts: [{ text: "Emma prefers " }, watchChoice("cooking at home", "eating out"), { text: "." }] }]
    },
    {
      id: "g7u5-watch-ethan", speakers: ["ETHAN"],
      file: "8_preferences_ethan_14", videoStartAt: 11,
      lines: [{ speaker: "ETHAN", hideSpeaker: true, parts: [{ text: "Ethan prefers " }, watchChoice("mystery books", "adventure books"), { text: "." }] }]
    },
    {
      id: "g7u5-watch-david", speakers: ["DAVID"],
      file: "8_preferences_david_14", videoStartAt: 6,
      lines: [
        { speaker: "DAVID", hideSpeaker: true, parts: [{ text: "David prefers " }, watchChoice("camping", "staying in a hotel"), { text: "." }] },
        { speaker: "DAVID", hideSpeaker: true, parts: [{ text: "David prefers eating " }, watchChoice("fish", "meat"), { text: "." }] }
      ]
    },
    {
      id: "g7u5-watch-benjamin", speakers: ["BENJAMIN"],
      file: "8_preferences_benjamin_14", videoStopAt: 4.5,
      lines: [{ speaker: "BENJAMIN", hideSpeaker: true, parts: [{ text: "I prefer swimming in the " }, watchChoice("sea", "pool"), { text: "." }] }]
    },
    {
      id: "g7u5-watch-mia", speakers: ["MIA"],
      file: "8_preferences_mia_14", videoStartAt: 3, videoStopAt: 7,
      lines: [{ speaker: "MIA", hideSpeaker: true, parts: [{ text: "Mia prefers " }, watchChoice("writing in her diary", "posting on social media"), { text: "." }] }]
    }
  ];
  slides.push({
    id: "television-watch-and-complete", noVisual: true,
    simplePresentVideoHub: {
      title: "WATCH AND COMPLETE",
      items: watchItems.map(({ file, lines, videoStartAt, videoStopAt, ...item }) => ({
        ...item,
        videoDialogue: {
          title: "WATCH AND COMPLETE",
          videoUrl: "https://media.adilhoca.com/video/" + file + ".mp4",
          videoStartAt, videoStopAt, sequentialLines: true, lines
        }
      }))
    }
  });

  window.functionModules.push({
    id: "expressing-preferences",
    grade: 7,
    unit: 5,
    title: "Expressing Preferences",
    description: "",
    exercises: [],
    sentences: slides
  });
})();
