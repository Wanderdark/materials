// G7U4 — book-led wildlife lesson using the shared Grade 8 presentation templates.
(() => {
  const slides = [];
  const pic = (number) => `../images/7/4/${number}.webp`;
  const portrait = (name) => `../olivias_movie_memories/assets/portraits/${name.toLowerCase()}.webp`;
  const line = (speaker, text) => ({ speaker, text, speakerImage: portrait(speaker) });
  const page = (id, title, imagePath, entries, note = "") => ({
    id, presenceSlide: true, kicker: "WILD ANIMALS", title, compactTitle: true,
    imagePath, imageAspect: "1", imageFit: "contain", imageClass: "internet-activity-image", note,
    showAllItems: false, replaceCurrentItem: true,
    items: entries.map(([text, meaning]) => ({
      parts: [{ text, className: "presence-white" }],
      ...(meaning ? { answerReveal: true, answerParts: [{ text: meaning }] } : {})
    }))
  });
  const test = (id, lines, choices, answer, promptLabel = "Which option completes the conversation?") => ({
    id, presenceSlide: true,
    testQuestion: { promptLabel, lines, choices, answer, randomizeChoices: false }
  });
  const map = (id, title, root, branches) => ({
    id, presenceSlide: true, noVisual: true, lessonMindMap: { title, root, branches }
  });

  slides.push(map("wild-animals-groups", "WILD ANIMALS", "WILD ANIMALS", [
    { label: "MAMMALS", examples: ["elephant", "lion", "tiger", "dolphin"] },
    { label: "REPTILES", examples: ["crocodile", "snake", "turtle", "chameleon"] },
    { label: "BIRDS", examples: ["eagle", "owl", "penguin", "parrot"] },
    { label: "INSECTS", examples: ["bee", "ant", "butterfly", "ladybug"] },
    { label: "FISHES", examples: ["shark", "tuna", "salmon", "trout"] }
  ]));
  // The original Grade 5 species sorter, kept on the presentation screen.
  const board = buildWildLifeSpeciesSortBoard();
  board.cards = board.cards.map((card) => card.label.toUpperCase() === "WHALE"
    ? { ...card, category: "MAMMAL" } : card);
  slides.push({ id: "wild-animals-sort-it", presenceSlide: true, noVisual: true, lessonSortBoard: board });
  slides.push(map("wild-animals-question-map", "ASK ABOUT ANIMALS", "WILD ANIMALS", [
    { label: "HABITAT", examples: ["oceans", "mountains", "deserts", "forests"],
      question: "Where do they live?", answer: "They live in forests." },
    { label: "DIET", examples: ["carnivore", "herbivore", "omnivore"],
      question: "What do they eat?", answer: "They eat meat." },
    { label: "SPECIES", examples: ["mammal", "reptile", "insect", "bird"],
      question: "What kind of animal are they?", answer: "They are reptiles." },
    { label: "BODY PARTS", examples: ["tusk", "tail", "claws", "feathers", "trunk"],
      question: "What does it have?", answer: "It has got a big trunk." }
  ]));

  const source = window.functionModules.find((module) => module.id === "wild-life-wh-questions" && module.grade === 5);
  const copy = (value) => JSON.parse(JSON.stringify(value));
  source.sentences.slice(0, 3).forEach((slide) => {
    const cloned = copy(slide);
    cloned.id = `g7u4-${slide.id}`;
    cloned.items.forEach((item) => item.overlayData?.steps?.forEach((step) => {
      if (step.sentence === "They live in the savanna.") step.sentence = "It lives in the savanna.";
      if (step.sentence === "It lives in the mountain.") step.sentence = "It lives in the mountains.";
    }));
    slides.push(cloned);
  });
  // Reuse the actual animal/question pool, with the shared presentation test UI.
  const normalize = (text) => text.replace("in the mountain.", "in the mountains.").replace("a paw.", "paws.");
  const choicePool = buildWildLifeWhChoicePool()
    .filter((question) => question.referenceType !== "BODY PART")
    .filter((question) => ["Lion", "Crocodile", "Eagle", "Elephant"].includes(question.visualBrief))
    .slice(0, 12);
  slides.push({
    id: "wild-animals-wh-choose", presenceSlide: true,
    testQuestion: {
      randomizeQuestions: false, randomizeChoices: false,
      questions: choicePool.map((question) => ({
        promptLabel: "CHOOSE THE CORRECT OPTION",
        targetExpression: question.prompt,
        promptImage: question.imagePath,
        promptImageAlt: question.visualBrief,
        choices: question.options.map(normalize),
        answer: normalize(question.answer)
      }))
    }
  });
  const hub = copy(source.sentences.find((slide) => slide.simplePresentVideoHub));
  hub.id = "wild-animals-watch-and-complete";
  hub.simplePresentVideoHub.items.forEach((item) => { item.id = `g7u4-${item.id}`; });
  const targetPart = (answer, choices) => ({ answer, choices });
  hub.simplePresentVideoHub.items.forEach((item) => {
    const lines = item.videoDialogue.lines;
    if (item.id.endsWith("daniel-lucas-tiger")) {
      lines[0].parts = [{ text: "What do they eat?" }];
      lines[1].parts = [targetPart("Meat", ["Meat", "Plants"]), { text: ". A tiger can eat about forty kilos in one meal!" }];
    } else if (item.id.endsWith("mia-zoe-gorillas")) {
      lines[0].parts = [{ text: "Where do gorillas live?" }];
      lines[1].parts = [{ text: "They live in " }, targetPart("forests", ["forests", "mountains"]), { text: " in Africa. They build a new bed every night!" }];
    } else if (item.id.endsWith("ella-olivia-whales")) {
      lines[0].parts = [{ text: "Where do whales live?" }];
      lines[1].parts = [{ text: "They live in " }, targetPart("oceans", ["oceans", "lakes"]), { text: " all around the world. They travel thousands of kilometres every year!" }];
    }
  });
  const addVideo = (id, speakers, lines, title = "WATCH, THEN COMPLETE THE DIALOGUE") => {
    hub.simplePresentVideoHub.items.push({
      id: `g7u4-${id}`, speakers,
      videoDialogue: { title, videoUrl: `https://media.adilhoca.com/video/${id}.mp4`, lines }
    });
  };
  addVideo("heartwarming_ava_amina", ["AVA", "AMINA"], [
    { speaker: "AMINA", parts: [{ text: "She's fine now. Let's set her free." }] },
    { speaker: "AVA", parts: [{ text: "Can't she stay with us?" }] },
    { speaker: "AMINA", parts: [{ text: "No, Ava. Her place is in " }, targetPart("nature", ["nature", "cage"]), { text: "." }] }
  ]);
  // The audio says "must not"; this is an explicitly labelled advice task after watching.
  addVideo("5_life_in_the_nature_mia_zoe", ["MIA", "ZOE"], [
    { speaker: "MIA", parts: [{ text: "We " }, targetPart("shouldn't", ["should", "shouldn't"]), { text: " touch wild animals or their homes." }] },
    { speaker: "ZOE", parts: [{ text: "You're right. Let's leave it alone." }] }
  ], "AFTER WATCHING: GIVE ADVICE WITH SHOULD / SHOULDN'T");
  addVideo("5_life_in_the_city_olivia_ella", ["OLIVIA", "ELLA"], [
    { speaker: "OLIVIA", parts: [{ text: "There are more than 40,000 muscles in an elephant's " }, targetPart("trunk", ["trunk", "tusk"]), { text: "." }] },
    { speaker: "ELLA", parts: [{ text: "Yes, and the elephant is heavier than the rhinoceros." }] }
  ]);
  addVideo("a_day_in_town_benjamin_david", ["BENJAMIN", "DAVID"], [
    { speaker: "DAVID", parts: [{ text: "Look, there's a little crab!" }] },
    { speaker: "BENJAMIN", parts: [{ text: "I'm going to catch it." }] },
    { speaker: "DAVID", parts: [{ text: "Be careful, it has two big " }, targetPart("claws", ["claws", "tails"]), { text: "!" }] }
  ]);
  slides.push(hub);

  slides.push(
    page("wild-animals-diet", "WHAT DO THEY EAT?", pic(28), [
      ["Carnivores eat meat. A wolf is a carnivore.", "Etçiller et yer. Kurt etçil bir hayvandır."],
      ["Herbivores eat plants. A rabbit is a herbivore.", "Otçullar bitki yer. Tavşan otçul bir hayvandır."],
      ["Omnivores eat plants and meat. A bear is an omnivore.", "Hepçiller hem bitki hem et yer. Ayı hepçil bir hayvandır."]
    ]),
    page("wild-animals-parts", "BODY PARTS", pic(22), [
      ["An elephant has got a long trunk and two tusks.", "Filin uzun bir hortumu ve iki uzun dişi vardır."],
      ["A tiger has got sharp claws and a long tail.", "Kaplanın keskin pençeleri ve uzun bir kuyruğu vardır."],
      ["An eagle has got wings and feathers.", "Kartalın kanatları ve tüyleri vardır."],
      ["A crocodile has got scales and sharp teeth.", "Timsahın pulları ve keskin dişleri vardır."]
    ]),
    page("wild-animals-abilities", "CAN ALL BIRDS FLY?", "images/wild-life-wh-questions/eagle.webp", [
      ["Eagles can fly. They have got strong wings.", "Kartallar uçabilir. Güçlü kanatları vardır."],
      ["Penguins are birds, but they can't fly. They can swim.", "Penguenler kuştur ama uçamazlar. Yüzebilirler."],
      ["Whales live in oceans, but they are mammals.", "Balinalar okyanuslarda yaşar ama memelidir."]
    ]),
    page("wild-animals-endangered", "ENDANGERED OR EXTINCT?", pic(27), [
      ["An endangered animal is in danger. There are not many of them.", "Nesli tehlike altında olan hayvanların sayısı azdır."],
      ["An extinct animal no longer lives on Earth.", "Nesli tükenmiş bir hayvan artık Dünya'da yaşamaz."],
      ["Dodos are extinct. We should protect endangered animals.", "Dodoların nesli tükenmiştir. Tehlike altındaki hayvanları korumalıyız."]
    ]),
    page("wild-animals-threats", "WHY ARE ANIMALS IN DANGER?", pic(10), [
      ["Some people hunt animals for their fur, skin or tusks.", "Bazı insanlar hayvanları kürkleri, derileri veya dişleri için avlar."],
      ["People destroy forests. Animals lose their homes.", "İnsanlar ormanları yok eder. Hayvanlar yuvalarını kaybeder."],
      ["Pollution and climate change harm wildlife.", "Kirlilik ve iklim değişikliği vahşi yaşama zarar verir."]
    ]),
    page("wild-animals-should-rule", "SHOULD — GOOD ADVICE", pic(24), [
      ["We use should to give advice.", "Öğüt vermek için should kullanırız."],
      ["We should protect wildlife.", "Vahşi yaşamı korumalıyız."],
      ["We should plant trees.", "Ağaç dikmeliyiz."],
      ["He should save water.", "O su tasarrufu yapmalı."]
    ], "Subject + should + verb: He should protect animals."),
    page("wild-animals-shouldnt-rule", "SHOULDN'T — BAD IDEAS", pic(3), [
      ["Shouldn't means should not.", "Shouldn't, should not ifadesinin kısa biçimidir."],
      ["We shouldn't hunt wild animals.", "Vahşi hayvanları avlamamalıyız."],
      ["We shouldn't keep wild animals in cages.", "Vahşi hayvanları kafeslerde tutmamalıyız."],
      ["We shouldn't destroy forests.", "Ormanları yok etmemeliyiz."]
    ], "Subject + shouldn't + verb: He shouldn't hunt animals."),
    page("wild-animals-advice-questions", "WHAT SHOULD WE DO?", pic(26), [
      ["What should we do to protect wildlife?", "Vahşi yaşamı korumak için ne yapmalıyız?"],
      ["We should protect animal habitats.", "Hayvanların yaşam alanlarını korumalıyız."],
      ["Should we hunt animals? No, we shouldn't.", "Hayvanları avlamalı mıyız? Hayır, avlamamalıyız."],
      ["Should we protect forests? Yes, we should.", "Ormanları korumalı mıyız? Evet, korumalıyız."]
    ]),
    page("wild-animals-positive-actions", "SMALL ACTIONS, BIG HELP", pic(18), [
      ["We should keep forests and rivers clean.", "Ormanları ve nehirleri temiz tutmalıyız."],
      ["We should recycle paper, glass and plastic.", "Kağıt, cam ve plastiği geri dönüştürmeliyiz."],
      ["We should save water and plant trees.", "Su tasarrufu yapmalı ve ağaç dikmeliyiz."],
      ["We should learn about endangered animals.", "Nesli tehlike altındaki hayvanlar hakkında bilgi edinmeliyiz."]
    ]),
    page("wild-animals-negative-actions", "DON'T HARM WILDLIFE", pic(3), [
      ["We shouldn't buy things made from animal fur.", "Hayvan kürkünden yapılan eşyaları satın almamalıyız."],
      ["We shouldn't throw rubbish into the sea.", "Denize çöp atmamalıyız."],
      ["We shouldn't cut down forests.", "Ormanları kesip yok etmemeliyiz."],
      ["We shouldn't buy wild animals as pets.", "Vahşi hayvanları evcil hayvan olarak satın almamalıyız."]
    ])
  );

  const popup = (id, title, rows) => ({
    id, presenceSlide: true, title, compactTitle: true, kicker: "SHOULD OR SHOULDN'T?",
    imagePath: pic(26), imageAspect: "1", imageFit: "contain", imageClass: "internet-activity-image",
    showAllItems: false, replaceCurrentItem: true,
    items: rows.map(([speaker, ending, answer]) => ({
      kind: "inline-choice", speaker, speakerImage: portrait(speaker),
      segments: [{ text: "We " }, { answer, options: ["should", "shouldn't"] }, { text: ` ${ending}` }]
    }))
  });
  slides.push(
    popup("wild-animals-popup-protect", "PROTECT ANIMALS", [
      ["Ava", "protect animal habitats.", "should"],
      ["Emma", "hunt animals for their fur.", "shouldn't"],
      ["Jack", "plant more trees.", "should"],
      ["Noah", "keep wild animals in cages.", "shouldn't"],
      ["Olivia", "watch wild animals from a distance.", "should"],
      ["Hannah", "throw rubbish into rivers.", "shouldn't"]
    ]),
    popup("wild-animals-popup-environment", "PROTECT OUR PLANET", [
      ["David", "leave rubbish in forests.", "shouldn't"],
      ["Lucas", "save water.", "should"],
      ["Mia", "buy wild animals as pets.", "shouldn't"],
      ["Victoria", "recycle paper and plastic.", "should"],
      ["Ella", "destroy animal habitats.", "shouldn't"],
      ["Zoe", "learn about endangered animals.", "should"]
    ])
  );

  const questions = [
    test("wild-dialogue-ava-emma", [
      line("Ava", "I love taking care of animals. What should we do to protect wildlife?"),
      line("Emma", "______. Animals need safe homes.")
    ], ["We should protect their habitats", "We should hunt them", "We shouldn't save forests", "We should keep them in cages"], "We should protect their habitats"),
    test("wild-dialogue-jack-noah", [
      line("Jack", "I am planting trees in the garden. Should we plant more trees?"),
      line("Noah", "______. They are homes for many animals.")
    ], ["No, we shouldn't", "Yes, we should", "We should cut them down", "Animals don't need trees"], "Yes, we should"),
    test("wild-dialogue-olivia-hannah", [
      line("Olivia", "I want to take a photo of that wild animal."),
      line("Hannah", "You should ______.")
    ], ["get very close to it", "take it home", "watch it from a distance", "put it in a cage"], "watch it from a distance"),
    test("wild-dialogue-lucas-david", [
      line("David", "Look! There is rubbish near our campsite."),
      line("Lucas", "We ______ leave it here. Let's clean it up.")
    ], ["are", "can", "should", "shouldn't"], "shouldn't"),
    test("wild-dialogue-mia-victoria", [
      line("Mia", "Why are some animals endangered?"),
      line("Victoria", "Because people ______.")
    ], ["destroy their habitats", "protect their homes", "plant more trees", "keep rivers clean"], "destroy their habitats"),
    test("wild-dialogue-noah-ethan", [
      line("Ethan", "Can I buy a wild animal as a pet?"),
      line("Noah", "______. Wild animals should live in their natural habitats.")
    ], ["Yes, you should", "No, you shouldn't", "You should buy two", "You should keep it in a small cage"], "No, you shouldn't"),
    test("wild-dialogue-ella-zoe", [
      line("Ella", "What should we do with these plastic bottles?"),
      line("Zoe", "We should ______.")
    ], ["throw them into the river", "leave them in the forest", "recycle them", "give them to wild animals"], "recycle them"),
    test("wild-dialogue-ava-olivia", [
      line("Olivia", "What has an elephant got?"),
      line("Ava", "It has got ______.")
    ], ["wings and feathers", "a shell", "scales", "a trunk and tusks"], "a trunk and tusks")
  ].map((slide) => slide.testQuestion);
  slides.push({
    id: "wild-animals-dialogue-test", presenceSlide: true,
    testQuestion: { questions, randomizeQuestions: false, randomizeChoices: false }
  });
  slides.push({
    id: "wild-animals-book-test", presenceSlide: true,
    testQuestion: { randomizeQuestions: false, randomizeChoices: false, questions: [
      { promptLabel: "Which word does NOT complete the sentence?", targetExpression: "Whales are ______ mammals.",
        promptImage: "../images/0/11/13.webp", choices: ["big", "enormous", "huge", "poisonous"], answer: "poisonous" },
      { promptLabel: "Which is NOT a reason for animal extinction?",
        targetExpression: "Think about the threats to wildlife.",
        choices: ["Climate change", "Hunting", "Planting trees", "Pollution"], answer: "Planting trees" },
      { promptLabel: "Which animal is it?",
        targetExpression: "It is a reptile. It has got scales, sharp teeth and a long tail.",
        choices: ["A whale", "A crocodile", "An eagle", "A butterfly"], answer: "A crocodile" },
      { promptLabel: "Which sentence gives good advice?",
        targetExpression: "How can we protect wildlife?",
        choices: ["We should hunt animals.", "We should destroy forests.", "We should keep wild animals in cages.", "We should protect animal habitats."],
        answer: "We should protect animal habitats." }
    ] }
  });
  const scene = (name) => `images/wild-animals/${name}.png`;
  const itemImages = {
    "wild-animals-diet": [pic(28), pic(30), pic(31)],
    "wild-animals-parts": ["../images/0/11/2.webp", pic(1), "images/wild-life-wh-questions/eagle-body-part.webp", "images/wild-life-wh-questions/croc-scales.webp"],
    "wild-animals-abilities": ["images/wild-life-wh-questions/eagle.webp", "../images/5/7/15.webp", "../images/0/11/13.webp"],
    "wild-animals-endangered": [pic(27), pic(23), scene("dodo")],
    "wild-animals-threats": [pic(10), scene("lost-habitat"), scene("pollution")],
    "wild-animals-should-rule": ["../images/7/9/17.webp", pic(26), scene("ava-amina-plant"), scene("benjamin-save-water")],
    "wild-animals-shouldnt-rule": [scene("no-hunting"), scene("no-hunting"), pic(3), "../images/6/7/destroy.webp"],
    "wild-animals-advice-questions": [pic(26), "../images/6/7/11.webp", scene("no-hunting"), pic(18)],
    "wild-animals-positive-actions": [scene("clean-habitat"), scene("recycle-materials"), scene("ava-amina-plant"), scene("learn-endangered")],
    "wild-animals-negative-actions": [pic(10), scene("pollution"), "../images/7/9/36.webp", pic(3)],
    "wild-animals-popup-protect": [pic(26), scene("no-hunting"), scene("ava-amina-plant"), pic(3), "../images/6/7/11.webp", "../images/6/7/pollution.webp"],
    "wild-animals-popup-environment": [scene("clean-habitat"), scene("benjamin-save-water"), pic(3), scene("recycle-materials"), scene("lost-habitat"), scene("learn-endangered")]
  };
  slides.forEach((slide) => {
    const images = itemImages[slide.id];
    if (!images) return;
    slide.imagePath = images[0];
    slide.items.forEach((item, index) => { item.imagePathOnShow = images[index]; });
  });
  window.functionModules.push({
    id: "wild-animals", grade: 7, unit: 4, title: "Wild Animals",
    compactPresentationTitle: true, description: "", exercises: ["wild-animals-quiz"], sentences: slides
  });
})();
