// Source-faithful, full-width comparison lessons and visual practice.
let sourceComparisonChartObservers = [];

function clearSourceComparisonChartObservers() {
  sourceComparisonChartObservers.forEach((observer) => observer.disconnect());
  sourceComparisonChartObservers = [];
}

function clearSourceComparison() {
  clearSourceComparisonChartObservers();
  document.getElementById("sourceComparison")?.remove();
  els.exampleCard?.classList.remove("source-comparison-slide");
}

function shuffleSourceComparisonChoices(choices) {
  const shuffled = [...choices];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled;
}

function renderSourceComparison(example) {
  const data = example.sourceComparison;
  if (!data) return;
  els.exampleCard.classList.add("source-comparison-slide");
  els.image.classList.add("hidden");
  els.fallback.classList.add("hidden");
  const root = document.createElement("section");
  root.id = "sourceComparison";
  root.className = `source-comparison sc-${data.mode}`;
  root.style.backgroundImage = `url("${data.background}")`;
  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  root.append(element("h2", "sc-heading", data.title || "MAKING SIMPLE COMPARISONS"));

  const revealSentence = ([before, comparison, after], index) => {
    const sentence = element("button", "sc-sentence sc-sentence-hidden");
    sentence.type = "button";
    sentence.setAttribute("aria-label", `Show sentence ${index + 1}`);
    const answer = element("span", "sc-sentence-answer");
    answer.append(document.createTextNode(before), element("strong", "", comparison), document.createTextNode(after));
    sentence.append(answer);
    sentence.addEventListener("click", () => {
      sentence.classList.remove("sc-sentence-hidden");
      sentence.setAttribute("aria-label", `${before}${comparison}${after}`);
      sentence.disabled = true;
    });
    return sentence;
  };

  const renderChart = (chart) => {
    const chartRoot = element("section", "sc-chart");
    chartRoot.setAttribute("aria-label", chart.title);
    chartRoot.append(element("h3", "sc-chart-title", chart.title));
    const items = element("div", "sc-chart-items");
    chart.items.forEach((item) => {
      const figure = element("figure", "sc-chart-item");
      const photo = element("div", `sc-chart-photo${item.portrait ? " sc-chart-portrait" : ""}`);
      const picture = element("img", "");
      picture.alt = item.label;
      if (item.crop) {
        const cropWindow = element("div", "sc-chart-crop");
        photo.append(cropWindow);
        picture.style.visibility = "hidden";
        picture.addEventListener("load", () => {
          const [x, y, width, height] = item.crop;
          const fit = () => {
            const bounds = photo.getBoundingClientRect();
            const scale = Math.min(bounds.width / width, bounds.height / height);
            if (!scale) return;
            cropWindow.style.width = `${width * scale}px`;
            cropWindow.style.height = `${height * scale}px`;
            picture.style.width = `${picture.naturalWidth * scale}px`;
            picture.style.height = `${picture.naturalHeight * scale}px`;
            picture.style.left = `${-x * scale}px`;
            picture.style.top = `${-y * scale}px`;
            picture.style.visibility = "visible";
          };
          const observer = new ResizeObserver(fit);
          observer.observe(photo);
          sourceComparisonChartObservers.push(observer);
          fit();
        });
        cropWindow.append(picture);
      } else {
        photo.append(picture);
      }
      picture.src = item.image;
      const info = element("figcaption", "sc-chart-info");
      info.append(element("span", "sc-chart-name", item.label));
      if (item.detail) info.append(element("p", "sc-chart-detail", item.detail));
      info.append(element("strong", "sc-chart-value", item.value));
      if (item.heightRank) {
        const rank = element("div", "sc-height-rank");
        rank.setAttribute("aria-label", "Relative height group");
        for (let level = 1; level <= 5; level += 1) {
          const bar = element("span", level <= item.heightRank ? "is-filled" : "");
          bar.style.height = `${level * 5 + 8}px`;
          rank.append(bar);
        }
        info.append(rank);
      }
      figure.append(photo, info);
      items.append(figure);
    });
    chartRoot.append(items);
    return chartRoot;
  };

  if (data.mode === "intro") {
    const banner = element("div", "sc-intro-banner");
    banner.append(element("span", "sc-chapter", "2"), element("p", "", "Şimdi de,"),
      element("h3", "", "MAKING SIMPLE COMPARISONS"),
      element("p", "", "Kıyaslama yapmada kullandığımız yapıları gözden geçirelim."));
    root.append(banner);
  } else if (data.mode === "vocabulary") {
    if (data.note) root.append(element("p", "sc-rule", data.note));
    const table = element("table", "sc-vocabulary");
    table.classList.toggle("sc-vocabulary-long", Boolean(data.note));
    const head = document.createElement("thead");
    const header = document.createElement("tr");
    ["", "YALIN HALİ", "", "COMPARATIVE HALİ", ""].forEach((text) => {
      const cell = element("th", "", text);
      cell.scope = "col";
      header.append(cell);
    });
    head.append(header);
    const body = document.createElement("tbody");
    data.rows.forEach((values) => {
      const row = document.createElement("tr");
      values.forEach((text, index) => {
        const cell = element("td", index === 1 || index === 2 ? "sc-english" : "sc-turkish");
        if (index === 1 || !text) cell.textContent = text;
        else {
          const reveal = element("button", "sc-cell-reveal");
          reveal.type = "button";
          const field = index === 2 ? "comparative" : index === 0 ? "Turkish base meaning" : "Turkish comparative meaning";
          reveal.setAttribute("aria-label", `Reveal ${field} for ${values[1]}`);
          reveal.append(element("span", "sc-cell-answer", text));
          reveal.addEventListener("click", () => {
            reveal.classList.add("is-revealed");
            reveal.setAttribute("aria-label", text);
            reveal.disabled = true;
          });
          cell.append(reveal);
        }
        row.append(cell);
        if (index === 1) row.append(element("td", "sc-arrow", values[2] ? "→" : ""));
      });
      body.append(row);
    });
    table.append(head, body);
    root.append(table);
  } else if (data.mode === "lesson") {
    const pictures = element("div", "sc-pictures");
    data.pictures.forEach((path, index) => {
      const picture = element("img", "sc-picture");
      picture.src = path;
      picture.alt = data.labels[index];
      pictures.append(picture);
    });
    const labels = element("div", "sc-labels");
    labels.append(element("h3", "sc-name", data.labels[0]));
    const multipleAdjectives = data.adjectives.length > 1;
    const adjective = element(multipleAdjectives ? "button" : "span", "sc-adjective", data.adjectives[0]);
    if (multipleAdjectives) {
      adjective.type = "button";
      adjective.setAttribute("aria-label", "Show the next adjective");
      let adjectiveIndex = 0;
      adjective.addEventListener("click", () => {
        adjectiveIndex = (adjectiveIndex + 1) % data.adjectives.length;
        adjective.textContent = data.adjectives[adjectiveIndex];
      });
    }
    labels.append(adjective, element("h3", "sc-name", data.labels[1]));
    const sentences = element("div", "sc-sentences");
    const dismissPopups = () => {
      root.querySelectorAll(".sc-popup").forEach((popup) => popup.classList.add("hidden"));
      root.querySelectorAll(".sc-gap").forEach((gap) => gap.setAttribute("aria-expanded", "false"));
    };
    root.addEventListener("click", (event) => {
      if (!event.target.closest(".sc-gap-wrap")) dismissPopups();
    });
    data.sentences.forEach(([before, comparison, after], index) => {
      const sentence = data.sentenceChoices ? element("p", "sc-sentence") : revealSentence([before, comparison, after], index);
      if (data.sentenceChoices) {
        if (index > 0) {
          sentence.classList.add("sc-sentence-pending");
          sentence.inert = true;
        }
        const gap = element("button", "sc-gap", "?");
        gap.type = "button";
        gap.setAttribute("aria-label", `Choose comparison for sentence ${index + 1}`);
        gap.setAttribute("aria-expanded", "false");
        const wrap = element("span", "sc-gap-wrap");
        const popup = element("span", "inline-choice-popup sc-popup hidden");
        popup.setAttribute("role", "dialog");
        popup.setAttribute("aria-label", "Choose the comparison");
        const sentenceChoices = Array.isArray(data.sentenceChoices[0]) ? data.sentenceChoices[index] : data.sentenceChoices;
        shuffleSourceComparisonChoices(sentenceChoices).forEach((choice) => {
          const option = element("button", "inline-choice-popup-option sc-popup-choice", choice);
          option.type = "button";
          option.addEventListener("click", () => {
            const nextSentence = sentences.children[index + 1];
            if (nextSentence) {
              nextSentence.classList.remove("sc-sentence-pending");
              nextSentence.inert = false;
            }
            const correct = choice === comparison;
            playFeedbackSound(correct);
            if (!correct) {
              option.disabled = true;
              option.classList.add("sc-removed");
              return;
            }
            gap.textContent = comparison;
            gap.classList.add("is-filled");
            gap.disabled = true;
            dismissPopups();
          });
          popup.append(option);
        });
        gap.addEventListener("click", () => {
          const opening = popup.classList.contains("hidden");
          dismissPopups();
          if (!opening) return;
          popup.classList.remove("hidden");
          gap.setAttribute("aria-expanded", "true");
          popup.style.marginLeft = "0px";
          const bounds = popup.getBoundingClientRect();
          if (bounds.left < 12) popup.style.marginLeft = `${12 - bounds.left}px`;
          else if (bounds.right > window.innerWidth - 12) popup.style.marginLeft = `${window.innerWidth - 12 - bounds.right}px`;
          popup.querySelector("button:not(:disabled)")?.focus({ preventScroll: true });
        });
        popup.addEventListener("keydown", (event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          dismissPopups();
          gap.focus({ preventScroll: true });
        });
        wrap.append(gap, popup);
        sentence.append(document.createTextNode(before), wrap, document.createTextNode(after));
      }
      sentences.append(sentence);
    });
    root.append(pictures, labels, sentences);
  } else if (data.mode === "chart-lesson") {
    const chartSlot = element("div", "sc-chart-slot");
    chartSlot.append(renderChart(data.chart));
    const sentences = element("div", "sc-sentences");
    data.sentences.forEach((sentence, index) => sentences.append(revealSentence(sentence, index)));
    root.append(chartSlot, sentences);
  } else if (data.mode === "practice" || data.mode === "canon") {
    const chartSlot = element("div", "sc-chart-slot");
    const prompt = element("p", "sc-question");
    const options = element("div", "sc-options");
    const footer = element("div", "sc-footer");
    const counter = element("span", "sc-counter");
    const continueButton = element("button", "sc-continue", "NEXT QUESTION");
    continueButton.type = "button";
    footer.append(counter, continueButton);
    let questionIndex = 0;
    const renderQuestion = () => {
      const question = data.questions[questionIndex];
      clearSourceComparisonChartObservers();
      chartSlot.replaceChildren(renderChart(question.chart || data.chart));
      prompt.textContent = question.prompt;
      counter.textContent = `${questionIndex + 1} / ${data.questions.length}`;
      continueButton.style.visibility = "hidden";
      continueButton.textContent = questionIndex === data.questions.length - 1 ? "CONTINUE" : "NEXT QUESTION";
      options.replaceChildren();
      let firstAttempt = true;
      shuffleSourceComparisonChoices(question.choices).forEach((choice, index) => {
        const button = element("button", `sc-choice sc-choice-${index}`, choice);
        button.type = "button";
        button.addEventListener("click", () => {
          if (button.disabled) return;
          const correct = choice === question.answer;
          playFeedbackSound(correct);
          if (!correct) {
            firstAttempt = false;
            button.disabled = true;
            button.classList.add("sc-removed");
            return;
          }
          options.querySelectorAll("button").forEach((option) => {
            option.disabled = true;
            option.classList.toggle("sc-correct", option === button);
            option.classList.toggle("sc-removed", option !== button);
          });
          if (firstAttempt) window.StudentGame?.onCorrect();
          window.TeacherControl?.onCorrect();
          continueButton.style.visibility = "visible";
        });
        options.append(button);
      });
    };
    continueButton.addEventListener("click", () => {
      if (questionIndex === data.questions.length - 1) next();
      else {
        questionIndex += 1;
        renderQuestion();
      }
    });
    root.append(chartSlot, prompt, options, footer);
    renderQuestion();
  }
  els.presenceView.replaceChildren(root);
}
