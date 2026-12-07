// Presentation-only mind maps and the existing species sort activity.
function renderWildAnimalsLesson(example) {
  if (!example.lessonMindMap && !example.lessonSortBoard) return false;
  const host = document.createElement("section");
  host.className = "wild-lesson";
  const heading = document.createElement("h1");
  heading.className = "presence-title compact";
  heading.textContent = example.lessonMindMap?.title || "SORT IT! — ANIMAL GROUPS";
  host.append(heading);
  els.presenceView.append(host);
  if (example.lessonMindMap) {
    const staged = ["wild-animals-groups", "wild-animals-question-map"].includes(example.id);
    let visibleBranches = 0;
    const tree = document.createElement("div");
    tree.className = staged ? "wild-mindmap wild-map-staged" : "wild-mindmap";
    const root = document.createElement(staged ? "button" : "strong");
    root.className = "wild-map-root";
    root.textContent = example.lessonMindMap.root;
    const branches = document.createElement("div");
    branches.className = "wild-map-branches";
    const branchControls = [];
    if (staged) {
      root.type = "button";
      root.classList.add("wild-map-pulse");
      root.setAttribute("aria-expanded", "false");
      branches.classList.add("wild-map-concealed");
      root.addEventListener("click", () => {
        if (visibleBranches) return;
        root.classList.remove("wild-map-pulse");
        root.setAttribute("aria-expanded", "true");
        branches.classList.remove("wild-map-concealed");
        branches.classList.add("wild-map-enter");
        visibleBranches = 1;
        branchControls[0].row.classList.remove("wild-map-concealed");
        branchControls[0].label.classList.add("wild-map-pulse");
      });
    }
    example.lessonMindMap.branches.forEach((branch, index) => {
      const row = document.createElement("section");
      row.className = "wild-map-branch";
      const label = document.createElement(staged ? "button" : "strong");
      label.className = "wild-map-label";
      label.textContent = branch.label;
      const content = document.createElement("div");
      content.className = "wild-map-content";
      const leaves = document.createElement("div");
      leaves.className = "wild-map-leaves";
      let questionPair;
      branch.examples.forEach((text) => {
        const leaf = document.createElement("span");
        leaf.textContent = text;
        if (staged) leaf.classList.add("wild-map-concealed");
        leaves.append(leaf);
      });
      if (staged) {
        row.classList.add("wild-map-concealed");
        label.type = "button";
        label.setAttribute("aria-expanded", "false");
        let revealedLeaves = 0;
        branchControls.push({ row, label });
        label.addEventListener("click", () => {
          if (visibleBranches < example.lessonMindMap.branches.length) {
            if (index !== visibleBranches - 1) return;
            label.classList.remove("wild-map-pulse");
            const next = branchControls[visibleBranches++];
            next.row.classList.remove("wild-map-concealed");
            next.row.classList.add("wild-map-enter");
            next.label.classList.add("wild-map-pulse");
            return;
          }
          if (revealedLeaves >= leaves.children.length) return;
          label.classList.remove("wild-map-pulse");
          const leaf = leaves.children[revealedLeaves++];
          leaf.classList.remove("wild-map-concealed");
          leaf.classList.add("wild-map-enter");
          label.setAttribute("aria-expanded", "true");
          if (questionPair && revealedLeaves === leaves.children.length) {
            questionPair.classList.remove("wild-map-concealed");
            questionPair.classList.add("wild-map-enter");
          }
        });
      }
      content.append(leaves);
      if (branch.question) {
        questionPair = document.createElement("div");
        questionPair.className = "wild-map-qa";
        if (staged) questionPair.classList.add("wild-map-concealed");
        const question = document.createElement("button");
        question.type = "button";
        question.className = "secondary-button wild-map-question";
        question.textContent = branch.question;
        const answer = document.createElement("button");
        answer.type = "button";
        answer.className = "secondary-button wild-map-answer wild-map-concealed";
        answer.textContent = branch.answer;
        question.setAttribute("aria-expanded", "false");
        question.addEventListener("click", () => {
          const show = answer.classList.contains("wild-map-concealed");
          answer.classList.toggle("wild-map-concealed", !show);
          answer.classList.toggle("wild-map-enter", show);
          question.setAttribute("aria-expanded", String(show));
        });
        questionPair.append(question, answer);
        content.append(questionPair);
      }
      row.append(label, content);
      branches.append(row);
    });
    tree.append(root, branches);
    host.append(tree);
    return true;
  }
  const source = example.lessonSortBoard;
  const instruction = document.createElement("p");
  instruction.className = "presence-note";
  instruction.textContent = "Choose an animal, then choose its group. You can also drag and drop.";
  const status = document.createElement("p");
  status.className = "wild-sort-status";
  status.setAttribute("aria-live", "polite");
  const bank = document.createElement("div");
  bank.className = "sort-card-bank wild-sort-bank";
  const zones = document.createElement("div");
  zones.className = "sort-zones wild-sort-zones";
  const reset = document.createElement("button");
  reset.type = "button";
  reset.className = "secondary-button";
  reset.textContent = "TRY AGAIN";
  const header = document.createElement("div");
  header.className = "wild-sort-header";
  header.append(status, reset);
  host.append(instruction, header, bank, zones);
  let selected = null;
  let sorted = 0;
  let mistakes = 0;
  const update = () => {
    status.textContent = sorted === source.cards.length
      ? "Well done! All animals are in the correct groups."
      : `${sorted} / ${source.cards.length} · Mistakes: ${mistakes}`;
  };
  const place = (zone) => {
    if (!selected || selected.disabled) return;
    if (selected.dataset.category !== zone.dataset.category) {
      mistakes += 1;
      selected.classList.add("wrong");
      const wrong = selected;
      setTimeout(() => wrong.classList.remove("wrong"), 360);
      playFeedbackSound(false);
      update();
      return;
    }
    zone.append(selected);
    selected.disabled = true;
    selected.draggable = false;
    selected.classList.remove("selected");
    selected.classList.add("sorted");
    selected = null;
    sorted += 1;
    playFeedbackSound(true);
    update();
  };
  const renderBoard = () => {
    selected = null;
    sorted = 0;
    mistakes = 0;
    bank.replaceChildren();
    zones.replaceChildren();
    source.categories.forEach((category) => {
      const zone = document.createElement("div");
      zone.className = "sort-zone";
      zone.dataset.category = category;
      zone.tabIndex = 0;
      zone.setAttribute("role", "button");
      zone.setAttribute("aria-label", category);
      const title = document.createElement("strong");
      title.textContent = category === "FISH" ? "FISHES" : `${category}S`;
      zone.append(title);
      zone.addEventListener("click", () => place(zone));
      zone.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          place(zone);
        }
      });
      zone.addEventListener("dragover", (event) => event.preventDefault());
      zone.addEventListener("drop", (event) => { event.preventDefault(); place(zone); });
      zones.append(zone);
    });
    shuffle(source.cards).forEach((card) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "sort-card";
      button.textContent = card.label;
      button.dataset.category = card.category;
      button.draggable = true;
      const select = () => {
        host.querySelectorAll(".sort-card.selected").forEach((node) => node.classList.remove("selected"));
        selected = button;
        button.classList.add("selected");
      };
      button.addEventListener("click", select);
      button.addEventListener("dragstart", select);
      button.addEventListener("dragend", () => {
        button.classList.remove("selected");
        if (selected === button) selected = null;
      });
      bank.append(button);
    });
    update();
  };
  reset.addEventListener("click", renderBoard);
  renderBoard();
  return true;
}
