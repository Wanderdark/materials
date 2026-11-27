(() => {
  "use strict";
  window.LeagueListening = window.LeagueListening || {};

  function createCharacterRandomSelector(els) {
    let overlay = null, frameId = 0, timer = 0, audioContext = null, selectedAudio = null;
    const element = (tag, className, text) => {
      const node = document.createElement(tag);
      node.className = className;
      if (text) node.textContent = text;
      return node;
    };
    function cancel() {
      cancelAnimationFrame(frameId);
      clearTimeout(timer);
      frameId = timer = 0;
      overlay?.remove();
      overlay = null;
      if (selectedAudio) { selectedAudio.pause(); selectedAudio.currentTime = 0; }
    }
    new MutationObserver(() => { if (els.game.hidden) cancel(); }).observe(els.game, { attributes: true, attributeFilter: ["hidden"] });
    function beep(index) {
      if (!audioContext || audioContext.state !== "running") return;
      const oscillator = audioContext.createOscillator(), gain = audioContext.createGain();
      const now = audioContext.currentTime;
      oscillator.type = "square";
      oscillator.frequency.setValueAtTime(620 + (index % 4) * 85, now);
      gain.gain.setValueAtTime(.07, now);
      gain.gain.exponentialRampToValueAtTime(.001, now + .05);
      oscillator.connect(gain).connect(audioContext.destination);
      oscillator.start(now);
      oscillator.stop(now + .055);
    }
    function tile(entry, preview = false) {
      const card = element("div", preview ? "cr-preview" : "cr-roulette-card");
      const avatar = element("div", "cr-avatar");
      const image = element("img", "");
      image.alt = entry.name;
      image.src = entry.avatarPath;
      image.addEventListener("error", () => {
        image.remove();
        avatar.textContent = "?";
      }, { once: true });
      avatar.append(image);
      card.append(avatar, element("strong", "", entry.name));
      return card;
    }
    function show(item, candidates, onComplete) {
      if (overlay || els.game.hidden) return;
      const id = item.characterIds?.find(id => candidates.some(entry => entry.id === id)) || item.characterIds?.[0];
      const chosen = candidates.find(entry => entry.id === id) || {
        id: id || item.id, name: id ? id.toUpperCase().replace(/\bamina\b/gi, "Amine") : item.title || "VIDEO SELECTED",
        avatarPath: id ? `assets/portraits/${encodeURIComponent(id)}.webp` : ""
      };
      const available = candidates.length ? candidates : [chosen];
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const lite = document.body.classList.contains("lite-mode");
      const queue = [...available];
      for (let i = queue.length - 1; i > 0; i--) {
        const swap = Math.floor(Math.random() * (i + 1));
        [queue[i], queue[swap]] = [queue[swap], queue[i]];
      }
      const root = element("section", "character-random-overlay");
      root.setAttribute("aria-label", "Random character preview");
      root.append(element("p", "cr-heading", "RANDOM PICK"));
      overlay = root;
      els.videoWrap.append(root);
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        audioContext ||= new AudioContextClass();
        audioContext.resume().catch(() => {});
      }
      const announcement = element("div", "cr-announcement");
      root.append(announcement);
      const finish = (winner) => {
        root.setAttribute("role", "status");
        root.setAttribute("aria-label", `Selected video character: ${chosen.name}`);
        selectedAudio ||= new Audio("../sounds/randomselected.wav");
        selectedAudio.currentTime = 0;
        selectedAudio.play().catch(() => {});
        if (!reduced) {
          const base = winner.style.transform || "scale(1)";
          winner.animate?.([{ transform: base }, { transform: `${base} scale(1.12)` }, { transform: base }], { duration: 440, iterations: 2, easing: "ease-in-out" });
        }
        timer = setTimeout(() => {
          if (overlay !== root || els.game.hidden) return cancel();
          cancel();
          onComplete();
        }, 1000);
      };
      const fitNames = () => announcement.querySelectorAll("strong").forEach(name => {
        name.style.fontSize = "";
        if (name.scrollWidth > name.clientWidth && name.clientWidth > 0) name.style.fontSize = `${parseFloat(getComputedStyle(name).fontSize) * name.clientWidth / name.scrollWidth * .98}px`;
      });
      if (lite) {
        const started = performance.now(), duration = reduced || available.length === 1 ? 0 : 1000;
        let index = 0;
        const tick = () => {
          if (overlay !== root || els.game.hidden) return cancel();
          const elapsed = performance.now() - started;
          const done = elapsed >= duration;
          const preview = tile(done ? chosen : queue[index % queue.length], true);
          if (reduced) preview.style.animation = "none";
          announcement.replaceChildren(preview);
          fitNames();
          if (done) return finish(preview);
          beep(++index);
          timer = setTimeout(tick, Math.min(80, duration - elapsed));
        };
        tick();
        return;
      }
      const simple = reduced || available.length === 1;
      const finalIndex = simple ? 2 : 18, duration = simple ? 0 : 2100;
      const entries = Array.from({ length: finalIndex + 3 }, (_, i) => queue[i % queue.length]);
      entries[finalIndex] = chosen;
      for (let i = finalIndex - 1; i >= 0; i--) if (entries[i].id === entries[i + 1].id) entries[i] = queue.find(entry => entry.id !== entries[i + 1].id) || entries[i];
      for (let i = finalIndex + 1; i < entries.length; i++) if (entries[i].id === entries[i - 1].id) entries[i] = queue.find(entry => entry.id !== entries[i - 1].id) || entries[i];
      const viewport = element("div", "cr-roulette" + (simple ? " is-lite" : ""));
      const track = element("div", "cr-roulette-track");
      const tiles = entries.map(entry => tile(entry));
      track.append(...tiles);
      track.setAttribute("aria-hidden", "true");
      viewport.append(track);
      announcement.append(viewport);
      document.fonts?.ready.then(() => { if (root.isConnected) fitNames(); });
      const started = performance.now();
      let lastIndex = -1, lastWidth = 0, offsets = [];
      function frame(now) {
        if (overlay !== root || els.game.hidden) return cancel();
        const progress = duration ? Math.min(1, (now - started) / duration) : 1;
        const position = 2 + (finalIndex - 2) * (1 - Math.pow(1 - progress, 3));
        const center = simple ? Math.round(position) : position, nearest = Math.round(center);
        if (!simple || nearest !== lastIndex) {
          const width = tiles[0].offsetWidth;
          if (width !== lastWidth) { fitNames(); lastWidth = width; }
          const geometry = tiles.map((_, i) => {
            const distance = Math.abs(i - center), angle = simple ? 0 : Math.max(-56, Math.min(56, (i - center) * 28));
            const scale = simple ? 1 : Math.max(.72, 1 - distance * .13);
            return { distance, angle, scale, width: width * Math.cos(angle * Math.PI / 180) * scale };
          });
          const centers = [width / 2];
          for (let i = 1; i < tiles.length; i++) centers[i] = centers[i - 1] + (geometry[i - 1].width + geometry[i].width) / 2 + 16;
          const left = Math.floor(center), anchor = centers[left] + (centers[left + 1] - centers[left]) * (center - left);
          track.style.transform = `translate(${-anchor}px, -50%)`;
          offsets = centers.map((x, i) => x - (i * (width + 16) + width / 2));
          tiles.forEach((card, i) => {
            const { distance, angle, scale } = geometry[i];
            card.style.opacity = String(simple ? Number(i === nearest) : Math.max(0, 1 - distance * .38));
            card.style.transform = `translateX(${offsets[i]}px) perspective(700px) rotateY(${angle}deg) scale(${scale})`;
          });
          if (nearest !== lastIndex && !reduced && duration) beep(nearest);
          lastIndex = nearest;
        }
        if (progress < 1) { frameId = requestAnimationFrame(frame); return; }
        viewport.classList.add("is-revealed");
        tiles.forEach((card, i) => {
          card.style.opacity = i === finalIndex ? "1" : "0";
          if (i === finalIndex) card.style.transform = `translateX(${offsets[i] || 0}px) scale(${simple ? 1 : 1.08})`;
        });
        tiles[finalIndex].classList.add("is-winner");
        finish(tiles[finalIndex]);
      }
      frameId = requestAnimationFrame(frame);
    }
    return { show, cancel, isActive: () => Boolean(overlay) };
  }
  window.LeagueListening.createCharacterRandomSelector = createCharacterRandomSelector;
})();
