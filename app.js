/* ==========================================================================
   量子力学アトラス (Quantum Mechanics Atlas) — Application Controller
   ========================================================================== */

(function () {
  "use strict";

  const DATA = window.QUANTUM_ATLAS_DATA;
  const SIMS = window.QUANTUM_ATLAS_SIMS;
  const THEME_STORAGE = "quantum_atlas_theme_v1";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /* ------------------------------------------------------------------------
     1. Theme Management
     ------------------------------------------------------------------------ */
  function initTheme() {
    const toggleBtn = $("#theme-toggle-btn");
    const sunIcon = $("#theme-icon-sun");
    const moonIcon = $("#theme-icon-moon");

    function applyTheme(theme) {
      document.documentElement.setAttribute("data-theme", theme);
      if (sunIcon && moonIcon) {
        sunIcon.style.display = theme === "dark" ? "block" : "none";
        moonIcon.style.display = theme === "dark" ? "none" : "block";
      }
      if (toggleBtn) {
        toggleBtn.setAttribute(
          "aria-label",
          theme === "dark" ? "ライトモードへ切り替え" : "ダークモードへ切り替え"
        );
      }
      if (SIMS && typeof SIMS.redrawAll === "function") {
        window.requestAnimationFrame(() => SIMS.redrawAll());
      }
    }

    let initialTheme = "light";
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE);
      if (saved === "dark" || saved === "light") {
        initialTheme = saved;
      }
    } catch (_) {
      initialTheme = "light";
    }
    applyTheme(initialTheme);

    if (toggleBtn) {
      toggleBtn.addEventListener("click", () => {
        const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        try {
          window.localStorage.setItem(THEME_STORAGE, next);
        } catch (_) {}
        applyTheme(next);
      });
    }
  }

  /* ------------------------------------------------------------------------
     2. Navigation, Scroll Progress, Scrollspy & Mobile Drawer
     ------------------------------------------------------------------------ */
  function initNavigation() {
    const progressEl = $("#reading-progress");
    const backTopBtn = $("#back-to-top-btn");
    const mobileBtn = $("#mobile-menu-btn");
    const mobileDrawer = $("#mobile-drawer");
    const navLinks = $$(".primary-nav .nav-link");
    const sections = navLinks
      .map((a) => {
        const id = a.getAttribute("href");
        return id && id.startsWith("#") ? document.querySelector(id) : null;
      })
      .filter(Boolean);

    function onScroll() {
      const docEl = document.documentElement;
      const scrollTop = window.scrollY || docEl.scrollTop;
      const maxScroll = Math.max(1, docEl.scrollHeight - docEl.clientHeight);
      if (progressEl) {
        progressEl.style.width = `${Math.min(100, (scrollTop / maxScroll) * 100).toFixed(2)}%`;
      }
      if (backTopBtn) {
        backTopBtn.classList.toggle("is-visible", scrollTop > 480);
      }

      // Scrollspy active nav highlight
      let activeId = null;
      const threshold = scrollTop + 140;
      for (let i = 0; i < sections.length; i++) {
        if (sections[i].offsetTop <= threshold) {
          activeId = "#" + sections[i].id;
        }
      }
      navLinks.forEach((a) => {
        a.classList.toggle("is-active", a.getAttribute("href") === activeId);
      });
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    if (backTopBtn) {
      backTopBtn.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }

    if (mobileBtn && mobileDrawer) {
      mobileBtn.addEventListener("click", () => {
        const isOpen = mobileDrawer.classList.toggle("is-open");
        mobileBtn.setAttribute("aria-expanded", String(isOpen));
      });
      $$("a", mobileDrawer).forEach((link) => {
        link.addEventListener("click", () => {
          mobileDrawer.classList.remove("is-open");
          mobileBtn.setAttribute("aria-expanded", "false");
        });
      });
    }
  }

  /* ------------------------------------------------------------------------
     3. Render Structured Content Sections
     ------------------------------------------------------------------------ */
  function renderContentSections() {
    // Timeline
    const timelineEl = $("#quantum-timeline");
    if (timelineEl && DATA.TIMELINE) {
      timelineEl.innerHTML = DATA.TIMELINE.map(
        (item) => `
        <article class="timeline-item">
          <div class="timeline-year">${escapeHtml(item.year)}</div>
          <div>
            <div class="timeline-person">${escapeHtml(item.person)}</div>
            <h4 class="timeline-title">${escapeHtml(item.title)}</h4>
            <p class="timeline-desc">${escapeHtml(item.desc)}</p>
          </div>
        </article>`
      ).join("");
    }

    // Classical vs Quantum Table
    const compareBody = $("#classical-vs-quantum-body");
    if (compareBody && DATA.CLASSICAL_VS_QUANTUM) {
      compareBody.innerHTML = DATA.CLASSICAL_VS_QUANTUM.map(
        (row) => `
        <tr>
          <td><strong>${escapeHtml(row.aspect)}</strong></td>
          <td>${escapeHtml(row.classical)}</td>
          <td>${escapeHtml(row.quantum)}</td>
        </tr>`
      ).join("");
    }

    // Interpretations Table
    const interpBody = $("#interpretations-body");
    if (interpBody && DATA.INTERPRETATIONS) {
      interpBody.innerHTML = DATA.INTERPRETATIONS.map(
        (row) => `
        <tr>
          <td><strong>${escapeHtml(row.name)}</strong><br><span style="font-size:0.76rem;color:var(--text-muted);">${escapeHtml(row.proponent)}</span></td>
          <td>${escapeHtml(row.collapse)}</td>
          <td>${escapeHtml(row.summary)}</td>
        </tr>`
      ).join("");
    }

    // Modern Applications Grid
    const appsGrid = $("#applications-grid");
    if (appsGrid && DATA.APPLICATIONS) {
      appsGrid.innerHTML = DATA.APPLICATIONS.map(
        (app) => `
        <article class="card card-compact">
          <div class="card-header">
            <span class="card-tag">${escapeHtml(app.tag)}</span>
          </div>
          <h4>${escapeHtml(app.title)}</h4>
          <p style="font-size:0.87rem;">${escapeHtml(app.desc)}</p>
        </article>`
      ).join("");
    }
  }

  /* ------------------------------------------------------------------------
     4. Chapter 7: Interactive Quiz (10 Questions)
     ------------------------------------------------------------------------ */
  function initQuiz() {
    const container = $("#quiz-container");
    if (!container || !DATA.QUIZ || !DATA.QUIZ.length) return;

    const QUESTIONS = DATA.QUIZ;
    let currentIdx = 0;
    let score = 0;
    let answered = false;

    function renderQuestion() {
      if (currentIdx >= QUESTIONS.length) {
        renderSummary();
        return;
      }
      answered = false;
      const q = QUESTIONS[currentIdx];
      const letters = ["A", "B", "C", "D"];

      container.innerHTML = `
        <div class="quiz-top">
          <span class="quiz-progress-text">QUESTION ${String(currentIdx + 1).padStart(2, "0")} / ${String(QUESTIONS.length).padStart(2, "0")}</span>
          <span class="quiz-score-pill">現在の正答数：${score} / ${QUESTIONS.length}</span>
        </div>
        <h3 class="quiz-question">${escapeHtml(q.q)}</h3>
        <div class="quiz-options" id="quiz-options-list">
          ${q.options
            .map(
              (opt, idx) => `
            <button type="button" class="quiz-option" data-opt-idx="${idx}">
              <span class="quiz-option-idx">${letters[idx]}</span>
              <span>${escapeHtml(opt)}</span>
            </button>`
            )
            .join("")}
        </div>
        <div id="quiz-feedback-slot"></div>
        <div class="quiz-footer">
          <span style="font-size:0.8rem;color:var(--text-muted);">選択肢をクリックすると物理的な解説が表示されます</span>
          <button type="button" class="btn btn-primary btn-sm" id="quiz-next-btn" disabled>
            ${currentIdx === QUESTIONS.length - 1 ? "結果を見る →" : "次の問題へ →"}
          </button>
        </div>
      `;

      const optionBtns = $$(".quiz-option", container);
      const feedbackSlot = $("#quiz-feedback-slot", container);
      const nextBtn = $("#quiz-next-btn", container);

      optionBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          if (answered) return;
          answered = true;
          const chosen = parseInt(btn.getAttribute("data-opt-idx"), 10);
          const isRight = chosen === q.answer;
          if (isRight) score += 1;

          optionBtns.forEach((b, idx) => {
            b.disabled = true;
            if (idx === q.answer) b.classList.add("is-correct");
            else if (idx === chosen && !isRight) b.classList.add("is-wrong");
          });

          feedbackSlot.innerHTML = `
            <div class="quiz-feedback">
              <div class="quiz-feedback-head ${isRight ? "is-correct" : "is-wrong"}">
                ${isRight ? "正解！お見事です。" : `惜しい！正解は「${letters[q.answer]}」です。`}
              </div>
              <p style="margin:0;">${escapeHtml(q.explanation)}</p>
            </div>
          `;
          nextBtn.disabled = false;
        });
      });

      nextBtn.addEventListener("click", () => {
        currentIdx += 1;
        renderQuestion();
      });
    }

    function renderSummary() {
      const pct = Math.round((score / QUESTIONS.length) * 100);
      let rank = "量子見習い（まずは各章のシミュレーターを動かしてみましょう！）";
      if (score === QUESTIONS.length) {
        rank = "ソルベー会議級マスター（全問正解！量子力学の本質を完璧に掴んでいます）";
      } else if (score >= 8) {
        rank = "量子力学エキスパート（非常に深い理解です！）";
      } else if (score >= 5) {
        rank = "量子探求者（基本原理をしっかり押さえています）";
      }

      container.innerHTML = `
        <div class="quiz-top">
          <span class="quiz-progress-text">QUIZ COMPLETED</span>
          <span class="quiz-score-pill">最終スコア：${score} / ${QUESTIONS.length}（${pct}%）</span>
        </div>
        <h3 class="quiz-question" style="margin-bottom:10px;">${escapeHtml(rank)}</h3>
        <p style="margin-bottom:22px;">
          気になったテーマは上の実験シミュレーターでスライダーを動かして再確認してみてください。数式と視覚直感がつながると、量子力学は驚くほどクリアに見えてきます。
        </p>
        <div class="control-btn-row">
          <button type="button" class="btn btn-primary" id="quiz-restart-btn">もう一度挑戦する</button>
          <a class="btn btn-secondary" href="#chapter-dawn">第1章から復習する</a>
        </div>
      `;

      const restartBtn = $("#quiz-restart-btn", container);
      if (restartBtn) {
        restartBtn.addEventListener("click", () => {
          currentIdx = 0;
          score = 0;
          renderQuestion();
        });
      }
    }

    renderQuestion();
  }

  /* ------------------------------------------------------------------------
     5. Chapter 7: Glossary Filter & Search
     ------------------------------------------------------------------------ */
  function initGlossary() {
    const grid = $("#glossary-grid");
    const input = $("#glossary-filter-input");
    const countLabel = $("#glossary-count-label");
    const catBtns = $$("[data-glossary-cat]");
    if (!grid || !DATA.GLOSSARY) return;

    let activeCat = "all";

    function render() {
      const q = (input ? input.value : "").trim().toLowerCase();
      const filtered = DATA.GLOSSARY.filter((item) => {
        const matchCat = activeCat === "all" || item.cat === activeCat;
        if (!matchCat) return false;
        if (!q) return true;
        return (
          item.term.toLowerCase().includes(q) ||
          item.en.toLowerCase().includes(q) ||
          item.def.toLowerCase().includes(q) ||
          item.cat.toLowerCase().includes(q)
        );
      });

      if (countLabel) {
        countLabel.textContent = `${filtered.length}語を表示中（全${DATA.GLOSSARY.length}語）`;
      }

      if (!filtered.length) {
        grid.innerHTML = `<p style="grid-column:1/-1;color:var(--text-muted);padding:16px 0;">該当する用語が見つかりませんでした。別のキーワードでお試しください。</p>`;
        return;
      }

      grid.innerHTML = filtered
        .map(
          (item) => `
          <article class="glossary-item">
            <div class="glossary-item-head">
              <h4 class="glossary-term">${escapeHtml(item.term)}</h4>
              <span class="glossary-cat">${escapeHtml(item.cat)}</span>
            </div>
            <div class="glossary-en">${escapeHtml(item.en)}</div>
            <p class="glossary-def">${escapeHtml(item.def)}</p>
          </article>`
        )
        .join("");
    }

    catBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        activeCat = btn.getAttribute("data-glossary-cat");
        catBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
        render();
      });
    });

    if (input) {
      input.addEventListener("input", render);
    }
    render();
  }

  /* ------------------------------------------------------------------------
     6. Global Search Modal ('/' shortcut)
     ------------------------------------------------------------------------ */
  function initGlobalSearch() {
    const backdrop = $("#search-modal-backdrop");
    const openBtn = $("#open-search-btn");
    const closeBtn = $("#close-search-btn");
    const input = $("#global-search-input");
    const resultsEl = $("#global-search-results");
    if (!backdrop || !input || !resultsEl) return;

    const index = [
      ...DATA.SEARCH_SECTIONS,
      ...DATA.GLOSSARY.map((g) => ({
        title: `${g.term} (${g.en})`,
        type: `用語 · ${g.cat}`,
        href: "#glossary-anchor",
        desc: g.def,
        glossaryTerm: g.term
      }))
    ];

    function openModal() {
      backdrop.hidden = false;
      input.value = "";
      renderResults("");
      window.setTimeout(() => input.focus(), 20);
    }

    function closeModal() {
      backdrop.hidden = true;
    }

    function renderResults(rawQuery) {
      const q = rawQuery.trim().toLowerCase();
      const hits = q
        ? index.filter(
            (it) =>
              it.title.toLowerCase().includes(q) ||
              it.desc.toLowerCase().includes(q) ||
              it.type.toLowerCase().includes(q)
          )
        : DATA.SEARCH_SECTIONS;

      const shown = hits.slice(0, 14);
      if (!shown.length) {
        resultsEl.innerHTML = `<p style="padding:14px;color:var(--text-muted);font-size:0.88rem;">「${escapeHtml(rawQuery)}」に一致する項目は見つかりませんでした。</p>`;
        return;
      }

      resultsEl.innerHTML = shown
        .map(
          (it) => `
          <a class="search-result-item" href="${escapeHtml(it.href)}" ${it.glossaryTerm ? `data-jump-term="${escapeHtml(it.glossaryTerm)}"` : ""}>
            <div class="search-result-top">
              <span class="search-result-title">${escapeHtml(it.title)}</span>
              <span class="search-result-type">${escapeHtml(it.type)}</span>
            </div>
            <div class="search-result-desc">${escapeHtml(it.desc)}</div>
          </a>`
        )
        .join("");

      $$(".search-result-item", resultsEl).forEach((link) => {
        link.addEventListener("click", () => {
          const term = link.getAttribute("data-jump-term");
          if (term) {
            const gInput = $("#glossary-filter-input");
            if (gInput) {
              gInput.value = term;
              gInput.dispatchEvent(new Event("input"));
            }
          }
          closeModal();
        });
      });
    }

    if (openBtn) openBtn.addEventListener("click", openModal);
    if (closeBtn) closeBtn.addEventListener("click", closeModal);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeModal();
    });
    input.addEventListener("input", () => renderResults(input.value));

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !backdrop.hidden) {
        closeModal();
        return;
      }
      if (
        e.key === "/" &&
        backdrop.hidden &&
        document.activeElement &&
        !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)
      ) {
        e.preventDefault();
        openModal();
      }
    });
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  document.addEventListener("DOMContentLoaded", () => {
    initTheme();
    initNavigation();
    renderContentSections();
    initQuiz();
    initGlossary();
    initGlobalSearch();

    if (SIMS && typeof SIMS.initAll === "function") {
      SIMS.initAll();
    }
    if (typeof window.initQuantumVisitorCounter === "function") {
      window.initQuantumVisitorCounter();
    }

    let resizeTimer = 0;
    window.addEventListener("resize", () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        if (SIMS && typeof SIMS.redrawAll === "function") {
          SIMS.redrawAll();
        }
      }, 120);
    });
  });
})();
