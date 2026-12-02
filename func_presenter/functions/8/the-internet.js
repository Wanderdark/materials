// G8U5: existing presentation engines, with canon-based classroom scenarios.
(() => {
  const slides = [];
  const assets = "images/the-internet/";
  const portrait = (name) => `${assets}portraits/${name.toLowerCase()}.png`;
  const tones = ["#3157a4", "#96611c", "#9c3547", "#5d4396"];
  const line = (speaker, text) => ({ speaker, text, ...(speaker !== "Read" && speaker !== "Teacher" ? { speakerImage: portrait(speaker) } : {}) });
  const reveal = (id, entries, questionWords = false) => {
    for (let offset = 0; offset < entries.length; offset += 4) {
      slides.push({
        id: `${id}-${offset / 4 + 1}`, presenceSlide: true,
        sequentialBoxes: {
          interaction: "inquiry-reveal", layoutClass: "inquiry-reveal-large inquiry-reveal-compact",
          answerOnly: true, questionBubbleOnClick: questionWords,
          items: entries.slice(offset, offset + 4).map(([word, meaning, example], index) => ({ word, meaning, example, tone: tones[index], textColor: "#ffffff" }))
        }
      });
    }
  };
  const test = (id, lines, choices, answer, extra = {}) => slides.push({
    id, presenceSlide: true,
    testQuestion: { promptLabel: "Which option completes the conversation?", lines, randomizeChoices: false, choices, answer, ...extra }
  });
  const statement = (id, text, choices, answer, extra = {}) => test(id, [line("Read", text)], choices, answer, { promptLabel: "CHOOSE THE BEST ANSWER", ...extra });
  const situation = (id, text, choices, answer) => statement(id, text, choices, answer, { promptLabel: "What do you say?" });

  // Source vocabulary keeps the original illustration and its own English/Turkish labels.
  const sourcePage = (id, page, title, entries, image = `page-${String(page).padStart(2, "0")}.png`) => ({
    id, sourcePage: page, presenceSlide: true, kicker: "THE INTERNET", ...(page >= 5 && page <= 16 ? {} : { title }), compactTitle: true,
    ...(image ? { imagePath: `${assets}source/${image}`, imageAspect: "auto", imageFit: "contain", visualBrief: title, ...([8, 12].includes(page) ? { imageClass: "internet-source-compact" } : {}) } : { noVisual: true }),
    showAllItems: entries.length <= 4, replaceCurrentItem: entries.length > 4,
    items: entries.map(([text, meaning]) => ({
      parts: [{ text, className: "presence-white" }],
      ...(meaning ? { answerParts: [{ text: meaning }], answerReveal: true } : {})
    }))
  });

  const sections = [];
  const illustrateLesson = (page, prefix) => {
    const images = page.items.map((_, index) => `${assets}safety-scenes/${prefix}-${String(index + 1).padStart(2, "0")}.png?v=20261201-fixed`);
    return {
      ...page, imagePath: images[0], imageAspect: "1", imageFit: "contain", imageClass: "internet-activity-image",
      items: page.items.map((item, index) => ({ ...item, imagePathOnShow: images[index] }))
    };
  };
  const expressionPage = (id, page, entries) => ({
    id, sourcePage: page, presenceSlide: true,
    sequentialBoxes: {
      interaction: "inquiry-reveal",
      layoutClass: entries.length > 4 ? "" : "inquiry-reveal-large inquiry-reveal-compact",
      questionBubbleOnClick: true, answerOnly: true,
      items: entries.map(([word, example], index) => ({ word, example, tone: tones[index % tones.length], textColor: "#ffffff" }))
    }
  });
  const illustrateActivities = (page) => {
    const images = ["friends", "games", "search", "social", "music", "email", "chat", "english", "shopping"]
      .map((name) => `${assets}activities/${name}.png?v=20261201-screen-gaze`);
    return {
      ...page, noVisual: false, imagePath: images[0], imageAspect: "1", imageFit: "contain",
      imageClass: "internet-activity-image", visualBrief: "Internet activities with the class characters",
      items: page.items.map((item, index) => ({ ...item, imagePathOnShow: images[index] }))
    };
  };
  const separateSourceItems = (...args) => {
    const page = sourcePage(...args);
    return page.items.map((item, index) => ({ ...page, id: index ? `${page.id}-${index + 1}` : page.id, items: [item], showAllItems: true, replaceCurrentItem: false }));
  };
  const section = (label, build) => {
    const start = slides.length;
    build();
    sections.push({ label, targetId: slides[start].id, endId: slides[slides.length - 1].id });
  };

  section("COMPUTER PARTS & INTERNET HABITS", () => {
    slides.push({
      id: "internet-computer-parts", presenceSlide: true,
      splitImageWordMatch: {
        title: "COMPUTER PARTS",
        items: [
          ["system-unit", "system unit", 1], ["screen", "screen", 4],
          ["headphones", "headphones", 10], ["keyboard", "keyboard", 13],
          ["speakers", "speakers", 14], ["printer", "printer", 17],
          ["webcam", "webcam", 20], ["scanner", "scanner", 7]
        ].map(([id, label, number]) => ({ id, label, imagePath: `../images/8/5/${number}.webp` }))
      }
    });
    slides.push(
      sourcePage("internet-source-account", 5, "ACCOUNT", [["Account", "Hesap"]]),
      sourcePage("internet-source-register", 6, "REGISTER / SIGN UP", [
        ["Register / Sign up", "Kayıt olmak / Hesap açmak"], ["Username", "Kullanıcı adı"], ["Password", "Şifre"]
      ]),
      sourcePage("internet-source-login", 7, "LOG IN / LOG ON / SIGN IN", [["Log in / Log on / Sign in", "Giriş yapmak"]]),
      sourcePage("internet-source-logout", 8, "LOG OUT / LOG OFF", [["Log out / Log off", "Çıkış yapmak"]]),
      sourcePage("internet-source-comment", 9, "SHARE · LIKE · COMMENT", [
        ["Share", "Paylaşmak"], ["Like", "Beğenmek"], ["Comment", "Yorum yapmak"]
      ]),
      sourcePage("internet-source-confirm", 10, "CONFIRM · REQUEST · RESPOND", [
        ["Confirm", "Onaylamak"], ["Request", "İstek"], ["Respond", "Yanıtlamak"]
      ]),
      sourcePage("internet-source-attachment", 11, "ATTACHMENT", [["Attachment", "Ek"]]),
      sourcePage("internet-source-download", 12, "DOWNLOAD", [["Download", "İndirmek"]], "page-12.gif"),
      sourcePage("internet-source-upload", 13, "UPLOAD", [["Upload", "Karşıya yüklemek"]]),
      sourcePage("internet-source-search", 14, "SEARCH ENGINE", [["Search engine", "Arama motoru"]]),
      sourcePage("internet-source-browser", 15, "BROWSER", [["Browser", "İnternet tarayıcısı"], ["Browse", "Göz atmak"]]),
      sourcePage("internet-source-social-sites", 16, "SOCIAL NETWORKING SITES", [["Social networking sites", "Sosyal iletişim siteleri"]]),
      {
        id: "internet-source-using-the-net", sourcePage: 17, presenceSlide: true, noVisual: true,
        suggestionDialogue: {
          heading: "THE INTERNET", layoutClass: "phone-expressions",
          bubbles: [
            { type: "question", text: "How do you use the Internet?" },
            { type: "answer", text: "I use the Internet to watch movies and videos." },
            { type: "question", text: "What do you usually do online?" },
            { type: "answer", text: "I usually have live chats." },
            { type: "question", text: "How many hours a day do you spend on the Internet?" },
            { type: "answer", text: "I spend about two hours a day on the Internet." }
          ]
        }
      },
      illustrateActivities(sourcePage("internet-source-using-the-net-activities", 17, "USING THE INTERNET", [
        ["Make new friends", "Yeni arkadaşlar edinmek"],
        ["Play online games", "Çevrimiçi oyun oynamak"],
        ["Search for information", "Bilgi araştırmak"],
        ["Use social networking sites", "Sosyal iletişim sitelerini kullanmak"],
        ["Listen to music", "Müzik dinlemek"],
        ["Send e-mails", "E-posta göndermek"],
        ["Have live chats", "Canlı sohbet etmek"],
        ["Practise English", "İngilizce çalışmak"],
        ["Do online shopping", "Çevrimiçi alışveriş yapmak"]
      ], null)),
      ...separateSourceItems("internet-source-access", 18, "ACCESSING THE INTERNET", [
        ["How do you usually access the Internet?", "I usually access the Internet with my laptop."],
        ["How many Internet-connected devices are there in your home?", "Two. My desktop PC and my smartphone."],
        ["Laptop · Desktop PC · Smartphone · Tablet", "Dizüstü bilgisayar · Masaüstü bilgisayar · Akıllı telefon · Tablet"]
      ])
    );
    statement("internet-reading-test", "Thanks to technology, Mia can enjoy a new book without buying a printed copy because she can ______.",
      ["visit shopping malls", "read it on the Net", "share her password", "stop reading books"], "read it on the Net",
      { promptImage: `${assets}mia-reading.png`, promptImageAlt: "Mia reading an electronic book on a tablet" });
    statement("internet-usb-test", "Noah wants to carry his project files from one computer to another. He needs a ______.",
      ["mouse", "pair of headphones", "USB flash drive", "speaker"], "USB flash drive",
      { promptImage: `${assets}usb-flash-drive.png`, promptImageAlt: "A USB flash drive" });
    test("internet-outdoors-test", [line("Ava", "______?"), line("Hannah", "Never. I prefer outdoor activities to online games.")],
      ["How many devices do you use", "How often do you play online games", "Why do you use a browser", "What is your username"], "How often do you play online games");
    test("internet-recipes-test", [line("Mia", "______?"), line("Emma", "I enjoy cooking, so I look for new recipes.")],
      ["Who uses the Net most in your family", "How do you access the Net", "What do you usually do online", "What do you share on your page"], "What do you usually do online");
    test("internet-frequency-test", [line("Ella", "______?"), line("Zoe", "Rarely. I prefer spending my free time outdoors.")],
      ["How do you use the Net", "What do you do online", "Is your connection wireless", "How often do you go online"], "How often do you go online");

    const columns = ["Make new friends", "Get health information", "Check sports scores", "Find places to visit"];
    const rows = [
      ["David", [false, true, false, true]], ["Hannah", [false, false, false, true]],
      ["Emma", [false, true, false, false]], ["Ella", [true, false, false, false]]
    ].map(([name, values]) => ({ name, portraitPath: portrait(name), preferences: Object.fromEntries(columns.map((column, index) => [column, values[index]])) }));
    const table = (id, prompt, choices, answer) => slides.push({ id, presenceSlide: true, preferenceTableTest: {
      tableLabel: "Four students’ answers in a classroom Internet survey", columns, rows, prompt,
      choices: choices.map((text) => ({ text, correct: text === answer }))
    } });
    table("internet-survey-socialise", "According to the survey, who uses the Internet to socialise?", ["David", "Hannah", "Emma", "Ella"], "Ella");
    table("internet-survey-true", "Which sentence is TRUE according to the survey?", [
      "David looks for health information, but Emma doesn't.", "Ella never uses the Net to socialise.",
      "All four students check sports scores online.", "Hannah uses the Net to find places to visit."
    ], "Hannah uses the Net to find places to visit.");
    test("internet-teacher-question", [line("Teacher", "______?"), line("Victoria", "I work on coding projects."), line("Mia", "I send my stories to the school newspaper."), line("Noah", "I search for information for my homework.")],
      ["How many hours do you sleep", "How often do you do homework", "What do you do online", "Who spends the most time outside"], "What do you do online");
    test("internet-language-test", [line("Ella", "______?"), line("Ava", "I practise English and read about animals.")],
      ["When do you access the Net", "What do you usually do online", "Who likes online games", "How often do you chat online"], "What do you usually do online");
    test("internet-habits-pie-test", [], [
      "All teens use the Net to research a topic.", "Most of the teens do shopping on the Net.",
      "Teens never watch movies and videos on the Net.", "Half of the teens prefer communicating with people on the Net."
    ], "Half of the teens prefer communicating with people on the Net.", {
      promptLabel: "Which sentence is TRUE according to the graph?",
      promptImage: `${assets}source/page-27-graph.png`,
      promptImageAlt: "Teens’ Internet Habits — original graph from the source presentation"
    });
  });

  section("ASKING FOR HELP", () => {
    slides.push(
      {
        id: "internet-help-expressions-1", sourcePage: 29, presenceSlide: true,
        sequentialBoxes: {
          interaction: "inquiry-reveal", layoutClass: "inquiry-reveal-large inquiry-reveal-compact",
          questionBubbleOnClick: true, answerOnly: true,
          items: [
            ["Can you help me, please?", "Bana yardım edebilir misin lütfen?"],
            ["How can I help you?", "Sana nasıl yardım edebilirim?"],
            ["I need your help.", "Yardımına ihtiyacım var."],
            ["What can I do for you?", "Senin için ne yapabilirim?"]
          ].map(([word, example], index) => ({ word, example, tone: tones[index], textColor: "#ffffff" }))
        }
      },
      expressionPage("internet-technical-problems-1", 30, [
        ["There is something wrong with ...", "... ile ilgili bir sorun var."],
        ["What's the problem with ...?", "... ile ilgili sorun ne?"],
        ["It isn't working right.", "O doğru çalışmıyor."]
      ]),
      expressionPage("internet-permission-1", 31, [
        ["Can I use your computer? / Could I use your computer?", "Bilgisayarını kullanabilir miyim?"],
        ["May I borrow your laptop?", "Dizüstü bilgisayarını ödünç alabilir miyim?"],
        ["Sure. Why not?", "Tabii. Neden olmasın?"],
        ["No way! I need it.", "Olmaz! Ona ihtiyacım var."],
        ["Thanks anyway.", "Yine de teşekkürler."],
        ["CAN I / MAY I", "Bir şey isterken kullanılır. MAY I daha resmî bir ifadedir."]
      ])
    );
    test("internet-permission-test", [line("Mia", "Can I use your tablet to read a story?"), line("Zoe", "______. I'm not using it now.")],
      ["I'm sorry", "I need it", "Sure", "Thanks anyway"], "Sure");
    situation("internet-connection-situation", "Your computer cannot access the Internet. You call Victoria for help. What do you say?", [
      "How can I help you?", "My Internet connection isn't working. Can you help me?", "How many websites do you know?"
    ], "My Internet connection isn't working. Can you help me?");
    test("internet-victoria-help", [line("Mia", "I cannot access the Net. Can you help me?"), line("Victoria", "______. Let's check the cable first.")],
      ["Sure", "No problem with my homework", "I never use computers", "That's my favourite book"], "Sure",
      { promptImage: `${assets}victoria-connection.png`, promptImageAlt: "Victoria checking a disconnected network cable" });
    situation("internet-help-desk-situation", "You are helping at the school computer club. Another student calls because their laptop is not working. How do you start the conversation?", [
      "Hello. How can I help you?", "Sorry, I don't like your club.", "How many stories do you read?"
    ], "Hello. How can I help you?");
    situation("internet-fixed-connection", "Victoria helps you reconnect your computer. You can access the Internet again. What do you say?", [
      "It still isn't working.", "That's it! I have a connection now. Thank you.", "What is your favourite movie?"
    ], "That's it! I have a connection now. Thank you.");
  });

  section("GIVING EXPLANATIONS & CLARIFICATIONS", () => {
    slides.push(expressionPage("internet-clarification-1", 34, [
      ["What do you mean?", "Ne demek istiyorsun?"],
      ["Do you mean ...?", "... mı demek istiyorsun?"],
      ["I mean ...", "Demek istiyorum ki ..."]
    ]));
    test("internet-clarification-test", [line("Emma", "Spending too much time online isn't a good habit."), line("Ella", "______?"), line("Emma", "You shouldn't stay on the Net for long hours.")],
      ["What do you mean", "Can I send e-mails", "Why is your laptop blue", "What is your favourite website"], "What do you mean");
    situation("internet-processor-situation", "Victoria mentions the processor in her computer. You do not know this word. What do you ask?", [
      "How many computers do you have?", "What does ‘processor’ mean?", "Why are you reading that book?"
    ], "What does ‘processor’ mean?");
    situation("internet-repeat-explanation", "A friend explains how to connect your tablet, but you do not understand the instructions. What do you say?", [
      "What do you mean?", "That's my password.", "I like your photographs."
    ], "What do you mean?");
  });

  section("INTERNET SAFETY & BALANCED HABITS", () => {
    slides.push(
      illustrateLesson(sourcePage("internet-balanced-habits-1", 36, "INTERNET ADDICTS", [
        ["They are always online. They play online games every day."],
        ["They think and talk about the Internet all the time."],
        ["They have many Internet friends, but they are not good at face-to-face interaction."],
        ["They usually forget their homework. The Internet is their only hobby."],
        ["They usually have problems with their families, friends and schools."],
        ["If you need help, you can get support from your school's counselling service."],
        ["Online · Offline", "Çevrimiçi · Çevrimdışı"],
        ["Face-to-face interaction · Counselling service", "Yüz yüze etkileşim · Rehberlik servisi"]
      ], "page-36.gif"), "habits"),
      illustrateLesson(sourcePage("internet-safety-rules-1", 37, "INTERNET SAFETY RULES", [
        ["Use safe websites.", "Güvenli web sitelerini kullan."],
        ["Create a strong password.", "Güçlü bir şifre oluştur."],
        ["Don't share your password with anyone. Anyone can use your identity.", "Şifreni kimseyle paylaşma. Başkaları kimliğini kullanabilir."],
        ["Be careful with what you share. Anything you post can stay online forever.", "Paylaştıklarına dikkat et. Gönderilerin internette kalabilir."],
        ["Avoid giving strangers your personal information. Never send photos to a stranger.", "Yabancılara kişisel bilgilerini ve fotoğraflarını verme."],
        ["Never meet online friends in person.", "İnternette tanıştığın kişilerle yüz yüze buluşma."],
        ["Tell your parents if you see bad behaviour that makes you feel uncomfortable.", "Seni rahatsız eden bir davranış görürsen ailene söyle."],
        ["Be careful what you download. Never open a link or attachment from a stranger.", "İndirdiklerine dikkat et. Yabancıdan gelen bağlantıları ve ekleri açma."]
      ]), "safety")
    );
    const safetyStatements = [
      ["You should be careful about what you share online.", true],
      ["You should give your home address to online strangers.", false],
      ["It is a good idea to meet an online stranger alone.", false],
      ["You should avoid suspicious websites.", true],
      ["You should stay online even when it stops you sleeping.", false],
      ["It is OK to be rude to people online.", false],
      ["You should make time for your homework and offline activities.", true],
      ["You should skip sleep to keep playing an online game.", false],
      ["The school counselling service can help with uncontrolled Internet use.", true],
      ["You should use trusted websites.", true],
      ["A strong, private password helps protect an account.", true],
      ["You should share your password with everyone.", false],
      ["You should never use the Internet to research a school subject.", false],
      ["You should tell a trusted adult if something online upsets you.", true],
      ["Parents and teachers can help you choose suitable websites.", true],
      ["The Internet should not be your only hobby.", true],
      ["You should ignore your friends so you can stay online all day.", false],
      ["Something you post online may stay available for a long time.", true]
    ];
    slides.push({ id: "internet-safety-true-false", presenceSlide: true, testQuestion: {
      randomizeChoices: false, advanceAfterWrong: true,
      questions: safetyStatements.map(([text, correct], index) => ({
        promptLabel: `INTERNET SAFETY · ${index + 1} / ${safetyStatements.length}`,
        lines: [line("Read", text)], graphStatement: "Is this statement true or false?",
        choices: ["True", "False"], answer: correct ? "True" : "False"
      }))
    } });
    test("internet-guess-test", [line("Noah", "Which student in this story may need help with Internet use?"), line("Emma", "______ the student who keeps missing homework to play online.")],
      ["I guess", "You're right", "Never mind", "I mean it works"], "I guess");
    test("internet-public-network", [line("Ella", "How often do you enter your account on a public computer?"), line("Mia", "Hardly ever, because ______.")],
      ["technology is the best", "I'm into technology", "I enjoy live chats", "I don't think it is safe"], "I don't think it is safe");
    test("internet-address-warning", [line("Olivia", "I'm thinking of adding my home address to my photo page."), line("Mia", "______.")],
      ["That's fine", "You are right", "Don't forget that it isn't safe", "It isn't dangerous"], "Don't forget that it isn't safe");
    statement("internet-habit-reason", "A student may need help with Internet use because ______.", [
      "they go online once a month", "the Internet can be useful", "they always finish their homework", "being online has become their only hobby"
    ], "being online has become their only hobby");
    situation("internet-balance-advice", "A classmate spends all their free time online and keeps missing homework. You want to give advice. What do you say?", [
      "Spending so much time online can cause problems. You should ask for help.", "The Net should be your only hobby.", "You should forget all your offline friends."
    ], "Spending so much time online can cause problems. You should ask for help.");
    situation("internet-exhibition-invitation", "Victoria invites you to a technology exhibition. You are free and want to go. What do you say?", [
      "That would be great!", "I'm sorry, but I can't come.", "I don't understand the word ‘modem’."
    ], "That would be great!");
    situation("internet-book-fair-invitation", "Mia invites you to a book fair, but you already have another plan. What do you say?", [
      "I'd love to. See you there!", "I'm sorry, but I'm busy that day.", "Can I have your password?"
    ], "I'm sorry, but I'm busy that day.");
    situation("internet-portable-computer", "You need a computer that you can easily carry to the school club. Why do you prefer a laptop?", [
      "A desktop computer is fixed to my desk.", "A laptop is easier for me to carry.", "I don't want to take a computer with me."
    ], "A laptop is easier for me to carry.");
  });

  section("MAKING SIMPLE INQUIRIES", () => {
    reveal("internet-question-words", [
      ["Who", "Kim", "Who uses the Internet most in your family?"],
      ["What", "Ne", "What do you usually do online?"],
      ["When", "Ne zaman", "When do you go online?"],
      ["Where", "Nerede", "Where do you use your laptop?"],
      ["Why", "Neden", "Why do you prefer this website?"],
      ["Which", "Hangi", "Which devices do you use to access the Net?"],
      ["How", "Nasıl", "How do you access the Internet?"],
      ["How many", "Kaç", "How many devices do you use?"],
      ["How often", "Ne sıklıkla", "How often do you go online?"]
    ], true);
    reveal("internet-inquiry-answers", [
      ["How do you use the Internet?", "İnterneti nasıl kullanırsın?", "I use it to watch videos and learn new things."],
      ["What do you usually do online?", "Çevrimiçiyken genellikle ne yaparsın?", "I usually keep in touch with my friends."],
      ["How often do you go online?", "Ne sıklıkla internete girersin?", "Every day, after I finish my homework."],
      ["How many hours a day do you use the Internet?", "Günde kaç saat internet kullanırsın?", "About an hour a day."],
      ["Who uses the Net most in your family?", "Ailende interneti en çok kim kullanır?", "I think I do."],
      ["How do you access the Internet?", "İnternete nasıl bağlanırsın?", "I use my laptop or my tablet."],
      ["What is the best thing about the Internet?", "İnternetin en iyi yanı nedir?", "I can find information and keep in touch with friends."],
      ["Do you have a website?", "Bir web siten var mı?", "No, I don't. I use a social networking site."],
      ["What is your e-mail address?", "E-posta adresin nedir?", "For this activity, use mia@example.org."],
      ["How many devices do you use?", "Kaç cihaz kullanırsın?", "Two: a tablet and a phone."]
    ]);
    const inquiryTests = [
      ["devices", "Ava", "______ devices do you use to access the Net?", "Victoria", "Three: a laptop, a tablet and a phone.", ["How many", "How often", "Why", "Who"], "How many"],
      ["concern", "Ella", "______ are you worried about the student in this story?", "Emma", "Because they are always online and keep forgetting their homework.", ["When", "Why", "Where", "How many"], "Why"],
      ["frequency", "Mia", "______ do you go online during a camping trip?", "Hannah", "Hardly ever.", ["How", "What", "How often", "Who"], "How often"],
      ["purpose", "Zoe", "______ do you use the Internet?", "Olivia", "I use it to share photos and find information about films.", ["How", "How many", "Who", "Where"], "How"],
      ["activity", "David", "______ do you usually do online?", "Ella", "I keep in touch with my friends.", ["Why", "What", "How often", "When"], "What"],
      ["hours", "Ava", "______ hours a day do the students in this survey spend online?", "Noah", "About two hours.", ["Which", "Why", "How many", "Who"], "How many"],
      ["person", "Mia", "______ works on coding projects in the computer club?", "Emma", "Victoria does.", ["When", "Where", "How", "Who"], "Who"],
      ["which-devices", "Ella", "______ devices do you use to access the Net?", "Zoe", "My smartphone and tablet.", ["Which", "How often", "Why", "Who"], "Which"],
      ["best-thing", "Noah", "______ is the best thing about the Internet for you?", "Mia", "I can read stories and send my writing to the school newspaper.", ["When", "What", "How many", "Where"], "What"],
      ["meaning", "Emma", "______ do you mean?", "Ella", "I mean how often you go online.", ["Who", "Why", "What", "When"], "What"]
    ];
    inquiryTests.forEach(([id, a, question, b, reply, choices, answer]) => test(`internet-inquiry-${id}`, [line(a, question), line(b, reply)], choices, answer));
    test("internet-survey-fewest", [line("Noah", "______?"), line("Victoria", "I guess the art club. It has only eight members in our class survey.")], [
      "How many people use the Net in the world", "Which club has the fewest members in this survey", "Why does everyone dislike art", "How often do you go online"
    ], "Which club has the fewest members in this survey");
    test("internet-survey-most", [line("Mia", "______?"), line("Noah", "Researching school subjects. Twelve students chose it in our class survey.")], [
      "How many devices do you have", "How often do you go online", "Which activity is the most popular in our class survey", "Who owns this laptop"
    ], "Which activity is the most popular in our class survey");
    test("internet-no-problem", [line("Emma", "I'm going to the school computer club. Would you like to come?"), line("Hannah", "Maybe later. I'm busy now."), line("Emma", "______. See you later.")],
      ["That's dangerous", "No problem", "What do you mean", "I need your password"], "No problem");
    test("internet-i-guess", [line("Mia", "Who in the club can help me with my coding project?"), line("Noah", "______ Victoria. She enjoys coding and solving problems.")],
      ["Never mind", "No way", "I guess", "Thanks anyway"], "I guess");

    slides.push(sourcePage("internet-source-who-questions", 60, "THE INTERNET — WHO ...?", [
      ["Who uses the Internet most? (Who is an Internet addict?)"],
      ["Who likes playing online games?"],
      ["Who writes on Wattpad?"],
      ["Who can help you if you have a problem with your PC? Who is a computer expert?"],
      ["Who hates using social networking sites?"],
      ["Who has live chats?"],
      ["Who uses the Internet to search for information?"],
      ["Who doesn't like using the Internet?"],
      ["Who downloads movies and series from the Internet?"],
      ["Who uploads to YouTube? Who is a YouTuber?"]
    ], null));
  });

  window.functionModules = window.functionModules || [];
  window.functionModules.push({
    id: "the-internet", grade: 8, unit: 5, title: "The Internet",
    compactPresentationTitle: true, description: "", exercises: [],
    sentences: [{ id: "internet-index", presenceSlide: true, noVisual: true,
      simpleProcessIndex: { title: "UNIT INDEX", persistProgress: true, items: sections }
    }, ...slides]
  });
})();
