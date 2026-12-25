// G8U6: UNIT6_SUNU.odp, using the presentation engines from Units 1–5.
(() => {
  const slides = [];
  const sections = [];
  const image = (name) => `images/adventures/source/${name}.png`;
  const tones = ["#3157a4", "#96611c", "#9c3547", "#5d4396"];
  const line = (speaker, text) => ({ speaker, text, speakerImage: `../olivias_movie_memories/assets/portraits/${speaker.toLowerCase()}.webp` });
  const section = (label, build) => {
    const start = slides.length;
    build();
    sections.push({ label, targetId: slides[start].id, endId: slides[slides.length - 1].id });
  };
  const reveal = (id, entries, questionWords = false) => {
    for (let offset = 0; offset < entries.length; offset += 4) {
      slides.push({ id: `adventures-${id}-${offset / 4 + 1}`, presenceSlide: true, sequentialBoxes: {
        interaction: "inquiry-reveal", layoutClass: "inquiry-reveal-large inquiry-reveal-compact",
        answerOnly: true, questionBubbleOnClick: questionWords,
        items: entries.slice(offset, offset + 4).map(([word, meaning, example], index) => ({ word, meaning, example, tone: tones[index], textColor: "#ffffff" }))
      } });
    }
  };
  const lesson = (id, sourcePage, title, entries, picture) => slides.push({
    id: `adventures-${id}`, sourcePage, presenceSlide: true, kicker: "ADVENTURES", title, compactTitle: true,
    ...(picture ? { imagePath: image(picture), visualBrief: title, imageAspect: "auto", imageFit: "contain", imageClass: "adventures-lesson-image" } : { noVisual: true }),
    showAllItems: entries.length <= 2, replaceCurrentItem: entries.length > 2,
    items: entries.map(([text, meaning]) => ({ parts: [{ text, className: "presence-white" }], answerReveal: true, answerParts: [{ text: meaning }] }))
  });
  const match = (id, title, sports, imageColumns) => slides.push({ id: `adventures-${id}`, presenceSlide: true, splitImageWordMatch: {
    title, imageColumns, items: sports.map(([name, label]) => ({ id: name, label, imagePath: image(name) }))
  } });
  const dialogue = (a, b, ask, reply, answer, distractors) => ({
    promptLabel: "Which option completes the conversation?", lines: [line(a, ask), line(b, reply)], choices: [answer, ...distractors], answer
  });
  const statement = (text, answer, distractors) => ({ promptLabel: "CHOOSE THE BEST ANSWER", lines: [{ speaker: "Read", text }], choices: [answer, ...distractors], answer });
  const tests = (id, questions) => slides.push({ id: `adventures-${id}`, presenceSlide: true, testQuestion: {
    randomizeChoices: false,
    questions: questions.map((question, index) => {
      const choices = [...question.choices];
      for (let turn = 0; turn < index % choices.length; turn += 1) choices.push(choices.shift());
      return { ...question, choices };
    })
  } });
  const situation = (text, answer, distractors) => ({ ...statement(text, answer, distractors), promptLabel: "What do you say?" });

  section("SPORTS & EQUIPMENT", () => {
    reveal("adventure-words", [
      ["Extreme sports / Adventure sports", "Ekstrem sporlar / Macera sporları", "Bungee jumping and skydiving are extreme sports."],
      ["Heart-stopping", "Nefes kesici / Çok heyecan verici", "An adrenaline seeker enjoys heart-stopping activities."],
      ["Adrenaline seeker", "Adrenalin tutkunu", "An adrenaline seeker looks for exciting experiences."],
      ["Push yourself / Test yourself", "Kendini zorlamak / Kendini sınamak", "Some people do challenging sports to test themselves."]
    ]);
    const waterSports = [["scuba-diving", "scuba diving"], ["kayaking", "kayaking"], ["canoeing", "canoeing"], ["rafting", "rafting"]];
    match("water-match", "WATER ADVENTURES", waterSports, 2);
    lesson("scuba-diving", 5, "SCUBA DIVING", [["Explore the underwater world.", "Su altı dünyasını keşfet."], ["Scuba divers use an air tank, a mask and fins.", "Tüplü dalış yapanlar hava tüpü, maske ve palet kullanır."]], "scuba-diving");
    lesson("kayaking-canoeing", 6, "KAYAKING · CANOEING", [["Kayaking: use a paddle with a blade at each end.", "Kano sporu: iki ucunda kürek palası olan bir kürek kullanılır."], ["Canoeing: usually use a paddle with one blade.", "Kano sporu: genellikle tek palalı bir kürek kullanılır."]], "kayaking");
    lesson("rafting", 9, "RAFTING", [["Travel down a river in a raft.", "Bir botla nehirde ilerlemek."], ["People paddle together as a team.", "İnsanlar takım halinde birlikte kürek çeker."]], "rafting");
    tests("water-practice", [
      dialogue("Mia", "Hannah", "People explore the underwater world with an air tank. Which sport is it?", "It is ______.", "scuba diving", ["caving", "skydiving", "trekking"]),
      dialogue("Ethan", "Benjamin", "Which sport uses a raft on a river?", "______.", "Rafting", ["Hang gliding", "Rock climbing", "Motor racing"]),
      dialogue("Olivia", "Victoria", "What do scuba divers wear on their feet?", "They wear ______.", "fins", ["trainers", "ice skates", "skis"]),
      dialogue("Mia", "Emma", "In kayaking, what do you use to move the kayak?", "A ______.", "paddle", ["parachute", "helmet", "torch"]),
      dialogue("Lucas", "David", "Which activity takes place on water?", "______.", "Canoeing", ["Parkour", "Highlining", "Base jumping"])
    ]);
    match("air-match", "AIR ADVENTURES", [["bungee-jumping", "bungee jumping"], ["base-jumping", "BASE jumping"], ["hang-gliding", "hang gliding"], ["paragliding", "paragliding"], ["skydiving", "skydiving"], ["hot-air-balloon", "hot-air ballooning"]]);
    lesson("bungee", 7, "BUNGEE JUMPING", [["Jump from a high place with an elastic cord.", "Esnek bir ip ile yüksek bir yerden atlamak."]], "bungee-jumping");
    lesson("base", 8, "BASE JUMPING", [["Jump from a fixed high place and open a parachute.", "Sabit ve yüksek bir yerden atlayıp paraşüt açmak."], ["Buildings, bridges and cliffs are examples.", "Binalar, köprüler ve uçurumlar örnektir."]], "base-jumping");
    lesson("hang-gliding", 14, "HANG GLIDING", [["Fly with a rigid, wing-shaped glider.", "Sert kanatlı bir planörle uçmak."]], "hang-gliding");
    lesson("paragliding", 14, "PARAGLIDING", [["Fly under a soft, parachute-shaped wing.", "Yumuşak, paraşüt biçimli bir kanadın altında uçmak."]], "paragliding");
    lesson("skydiving", 15, "SKYDIVING", [["Jump from an aircraft, free-fall and open a parachute.", "Bir hava aracından atlamak, serbest düşüş yapmak ve paraşüt açmak."]], "skydiving");
    tests("air-practice", [
      dialogue("Daniel", "Ethan", "Which sport uses an elastic cord?", "______.", "Bungee jumping", ["Skydiving", "Canoeing", "Snowboarding"]),
      dialogue("Jack", "Noah", "A person jumps from an aircraft and opens a parachute. What is the activity?", "______.", "Skydiving", ["Underwater hockey", "Rafting", "Skateboarding"]),
      dialogue("Ella", "Olivia", "What do BASE jumpers open after jumping?", "A ______.", "parachute", ["paddle", "mask", "tent"]),
      dialogue("Ava", "Hannah", "Which sport uses a rigid wing-shaped glider?", "______.", "Hang gliding", ["Paragliding", "Kayaking", "Ice climbing"]),
      dialogue("Zoe", "Ava", "Paragliding uses a ______ wing.", "Yes, a parachute-shaped one.", "soft", ["wooden", "metal", "square stone"])
    ]);
    match("land-match", "LAND & WINTER ADVENTURES", [["trekking", "trekking / hiking"], ["caving", "caving"], ["parkour", "parkour / free running"], ["rock-climbing", "rock climbing"], ["ice-climbing", "ice climbing"], ["snowboarding", "snowboarding"]]);
    lesson("trekking", 4, "TREKKING / HIKING", [["Take a long walk in nature.", "Doğada uzun bir yürüyüş yapmak."], ["Hannah likes hiking. David is interested in hiking, too.", "Hannah doğa yürüyüşünü sever. David de doğa yürüyüşüyle ilgilenir."]], "trekking");
    lesson("caving", 10, "CAVING", [["Explore caves underground.", "Yer altındaki mağaraları keşfetmek."], ["A torch helps you see in the dark.", "Bir el feneri karanlıkta görmene yardım eder."]], "caving");
    lesson("parkour", 11, "PARKOUR / FREE RUNNING", [["Run, jump and climb over obstacles.", "Engelleri koşarak, zıplayarak ve tırmanarak aşmak."], ["Parkour runners need suitable trainers.", "Parkur sporcularının uygun spor ayakkabılara ihtiyacı vardır."]], "parkour");
    lesson("climbing", 16, "ROCK CLIMBING · ICE CLIMBING", [["Rock climbing: climb rock faces.", "Kaya tırmanışı: kayalara tırmanmak."], ["Ice climbing: climb frozen surfaces.", "Buz tırmanışı: donmuş yüzeylere tırmanmak."]], "ice-climbing");
    lesson("snowboarding", 12, "SNOWBOARDING", [["Ride a board over snow.", "Kar üzerinde bir tahta ile kaymak."], ["Daniel loves skiing and snowboarding.", "Daniel kayak yapmayı ve snowboard yapmayı çok sever."]], "snowboarding");
    tests("land-practice", [
      dialogue("Emma", "Hannah", "What do we call a long walk in nature?", "______.", "Trekking", ["Caving", "Rafting", "Highlining"]),
      dialogue("Benjamin", "Jack", "Which activity means exploring caves?", "______.", "Caving", ["Canoeing", "Hang gliding", "Motor racing"]),
      dialogue("Ethan", "Noah", "Parkour runners run, jump and climb over ______.", "That's right.", "obstacles", ["air tanks", "parachutes", "paddles"]),
      dialogue("Lucas", "Daniel", "You love winter sports. Which one uses a board on snow?", "______.", "Snowboarding", ["Skateboarding", "Canoeing", "Scuba diving"]),
      dialogue("Zoe", "Olivia", "Which sport takes place on frozen surfaces?", "______.", "Ice climbing", ["Rock climbing", "Caving", "Trekking"])
    ]);
    match("more-sports-match", "MORE ADVENTURES", [["skateboarding", "skateboarding"], ["motor-racing", "motor racing"], ["pocket-bike", "pocket-bike racing"], ["highlining", "highlining"], ["underwater-hockey", "underwater hockey"], ["go-karting", "go-karting"]]);
    lesson("wheels", 13, "MOTOR RACING · POCKET-BIKE RACING", [["A pocket bike is a small motorcycle.", "Pocket bike küçük bir motosiklettir."], ["A helmet protects your head.", "Kask başını korur."]], "pocket-bike-racing");
    lesson("highlining", 17, "HIGHLINING", [["Walk along a narrow line high above the ground.", "Yerden yüksekteki dar bir hat üzerinde yürümek."]], "highlining");
    lesson("underwater-hockey", 18, "UNDERWATER HOCKEY", [["Move a puck along the bottom of a swimming pool.", "Bir diski yüzme havuzunun tabanında ilerletmek."]], "underwater-hockey");
    reveal("equipment", [
      ["Helmet", "Kask", "A helmet protects your head."], ["Life jacket", "Can yeleği", "A life jacket helps you stay afloat."],
      ["Paddle", "Kürek", "Use a paddle to move a canoe."], ["Parachute", "Paraşüt", "A parachute slows a skydiver's fall."],
      ["Torch", "El feneri", "A torch gives light in a cave."], ["Trainers", "Spor ayakkabı", "Parkour runners wear suitable trainers."],
      ["Air tank", "Hava tüpü", "Scuba divers carry an air tank."], ["Rope / Elastic cord", "Halat / Esnek ip", "An elastic cord stretches during a bungee jump."]
    ]);
    tests("equipment-practice", [
      dialogue("Ava", "Emma", "What protects a rider's head?", "A ______.", "helmet", ["paddle", "torch", "fin"]),
      dialogue("Mia", "Zoe", "What gives light in a dark cave?", "A ______.", "torch", ["life jacket", "parachute", "snowboard"]),
      dialogue("David", "Lucas", "Which item helps you stay afloat?", "A ______.", "life jacket", ["helmet", "paddle", "trainer"]),
      dialogue("Jack", "Benjamin", "A small motorcycle is a ______.", "Exactly.", "pocket bike", ["hang glider", "canoe", "raft"]),
      dialogue("Chloe", "Victoria", "Which sport uses a puck at the bottom of a pool?", "______.", "Underwater hockey", ["Highlining", "Motor racing", "Skateboarding"])
    ]);
  });

  section("MAKING COMPARISONS", () => {
    const comparisonAssets = "images/adventures/comparisons/";
    const comparison = (page, data) => slides.push({
      id: `adventures-comparison-source-${page}`, sourcePage: page, presenceSlide: true, noVisual: true,
      sourceComparison: { background: `${comparisonAssets}background.jpg`, ...data }
    });
    const pair = (page, labels, adjectives, sentences) => comparison(page, {
      mode: "lesson", labels, adjectives, sentences,
      sentenceChoices: page === 29 ? ["smaller than", "bigger than"] : page === 30 ? ["slower than", "faster than"]
        : page === 35 ? [["more entertaining than", "entertaininger than"], ["less entertaining than", "entertaininger than"]]
        : page === 36 ? ["more fascinating than", "fascinatinger than"] : null,
      pictures: ([35, 36, 37].includes(page) ? [2, 1] : [1, 2]).map((number) => `${comparisonAssets}page-${page}-${number}.png`)
    });
    pair(29, ["MOTOR BIKE", "POCKET BIKE"], ["big", "small"], [
      ["Motorbikes are ", "bigger than", " pocket bikes."],
      ["Pocket bikes are ", "smaller than", " motorbikes."]
    ]);
    pair(30, ["MOTOR BIKE", "POCKET BIKE"], ["fast", "slow"], [
      ["Motorbikes are ", "faster than", " pocket bikes."],
      ["Pocket bikes are ", "slower than", " motorbikes."]
    ]);
    pair(31, ["TREKKING", "CAVING"], ["easy", "hard"], [
      ["Trekking is ", "easier than", " caving."], ["Caving is ", "harder than", " trekking."]
    ]);
    pair(32, ["CYCLING", "MOTOR RACING"], ["safe"], [
      ["Cycling is ", "safer than", " motor racing."]
    ]);
    pair(33, ["SKATING", "RUNNING"], ["funny"], [
      ["Skating is ", "funnier than", " running."]
    ]);
    comparison(34, { mode: "vocabulary", rows: [
      ["küçük", "small", "smaller than", "daha küçük"],
      ["büyük", "big", "bigger than", "daha büyük"],
      ["hızlı", "fast", "faster than", "daha hızlı"],
      ["yavaş", "slow", "slower than", "daha yavaş"],
      ["kolay", "easy", "easier than", "daha kolay"],
      ["zor", "hard", "harder than", "daha zor"],
      ["güvenli", "safe", "safer than", "daha güvenli"],
      ["eğlenceli", "funny", "funnier than", "daha eğlenceli"]
    ] });
    pair(35, ["BASE JUMPING", "BUNGEE JUMPING"], ["entertaining"], [
      ["BASE jumping is ", "more entertaining than", " bungee jumping."],
      ["Bungee jumping is ", "less entertaining than", " BASE jumping."]
    ]);
    pair(36, ["SKY DIVING", "HANG GLIDING"], ["fascinating"], [
      ["Sky diving is ", "more fascinating than", " hang gliding."]
    ]);
    pair(37, ["ICE CLIMBING", "ROCK CLIMBING"], ["dangerous", "safe"], [
      ["Ice climbing is ", "more dangerous than", " rock climbing."],
      ["Rock climbing is ", "safer than", " ice climbing."]
    ]);
    pair(38, ["RAFTING", "KAYAKING"], ["challenging", "easy"], [
      ["Rafting is ", "more challenging than", " kayaking."],
      ["Kayaking is ", "less challenging than", " rafting."]
    ]);
    comparison(39, { mode: "vocabulary",
      note: "Uzun sıfatları karşılaştırırken genellikle başlarına more getiririz.",
      rows: [
        ["eğlenceli", "entertaining (amusing)", "more entertaining than (more amusing than)", "daha eğlenceli"],
        ["büyüleyici", "fascinating", "more fascinating than", "daha büyüleyici"],
        ["tehlikeli", "dangerous", "more dangerous than", "daha tehlikeli"],
        ["zorlu", "challenging", "more challenging than", "daha zorlu"],
        ["hayal kırıklığı yaratıcı", "disappointing", "more disappointing than", "daha hayal kırıklığı yaratıcı"],
        ["utandırıcı", "embarrassing", "more embarrassing than", "daha utandırıcı"]
      ]
    });
    const charts = {
      40: { title: "SPEED", items: [
        { label: "MOTORBIKES", value: "250 km/h", crop: [46, 21, 262, 180] },
        { label: "POCKET BIKES", value: "80 km/h", crop: [315, 23, 260, 179] }
      ] },
      41: { title: "DANGER LEVEL", items: [
        { label: "RAFTING", value: "☠ ☠", crop: [58, 30, 256, 172] },
        { label: "KAYAKING", value: "☠", crop: [324, 30, 262, 175] }
      ] },
      42: { title: "DIFFICULTY", items: [
        { label: "ICE CLIMBING", value: "Hard ☹", crop: [50, 20, 260, 180] },
        { label: "MINI GOLF", value: "Easy ☺", crop: [323, 20, 260, 180] }
      ] },
      43: { title: "ACTIVITIES", items: [
        { label: "FOOTBALL", value: "Entertaining ☺", crop: [23, 16, 230, 158] },
        { label: "HANG GLIDING", value: "Challenging ☹", crop: [260, 16, 218, 158] }
      ] },
      44: { title: "REGISTRATION FEES", items: [
        { label: "SCUBA DIVING", value: "$90", crop: [85, 20, 220, 150] },
        { label: "CANOEING", value: "$70", crop: [311, 20, 220, 150] }
      ] }
    };
    const chartLesson = (page, sentences) => comparison(page, {
      mode: "chart-lesson", sentences,
      chart: { title: charts[page].title, items: charts[page].items.map((item) => ({ ...item, image: `${comparisonAssets}practice-${page}.png` })) }
    });
    chartLesson(40, [
      ["Motorbikes are ", "faster than", " pocket bikes."],
      ["Pocket bikes are ", "slower than", " motorbikes."]
    ]);
    chartLesson(41, [
      ["Rafting is ", "more dangerous than", " kayaking."],
      ["Kayaking is ", "safer than", " rafting."]
    ]);
    chartLesson(42, [
      ["Mini golf is ", "easier than", " ice climbing."],
      ["Ice climbing is ", "harder than", " mini golf."]
    ]);
    chartLesson(43, [
      ["Hang gliding is ", "more challenging than", " football."],
      ["Football is ", "more entertaining than", " hang gliding."]
    ]);
    chartLesson(44, [
      ["Canoeing is ", "cheaper than", " scuba diving."],
      ["Scuba diving is ", "more expensive than", " canoeing."]
    ]);
    const person = (name, detail, value) => ({
      label: name, detail, value,
      image: `../olivias_movie_memories/assets/portraits/${name.toLowerCase()}.webp`, portrait: true
    });
    // All students are approximately the same height and weight; do not rank classmates by body size.
    // Maths marks and activity numbers are exercise examples, not permanent character facts.
    const canonQuestions = [
      ["Noah's maths mark is ______ than Daniel's.", "higher", ["lower", "younger", "shorter"], "EXAMPLE MATHS RESULTS", person("Noah", "Practice maths test", "90 / 100"), person("Daniel", "Practice maths test", "75 / 100")],
      ["Mia's maths mark is ______ than Emma's.", "lower", ["higher", "older", "taller"], "EXAMPLE MATHS RESULTS", person("Mia", "Practice maths test", "70 / 100"), person("Emma", "Practice maths test", "85 / 100")],
      ["Benjamin's father is ______ than Benjamin.", "taller", ["shorter", "younger", "smaller"], "HEIGHT: FATHER AND SON", person("Oliver", "Benjamin's father", "Adult"), person("Benjamin", "Oliver's son", "Child")],
      ["Benjamin is ______ than his father.", "younger", ["older", "taller", "bigger"], "AGE: FATHER AND SON", person("Benjamin", "Oliver's son", "Child"), person("Oliver", "Benjamin's father", "Adult")],
      ["Sophie is ______ than her daughter Emma.", "older", ["younger", "faster", "smaller"], "AGE: MOTHER AND DAUGHTER", person("Sophie", "Emma's mother", "Adult"), person("Emma", "Sophie's daughter", "Child")],
      ["Noah is ______ than his father Victor.", "younger", ["older", "taller", "bigger"], "AGE: FATHER AND SON", person("Noah", "Victor's son", "Child"), person("Victor", "Noah's father", "Adult")],
      ["Hannah's route is ______ than David's route.", "longer", ["shorter", "cheaper", "smaller"], "TODAY'S ROUTE PLANS", person("Hannah", "Cycling route", "12 km"), person("David", "Hiking route", "5 km")],
      ["Daniel's lesson is ______ than Lucas's session.", "more expensive", ["cheaper", "shorter", "less expensive"], "TODAY'S ACTIVITY FEES", person("Daniel", "Snowboarding lesson", "$40"), person("Lucas", "Football session", "$10")],
      ["Chloe's activity is ______ than Emma's activity.", "shorter", ["longer", "more expensive", "harder"], "TODAY'S ACTIVITY PLANS", person("Chloe", "Baking desserts", "30 minutes"), person("Emma", "Cooking workshop", "60 minutes")],
      ["Mia's activity is ______ than Olivia's activity.", "cheaper", ["more expensive", "longer", "faster"], "TODAY'S ACTIVITY FEES", person("Mia", "Drawing activity", "$10"), person("Olivia", "Photography class", "$20")],
      ["Benjamin's route is ______ than Hannah's route.", "shorter", ["longer", "more expensive", "harder"], "TODAY'S ROUTE PLANS", person("Benjamin", "Scooter ride", "4 km"), person("Hannah", "Cycling route", "12 km")],
      ["Ethan's practice is ______ than Ella's practice.", "longer", ["shorter", "cheaper", "faster"], "TODAY'S PRACTICE PLANS", person("Ethan", "Drum practice", "45 minutes"), person("Ella", "Singing practice", "20 minutes")],
      ["Victoria's task is ______ than Noah's task.", "more challenging", ["easier", "less challenging", "cheaper"], "TODAY'S TASK DIFFICULTY", person("Victoria", "Coding task", "★★★"), person("Noah", "Math puzzle", "★★")],
      ["Ava's walk is ______ than Zoe's walk.", "shorter", ["longer", "more expensive", "harder"], "TODAY'S NATURE WALKS", person("Ava", "Nature walk", "2 km"), person("Zoe", "Nature walk", "4 km")],
      ["David's trip is ______ than Jack's trip.", "longer", ["shorter", "cheaper", "faster"], "TODAY'S TRIP PLANS", person("David", "Camping trip", "3 nights"), person("Jack", "Hiking trip", "1 night")]
    ];
    slides.push({ id: "adventures-canon-comparison-test", presenceSlide: true, noVisual: true, sourceComparison: {
      mode: "canon", title: "COMPARE OUR FRIENDS", background: `${comparisonAssets}background.jpg`,
      questions: canonQuestions.map(([prompt, answer, distractors, title, first, second], index) => {
        const choices = [answer, ...distractors];
        for (let turn = 0; turn < index % 4; turn += 1) choices.push(choices.shift());
        return { prompt, answer, choices, chart: { title, items: [first, second] } };
      })
    } });
  });

  section("PREFERENCES & REASONS", () => {
    reveal("preference-rules", [
      ["Prefer A to B", "A'yı B'ye tercih etmek", "I prefer cycling to running."],
      ["Prefer doing A to doing B", "Bir etkinliği diğerine tercih etmek", "I prefer going cycling to staying indoors."],
      ["Would rather do A than do B", "Bir etkinliği diğerine tercih etmek", "I would rather go cycling than stay indoors."],
      ["Because + reason", "Çünkü + neden", "I prefer outdoor activities because I enjoy being in nature."]
    ]);
    const preference = (id, scene, first, second, preferWords, ratherWords) => slides.push({ id: `adventures-${id}`, presenceSlide: true, preferenceComparison: {
      layout: "double-sentence", scenePath: image(scene), sentenceRows: [
        [{ text: "I PREFER", tone: "intro" }, { text: preferWords[0], tone: "choice", result: "correct" }, { text: "TO", tone: "connector" }, { text: preferWords[1], tone: "other", result: "wrong" }],
        [{ text: "I WOULD RATHER", tone: "intro" }, { text: ratherWords[0], tone: "choice" }, { text: "THAN", tone: "connector" }, { text: ratherWords[1], tone: "other" }]
      ], options: [{ label: first, imagePath: image(scene), tone: "blue" }, { label: second, imagePath: image(id === "balloon-preference" ? "parachuting" : id === "kart-preference" ? "pocket-bike-racing" : "inline-skating"), tone: "amber" }]
    } });
    // First-person model sentences are classroom examples, not new character biographies.
    preference("balloon-preference", "hot-air-balloon", "HOT-AIR BALLOONING", "PARACHUTING", ["BALLOON RIDES", "PARACHUTE JUMPS"], ["TAKE A BALLOON RIDE", "DO A PARACHUTE JUMP"]);
    preference("kart-preference", "go-karting", "GO-KARTING", "POCKET-BIKE RACING", ["GO-KARTING", "POCKET-BIKE RACING"], ["DRIVE A GO-KART", "RACE A POCKET BIKE"]);
    preference("skating-preference", "ice-skating", "ICE SKATING", "INLINE SKATING", ["ICE SKATING", "INLINE SKATING"], ["GO ICE SKATING", "GO INLINE SKATING"]);
    reveal("giving-reasons", [
      ["Why do you prefer it?", "Neden onu tercih ediyorsun?", "Because it is more entertaining."],
      ["What do you enjoy about it?", "Onun nesini seviyorsun?", "I enjoy the challenge."],
      ["I am into ...", "... ile ilgileniyorum / ... hoşuma gidiyor", "I am into outdoor activities."],
      ["I would rather ...", "... yapmayı tercih ederim", "I would rather go hiking because I enjoy nature."]
    ], true);
    tests("preference-form-practice", [
      dialogue("Hannah", "Mia", "Complete this model: I prefer cycling ______ running.", "Use the preference connector.", "to", ["than", "because", "from"]),
      dialogue("Emma", "Victoria", "Complete this model: I would rather cycle ______ run.", "Use the other connector.", "than", ["to", "because", "from"]),
      dialogue("Emma", "Chloe", "I would rather ______ a nature walk than stay indoors.", "Use the base form.", "take", ["taking", "takes", "to take"]),
      dialogue("Chloe", "Ella", "I prefer ______ to running. Which form completes this model?", "______.", "cycling", ["cycle", "cycles", "to cycling"]),
      dialogue("David", "Jack", "Why do you enjoy hiking?", "______ I like spending time in nature.", "Because", ["Than", "To", "But"]),
      statement("Choose the correct model sentence.", "I would rather go kayaking than go rafting.", ["I would rather going kayaking than going rafting.", "I would rather go kayaking to go rafting.", "I prefer kayak than raft."])
    ]);
    lesson("activity-table-guide", 49, "TODAY'S ACTIVITY CHOICES", [["A tick means: chosen for today's class activity.", "Tik: bugünkü sınıf etkinliği için seçilmiş."], ["A cross means: not chosen today. It does not mean dislike.", "Çarpı: bugün seçilmemiş. Sevmiyor anlamına gelmez."]]);
    // These are choices made for a particular class activity, not claims of permanent dislikes.
    const columns = ["Cycling", "Hiking", "Snowboarding", "Reading"];
    const rows = [
      ["Hannah", [true, true, false, false]], ["Daniel", [false, false, true, false]],
      ["David", [false, true, false, false]], ["Mia", [false, false, false, true]]
    ].map(([name, values]) => ({ name, portraitPath: `../olivias_movie_memories/assets/portraits/${name.toLowerCase()}.webp`, preferences: Object.fromEntries(columns.map((column, index) => [column, values[index]])) }));
    let tableNumber = 0;
    const table = (id, prompt, answer, distractors) => {
      const choices = [answer, ...distractors];
      for (let turn = 0; turn < tableNumber % choices.length; turn += 1) choices.push(choices.shift());
      tableNumber += 1;
      slides.push({ id: `adventures-${id}`, presenceSlide: true, preferenceTableTest: {
      tableLabel: "Choices for today's class activity · A cross means not chosen today", columns, rows, prompt,
      choices: choices.map((text) => ({ text, correct: text === answer }))
      } });
    };
    table("table-hiking", "Who both chose hiking today?", "Hannah and David", ["Daniel and Mia", "Mia and Hannah", "David and Daniel"]);
    table("table-winter", "Who chose a winter sport today?", "Daniel", ["David", "Hannah", "Mia"]);
    table("table-reading", "Which sentence matches today's activity choices?", "Mia chose reading.", ["Daniel chose cycling.", "David chose snowboarding.", "Hannah chose reading."]);
    table("table-two", "Who chose two activities today?", "Hannah", ["Mia", "David", "Daniel"]);
    tests("canon-preference-practice", [
      dialogue("Olivia", "Hannah", "You love cycling. What would suit your interests?", "______.", "A cycling trip", ["A coding contest", "A choir rehearsal", "A chess tournament"]),
      dialogue("Benjamin", "Daniel", "Which activity matches your love of winter sports?", "______.", "Snowboarding", ["Canoeing", "Gardening", "Underwater hockey"]),
      dialogue("Lucas", "David", "You like camping and travelling. Which invitation suits you?", "______.", "A camping weekend", ["A piano exam", "A coding workshop", "A choir concert"]),
      dialogue("Mia", "Olivia", "You love taking photos. What could you do on a nature walk?", "I could ______.", "photograph the landscape", ["race a motorbike indoors", "play underwater hockey", "go ice skating in the forest"]),
      dialogue("Zoe", "Ava", "You love animals. Which activity fits your interests?", "______.", "Birdwatching on a nature walk", ["A motorbike race", "A drum competition", "A coding tournament"]),
      dialogue("Lucas", "Benjamin", "You like skateboarding. Which item could you use?", "A ______.", "skateboard", ["snowboard on water", "scuba tank for cycling", "paddle for skating"]),
      dialogue("Ava", "Zoe", "You like stargazing. What could interest you outdoors at night?", "______.", "Looking at the stars", ["Sunbathing", "Watching a sunrise at noon", "Taking underwater hockey lessons"]),
      dialogue("Daniel", "Jack", "You like hiking. Shall we take a nature walk?", "______.", "That sounds nice. Let's go hiking.", ["A nature walk is an indoor activity.", "Hiking means playing the drums.", "We need a swimming pool to hike."])
    ]);
  });

  section("MAKING INQUIRIES", () => {
    reveal("question-words", [
      ["What?", "Ne?", "What do you need? — A helmet."], ["Which?", "Hangisi?", "Which activity would you like to try? — Kayaking."],
      ["Where?", "Nerede?", "Where is the activity? — At the lake."], ["When?", "Ne zaman?", "When does it start? — At ten o'clock."],
      ["Who?", "Kim?", "Who is coming? — Hannah and David."], ["Why?", "Neden?", "Why do you like it? — Because it is exciting."],
      ["How fast?", "Ne kadar hızlı?", "How fast is it? — Eighty kilometres per hour on this card."], ["How much?", "Ne kadar?", "How much does it cost? — Seventy dollars."],
      ["How many?", "Kaç tane?", "How many people are coming? — Twelve."], ["How long?", "Ne kadar süre?", "How long does the trip last? — Two hours."],
      ["How much does it weigh?", "Ağırlığı ne kadar?", "It weighs three kilograms on this equipment card."], ["What is the aim of the activity?", "Etkinliğin amacı ne?", "The aim is to reach the finish line."]
    ], true);
    slides.push({ id: "adventures-inquiry-dialogue", sourcePage: 61, presenceSlide: true, noVisual: true, suggestionDialogue: {
      heading: "ASK ABOUT AN ACTIVITY", layoutClass: "phone-expressions", bubbles: [
        { type: "question", text: "Which activity would you like to try?" }, { type: "answer", text: "I would like to try kayaking." },
        { type: "question", text: "Why would you like to try it?" }, { type: "answer", text: "Because it looks entertaining." },
        { type: "question", text: "What do you need?" }, { type: "answer", text: "A kayak, a paddle and a life jacket." }
      ]
    } });
    const inquiryMatch = (id, items) => slides.push({ id: `adventures-${id}`, presenceSlide: true, questionAnswerMatch: {
      title: "MATCH QUESTIONS AND ANSWERS", items: items.map(([question, answer], index) => ({ id: `${id}-${index + 1}`, question, answer }))
    } });
    inquiryMatch("inquiry-match-one", [
      ["Where is the meeting point?", "At the entrance to the park."], ["When does the trip start?", "At nine o'clock."],
      ["Who is organising the trip?", "Emma is organising it."], ["Why do you like hiking?", "Because I enjoy being in nature."],
      ["How much does the activity cost?", "It costs seventy dollars."], ["How many students are coming?", "Twelve students."]
    ]);
    tests("question-word-practice", [
      dialogue("Hannah", "Emma", "______ is the meeting point?", "At the park entrance.", "Where", ["When", "Why", "Who"]),
      dialogue("David", "Noah", "______ does the trip start?", "At nine o'clock.", "When", ["Where", "Which", "How many"]),
      dialogue("Mia", "Olivia", "______ is bringing the camera?", "I am. I love taking photos.", "Who", ["Why", "Where", "How much"]),
      dialogue("Olivia", "Hannah", "______ do you enjoy cycling?", "Because I like being active outdoors.", "Why", ["Where", "When", "How many"]),
      dialogue("Ella", "Emma", "______ students are coming on this trip?", "Twelve students.", "How many", ["How much", "How fast", "Where"]),
      dialogue("Ethan", "Noah", "______ does the activity cost on this card?", "Seventy dollars.", "How much", ["How many", "How fast", "Who"]),
      dialogue("Ethan", "Daniel", "______ is the pocket bike on this speed card?", "Eighty kilometres per hour.", "How fast", ["How long", "How many", "Why"]),
      dialogue("Ethan", "David", "______ does the walk last?", "Two hours.", "How long", ["How fast", "How many", "Who"])
    ]);
    reveal("experience-questions", [
      ["Have you ever tried ...?", "Hiç ... denedin mi?", "Have you ever tried kayaking? — No, I haven't."],
      ["What was it like?", "Nasıldı?", "It was challenging but fascinating."],
      ["Who did you go with?", "Kiminle gittin?", "I went with my family."],
      ["What do you most enjoy about it?", "Onun en çok nesini seviyorsun?", "I enjoy being outdoors."]
    ], true);
    inquiryMatch("inquiry-match-two", [
      ["Have you ever tried this activity?", "No, I haven't tried it yet."], ["What was the activity like?", "It was fascinating."],
      ["Who did you go with?", "I went with my family."], ["What do you need for parkour?", "Suitable trainers."],
      ["How much does the bag weigh?", "Three kilograms."], ["Which activity would you choose?", "I would choose canoeing."]
    ]);
    tests("inquiry-response-practice", [
      dialogue("Emma", "Victoria", "______ does the equipment bag weigh on this card?", "Three kilograms.", "How much", ["How many", "How fast", "When"]),
      dialogue("Ava", "Mia", "Which question asks about an experience?", "______.", "Have you ever tried it?", ["How much does it cost?", "How many people are here?", "Where is the helmet?"]),
      dialogue("Jack", "Benjamin", "What do parkour runners need for their feet?", "______.", "Suitable trainers", ["Ice skates", "Swim fins", "Skis"]),
      dialogue("Olivia", "Zoe", "Which activity would you choose on this card?", "______.", "I would choose canoeing", ["At ten o'clock", "Three kilograms", "At the entrance"]),
      dialogue("Lucas", "David", "What do you enjoy about hiking?", "______.", "Being in nature", ["Seventy dollars", "At nine o'clock", "Twelve people"]),
      statement("An interview answer says: 'It was exciting.' Which question matches?", "What was it like?", ["Who did you go with?", "How much does it weigh?", "Where is the meeting point?"]),
      statement("An activity card says: 'Aim: reach the finish line.' Which question matches?", "What is the aim of the activity?", ["How much does it cost?", "Who is your partner?", "When does it finish?"]),
      statement("A class survey says: 'Fifteen students chose kayaking.' Which question asks for the number?", "How many students chose kayaking?", ["How much does kayaking cost?", "Why did they choose kayaking?", "Where do they go kayaking?"])
    ]);
  });

  section("SITUATIONS & UNIT PRACTICE", () => {
    reveal("situation-expressions", [
      ["Would you like to join us?", "Bize katılmak ister misin?", "That sounds great. I'd love to."],
      ["Thanks, but ...", "Teşekkürler ama ...", "Thanks, but I would rather spend time outdoors today."],
      ["What does ... mean?", "... ne demek?", "What does free running mean?"],
      ["Why don't we ...?", "Neden ... yapmıyoruz? / ... yapalım mı?", "Why don't we go hiking this weekend?"]
    ], true);
    tests("canon-situations", [
      situation("Hannah loves cycling. You want to invite her to an activity that fits this interest. What do you say?", "Would you like to go cycling with us?", ["Would you like to join a coding contest?", "Shall we take a piano exam?", "Do you want to watch a cooking show?"]),
      situation("David likes camping. You want to suggest an outdoor weekend together. What do you say?", "Why don't we go camping this weekend?", ["Let's spend the whole weekend in a shopping mall.", "Why don't we buy a new keyboard?", "What does your notebook weigh?"]),
      situation("Daniel loves snowboarding. You want to learn his reason for enjoying it. What do you ask?", "Why do you enjoy snowboarding?", ["How much does this camera cost?", "Where is my paddle?", "Who is cooking dinner?"]),
      situation("Olivia loves taking photos. You want her to photograph your class nature walk. What do you say?", "Would you like to take photos on our walk?", ["Would you rather race a motorbike indoors?", "How many fins do you need?", "What time does the swimming pool close?"]),
      situation("Ava loves animals. You invite her to watch birds in nature. What do you say?", "Shall we go birdwatching?", ["Shall we have a motor race?", "Let's buy an air tank for chess.", "Would you like to play underwater hockey now?"]),
      situation("Mia likes reading. You are choosing a quiet activity for a break on your class trip. What do you suggest?", "Would you like to read for a while?", ["Let's jump from that bridge.", "Let's start a motor race.", "Would you like to drive a go-kart in the library?"]),
      situation("You don't know the meaning of free running. You ask Noah for its meaning. What do you say?", "What does free running mean?", ["When does the lesson end?", "Who has a red bag?", "How fast is this motorbike?"]),
      situation("Emma is organising a class walk. You want to learn the meeting time. What do you ask?", "When are we meeting?", ["Why do you like cameras?", "How much does a helmet weigh?", "Who enjoys cooking?"])
    ]);
    tests("situations-practice", [
      situation("For today's role-play, you want to spend time outdoors. A friend invites you to watch a match on TV indoors. Refuse and give your reason.", "Thanks, but I prefer spending time outdoors today.", ["I'd love to. Let's stay indoors.", "What time is the match? I'll come.", "Yes, watching TV is my plan for today."]),
      situation("Your activity card says you are interested in challenging sports. Explain your reason for choosing one.", "I like testing myself.", ["I want to avoid every challenge.", "I only choose activities that are not challenging.", "I never enjoy trying anything difficult."]),
      situation("You want to learn the speed of a motorbike on an activity card. What do you ask?", "How fast is it?", ["How much does it weigh?", "How many wheels are in the shop?", "Where is its helmet?"]),
      situation("In this role-play, you do not want to try bungee jumping because of the risks. Refuse with that reason.", "Thanks, but I don't want to try it because of the physical risks.", ["I'd love to try it right now.", "I can't wait to jump.", "Great! Where can I sign up?"]),
      situation("Your role-play card says: 'Choose caving, not scuba diving.' Express that choice.", "I would rather go caving than go scuba diving.", ["I prefer scuba diving to caving.", "Scuba diving is my choice today.", "I would rather go scuba diving than go caving."]),
      situation("You want to learn the equipment needed for a sport. What do you ask?", "What do I need to do this sport?", ["Where does your friend live?", "Who likes music?", "When is your birthday?"]),
      situation("Your friend is going motor racing without a helmet. Give relevant advice.", "You should wear a helmet to protect your head.", ["You should leave your helmet at home.", "A helmet is a kind of paddle.", "You don't need anything to protect your head."]),
      situation("An interview card says: 'The activity was fascinating.' Ask the question that leads to that answer.", "What was it like?", ["How much did it cost?", "Who was your teacher?", "How many students went?"])
    ]);
    tests("unit-review", [
      dialogue("Emma", "Hannah", "Which outdoor activity do you love?", "______.", "Cycling", ["Coding", "Choir singing", "Playing chess"]),
      dialogue("Daniel", "Lucas", "A person explores caves underground. The activity is ______.", "Yes, that's the word.", "caving", ["canoeing", "skydiving", "snowboarding"]),
      dialogue("Zoe", "Mia", "Complete the model: I prefer hiking ______ running.", "______.", "to", ["than", "because", "and than"]),
      dialogue("Emma", "Victoria", "Complete the model: I would rather ______ than run.", "Use a base verb.", "cycle", ["cycling", "cycles", "to cycle"]),
      dialogue("Noah", "David", "______ do you like travelling?", "Because I enjoy visiting different places.", "Why", ["How much", "When", "Who"]),
      dialogue("Ethan", "Benjamin", "Which activity uses an elastic cord?", "______.", "Bungee jumping", ["Base jumping", "Hang gliding", "Kayaking"]),
      dialogue("Ethan", "Jack", "Canoeing $70; scuba diving $90 on this card. Canoeing is ______.", "Yes, compare the fees.", "cheaper", ["more expensive", "faster", "heavier"]),
      dialogue("Chloe", "Ella", "______ people are in the class group?", "Sixteen.", "How many", ["How much", "How fast", "Where"]),
      dialogue("Hannah", "Emma", "______ is the meeting point?", "At the park entrance.", "Where", ["Why", "Who", "How much"]),
      dialogue("Lucas", "Daniel", "The board in the snow belongs to which sport?", "______.", "Snowboarding", ["Skateboarding", "Canoeing", "Scuba diving"]),
      dialogue("Jack", "Noah", "What do we call a person who enjoys heart-stopping activities?", "An ______.", "adrenaline seeker", ["air tank", "elastic cord", "obstacle"]),
      dialogue("Ella", "Olivia", "______?", "That sounds nice. I'd love to join your nature walk.", "Would you like to come with us", ["How fast is the canoe", "How much does the bag weigh", "What does helmet mean"])
    ]);
  });

  window.functionModules = window.functionModules || [];
  window.functionModules.push({
    id: "adventures", grade: 8, unit: 6, title: "Adventures", compactPresentationTitle: true, description: "", exercises: [],
    sentences: [{ id: "adventures-index", presenceSlide: true, noVisual: true, simpleProcessIndex: { title: "UNIT INDEX", persistProgress: true, items: sections.map((item, index) => ({ ...item, disabled: index > 1 })) } }, ...slides]
  });
})();
