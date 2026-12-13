(() => {
const els = window.TeamChallengers.els;
let previousBorderShine = null;
function shineSetupBorder() {
  if (!els.setup.hidden && !document.hidden && !window.TeamChallengers.friendMode && !document.body.classList.contains("lite-mode") && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const panels = [...els.setup.querySelectorAll(".setup-grid > .setup-card")].filter(panel => !panel.hidden && panel !== previousBorderShine && !panel.classList.contains("is-border-shining"));
    const panel = panels[Math.floor(Math.random() * panels.length)];
    if (panel && els.setup.querySelectorAll(".is-border-shining").length < 2) {
      panel.classList.add("is-border-shining");
      previousBorderShine = panel;
      setTimeout(() => panel.classList.remove("is-border-shining"), 2400);
    }
  }
  setTimeout(shineSetupBorder, (4000 + Math.random() * 3000) / 3);
}
setTimeout(shineSetupBorder, 500);

let previousGameBorderPanel = null;
function shineGameBorder() {
  if (!els.game.hidden && !document.hidden && !window.TeamChallengers.friendMode && !document.body.classList.contains("lite-mode") && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const visiblePanels = [...els.game.querySelectorAll(".game-layout > .player-panel, .game-layout > .challenge-stage")].filter(panel => panel.getClientRects().length && !panel.querySelector(".game-border-spark"));
    const panels = visiblePanels.length > 1 ? visiblePanels.filter(panel => panel !== previousGameBorderPanel) : visiblePanels;
    const panel = previousGameBorderPanel ? panels[Math.floor(Math.random() * panels.length)] : panels.find(panel => panel.classList.contains("player-panel")) || panels[0];
    if (panel) {
      previousGameBorderPanel = panel;
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.classList.add("game-border-spark");
      svg.setAttribute("aria-hidden", "true");
      const glow = document.createElementNS(svg.namespaceURI, "path");
      const light = document.createElementNS(svg.namespaceURI, "path");
      const trail = document.createElementNS(svg.namespaceURI, "path");
      trail.classList.add("game-border-trail");
      const defs = document.createElementNS(svg.namespaceURI, "defs");
      const gradient = document.createElementNS(svg.namespaceURI, "linearGradient");
      gradient.id = "game-border-gradient-" + (panel.classList.contains("player-panel") ? "player" : "video");
      gradient.setAttribute("gradientUnits", "userSpaceOnUse");
      gradient.innerHTML = '<stop offset="0" stop-color="#ffd84d" stop-opacity="0"/><stop offset=".35" stop-color="#f4a940"/><stop offset=".7" stop-color="#fff0a6"/><stop offset="1" stop-color="#ffffff"/>';
      const trailGradient = gradient.cloneNode(false);
      trailGradient.id += "-trail";
      trailGradient.innerHTML = '<stop offset="0" stop-color="#f4a940" stop-opacity="0"/><stop offset=".45" stop-color="#f4a940" stop-opacity=".12"/><stop offset=".8" stop-color="#ffe18a" stop-opacity=".35"/><stop offset="1" stop-color="#fff4be" stop-opacity=".6"/>';
      defs.append(gradient, trailGradient);
      glow.classList.add("game-border-glow");
      for (const path of [trail, glow, light]) { path.setAttribute("pathLength", "1000"); path.style.stroke = `url(#${path === trail ? trailGradient.id : gradient.id})`; }
      svg.append(defs, trail, glow, light);
      let length = 1;
      const fit = () => {
        const width = panel.offsetWidth, height = panel.offsetHeight;
        const radius = Math.min(parseFloat(getComputedStyle(panel).borderTopRightRadius) || 24, width / 2, height / 2);
        svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
        for (const path of [trail, glow, light]) path.setAttribute("d", `M ${radius} .5 H ${width - radius - .5} A ${radius} ${radius} 0 0 1 ${width - .5} ${radius + .5} V ${height - radius - .5}`);
        length = light.getTotalLength();
      };
      panel.append(svg);
      fit();
      const resize = new ResizeObserver(fit);
      resize.observe(panel);
      const started = performance.now();
      let gradientFrame = 0;
      const moveGradient = (now) => {
        if (!svg.isConnected || els.game.hidden || document.hidden || document.body.classList.contains("lite-mode")) return;
        const progress = Math.min(1.12, (now - started) / 1500);
        const tail = (-35 + progress * 1035) * length / 1000;
        const from = light.getPointAtLength(Math.max(0, tail)), to = light.getPointAtLength(Math.min(length, Math.max(0, tail + 35 * length / 1000)));
        for (const [key, value] of Object.entries({ x1: from.x, y1: from.y, x2: to.x, y2: to.y })) gradient.setAttribute(key, String(value));
        const head = progress * 1035 * length / 1000;
        const trailFrom = light.getPointAtLength(Math.max(0, head - 160 * length / 1000)), trailTo = light.getPointAtLength(Math.min(length, head));
        for (const [key, value] of Object.entries({ x1: trailFrom.x, y1: trailFrom.y, x2: trailTo.x, y2: trailTo.y })) trailGradient.setAttribute(key, String(value));
        if (progress < 1.12) gradientFrame = requestAnimationFrame(moveGradient);
      };
      gradientFrame = requestAnimationFrame(moveGradient);
      setTimeout(() => { cancelAnimationFrame(gradientFrame); resize.disconnect(); svg.remove(); }, 1850);
    }
  }
  setTimeout(shineGameBorder, (4000 + Math.random() * 3000) * 8 / 3);
}
setTimeout(shineGameBorder, 4000);
})();
