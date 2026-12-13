(() => {
  const TC = window.TeamChallengers;
  const pointEmojis = Object.freeze({ 100: "🤩", 50: "😍", 40: "😄", 30: "🙂", 20: "😐", 10: "😢" });
  const palette = ["#7c3aed", "#06b6d4", "#f43f5e", "#f59e0b", "#22c55e", "#3b82f6", "#d946ef", "#14b8a6", "#fb7185", "#8b5cf6"];

  class PointsWheel {
    constructor(canvas, button, segments) {
      this.canvas = canvas;
      this.button = button;
      this.defaultSegments = [...segments];
      this.segments = [...segments];
      this.rotation = 0;
      this.spinning = false;
      this.selectedIndex = null;
      this.highlightFrame = null;
      this.highlightHue = 0;
      this.alternate = false;
      this.alternativePoints = false;
      this.draw();
      window.addEventListener("resize", () => this.draw());
    }

    setAlternate(enabled) {
      if (this.spinning) return false;
      this.alternate = Boolean(enabled);
      const wrap = this.canvas.closest(".wheel-wrap");
      if (enabled && !this.lights) {
        this.lights = document.createElement("div"); this.lights.className = "alternate-wheel-rim";
        this.lights.setAttribute("aria-hidden", "true");
        for (let index = 0; index < 32; index += 1) {
          const bulb = document.createElement("span"); bulb.className = "wheel-bulb";
          const angle = index * Math.PI / 16;
          bulb.style.left = (50 + Math.sin(angle) * 45.5) + "%";
          bulb.style.top = (50 - Math.cos(angle) * 45.5) + "%";
          bulb.style.setProperty("--bulb-index", index);
          bulb.style.setProperty("--bulb-color", ["#fef08a", "#67e8f9", "#fb7185", "#a7f3d0"][index % 4]);
          this.lights.appendChild(bulb);
        }
        wrap.appendChild(this.lights);
      }
      wrap.classList.toggle("is-alternate", this.alternate); this.draw();
      return true;
    }

    setPointDistribution(enabled) {
      if (this.spinning) return false;
      this.alternativePoints = Boolean(enabled);
      this.segments = [...(this.alternativePoints ? TC.CONFIG.alternativeWheelSegments : this.defaultSegments)];
      this.stopWinningAnimation(); this.draw();
      return true;
    }

    getSegmentRanges() {
      const jackpot = this.alternativePoints ? this.segments.indexOf(100) : -1;
      const jackpotDegrees = 360 * TC.CONFIG.alternativeWheelJackpotChance;
      const degrees = this.alternativePoints ? (360 - jackpotDegrees) / (this.segments.length - 1) : 360 / this.segments.length;
      return this.segments.map((value, index) => {
        const start = index * degrees + (jackpot >= 0 && index > jackpot ? jackpotDegrees - degrees : 0);
        return { start, end: index === this.segments.length - 1 ? 360 : start + (index === jackpot ? jackpotDegrees : degrees) };
      });
    }

    pickSegment(random = Math.random()) {
      const index = this.getSegmentRanges().findIndex((range) => random * 360 < range.end);
      return index < 0 ? this.segments.length - 1 : index;
    }

    pointEmoji(value) {
      return this.alternativePoints ? ({ 20: "😢", 30: "😐", 40: "🙂", 50: "😄", 100: "🤩" })[value] || "" : pointEmojis[value] || "";
    }

    draw() {
      const canvas = this.canvas;
      const viewportWidth = canvas.clientWidth;
      if (viewportWidth < 32) return;
      const size = Math.min(viewportWidth, 520);
      const ratio = Math.max(1, window.devicePixelRatio || 1);
      canvas.width = size * ratio;
      canvas.height = size * ratio;
      const ctx = canvas.getContext("2d");
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const center = size / 2;
      const radius = center - 8;
      const ranges = this.getSegmentRanges();
      ctx.clearRect(0, 0, size, size);
      this.segments.forEach((value, index) => {
        const start = -Math.PI / 2 + ranges[index].start * Math.PI / 180;
        const end = -Math.PI / 2 + ranges[index].end * Math.PI / 180;
        const arc = end - start;
        ctx.beginPath(); ctx.moveTo(center, center); ctx.arc(center, center, radius, start, end); ctx.closePath();
        const selected = index === this.selectedIndex;
        const jackpot = value === 100;
        let color = jackpot ? "#facc15" : palette[index % palette.length];
        if (this.alternate && !selected) {
          const colors = ["#fda4af", "#fde68a", "#c4b5fd", "#6ee7b7", "#7dd3fc"];
          const gradient = ctx.createRadialGradient(center, center, radius * .15, center, center, radius);
          gradient.addColorStop(0, "#fff8e7"); gradient.addColorStop(.55, colors[index % colors.length]); gradient.addColorStop(1, jackpot ? "#fbbf24" : colors[index % colors.length]);
          color = gradient;
        }
        ctx.fillStyle = selected ? `hsl(${this.highlightHue} 85% 42%)` : color; ctx.fill();
        ctx.lineWidth = selected ? 6 : this.alternate ? 4 : 3; ctx.strokeStyle = selected ? "#fff" : this.alternate ? "#29213b" : "rgba(255,255,255,.82)"; ctx.stroke();
        if (this.alternativePoints && value === 100) return;
        ctx.save(); ctx.translate(center, center); ctx.rotate(start + arc / 2); ctx.textAlign = "right"; ctx.textBaseline = "middle";
        ctx.fillStyle = !selected && (this.alternate || value === 100) ? "#25142e" : "#fff"; ctx.font = `800 ${Math.max(17, size * (this.alternate ? .06 : .043))}px 'Barlow Condensed', sans-serif`; ctx.shadowColor = this.alternate ? "rgba(255,255,255,.7)" : "rgba(0,0,0,.45)"; ctx.shadowBlur = this.alternate ? 1 : 4; ctx.fillText(String(value), radius - (this.alternate ? 14 : 22), 0); ctx.restore();
      });
      if (this.alternate) {
        this.segments.forEach((value, index) => {
          if (this.alternativePoints && value === 100) return;
          ctx.save(); ctx.translate(center, center); ctx.rotate(-Math.PI / 2 + (ranges[index].start + ranges[index].end) * Math.PI / 360);
          ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.shadowBlur = 0;
          ctx.font = `${Math.max(18, size * .065)}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
          ctx.fillText(this.pointEmoji(value), radius * .69, 0); ctx.restore();
        });
      }
      if (this.alternativePoints) {
        const range = ranges[this.segments.indexOf(100)], labelRadius = radius * .83;
        ctx.save(); ctx.translate(center, center); ctx.rotate(-Math.PI / 2 + (range.start + range.end) * Math.PI / 360);
        ctx.beginPath(); ctx.moveTo(radius - 3, 0); ctx.lineTo(labelRadius, 0); ctx.strokeStyle = "#25142e"; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = "#facc15"; ctx.fillRect(labelRadius - 18, -13, 36, 26); ctx.strokeRect(labelRadius - 18, -13, 36, 26);
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#25142e"; ctx.font = "800 17px 'Barlow Condensed', sans-serif"; ctx.fillText("100", labelRadius, 0); ctx.restore();
      }
      ctx.beginPath(); ctx.arc(center, center, radius, 0, Math.PI * 2); ctx.lineWidth = 8; ctx.strokeStyle = "#fff"; ctx.stroke();
    }

    stopWinningAnimation() {
      if (this.highlightFrame !== null) cancelAnimationFrame(this.highlightFrame);
      this.highlightFrame = null;
      this.selectedIndex = null;
    }

    animateWinner(index) {
      this.stopWinningAnimation();
      this.selectedIndex = index;
      this.button.textContent = this.pointEmoji(this.segments[index]) || "SPIN";
      this.button.style.fontSize = "48px";
      this.button.setAttribute("aria-label", this.segments[index] + " points");
      let lastDraw = -Infinity;
      const update = (now) => {
        if (this.selectedIndex === null) return;
        if (!document.hidden && this.canvas.getClientRects().length && now - lastDraw >= 33) {
          this.highlightHue = (now / 20) % 360;
          this.draw();
          lastDraw = now;
        }
        this.highlightFrame = requestAnimationFrame(update);
      };
      this.highlightHue = (performance.now() / 20) % 360;
      this.draw();
      this.highlightFrame = requestAnimationFrame(update);
    }

    bindSpin(onSpin, canSpin) {
      this.powerBar = document.querySelector("#spin-power-bar");
      this.powerFill = document.querySelector("#spin-power-fill");
      this.chargeFrame = null;
      this.chargePointer = null;
      const powerAt = (elapsed) => {
        const cycle = Math.max(0, elapsed - 200) % 4000;
        return cycle <= 2000 ? cycle / 2000 : (4000 - cycle) / 2000;
      };
      const update = () => {
        if (this.chargePointer === null) return;
        const elapsed = performance.now() - this.chargeStarted;
        if (elapsed >= 200) {
          const power = powerAt(elapsed);
          TC.updateSpinPowerSound(power);
          this.powerBar.hidden = false;
          this.powerFill.style.transform = `scaleX(${power})`;
          this.powerBar.setAttribute("aria-valuenow", String(Math.round(power * 100)));
          this.button.classList.add("is-charging");
        }
        this.chargeFrame = requestAnimationFrame(update);
      };
      this.button.addEventListener("pointerdown", (event) => {
        if (event.button !== 0 || this.spinning || this.button.disabled || this.chargePointer !== null || !canSpin()) return;
        event.preventDefault();
        this.chargePointer = event.pointerId;
        this.chargeStarted = performance.now();
        TC.prepareSpinPowerSound();
        this.button.setPointerCapture(event.pointerId);
        this.chargeFrame = requestAnimationFrame(update);
      });
      this.button.addEventListener("pointerup", (event) => {
        if (event.pointerId !== this.chargePointer) return;
        event.preventDefault();
        const elapsed = performance.now() - this.chargeStarted;
        const power = elapsed >= 200 ? powerAt(elapsed) : undefined;
        this.cancelCharge();
        if (canSpin() && !this.spinning && !this.button.disabled) onSpin(power);
      });
      ["pointercancel", "lostpointercapture"].forEach((type) => this.button.addEventListener(type, () => this.cancelCharge()));
      ["contextmenu", "selectstart", "dragstart"].forEach((type) => this.button.addEventListener(type, (event) => event.preventDefault()));
      this.button.addEventListener("click", (event) => {
        event.preventDefault();
        if (event.detail === 0 && this.chargePointer === null && canSpin() && !this.spinning && !this.button.disabled) onSpin();
      });
      window.addEventListener("blur", () => this.cancelCharge());
      document.addEventListener("visibilitychange", () => { if (document.hidden) this.cancelCharge(); });
    }

    cancelCharge() {
      TC.stopSpinPowerSound();
      if (this.chargeFrame !== null) cancelAnimationFrame(this.chargeFrame);
      this.chargeFrame = null;
      const pointer = this.chargePointer;
      this.chargePointer = null;
      if (pointer !== null && pointer !== undefined && this.button.hasPointerCapture(pointer)) this.button.releasePointerCapture(pointer);
      if (this.powerBar) this.powerBar.hidden = true;
      if (this.powerFill) this.powerFill.style.transform = "scaleX(0)";
      this.button.classList.remove("is-charging");
    }

    spin(power) {
      if (this.spinning) return Promise.resolve(null);
      this.stopWinningAnimation();
      this.button.textContent = "SPIN"; this.button.style.fontSize = "";
      this.button.setAttribute("aria-label", "Spin the wheel");
      this.draw();
      this.spinning = true;
      this.canvas.closest(".wheel-wrap").classList.add("is-spinning");
      this.button.disabled = true;
      const selectedIndex = this.pickSegment();
      const range = this.getSegmentRanges()[selectedIndex];
      const desired = (360 - (range.start + range.end) / 2) % 360;
      const current = ((this.rotation % 360) + 360) % 360;
      const extra = (desired - current + 360) % 360;
      const turns = power === undefined ? 6 + Math.floor(Math.random() * 3) : 3 + Math.round(Math.max(0, Math.min(1, power)) * 9);
      this.rotation += turns * 360 + extra;
      this.canvas.style.transform = `rotate(${this.rotation}deg)`;
      return new Promise((resolve) => {
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          clearTimeout(fallback);
          this.canvas.removeEventListener("transitionend", done);
          this.spinning = false;
          this.canvas.closest(".wheel-wrap").classList.remove("is-spinning");
          TC.stopWheelTicks?.();
          this.animateWinner(selectedIndex);
          TC.playFeedbackSound?.("selection");
          resolve(this.segments[selectedIndex]);
        };
        const fallback = setTimeout(done, 5200);
        this.canvas.addEventListener("transitionend", done, { once: true });
      });
    }

    reset() { this.cancelCharge(); this.stopWinningAnimation(); this.button.textContent = "SPIN"; this.button.style.fontSize = ""; this.button.setAttribute("aria-label", "Spin the wheel"); this.button.disabled = false; this.draw(); }
  }

  TC.PointsWheel = PointsWheel;
})();
