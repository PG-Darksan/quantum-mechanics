/* ==========================================================================
   量子力学アトラス — Interactive Physics Simulations (Pure Canvas 2D)
   ========================================================================== */

window.QUANTUM_ATLAS_SIMS = (function () {
  "use strict";

  const redrawHooks = [];

  function registerRedraw(fn) {
    redrawHooks.push(fn);
  }

  function redrawAll() {
    for (let i = 0; i < redrawHooks.length; i++) {
      try {
        redrawHooks[i]();
      } catch (_) {
        // Ignore hidden or zero-sized canvas
      }
    }
  }

  function getPalette() {
    const cs = window.getComputedStyle(document.documentElement);
    return {
      bg: cs.getPropertyValue("--canvas-bg").trim() || "#fbfaf7",
      axis: cs.getPropertyValue("--canvas-axis").trim() || "#98a3b0",
      grid: cs.getPropertyValue("--canvas-grid").trim() || "rgba(21,28,36,0.07)",
      text: cs.getPropertyValue("--canvas-text").trim() || "#394655",
      re: cs.getPropertyValue("--canvas-wave-re").trim() || "#185d94",
      im: cs.getPropertyValue("--canvas-wave-im").trim() || "#1e8073",
      prob: cs.getPropertyValue("--canvas-prob").trim() || "#cc5619",
      barrier: cs.getPropertyValue("--canvas-barrier").trim() || "rgba(21,28,36,0.13)",
      ink: cs.getPropertyValue("--text-primary").trim() || "#151c24",
      muted: cs.getPropertyValue("--text-muted").trim() || "#5d6a79",
      crimson: cs.getPropertyValue("--accent-crimson").trim() || "#ba263a"
    };
  }

  function setupCanvas(canvas) {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(10, Math.round(rect.width));
    const h = Math.max(10, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function wavelengthToColor(nm) {
    let r = 0, g = 0, b = 0;
    if (nm < 380) {
      // Deep UV rendered as crisp steel-indigo indicator (no neon purple)
      return { css: "hsl(212, 68%, 42%)", label: "紫外線 (UV)" };
    } else if (nm < 440) {
      r = (440 - nm) / (440 - 380) * 0.45;
      g = 0.15;
      b = 0.95;
    } else if (nm < 490) {
      r = 0;
      g = (nm - 440) / (490 - 440);
      b = 1;
    } else if (nm < 510) {
      r = 0;
      g = 1;
      b = -(nm - 510) / (510 - 490);
    } else if (nm < 580) {
      r = (nm - 510) / (580 - 510);
      g = 1;
      b = 0;
    } else if (nm < 645) {
      r = 1;
      g = -(nm - 645) / (645 - 580);
      b = 0;
    } else {
      r = 0.9;
      g = 0.15;
      b = 0.12;
    }
    const R = Math.round(r * 225);
    const G = Math.round(g * 195);
    const B = Math.round(b * 235);
    let label = "可視光";
    if (nm < 450) label = "青藍 (可視光)";
    else if (nm < 495) label = "青 (可視光)";
    else if (nm < 570) label = "緑 (可視光)";
    else if (nm < 595) label = "黄 (可視光)";
    else if (nm < 630) label = "橙 (可視光)";
    else label = "赤 (可視光)";
    return { css: `rgb(${R}, ${G}, ${B})`, label };
  }

  /* ========================================================================
     1. Hero Live Wavepacket & Click-to-Observe Collapse
     ======================================================================== */
  function initHeroWave() {
    const canvas = document.getElementById("hero-wave-canvas");
    const statusEl = document.getElementById("hero-wave-status");
    const measureBtn = document.getElementById("hero-measure-btn");
    const resetBtn = document.getElementById("hero-reset-btn");
    if (!canvas) return;

    let t = 0;
    let center = 0.5;
    let sigma = 0.125;
    let velocity = 0.09;
    let k0 = 38;
    let flashAlpha = 0;
    let lastMeasuredX = null;

    function triggerMeasurement(clickNormX) {
      // Sample position according to Gaussian |ψ(x)|² (Box-Muller)
      let sampledX;
      if (typeof clickNormX === "number" && Number.isFinite(clickNormX)) {
        // Blend slightly with probability density near click for interactive responsiveness
        const u1 = Math.max(1e-6, Math.random());
        const u2 = Math.random();
        const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
        sampledX = Math.max(0.08, Math.min(0.92, clickNormX + z * 0.015));
      } else {
        const u1 = Math.max(1e-6, Math.random());
        const u2 = Math.random();
        const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
        sampledX = Math.max(0.08, Math.min(0.92, center + z * sigma));
      }
      center = sampledX;
      sigma = 0.022;
      velocity = (Math.random() > 0.5 ? 1 : -1) * (0.06 + Math.random() * 0.06);
      flashAlpha = 1;
      lastMeasuredX = sampledX;
      if (statusEl) {
        statusEl.textContent = `観測 x = ${(sampledX * 10).toFixed(2)} nm（収縮→再拡散）`;
      }
    }

    function resetWave() {
      center = 0.5;
      sigma = 0.13;
      velocity = 0.085;
      flashAlpha = 0;
      lastMeasuredX = null;
      if (statusEl) {
        statusEl.textContent = "重ね合わせ中（クリックで観測）";
      }
    }

    canvas.addEventListener("click", (e) => {
      const rect = canvas.getBoundingClientRect();
      const normX = (e.clientX - rect.left) / Math.max(1, rect.width);
      triggerMeasurement(normX);
    });

    if (measureBtn) measureBtn.addEventListener("click", () => triggerMeasurement());
    if (resetBtn) resetBtn.addEventListener("click", resetWave);

    function draw() {
      const { ctx, w, h } = setupCanvas(canvas);
      const pal = getPalette();

      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle axis lines
      const midY = h * 0.56;
      const amp = h * 0.36;
      ctx.strokeStyle = pal.grid;
      ctx.lineWidth = 1;
      for (let i = 1; i < 6; i++) {
        const gx = (w / 6) * i;
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      ctx.strokeStyle = pal.axis;
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(w, midY);
      ctx.stroke();

      // Probability density fill |ψ|²
      ctx.beginPath();
      ctx.moveTo(0, midY);
      const steps = 220;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const dx = u - center;
        const env = Math.exp(-(dx * dx) / (2 * sigma * sigma));
        const probH = env * env * amp * 1.05;
        ctx.lineTo(u * w, midY - probH);
      }
      ctx.lineTo(w, midY);
      ctx.closePath();
      ctx.fillStyle = pal.prob + "22";
      ctx.fill();

      // Probability density outline
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const dx = u - center;
        const env = Math.exp(-(dx * dx) / (2 * sigma * sigma));
        const y = midY - env * env * amp * 1.05;
        if (i === 0) ctx.moveTo(u * w, y);
        else ctx.lineTo(u * w, y);
      }
      ctx.strokeStyle = pal.prob;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Im(ψ)
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const dx = u - center;
        const env = Math.exp(-(dx * dx) / (2 * sigma * sigma));
        const phase = k0 * dx - t * 3.8;
        const y = midY - env * Math.sin(phase) * amp * 0.78;
        if (i === 0) ctx.moveTo(u * w, y);
        else ctx.lineTo(u * w, y);
      }
      ctx.strokeStyle = pal.im;
      ctx.lineWidth = 1.4;
      ctx.globalAlpha = 0.72;
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Re(ψ)
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const dx = u - center;
        const env = Math.exp(-(dx * dx) / (2 * sigma * sigma));
        const phase = k0 * dx - t * 3.8;
        const y = midY - env * Math.cos(phase) * amp * 0.85;
        if (i === 0) ctx.moveTo(u * w, y);
        else ctx.lineTo(u * w, y);
      }
      ctx.strokeStyle = pal.re;
      ctx.lineWidth = 2.1;
      ctx.stroke();

      // Collapse indicator marker
      if (lastMeasuredX !== null && flashAlpha > 0.02) {
        const mx = lastMeasuredX * w;
        ctx.save();
        ctx.globalAlpha = flashAlpha;
        ctx.strokeStyle = pal.prob;
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(mx, 8);
        ctx.lineTo(mx, h - 8);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = pal.prob;
        ctx.beginPath();
        ctx.arc(mx, midY, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    let lastTime = performance.now();
    function tick(now) {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      t += dt;
      center += velocity * dt;
      if (center > 0.84) {
        center = 0.84;
        velocity = -Math.abs(velocity);
      } else if (center < 0.16) {
        center = 0.16;
        velocity = Math.abs(velocity);
      }
      // Dispersion: wavepacket naturally spreads back out after collapse
      if (sigma < 0.13) {
        sigma = Math.min(0.13, sigma + dt * 0.028);
      }
      if (flashAlpha > 0) {
        flashAlpha = Math.max(0, flashAlpha - dt * 0.65);
      }
      draw();
      window.requestAnimationFrame(tick);
    }

    registerRedraw(draw);
    window.requestAnimationFrame(tick);
  }

  /* ========================================================================
     2. Photoelectric Effect Simulator (Chapter 1)
     ======================================================================== */
  function initPhotoelectricLab() {
    const canvas = document.getElementById("photo-canvas");
    const wlSlider = document.getElementById("photo-wl");
    const intSlider = document.getElementById("photo-intensity");
    const metalBtns = document.querySelectorAll("[data-metal]");
    if (!canvas || !wlSlider || !intSlider) return;

    const wlOut = document.getElementById("photo-wl-val");
    const intOut = document.getElementById("photo-intensity-val");
    const photonEOut = document.getElementById("photo-energy-val");
    const workOut = document.getElementById("photo-work-val");
    const kmaxOut = document.getElementById("photo-kmax-val");
    const statusOut = document.getElementById("photo-status-val");
    const insightEl = document.getElementById("photo-insight");

    const METALS = {
      cs: { name: "セシウム (Cs)", work: 2.14, cutoff: 579 },
      na: { name: "ナトリウム (Na)", work: 2.36, cutoff: 525 },
      cu: { name: "銅 (Cu)", work: 4.65, cutoff: 267 }
    };

    let currentMetal = "na";
    const photons = [];
    const electrons = [];
    let spawnAccum = 0;

    function updateReadouts() {
      const wl = parseFloat(wlSlider.value);
      const intensity = parseInt(intSlider.value, 10);
      const metal = METALS[currentMetal];
      const photonE = 1239.84 / wl; // eV
      const kmax = Math.max(0, photonE - metal.work);
      const col = wavelengthToColor(wl);

      wlOut.textContent = `${wl} nm (${col.label})`;
      intOut.textContent = `${intensity}%`;
      photonEOut.textContent = `${photonE.toFixed(2)} eV`;
      workOut.textContent = `${metal.work.toFixed(2)} eV`;
      kmaxOut.textContent = `${kmax.toFixed(2)} eV`;

      if (kmax > 0) {
        statusOut.textContent = "電子放出あり";
        statusOut.className = "metric-value is-teal";
        insightEl.textContent =
          `光子1個のエネルギー (${photonE.toFixed(2)} eV) が ${metal.name} の仕事関数 (${metal.work.toFixed(2)} eV) を上回っているため、余剰分 ${kmax.toFixed(2)} eV を最大運動エネルギーとして電子が飛び出します。光の強さを上げると「飛び出す電子の数」が増えます。`;
      } else {
        statusOut.textContent = "放出ゼロ（閾値未満）";
        statusOut.className = "metric-value is-warm";
        insightEl.textContent =
          `光子1個のエネルギー (${photonE.toFixed(2)} eV) が仕事関数 (${metal.work.toFixed(2)} eV) に届きません。光の強さを100%にしても電子は1個も飛び出しません。波長を ${metal.cutoff} nm より短くしてみてください。`;
      }
    }

    metalBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        currentMetal = btn.getAttribute("data-metal");
        metalBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
        updateReadouts();
      });
    });

    wlSlider.addEventListener("input", updateReadouts);
    intSlider.addEventListener("input", updateReadouts);
    updateReadouts();

    function draw(dt) {
      const { ctx, w, h } = setupCanvas(canvas);
      const pal = getPalette();
      const wl = parseFloat(wlSlider.value);
      const intensity = parseInt(intSlider.value, 10);
      const metal = METALS[currentMetal];
      const photonE = 1239.84 / wl;
      const kmax = Math.max(0, photonE - metal.work);
      const lightCol = wavelengthToColor(wl).css;

      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, w, h);

      // Chamber geometry
      const leftPlateX = w * 0.24;
      const rightPlateX = w * 0.84;
      const plateTop = h * 0.18;
      const plateBot = h * 0.82;

      // Vacuum tube outline
      ctx.strokeStyle = pal.grid;
      ctx.lineWidth = 2;
      ctx.strokeRect(leftPlateX - 18, plateTop - 16, rightPlateX - leftPlateX + 40, plateBot - plateTop + 32);

      // Light source beam from top-left toward cathode
      const srcX = w * 0.06;
      const srcY = h * 0.14;
      const grad = ctx.createLinearGradient(srcX, srcY, leftPlateX, h * 0.5);
      grad.addColorStop(0, lightCol);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.save();
      ctx.globalAlpha = 0.08 + (intensity / 100) * 0.2;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(srcX, srcY);
      ctx.lineTo(leftPlateX, plateTop + 8);
      ctx.lineTo(leftPlateX, plateBot - 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Lamp icon
      ctx.fillStyle = lightCol;
      ctx.beginPath();
      ctx.arc(srcX + 6, srcY + 4, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.text;
      ctx.font = "600 11px 'JetBrains Mono', monospace";
      ctx.fillText("光源", srcX - 2, srcY + 26);

      // Metal cathode plate
      ctx.fillStyle = currentMetal === "cu" ? "#b66a45" : "#6c7a89";
      ctx.fillRect(leftPlateX - 8, plateTop, 14, plateBot - plateTop);
      ctx.fillStyle = pal.text;
      ctx.font = "600 11px 'Noto Sans JP', sans-serif";
      ctx.fillText(`金属板 (${metal.name.split(" ")[0]})`, leftPlateX - 28, plateBot + 22);

      // Collector anode plate
      ctx.fillStyle = pal.axis;
      ctx.fillRect(rightPlateX, plateTop, 10, plateBot - plateTop);
      ctx.fillStyle = pal.text;
      ctx.fillText("陽極（検出器）", rightPlateX - 36, plateBot + 22);

      // Spawn photons proportional to intensity
      if (dt > 0) {
        const rate = 2 + (intensity / 100) * 18;
        spawnAccum += dt * rate;
        while (spawnAccum >= 1) {
          spawnAccum -= 1;
          const targetY = plateTop + 14 + Math.random() * (plateBot - plateTop - 28);
          const dx = leftPlateX - srcX;
          const dy = targetY - srcY;
          const dist = Math.hypot(dx, dy);
          const speed = 260;
          photons.push({
            x: srcX + 8,
            y: srcY + 4,
            vx: (dx / dist) * speed,
            vy: (dy / dist) * speed,
            color: lightCol,
            phase: Math.random() * Math.PI * 2
          });
        }
      }

      // Update and render photons
      for (let i = photons.length - 1; i >= 0; i--) {
        const p = photons[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.phase += dt * 24;

        // Draw mini wavy packet
        ctx.save();
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2;
        const ang = Math.atan2(p.vy, p.vx);
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.beginPath();
        for (let s = -10; s <= 10; s += 2) {
          const wy = Math.sin(s * 0.75 + p.phase) * 3.2;
          if (s === -10) ctx.moveTo(s, wy);
          else ctx.lineTo(s, wy);
        }
        ctx.stroke();
        ctx.restore();

        if (p.x >= leftPlateX - 4) {
          if (kmax > 0) {
            const speed = 75 + Math.sqrt(kmax) * 145 * (0.75 + Math.random() * 0.25);
            electrons.push({
              x: leftPlateX + 8,
              y: p.y,
              vx: speed,
              vy: (Math.random() - 0.5) * 28
            });
          }
          photons.splice(i, 1);
        }
      }

      // Update and render emitted electrons
      for (let i = electrons.length - 1; i >= 0; i--) {
        const e = electrons[i];
        e.x += e.vx * dt;
        e.y += e.vy * dt;

        // Electron trail & sphere
        ctx.fillStyle = pal.re;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = pal.re + "55";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(e.x - 12, e.y);
        ctx.lineTo(e.x, e.y);
        ctx.stroke();

        if (e.x >= rightPlateX || e.y < plateTop - 10 || e.y > plateBot + 10) {
          electrons.splice(i, 1);
        }
      }

      // Limit array sizes
      if (photons.length > 90) photons.splice(0, photons.length - 90);
      if (electrons.length > 90) electrons.splice(0, electrons.length - 90);
    }

    let prev = performance.now();
    function loop(now) {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      draw(dt);
      window.requestAnimationFrame(loop);
    }

    registerRedraw(() => draw(0));
    window.requestAnimationFrame(loop);
  }

  /* ========================================================================
     3. Double-Slit Experiment Simulator (Chapter 2)
     ======================================================================== */
  function initDoubleSlitLab() {
    const canvas = document.getElementById("slit-canvas");
    const detectorToggle = document.getElementById("slit-detector");
    const sepSlider = document.getElementById("slit-sep");
    const wlSlider = document.getElementById("slit-wl");
    const fireOneBtn = document.getElementById("slit-fire-1");
    const fireStreamBtn = document.getElementById("slit-fire-stream");
    const fireBatchBtn = document.getElementById("slit-fire-1000");
    const resetBtn = document.getElementById("slit-reset");
    if (!canvas) return;

    const sepOut = document.getElementById("slit-sep-val");
    const wlOut = document.getElementById("slit-wl-val");
    const countOut = document.getElementById("slit-count-val");
    const modeOut = document.getElementById("slit-mode-val");
    const insightEl = document.getElementById("slit-insight");

    const BINS = 80;
    let bins = new Array(BINS).fill(0);
    let hits = [];
    let totalCount = 0;
    let streaming = false;
    let streamTimer = 0;

    function probDensity(u) {
      // u in [-1, 1] along detector screen
      const detectorOn = detectorToggle.checked;
      const d = parseFloat(sepSlider.value); // 1.0 to 3.5
      const lam = parseFloat(wlSlider.value); // 0.6 to 2.0

      if (!detectorOn) {
        // Wave interference: sinc²(envelope) * cos²(interference)
        const alpha = (Math.PI * d * 2.15 * u) / lam;
        const beta = (Math.PI * 0.68 * u) / lam;
        const sinc = Math.abs(beta) < 1e-4 ? 1 : Math.sin(beta) / beta;
        const cos = Math.cos(alpha);
        return sinc * sinc * cos * cos;
      } else {
        // Which-path measured: incoherent sum of two slit diffraction patterns
        const shift = d * 0.085;
        const g1 = Math.exp(-Math.pow((u - shift) / 0.24, 2));
        const g2 = Math.exp(-Math.pow((u + shift) / 0.24, 2));
        return (g1 + g2) * 0.55;
      }
    }

    function sampleHitU() {
      for (let tries = 0; tries < 100; tries++) {
        const u = Math.random() * 2 - 1;
        const p = probDensity(u);
        if (Math.random() <= p) return u;
      }
      return 0;
    }

    function fireParticles(n) {
      for (let i = 0; i < n; i++) {
        const u = sampleHitU();
        const binIdx = Math.max(0, Math.min(BINS - 1, Math.floor(((u + 1) / 2) * BINS)));
        bins[binIdx] += 1;
        totalCount += 1;
        hits.push({ u, jitter: Math.random() });
      }
      if (hits.length > 2600) {
        hits.splice(0, hits.length - 2600);
      }
      updateLabels();
      draw();
    }

    function resetExp() {
      bins = new Array(BINS).fill(0);
      hits = [];
      totalCount = 0;
      updateLabels();
      draw();
    }

    function updateLabels() {
      const detectorOn = detectorToggle.checked;
      sepOut.textContent = `${parseFloat(sepSlider.value).toFixed(1)} μm`;
      wlOut.textContent = `${parseFloat(wlSlider.value).toFixed(2)} nm`;
      countOut.textContent = `${totalCount.toLocaleString("ja-JP")} 個`;
      if (detectorOn) {
        modeOut.textContent = "粒子パターン（干渉消失）";
        modeOut.className = "metric-value is-warm";
        insightEl.textContent =
          "経路観測器がONのため「どちらのスリットを通ったか」の情報が環境に刻まれ、2つの経路間の位相干渉が消えます。電子は古典的な2本の帯状に分布します。";
      } else {
        modeOut.textContent = "波の干渉縞";
        modeOut.className = "metric-value is-blue";
        insightEl.textContent =
          "経路を観測しないため、1個ずつ撃った電子でも両方のスリットを波として同時に通り自分自身と干渉します。500〜1000個蓄積すると明暗の干渉縞がくっきり浮かび上がります。";
      }
    }

    detectorToggle.addEventListener("change", () => {
      resetExp();
      fireParticles(250);
    });
    sepSlider.addEventListener("input", () => {
      resetExp();
      fireParticles(180);
    });
    wlSlider.addEventListener("input", () => {
      resetExp();
      fireParticles(180);
    });

    fireOneBtn.addEventListener("click", () => fireParticles(1));
    fireBatchBtn.addEventListener("click", () => fireParticles(1000));
    resetBtn.addEventListener("click", resetExp);
    fireStreamBtn.addEventListener("click", () => {
      streaming = !streaming;
      fireStreamBtn.textContent = streaming ? "連続発射を停止" : "連続発射 ON";
      fireStreamBtn.classList.toggle("btn-warm", streaming);
      fireStreamBtn.classList.toggle("btn-secondary", !streaming);
    });

    function draw() {
      const { ctx, w, h } = setupCanvas(canvas);
      const pal = getPalette();

      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, w, h);

      // Layout: Left = Source & Barrier (0..38%), Middle = Hit Screen (42..64%), Right = Histogram & Theory (68..96%)
      const srcX = w * 0.06;
      const barrierX = w * 0.25;
      const screenLeft = w * 0.42;
      const screenW = w * 0.20;
      const histLeft = w * 0.67;
      const histW = w * 0.29;
      const topPad = 24;
      const botPad = 24;
      const usableH = h - topPad - botPad;
      const midY = topPad + usableH / 2;

      const d = parseFloat(sepSlider.value);
      const slitOffset = 10 + d * 10;
      const slitGap = 11;
      const detectorOn = detectorToggle.checked;

      // Wavefronts from source to barrier
      ctx.save();
      ctx.strokeStyle = pal.re;
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = 1.2;
      for (let r = 16; r < barrierX - srcX; r += 16) {
        ctx.beginPath();
        ctx.arc(srcX, midY, r, -0.7, 0.7);
        ctx.stroke();
      }
      // Secondary waves from slits (only shown as coherent overlapping rings when detector OFF)
      const s1y = midY - slitOffset;
      const s2y = midY + slitOffset;
      for (let r = 14; r < screenLeft - barrierX; r += 16) {
        ctx.strokeStyle = detectorOn ? pal.prob : pal.re;
        ctx.globalAlpha = detectorOn ? 0.14 : 0.24;
        ctx.beginPath();
        ctx.arc(barrierX + 3, s1y, r, -0.95, 0.95);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(barrierX + 3, s2y, r, -0.95, 0.95);
        ctx.stroke();
      }
      ctx.restore();

      // Electron gun
      ctx.fillStyle = pal.ink;
      ctx.fillRect(srcX - 10, midY - 8, 16, 16);
      ctx.fillStyle = pal.text;
      ctx.font = "600 10px 'Noto Sans JP', sans-serif";
      ctx.fillText("電子銃", srcX - 14, midY + 24);

      // Slit barrier
      ctx.fillStyle = pal.ink;
      ctx.fillRect(barrierX - 3, topPad, 6, Math.max(0, s1y - slitGap / 2 - topPad));
      ctx.fillRect(barrierX - 3, s1y + slitGap / 2, 6, Math.max(0, s2y - s1y - slitGap));
      ctx.fillRect(barrierX - 3, s2y + slitGap / 2, 6, Math.max(0, topPad + usableH - (s2y + slitGap / 2)));

      if (detectorOn) {
        ctx.fillStyle = pal.prob;
        ctx.beginPath();
        ctx.arc(barrierX + 10, s1y, 4.5, 0, Math.PI * 2);
        ctx.arc(barrierX + 10, s2y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = "700 10px 'JetBrains Mono', monospace";
        ctx.fillText("DETECTOR ON", barrierX - 24, topPad - 8);
      }

      // Detector screen box
      ctx.fillStyle = "#111720";
      ctx.fillRect(screenLeft, topPad, screenW, usableH);
      ctx.strokeStyle = pal.axis;
      ctx.lineWidth = 1;
      ctx.strokeRect(screenLeft, topPad, screenW, usableH);

      // Individual electron hit dots
      ctx.fillStyle = detectorOn ? "#f3a362" : "#67c3f5";
      for (let i = 0; i < hits.length; i++) {
        const pt = hits[i];
        const py = topPad + ((pt.u + 1) / 2) * usableH;
        const px = screenLeft + 4 + pt.jitter * (screenW - 8);
        ctx.fillRect(px, py, 2.1, 2.1);
      }

      // Labels
      ctx.fillStyle = pal.text;
      ctx.font = "600 11px 'Noto Sans JP', sans-serif";
      ctx.fillText("検出スクリーン", screenLeft, topPad - 8);
      ctx.fillText("着弾分布 vs 理論曲線", histLeft, topPad - 8);

      // Histogram + Theoretical Curve
      ctx.strokeStyle = pal.axis;
      ctx.beginPath();
      ctx.moveTo(histLeft, topPad);
      ctx.lineTo(histLeft, topPad + usableH);
      ctx.stroke();

      const maxBin = Math.max(1, ...bins);
      const barH = usableH / BINS;
      ctx.fillStyle = detectorOn ? pal.prob + "66" : pal.re + "66";
      for (let i = 0; i < BINS; i++) {
        const bw = (bins[i] / maxBin) * (histW - 8);
        ctx.fillRect(histLeft + 1, topPad + i * barH, bw, Math.max(1, barH - 0.8));
      }

      // Theoretical probability density overlay
      let maxTheory = 0.001;
      for (let i = 0; i <= 120; i++) {
        const u = (i / 120) * 2 - 1;
        maxTheory = Math.max(maxTheory, probDensity(u));
      }
      ctx.beginPath();
      for (let i = 0; i <= 120; i++) {
        const u = (i / 120) * 2 - 1;
        const val = probDensity(u) / maxTheory;
        const px = histLeft + 1 + val * (histW - 8);
        const py = topPad + ((u + 1) / 2) * usableH;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = detectorOn ? pal.prob : pal.re;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    // Seed with initial 420 hits so the interference pattern is immediately vivid
    fireParticles(420);

    let last = performance.now();
    function tick(now) {
      const dt = (now - last) / 1000;
      last = now;
      if (streaming) {
        streamTimer += dt;
        if (streamTimer >= 0.06) {
          streamTimer = 0;
          fireParticles(6);
        }
      }
      window.requestAnimationFrame(tick);
    }

    registerRedraw(draw);
    window.requestAnimationFrame(tick);
  }

  /* ========================================================================
     4. 1D Infinite Potential Well & Superposition Simulator (Chapter 3)
     ======================================================================== */
  function initWellLab() {
    const canvas = document.getElementById("well-canvas");
    const stateBtns = document.querySelectorAll("[data-well-state]");
    const pauseBtn = document.getElementById("well-pause-btn");
    const speedSlider = document.getElementById("well-speed");
    if (!canvas) return;

    const stateLabel = document.getElementById("well-state-val");
    const energyLabel = document.getElementById("well-energy-val");
    const speedLabel = document.getElementById("well-speed-val");
    const insightEl = document.getElementById("well-insight");

    const STATES = {
      "1": { modes: [1], label: "|1⟩（基底状態）", energy: "1.0 E₁", desc: "最もエネルギーが低い基底状態（零点エネルギー E₁）。確率密度 |ψ|² は時間変化しない定常状態です。" },
      "2": { modes: [2], label: "|2⟩（第1励起状態）", energy: "4.0 E₁", desc: "中央に節（確率ゼロの点）が1つ現れ、エネルギーは基底状態の4倍 (2² = 4) になります。" },
      "3": { modes: [3], label: "|3⟩（第2励起状態）", energy: "9.0 E₁", desc: "節が2つに増え、波長が短くなるほど運動エネルギーが n² に比例して急増 (9 E₁) します。" },
      "4": { modes: [4], label: "|4⟩（第3励起状態）", energy: "16.0 E₁", desc: "高励起状態。山が4つ並び、確率の極大点が等間隔に分布します。" },
      "1+2": { modes: [1, 2], label: "(|1⟩ + |2⟩) / √2", energy: "平均 2.5 E₁", desc: "異なるエネルギー固有状態の重ね合わせ！位相差 ΔE·t/ħ のうなりによって、確率密度 |ψ(x,t)|² が井戸の中を左右へ往復振動します。" },
      "1+3": { modes: [1, 3], label: "(|1⟩ + |3⟩) / √2", energy: "平均 5.0 E₁", desc: "|1⟩ と |3⟩ の重ね合わせ。中央に集中した状態と左右2つに割れた状態を高速に呼吸するように往復します。" },
      "2+3": { modes: [2, 3], label: "(|2⟩ + |3⟩) / √2", energy: "平均 6.5 E₁", desc: "エネルギー差 ΔE = 5 E₁ の速い振動。波の干渉こそが量子系の「動き」を生む原動力です。" }
    };

    let currentKey = "1+2";
    let t = 0;
    let paused = false;

    function updateMeta() {
      const st = STATES[currentKey];
      stateLabel.textContent = st.label;
      energyLabel.textContent = st.energy;
      speedLabel.textContent = `${parseFloat(speedSlider.value).toFixed(1)}×`;
      insightEl.textContent = st.desc;
    }

    stateBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        currentKey = btn.getAttribute("data-well-state");
        stateBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
        updateMeta();
        draw();
      });
    });

    pauseBtn.addEventListener("click", () => {
      paused = !paused;
      pauseBtn.textContent = paused ? "再生を再開" : "一時停止";
    });
    speedSlider.addEventListener("input", updateMeta);
    updateMeta();

    function evalPsi(u, time) {
      // u in [0, 1]
      const modes = STATES[currentKey].modes;
      const norm = 1 / Math.sqrt(modes.length);
      let re = 0;
      let im = 0;
      for (let i = 0; i < modes.length; i++) {
        const n = modes[i];
        const spatial = Math.sqrt(2) * Math.sin(n * Math.PI * u);
        const omega = n * n * 0.85;
        re += norm * spatial * Math.cos(-omega * time);
        im += norm * spatial * Math.sin(-omega * time);
      }
      return { re, im, prob: re * re + im * im };
    }

    function draw() {
      const { ctx, w, h } = setupCanvas(canvas);
      const pal = getPalette();
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, w, h);

      // Left 74%: Wavefunction & Probability inside infinite well; Right 22%: Energy levels
      const leftPad = 34;
      const wellW = w * 0.67;
      const topPad = 28;
      const botPad = 30;
      const plotH = h - topPad - botPad;
      const midY = topPad + plotH * 0.54;
      const scalePsi = plotH * 0.22;
      const scaleProb = plotH * 0.14;

      // Infinite wall shading
      ctx.fillStyle = pal.barrier;
      ctx.fillRect(0, topPad, leftPad, plotH);
      ctx.fillRect(leftPad + wellW, topPad, 16, plotH);

      // Well walls
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(leftPad, topPad);
      ctx.lineTo(leftPad, topPad + plotH);
      ctx.lineTo(leftPad + wellW, topPad + plotH);
      ctx.lineTo(leftPad + wellW, topPad);
      ctx.stroke();

      // Zero axis
      ctx.strokeStyle = pal.axis;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(leftPad, midY);
      ctx.lineTo(leftPad + wellW, midY);
      ctx.stroke();
      ctx.setLineDash([]);

      const steps = 200;

      // |ψ(x,t)|² fill from bottom of well
      ctx.beginPath();
      ctx.moveTo(leftPad, topPad + plotH);
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const { prob } = evalPsi(u, t);
        const px = leftPad + u * wellW;
        const py = topPad + plotH - Math.min(plotH * 0.94, prob * scaleProb);
        ctx.lineTo(px, py);
      }
      ctx.lineTo(leftPad + wellW, topPad + plotH);
      ctx.closePath();
      ctx.fillStyle = pal.prob + "22";
      ctx.fill();

      // |ψ(x,t)|² stroke
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const { prob } = evalPsi(u, t);
        const px = leftPad + u * wellW;
        const py = topPad + plotH - Math.min(plotH * 0.94, prob * scaleProb);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = pal.prob;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Im(ψ)
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const { im } = evalPsi(u, t);
        const px = leftPad + u * wellW;
        const py = midY - im * scalePsi;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = pal.im;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Re(ψ)
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const { re } = evalPsi(u, t);
        const px = leftPad + u * wellW;
        const py = midY - re * scalePsi;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = pal.re;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Labels for well
      ctx.fillStyle = pal.text;
      ctx.font = "600 11px 'JetBrains Mono', monospace";
      ctx.fillText("x = 0", leftPad - 6, topPad + plotH + 18);
      ctx.fillText("x = L", leftPad + wellW - 22, topPad + plotH + 18);
      ctx.fillText("V = ∞", 2, topPad + 16);

      // Right side: Energy Levels Diagram (n = 1..4)
      const eLeft = leftPad + wellW + 34;
      const eW = Math.max(60, w - eLeft - 14);
      ctx.fillStyle = pal.text;
      ctx.font = "600 10.5px 'Noto Sans JP', sans-serif";
      ctx.fillText("エネルギー準位", eLeft, topPad - 8);

      const activeModes = STATES[currentKey].modes;
      const maxE = 17;
      for (let n = 1; n <= 4; n++) {
        const eVal = n * n;
        const y = topPad + plotH - (eVal / maxE) * (plotH - 16) - 6;
        const isActive = activeModes.indexOf(n) !== -1;
        ctx.strokeStyle = isActive ? pal.prob : pal.axis;
        ctx.lineWidth = isActive ? 2.6 : 1.2;
        ctx.beginPath();
        ctx.moveTo(eLeft, y);
        ctx.lineTo(eLeft + eW - 26, y);
        ctx.stroke();

        ctx.fillStyle = isActive ? pal.prob : pal.muted;
        ctx.font = isActive ? "700 10.5px 'JetBrains Mono', monospace" : "500 10px 'JetBrains Mono', monospace";
        ctx.fillText(`n=${n} (${eVal}E₁)`, eLeft + eW - 58, y - 5);
      }
    }

    let last = performance.now();
    function tick(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!paused) {
        t += dt * parseFloat(speedSlider.value);
      }
      draw();
      window.requestAnimationFrame(tick);
    }

    registerRedraw(draw);
    window.requestAnimationFrame(tick);
  }

  /* ========================================================================
     5. Heisenberg Uncertainty Principle Fourier Duality Simulator (Chapter 4)
     ======================================================================== */
  function initUncertaintyLab() {
    const canvas = document.getElementById("uncertainty-canvas");
    const dxSlider = document.getElementById("unc-dx");
    const p0Slider = document.getElementById("unc-p0");
    if (!canvas || !dxSlider || !p0Slider) return;

    const dxOut = document.getElementById("unc-dx-val");
    const dpOut = document.getElementById("unc-dp-val");
    const prodOut = document.getElementById("unc-prod-val");
    const p0Out = document.getElementById("unc-p0-val");
    const insightEl = document.getElementById("unc-insight");

    function draw() {
      const dx = parseFloat(dxSlider.value);
      const p0 = parseFloat(p0Slider.value);
      const dp = 0.5 / dx; // ħ = 1 minimal uncertainty packet

      dxOut.textContent = `${dx.toFixed(2)}`;
      dpOut.textContent = `${dp.toFixed(2)} ħ`;
      prodOut.textContent = `${(dx * dp).toFixed(2)} ħ（下限値）`;
      p0Out.textContent = `${p0.toFixed(1)} ħ`;

      if (dx < 0.55) {
        insightEl.textContent =
          "位置の広がり Δx を極端に狭く絞り込んだため、波束を作るのに極めて幅広い波数（運動量 Δp）の波を重ね合わせる必要が生じ、運動量分布が大きく横に広がっています。";
      } else if (dx > 1.65) {
        insightEl.textContent =
          "波が空間的に長く広がっているため波長（運動量）は非常に精密に定まります（Δp が鋭いピーク）が、その代わり「粒子がどこにいるか (Δx)」は広範囲にぼやけます。";
      } else {
        insightEl.textContent =
          "位置と運動量はフーリエ変換の双対関係にあります。片方を半分に絞ると、もう片方は必ず2倍に広がり、積 Δx·Δp は常に ħ/2 以上に保たれます。";
      }

      const { ctx, w, h } = setupCanvas(canvas);
      const pal = getPalette();
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, w, h);

      const padX = 28;
      const plotW = w - padX * 2;
      const topH = h * 0.44;
      const botTop = h * 0.54;
      const botH = h * 0.40;

      // Top panel: Position Space |ψ(x)|² and Re(ψ(x))
      const xBase = topH + 6;
      ctx.strokeStyle = pal.axis;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padX, xBase);
      ctx.lineTo(padX + plotW, xBase);
      ctx.stroke();

      ctx.fillStyle = pal.text;
      ctx.font = "600 11px 'Noto Sans JP', sans-serif";
      ctx.fillText("位置空間：存在確率密度 |ψ(x)|² ＆ 実部 Re(ψ)", padX, 18);

      const xRange = 6.0;
      const steps = 220;
      const xPeakScale = Math.min(topH - 34, (topH - 34) * (0.45 / Math.sqrt(dx)));

      // Fill |ψ(x)|²
      ctx.beginPath();
      ctx.moveTo(padX, xBase);
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = (u - 0.5) * 2 * xRange;
        const prob = Math.exp(-(x * x) / (2 * dx * dx));
        ctx.lineTo(padX + u * plotW, xBase - prob * xPeakScale);
      }
      ctx.lineTo(padX + plotW, xBase);
      ctx.closePath();
      ctx.fillStyle = pal.re + "22";
      ctx.fill();

      // Carrier oscillation Re(ψ) inside envelope
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = (u - 0.5) * 2 * xRange;
        const env = Math.exp(-(x * x) / (4 * dx * dx));
        const val = env * Math.cos(p0 * x * 1.4);
        const py = xBase - (xPeakScale * 0.45) - val * (xPeakScale * 0.42);
        if (i === 0) ctx.moveTo(padX + u * plotW, py);
        else ctx.lineTo(padX + u * plotW, py);
      }
      ctx.strokeStyle = pal.im;
      ctx.lineWidth = 1.25;
      ctx.globalAlpha = 0.72;
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Outline |ψ(x)|²
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = (u - 0.5) * 2 * xRange;
        const prob = Math.exp(-(x * x) / (2 * dx * dx));
        const py = xBase - prob * xPeakScale;
        if (i === 0) ctx.moveTo(padX + u * plotW, py);
        else ctx.lineTo(padX + u * plotW, py);
      }
      ctx.strokeStyle = pal.re;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Δx bracket
      const cx = padX + plotW * 0.5;
      const dxPx = (dx / xRange) * (plotW * 0.5);
      ctx.strokeStyle = pal.re;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(cx - dxPx, 24);
      ctx.lineTo(cx - dxPx, xBase);
      ctx.moveTo(cx + dxPx, 24);
      ctx.lineTo(cx + dxPx, xBase);
      ctx.stroke();
      ctx.setLineDash([]);

      // Bottom panel: Momentum Space |φ(p)|²
      const pBase = botTop + botH;
      ctx.strokeStyle = pal.axis;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padX, pBase);
      ctx.lineTo(padX + plotW, pBase);
      ctx.stroke();

      ctx.fillStyle = pal.text;
      ctx.fillText("運動量空間：運動量確率密度 |φ(p)|²（フーリエ変換対）", padX, botTop + 12);

      const pRange = 6.0;
      const pPeakScale = Math.min(botH - 22, (botH - 22) * (0.45 / Math.sqrt(dp)));

      ctx.beginPath();
      ctx.moveTo(padX, pBase);
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const p = (u - 0.5) * 2 * pRange;
        const prob = Math.exp(-Math.pow(p - p0, 2) / (2 * dp * dp));
        ctx.lineTo(padX + u * plotW, pBase - prob * pPeakScale);
      }
      ctx.lineTo(padX + plotW, pBase);
      ctx.closePath();
      ctx.fillStyle = pal.prob + "26";
      ctx.fill();

      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const p = (u - 0.5) * 2 * pRange;
        const prob = Math.exp(-Math.pow(p - p0, 2) / (2 * dp * dp));
        const py = pBase - prob * pPeakScale;
        if (i === 0) ctx.moveTo(padX + u * plotW, py);
        else ctx.lineTo(padX + u * plotW, py);
      }
      ctx.strokeStyle = pal.prob;
      ctx.lineWidth = 2.3;
      ctx.stroke();

      // Δp bracket
      const cp = padX + ((p0 / pRange) * 0.5 + 0.5) * plotW;
      const dpPx = (dp / pRange) * (plotW * 0.5);
      ctx.strokeStyle = pal.prob;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(cp - dpPx, botTop + 18);
      ctx.lineTo(cp - dpPx, pBase);
      ctx.moveTo(cp + dpPx, botTop + 18);
      ctx.lineTo(cp + dpPx, pBase);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    dxSlider.addEventListener("input", draw);
    p0Slider.addEventListener("input", draw);
    registerRedraw(draw);
    draw();
  }

  /* ========================================================================
     6. Quantum Tunneling Simulator (Chapter 4)
     ======================================================================== */
  function initTunnelingLab() {
    const canvas = document.getElementById("tunnel-canvas");
    const eSlider = document.getElementById("tun-energy");
    const vSlider = document.getElementById("tun-height");
    const aSlider = document.getElementById("tun-width");
    if (!canvas || !eSlider || !vSlider || !aSlider) return;

    const eOut = document.getElementById("tun-energy-val");
    const vOut = document.getElementById("tun-height-val");
    const aOut = document.getElementById("tun-width-val");
    const transOut = document.getElementById("tun-trans-val");
    const reflOut = document.getElementById("tun-refl-val");
    const insightEl = document.getElementById("tun-insight");

    function computeTransmission(E, V0, a) {
      // Scale factor so natural units produce vivid textbook behavior
      const scale = 3.2;
      if (Math.abs(E - V0) < 1e-3) {
        const k = Math.sqrt(E) * scale;
        return 1 / (1 + (k * k * a * a) / 4);
      }
      if (E < V0) {
        const kappa = Math.sqrt(V0 - E) * scale;
        const sh = Math.sinh(kappa * a);
        return 1 / (1 + (V0 * V0 * sh * sh) / (4 * E * (V0 - E)));
      }
      const kp = Math.sqrt(E - V0) * scale;
      const sn = Math.sin(kp * a);
      return 1 / (1 + (V0 * V0 * sn * sn) / (4 * E * (E - V0)));
    }

    let phaseT = 0;

    function updateReadouts() {
      const E = parseFloat(eSlider.value);
      const V0 = parseFloat(vSlider.value);
      const a = parseFloat(aSlider.value);
      const T = computeTransmission(E, V0, a);
      const R = 1 - T;

      eOut.textContent = `${E.toFixed(2)} eV`;
      vOut.textContent = `${V0.toFixed(2)} eV`;
      aOut.textContent = `${a.toFixed(2)} nm`;
      transOut.textContent = `${(T * 100).toFixed(2)}%`;
      reflOut.textContent = `${(R * 100).toFixed(2)}%`;

      if (E < V0) {
        insightEl.textContent =
          `粒子エネルギー E (${E.toFixed(2)} eV) < 障壁高さ V₀ (${V0.toFixed(2)} eV)。古典力学なら透過率は 0% ですが、量子波は障壁内で指数減衰しつつ染み出し、${(T * 100).toFixed(2)}% の確率で通り抜けます。`;
      } else {
        insightEl.textContent =
          `E ≥ V₀ ですが、量子力学では壁の上でも波のインピーダンス不整合により一部が反射 (${(R * 100).toFixed(1)}%) されます。特定の幅で透過率 100% になる「共鳴透過」も起こります。`;
      }
    }

    [eSlider, vSlider, aSlider].forEach((el) => el.addEventListener("input", updateReadouts));
    updateReadouts();

    function draw() {
      const { ctx, w, h } = setupCanvas(canvas);
      const pal = getPalette();
      const E = parseFloat(eSlider.value);
      const V0 = parseFloat(vSlider.value);
      const a = parseFloat(aSlider.value);
      const T = computeTransmission(E, V0, a);
      const sqrtT = Math.sqrt(T);
      const sqrtR = Math.sqrt(Math.max(0, 1 - T));

      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, w, h);

      const padX = 24;
      const topPad = 24;
      const botPad = 28;
      const plotW = w - padX * 2;
      const plotH = h - topPad - botPad;
      const baseY = topPad + plotH;

      // Energy coordinate mapping (0..2.0 eV)
      const yOfE = (val) => baseY - (val / 2.0) * (plotH - 14);
      const energyY = yOfE(E);
      const barrierY = yOfE(V0);

      // Barrier horizontal geometry
      const bCenter = padX + plotW * 0.5;
      const bWidthPx = (a / 2.6) * (plotW * 0.34);
      const bLeft = bCenter - bWidthPx / 2;
      const bRight = bCenter + bWidthPx / 2;

      // Draw barrier block
      ctx.fillStyle = pal.barrier;
      ctx.fillRect(bLeft, barrierY, bWidthPx, baseY - barrierY);
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(bLeft, barrierY, bWidthPx, baseY - barrierY);

      // Energy level reference line
      ctx.strokeStyle = pal.axis;
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(padX, energyY);
      ctx.lineTo(padX + plotW, energyY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Wavefunction oscillating around energyY
      const k = Math.sqrt(E) * 14.5;
      const amp = Math.min(34, plotH * 0.16);
      const steps = 260;

      // Envelope |ψ| shaded gently
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const px = padX + (i / steps) * plotW;
        let psi = 0;
        if (px < bLeft) {
          const u = (px - padX) / plotW;
          const inc = Math.cos(k * u * 3.0 - phaseT);
          const ref = sqrtR * Math.cos(-k * u * 3.0 - phaseT + 1.2);
          psi = (inc + ref) / (1 + sqrtR * 0.6);
        } else if (px <= bRight) {
          const frac = (px - bLeft) / Math.max(1, bWidthPx);
          if (E < V0) {
            const decay = Math.pow(Math.max(0.03, sqrtT), frac);
            const leftVal = Math.cos(k * ((bLeft - padX) / plotW) * 3.0 - phaseT);
            psi = decay * (leftVal * (1 - frac) + Math.cos(k * ((bRight - padX) / plotW) * 3.0 - phaseT) * frac);
          } else {
            const kp = Math.sqrt(E - V0) * 14.5;
            const env = 1 - frac * (1 - sqrtT);
            psi = env * Math.cos(kp * frac * 2.2 - phaseT);
          }
        } else {
          const u = (px - padX) / plotW;
          psi = sqrtT * Math.cos(k * u * 3.0 - phaseT);
        }
        const py = energyY - psi * amp;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = pal.re;
      ctx.lineWidth = 2.3;
      ctx.stroke();

      // Decay guide curve inside barrier when E < V0
      if (E < V0) {
        ctx.beginPath();
        for (let i = 0; i <= 40; i++) {
          const frac = i / 40;
          const px = bLeft + frac * bWidthPx;
          const decay = Math.pow(Math.max(0.02, sqrtT), frac);
          const py = energyY - decay * amp;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = pal.prob;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Labels
      ctx.fillStyle = pal.text;
      ctx.font = "600 11px 'Noto Sans JP', sans-serif";
      ctx.fillText("入射波 ＋ 反射波", padX + 4, topPad + 10);
      ctx.fillText("ポテンシャル障壁 V₀", bLeft - 10, Math.max(topPad + 10, barrierY - 8));
      ctx.fillStyle = pal.prob;
      ctx.fillText(`透過波 (T = ${(T * 100).toFixed(1)}%)`, bRight + 10, topPad + 10);

      // Floor axis
      ctx.strokeStyle = pal.axis;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padX, baseY);
      ctx.lineTo(padX + plotW, baseY);
      ctx.stroke();
    }

    let prev = performance.now();
    function tick(now) {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      phaseT += dt * 4.2;
      draw();
      window.requestAnimationFrame(tick);
    }

    registerRedraw(draw);
    window.requestAnimationFrame(tick);
  }

  /* ========================================================================
     7. Schrödinger's Cat & Quantum Entanglement / Bell Lab (Chapter 5)
     ======================================================================== */
  function initParadoxLab() {
    const tabBtns = document.querySelectorAll("[data-paradox-tab]");
    const catPane = document.getElementById("paradox-pane-cat");
    const bellPane = document.getElementById("paradox-pane-bell");
    if (!catPane || !bellPane) return;

    tabBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.getAttribute("data-paradox-tab");
        tabBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
        catPane.hidden = target !== "cat";
        bellPane.hidden = target !== "bell";
        redrawAll();
      });
    });

    // --- Tab A: Schrödinger's Cat ---
    const catCanvas = document.getElementById("cat-canvas");
    const timeSlider = document.getElementById("cat-time");
    const openBtn = document.getElementById("cat-open-btn");
    const run100Btn = document.getElementById("cat-run100-btn");
    const resetCatBtn = document.getElementById("cat-reset-btn");

    const timeVal = document.getElementById("cat-time-val");
    const aliveProbVal = document.getElementById("cat-alive-prob");
    const deadProbVal = document.getElementById("cat-dead-prob");
    const aliveBar = document.getElementById("cat-alive-bar");
    const deadBar = document.getElementById("cat-dead-bar");
    const catStateBadge = document.getElementById("cat-outcome-val");
    const catStatsOut = document.getElementById("cat-stats-val");

    let catObserved = null; // null | "alive" | "dead"
    let aliveCount = 0;
    let deadCount = 0;

    function getAliveProb() {
      const halfLives = parseFloat(timeSlider.value);
      return Math.pow(0.5, halfLives);
    }

    function updateCatUI() {
      const hl = parseFloat(timeSlider.value);
      const pAlive = getAliveProb();
      const pDead = 1 - pAlive;
      timeVal.textContent = `${hl.toFixed(2)} 半減期`;
      aliveProbVal.textContent = `${(pAlive * 100).toFixed(1)}%`;
      deadProbVal.textContent = `${(pDead * 100).toFixed(1)}%`;
      aliveBar.style.width = `${(pAlive * 100).toFixed(1)}%`;
      deadBar.style.width = `${(pDead * 100).toFixed(1)}%`;

      const total = aliveCount + deadCount;
      catStatsOut.textContent = total > 0
        ? `生 ${aliveCount}回 / 死 ${deadCount}回 (計 ${total}回)`
        : "まだ未観測";

      if (catObserved === null) {
        catStateBadge.textContent = "箱は閉じたまま（重ね合わせ状態）";
        catStateBadge.className = "metric-value is-blue";
      } else if (catObserved === "alive") {
        catStateBadge.textContent = "観測結果：生存 |生⟩ へ収縮";
        catStateBadge.className = "metric-value is-teal";
      } else {
        catStateBadge.textContent = "観測結果：崩壊発動 |死⟩ へ収縮";
        catStateBadge.className = "metric-value is-warm";
      }
      drawCat();
    }

    function drawCat() {
      if (!catCanvas || catPane.hidden) return;
      const { ctx, w, h } = setupCanvas(catCanvas);
      const pal = getPalette();
      const pAlive = getAliveProb();
      const pDead = 1 - pAlive;

      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, w, h);

      const boxW = Math.min(w * 0.72, 360);
      const boxH = h * 0.68;
      const bx = (w - boxW) / 2;
      const by = (h - boxH) / 2;

      // Chamber box
      ctx.fillStyle = catObserved === null ? pal.barrier : pal.bg;
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, boxW, boxH);

      // Left: Radioactive atom decay diagram
      const atomX = bx + boxW * 0.24;
      const atomY = by + boxH * 0.5;
      ctx.strokeStyle = pal.re;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(atomX, atomY, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = catObserved === "dead" ? pal.prob : pal.re;
      ctx.beginPath();
      ctx.arc(atomX, atomY, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.text;
      ctx.font = "600 10.5px 'Noto Sans JP', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("放射性原子", atomX, atomY + 42);

      // Right: Quantum state circle / superposition visualization
      const stateX = bx + boxW * 0.68;
      const stateY = by + boxH * 0.5;

      if (catObserved === null) {
        // Overlapping wave rings representing α|生⟩ + β|死⟩
        ctx.save();
        ctx.globalAlpha = Math.max(0.18, pAlive);
        ctx.fillStyle = pal.im + "33";
        ctx.strokeStyle = pal.im;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(stateX - 18, stateY, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = pal.im;
        ctx.font = "700 13px 'JetBrains Mono', monospace";
        ctx.fillText("|生⟩", stateX - 24, stateY + 5);

        ctx.globalAlpha = Math.max(0.18, pDead);
        ctx.fillStyle = pal.prob + "33";
        ctx.strokeStyle = pal.prob;
        ctx.beginPath();
        ctx.arc(stateX + 18, stateY, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = pal.prob;
        ctx.fillText("|死⟩", stateX + 24, stateY + 5);
        ctx.restore();

        ctx.fillStyle = pal.text;
        ctx.font = "600 11px 'JetBrains Mono', monospace";
        ctx.fillText(
          `ψ = ${Math.sqrt(pAlive).toFixed(2)}|生⟩ + ${Math.sqrt(pDead).toFixed(2)}|死⟩`,
          bx + boxW / 2,
          by + 22
        );
      } else {
        const isAlive = catObserved === "alive";
        ctx.fillStyle = isAlive ? pal.im + "28" : pal.prob + "28";
        ctx.strokeStyle = isAlive ? pal.im : pal.prob;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(stateX, stateY, 38, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isAlive ? pal.im : pal.prob;
        ctx.font = "700 15px 'JetBrains Mono', monospace";
        ctx.fillText(isAlive ? "|生⟩ 確定" : "|死⟩ 確定", stateX, stateY + 5);

        ctx.fillStyle = pal.text;
        ctx.font = "600 11px 'Noto Sans JP', sans-serif";
        ctx.fillText("箱を開封済み（波動関数が1状態へ収縮）", bx + boxW / 2, by + 22);
      }
      ctx.textAlign = "left";
    }

    timeSlider.addEventListener("input", () => {
      catObserved = null;
      updateCatUI();
    });
    openBtn.addEventListener("click", () => {
      const alive = Math.random() < getAliveProb();
      catObserved = alive ? "alive" : "dead";
      if (alive) aliveCount += 1;
      else deadCount += 1;
      updateCatUI();
    });
    run100Btn.addEventListener("click", () => {
      const p = getAliveProb();
      let lastRes = "alive";
      for (let i = 0; i < 100; i++) {
        if (Math.random() < p) {
          aliveCount += 1;
          lastRes = "alive";
        } else {
          deadCount += 1;
          lastRes = "dead";
        }
      }
      catObserved = lastRes;
      updateCatUI();
    });
    resetCatBtn.addEventListener("click", () => {
      catObserved = null;
      aliveCount = 0;
      deadCount = 0;
      updateCatUI();
    });

    // --- Tab B: Quantum Entanglement & Bell Inequality ---
    const bellCanvas = document.getElementById("bell-canvas");
    const angASlider = document.getElementById("bell-angle-a");
    const angBSlider = document.getElementById("bell-angle-b");
    const bellRun1Btn = document.getElementById("bell-run-1");
    const bellRun100Btn = document.getElementById("bell-run-100");
    const bellPresetBtn = document.getElementById("bell-preset-chsh");
    const bellResetBtn = document.getElementById("bell-reset");

    const angAVal = document.getElementById("bell-a-val");
    const angBVal = document.getElementById("bell-b-val");
    const theoryCorrOut = document.getElementById("bell-theory-val");
    const empCorrOut = document.getElementById("bell-emp-val");
    const lastPairOut = document.getElementById("bell-last-val");
    const bellInsight = document.getElementById("bell-insight");

    let pairTotal = 0;
    let corrSum = 0;
    let lastA = null;
    let lastB = null;

    function runBellTrials(n) {
      const degA = parseFloat(angASlider.value);
      const degB = parseFloat(angBSlider.value);
      const diffRad = ((degA - degB) * Math.PI) / 180;
      // Singlet state |Ψ⁻⟩: P(same) = sin²(Δθ/2), P(opposite) = cos²(Δθ/2)
      const pOpposite = Math.pow(Math.cos(diffRad / 2), 2);

      for (let i = 0; i < n; i++) {
        const a = Math.random() < 0.5 ? 1 : -1;
        const b = Math.random() < pOpposite ? -a : a;
        corrSum += a * b;
        pairTotal += 1;
        lastA = a;
        lastB = b;
      }
      updateBellUI();
    }

    function updateBellUI() {
      const degA = parseFloat(angASlider.value);
      const degB = parseFloat(angBSlider.value);
      const diffRad = ((degA - degB) * Math.PI) / 180;
      const theoryE = -Math.cos(diffRad);

      angAVal.textContent = `${degA}°`;
      angBVal.textContent = `${degB}°`;
      theoryCorrOut.textContent = theoryE.toFixed(3);
      empCorrOut.textContent = pairTotal > 0 ? `${(corrSum / pairTotal).toFixed(3)} (n=${pairTotal})` : "未測定";
      lastPairOut.textContent = lastA !== null
        ? `Alice: ${lastA > 0 ? "↑ (+1)" : "↓ (-1)"} / Bob: ${lastB > 0 ? "↑ (+1)" : "↓ (-1)"}`
        : "—";

      const absDiff = Math.abs(((degA - degB) % 360 + 360) % 360);
      const minDiff = Math.min(absDiff, 360 - absDiff);
      bellInsight.textContent =
        `角度差 ${minDiff.toFixed(0)}° での量子理論相関は E = −cos(Δθ) = ${theoryE.toFixed(3)}。同じ軸 (0°) なら100%逆向きに揃い、CHSH の最適角の組 (0°, 45°, 90°, 135°) で S = 2√2 ≈ 2.828 となり、古典的上限 2.0 を明確に破ります。`;

      drawBell();
    }

    function drawBell() {
      if (!bellCanvas || bellPane.hidden) return;
      const { ctx, w, h } = setupCanvas(bellCanvas);
      const pal = getPalette();
      const degA = parseFloat(angASlider.value);
      const degB = parseFloat(angBSlider.value);

      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, w, h);

      const cy = h * 0.52;
      const srcX = w * 0.5;
      const aliceX = w * 0.19;
      const bobX = w * 0.81;

      // Entangled wave line connecting Alice and Bob
      ctx.strokeStyle = pal.re;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = aliceX + 42; x <= bobX - 42; x += 4) {
        const wave = Math.sin((x - srcX) * 0.12) * 7;
        if (x === aliceX + 42) ctx.moveTo(x, cy + wave);
        else ctx.lineTo(x, cy + wave);
      }
      ctx.stroke();

      // Central EPR source
      ctx.fillStyle = pal.prob;
      ctx.beginPath();
      ctx.arc(srcX, cy, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.text;
      ctx.font = "700 10.5px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillText("EPR源 |Ψ⁻⟩", srcX, cy - 20);

      // Draw detector dial helper
      function drawDial(cx, label, deg, result) {
        const r = 38;
        ctx.fillStyle = pal.bg;
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Axis arrow
        const rad = ((deg - 90) * Math.PI) / 180;
        const ax = Math.cos(rad) * (r - 6);
        const ay = Math.sin(rad) * (r - 6);
        ctx.strokeStyle = pal.re;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(cx - ax * 0.6, cy - ay * 0.6);
        ctx.lineTo(cx + ax, cy + ay);
        ctx.stroke();

        // Arrowhead
        ctx.fillStyle = pal.re;
        ctx.beginPath();
        ctx.arc(cx + ax, cy + ay, 3.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = pal.text;
        ctx.font = "700 11px 'Noto Sans JP', sans-serif";
        ctx.fillText(`${label} (${deg}°)`, cx, cy - r - 10);

        if (result !== null) {
          ctx.fillStyle = result > 0 ? pal.im : pal.prob;
          ctx.font = "700 12px 'JetBrains Mono', monospace";
          ctx.fillText(result > 0 ? "結果: ↑ (+1)" : "結果: ↓ (-1)", cx, cy + r + 20);
        }
      }

      drawDial(aliceX, "Alice 測定器", degA, lastA);
      drawDial(bobX, "Bob 測定器", degB, lastB);
      ctx.textAlign = "left";
    }

    angASlider.addEventListener("input", () => {
      pairTotal = 0;
      corrSum = 0;
      updateBellUI();
    });
    angBSlider.addEventListener("input", () => {
      pairTotal = 0;
      corrSum = 0;
      updateBellUI();
    });
    bellRun1Btn.addEventListener("click", () => runBellTrials(1));
    bellRun100Btn.addEventListener("click", () => runBellTrials(100));
    bellPresetBtn.addEventListener("click", () => {
      angASlider.value = "0";
      angBSlider.value = "45";
      pairTotal = 0;
      corrSum = 0;
      runBellTrials(200);
    });
    bellResetBtn.addEventListener("click", () => {
      pairTotal = 0;
      corrSum = 0;
      lastA = null;
      lastB = null;
      updateBellUI();
    });

    registerRedraw(() => {
      drawCat();
      drawBell();
    });
    updateCatUI();
    updateBellUI();
  }

  /* ========================================================================
     8. Bloch Sphere Qubit & Quantum Gate Lab (Chapter 6)
     ======================================================================== */
  function initBlochLab() {
    const canvas = document.getElementById("bloch-canvas");
    const thetaSlider = document.getElementById("bloch-theta");
    const phiSlider = document.getElementById("bloch-phi");
    const presetBtns = document.querySelectorAll("[data-qubit-preset]");
    const gateBtns = document.querySelectorAll("[data-qubit-gate]");
    const measureBtn = document.getElementById("bloch-measure-btn");
    if (!canvas || !thetaSlider || !phiSlider) return;

    const thetaOut = document.getElementById("bloch-theta-val");
    const phiOut = document.getElementById("bloch-phi-val");
    const stateFormula = document.getElementById("bloch-formula");
    const p0Out = document.getElementById("bloch-p0-val");
    const p1Out = document.getElementById("bloch-p1-val");
    const p0Bar = document.getElementById("bloch-p0-bar");
    const p1Bar = document.getElementById("bloch-p1-bar");
    const measureOut = document.getElementById("bloch-measure-out");

    function setAngles(thetaDeg, phiDeg) {
      const t = Math.max(0, Math.min(180, thetaDeg));
      const p = ((phiDeg % 360) + 360) % 360;
      thetaSlider.value = String(Math.round(t));
      phiSlider.value = String(Math.round(p));
      update();
    }

    function getBlochVec() {
      const th = (parseFloat(thetaSlider.value) * Math.PI) / 180;
      const ph = (parseFloat(phiSlider.value) * Math.PI) / 180;
      return {
        th,
        ph,
        x: Math.sin(th) * Math.cos(ph),
        y: Math.sin(th) * Math.sin(ph),
        z: Math.cos(th)
      };
    }

    function vecToAngles(x, y, z) {
      const clampZ = Math.max(-1, Math.min(1, z));
      const th = (Math.acos(clampZ) * 180) / Math.PI;
      let ph = (Math.atan2(y, x) * 180) / Math.PI;
      if (ph < 0) ph += 360;
      if (Math.sin((th * Math.PI) / 180) < 1e-4) ph = 0;
      return { th, ph };
    }

    function applyGate(gate) {
      const v = getBlochVec();
      let nx = v.x, ny = v.y, nz = v.z;
      if (gate === "X") {
        // 180° around X: (x, -y, -z)
        ny = -v.y;
        nz = -v.z;
      } else if (gate === "Y") {
        // 180° around Y: (-x, y, -z)
        nx = -v.x;
        nz = -v.z;
      } else if (gate === "Z") {
        // 180° around Z: (-x, -y, z)
        nx = -v.x;
        ny = -v.y;
      } else if (gate === "H") {
        // Hadamard: swaps X and Z, negates Y -> (z, -y, x)
        nx = v.z;
        ny = -v.y;
        nz = v.x;
      }
      const ang = vecToAngles(nx, ny, nz);
      setAngles(ang.th, ang.ph);
      if (measureOut) measureOut.textContent = `${gate}ゲートを適用しました`;
    }

    presetBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-qubit-preset");
        if (key === "0") setAngles(0, 0);
        else if (key === "1") setAngles(180, 0);
        else if (key === "+") setAngles(90, 0);
        else if (key === "-") setAngles(90, 180);
        else if (key === "i") setAngles(90, 90);
        if (measureOut) measureOut.textContent = `状態 |${key}⟩ をセットしました`;
      });
    });

    gateBtns.forEach((btn) => {
      btn.addEventListener("click", () => applyGate(btn.getAttribute("data-qubit-gate")));
    });

    if (measureBtn) {
      measureBtn.addEventListener("click", () => {
        const th = (parseFloat(thetaSlider.value) * Math.PI) / 180;
        const p0 = Math.pow(Math.cos(th / 2), 2);
        const isZero = Math.random() < p0;
        setAngles(isZero ? 0 : 180, 0);
        if (measureOut) {
          measureOut.textContent = isZero
            ? "Z基底測定 → |0⟩ に収縮！"
            : "Z基底測定 → |1⟩ に収縮！";
        }
      });
    }

    function project(x, y, z, cx, cy, R) {
      // Clean oblique 3D projection: +Z up, +X toward front-left, +Y toward right
      const yaw = 0.56;
      const pitch = 0.34;
      const sx = cx + R * (y * Math.cos(yaw) - x * Math.sin(yaw));
      const sy = cy - R * (z * Math.cos(pitch) - (x * Math.cos(yaw) + y * Math.sin(yaw)) * Math.sin(pitch));
      return { x: sx, y: sy };
    }

    function update() {
      const thDeg = parseFloat(thetaSlider.value);
      const phDeg = parseFloat(phiSlider.value);
      const v = getBlochVec();
      const c0 = Math.cos(v.th / 2);
      const c1 = Math.sin(v.th / 2);
      const p0 = c0 * c0;
      const p1 = c1 * c1;

      thetaOut.textContent = `${thDeg}°`;
      phiOut.textContent = `${phDeg}°`;
      p0Out.textContent = `${(p0 * 100).toFixed(1)}%`;
      p1Out.textContent = `${(p1 * 100).toFixed(1)}%`;
      p0Bar.style.width = `${(p0 * 100).toFixed(1)}%`;
      p1Bar.style.width = `${(p1 * 100).toFixed(1)}%`;
      stateFormula.textContent = `|ψ⟩ = ${c0.toFixed(2)}|0⟩ + e^(i·${phDeg}°)${c1.toFixed(2)}|1⟩`;

      draw();
    }

    function draw() {
      const { ctx, w, h } = setupCanvas(canvas);
      const pal = getPalette();
      const v = getBlochVec();

      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.52;
      const R = Math.min(w, h) * 0.36;

      // Outer sphere boundary
      ctx.strokeStyle = pal.axis;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();

      // Equator ellipse
      ctx.strokeStyle = pal.grid;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let i = 0; i <= 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        const pt = project(Math.cos(a), Math.sin(a), 0, cx, cy, R);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();

      // Prime meridian (XZ plane)
      ctx.beginPath();
      for (let i = 0; i <= 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        const pt = project(Math.sin(a), 0, Math.cos(a), cx, cy, R);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();

      // Coordinate axes
      function drawAxis(dx, dy, dz, label) {
        const pNeg = project(-dx, -dy, -dz, cx, cy, R);
        const pPos = project(dx, dy, dz, cx, cy, R);
        ctx.strokeStyle = pal.axis;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(pNeg.x, pNeg.y);
        ctx.lineTo(pPos.x, pPos.y);
        ctx.stroke();
        ctx.setLineDash([]);

        const pLab = project(dx * 1.18, dy * 1.18, dz * 1.18, cx, cy, R);
        ctx.fillStyle = pal.text;
        ctx.font = "700 11px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillText(label, pLab.x, pLab.y + 4);
      }

      drawAxis(0, 0, 1, "|0⟩ (+Z)");
      drawAxis(0, 0, -1, "|1⟩ (-Z)");
      drawAxis(1, 0, 0, "|+⟩ (+X)");
      drawAxis(0, 1, 0, "|i⟩ (+Y)");

      // Equatorial projection of Bloch vector
      const origin = project(0, 0, 0, cx, cy, R);
      const eqPt = project(v.x, v.y, 0, cx, cy, R);
      const tip = project(v.x, v.y, v.z, cx, cy, R);

      ctx.strokeStyle = pal.im;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(origin.x, origin.y);
      ctx.lineTo(eqPt.x, eqPt.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Bloch vector arrow
      ctx.strokeStyle = pal.prob;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(origin.x, origin.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.stroke();

      ctx.fillStyle = pal.prob;
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pal.re;
      ctx.beginPath();
      ctx.arc(origin.x, origin.y, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.textAlign = "left";
    }

    thetaSlider.addEventListener("input", update);
    phiSlider.addEventListener("input", update);
    registerRedraw(draw);
    update();
  }

  return {
    initAll: function () {
      initHeroWave();
      initPhotoelectricLab();
      initDoubleSlitLab();
      initWellLab();
      initUncertaintyLab();
      initTunnelingLab();
      initParadoxLab();
      initBlochLab();
    },
    redrawAll: redrawAll
  };
})();
