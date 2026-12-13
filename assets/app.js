/* ==========================================================================
   Generic Multi-Page Technical Handbook Runtime (Zero External CDN)
   Supports: Theme toggle, Drawer, ScrollSpy, Progress Bar, Syntax Highlight,
             Copy Button, Cross-Page Cmd+K Search, Category Pitfall Filter
   ========================================================================== */
(function () {
  "use strict";

  const root = document.documentElement;
  const basePath = document.body.getAttribute("data-base") || ".";
  const storageKey = "tech-handbook-theme";

  // 1. Theme Toggle
  const themeBtn = document.getElementById("theme-toggle");
  const savedTheme = localStorage.getItem(storageKey);
  const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const initialTheme = savedTheme || (prefersDark ? "dark" : "light");

  function applyTheme(theme) {
    root.setAttribute("data-theme", theme);
    localStorage.setItem(storageKey, theme);
    if (themeBtn) themeBtn.innerHTML = theme === "dark" ? "☀️ 明亮" : "🌙 暗黑";
  }
  applyTheme(initialTheme);
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      applyTheme(root.getAttribute("data-theme") === "dark" ? "light" : "dark");
    });
  }

  // 2. Mobile Sidebar Drawer
  const menuBtn = document.getElementById("menu-btn");
  const sidebar = document.getElementById("sidebar");
  const overlay = document.getElementById("sidebar-overlay");

  function closeSidebar() {
    if (sidebar) sidebar.classList.remove("open");
    if (overlay) overlay.classList.remove("open");
  }
  if (menuBtn && sidebar) {
    menuBtn.addEventListener("click", function () {
      sidebar.classList.toggle("open");
      if (overlay) overlay.classList.toggle("open");
    });
  }
  if (overlay) overlay.addEventListener("click", closeSidebar);
  document.querySelectorAll(".sidebar a").forEach(function (a) {
    a.addEventListener("click", function () {
      if (window.innerWidth <= 1080) closeSidebar();
    });
  });

  // 3. Reading Progress, Back-to-Top & ScrollSpy
  const progressBar = document.getElementById("reading-progress");
  const backToTop = document.getElementById("back-to-top");
  const tocLinks = Array.from(document.querySelectorAll(".toc-list a[href^='#']"));
  const headings = tocLinks
    .map(function (link) {
      const id = link.getAttribute("href").slice(1);
      const el = document.getElementById(id);
      return el ? { id: id, el: el, link: link } : null;
    })
    .filter(Boolean);

  function onScroll() {
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    if (progressBar && docHeight > 0) {
      progressBar.style.width = Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) + "%";
    }
    if (backToTop) backToTop.classList.toggle("show", scrollTop > 420);

    if (headings.length) {
      const offset = 115;
      let current = headings[0];
      for (let i = 0; i < headings.length; i++) {
        if (headings[i].el.getBoundingClientRect().top <= offset) current = headings[i];
        else break;
      }
      if (current) {
        tocLinks.forEach(function (l) { l.classList.remove("active"); });
        current.link.classList.add("active");
      }
    }
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  if (backToTop) {
    backToTop.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  // 4. Single-Pass Syntax Highlighter
  function escapeHtml(str) {
    return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  const KW_GENERAL = new Set([
    "package", "import", "class", "interface", "object", "fun", "val", "var",
    "override", "private", "public", "protected", "internal", "final", "static",
    "synchronized", "volatile", "return", "if", "else", "when", "switch", "case",
    "default", "for", "while", "do", "try", "catch", "finally", "throw", "new",
    "this", "super", "null", "true", "false", "void", "boolean", "int", "long",
    "float", "double", "byte", "char", "extends", "implements", "abstract",
    "companion", "data", "sealed", "lateinit", "suspend", "inline", "reified",
    "is", "as", "in", "by", "init", "constructor", "enum", "break", "continue",
    "throws", "instanceof", "const", "open", "def", "function", "let", "async", "await"
  ]);
  const KW_GROOVY = new Set([
    "plugins", "android", "dependencies", "implementation", "kapt", "annotationProcessor",
    "api", "compileOnly", "defaultConfig", "buildTypes", "apply", "plugin", "id", "def", "ext",
    "transitive", "exclude", "group", "module"
  ]);

  function highlightCode(rawText, lang) {
    const text = String(rawText).replace(/\r\n/g, "\n");
    if (lang === "text") return escapeHtml(text);
    if (lang === "xml") {
      return escapeHtml(text)
        .replace(/(&lt;!--[\s\S]*?--&gt;)/g, '<span class="tok-com">$1</span>')
        .replace(/(&lt;\/?[\w:.-]+)/g, '<span class="tok-kw">$1</span>')
        .replace(/(".*?")/g, '<span class="tok-str">$1</span>');
    }
    if (lang === "shell") {
      return text.split("\n").map(function (line) {
        if (/^\s*#/.test(line)) return '<span class="tok-com">' + escapeHtml(line) + "</span>";
        return escapeHtml(line)
          .replace(/^(\$\s*)?([\w./-]+)/, '$1<span class="tok-fn">$2</span>')
          .replace(/(".*?"|'.*?')/g, '<span class="tok-str">$1</span>')
          .replace(/(\s--?[\w-]+)/g, '<span class="tok-kw">$1</span>');
      }).join("\n");
    }

    const kwSet = lang === "groovy" ? KW_GROOVY : KW_GENERAL;
    const tokenRegex = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|@[A-Za-z_]\w*|\b0x[0-9a-fA-F]+\b|\b\d+(?:\.\d+)?[fFLl]?\b|\b[A-Za-z_]\w*\b/g;
    let out = "";
    let lastIndex = 0;
    let match;

    while ((match = tokenRegex.exec(text)) !== null) {
      if (match.index > lastIndex) out += escapeHtml(text.slice(lastIndex, match.index));
      const tok = match[0];
      const escaped = escapeHtml(tok);

      if (tok.startsWith("//") || tok.startsWith("/*")) {
        out += '<span class="tok-com">' + escaped + "</span>";
      } else if (tok.startsWith('"') || tok.startsWith("'")) {
        out += '<span class="tok-str">' + escaped + "</span>";
      } else if (tok.startsWith("@")) {
        out += '<span class="tok-ann">' + escaped + "</span>";
      } else if (/^\d/.test(tok)) {
        out += '<span class="tok-num">' + escaped + "</span>";
      } else if (kwSet.has(tok)) {
        out += '<span class="tok-kw">' + escaped + "</span>";
      } else if (/^[A-Z][A-Za-z0-9_]*$/.test(tok)) {
        out += '<span class="tok-type">' + escaped + "</span>";
      } else {
        out += escaped;
      }
      lastIndex = tokenRegex.lastIndex;
    }
    if (lastIndex < text.length) out += escapeHtml(text.slice(lastIndex));
    return out;
  }

  document.querySelectorAll("pre code[data-lang]").forEach(function (codeEl) {
    const lang = codeEl.getAttribute("data-lang");
    const raw = codeEl.textContent;
    codeEl.setAttribute("data-raw", raw);
    codeEl.innerHTML = highlightCode(raw, lang);
  });

  // Expose helper for per-project extra.js widgets
  window.HandbookUI = { highlightCode: highlightCode, escapeHtml: escapeHtml };

  // 5. Copy Code Button
  document.querySelectorAll(".copy-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const block = btn.closest(".code-block");
      const codeEl = block ? block.querySelector("pre code") : null;
      if (!codeEl) return;
      const text = codeEl.getAttribute("data-raw") || codeEl.textContent;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          btn.textContent = "已复制 ✓";
          setTimeout(function () { btn.textContent = "复制"; }, 1600);
        });
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        btn.textContent = "已复制 ✓";
        setTimeout(function () { btn.textContent = "复制"; }, 1600);
      }
    });
  });

  // 6. Cross-Page Full-Text Search
  const searchModal = document.getElementById("search-modal");
  const searchTrigger = document.getElementById("search-trigger");
  const searchInput = document.getElementById("search-input");
  const searchResults = document.getElementById("search-results");
  const searchClose = document.getElementById("search-close");

  function openSearch() {
    if (!searchModal) return;
    searchModal.classList.add("open");
    searchInput.value = "";
    renderSearch("");
    setTimeout(function () { searchInput.focus(); }, 30);
  }
  function closeSearch() {
    if (searchModal) searchModal.classList.remove("open");
  }

  function renderSearch(query) {
    const q = query.trim().toLowerCase();
    const idxData = window.HANDBOOK_SEARCH_INDEX || [];
    const hint = (searchInput && searchInput.getAttribute("data-hint")) || "输入关键词跨全部模块实时搜索...";
    if (!q) {
      searchResults.innerHTML =
        '<div style="padding:16px;color:var(--text-muted);font-size:0.86rem;">' + escapeHtml(hint) + "</div>";
      return;
    }
    const matches = idxData.filter(function (item) {
      return item.title.toLowerCase().includes(q) ||
             item.text.toLowerCase().includes(q) ||
             item.module.toLowerCase().includes(q);
    }).slice(0, 24);

    if (!matches.length) {
      searchResults.innerHTML =
        '<div style="padding:16px;color:var(--text-muted);font-size:0.86rem;">未找到包含 “' + escapeHtml(query) + '” 的知识点。</div>';
      return;
    }

    const safeQ = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const hlRe = new RegExp("(" + safeQ + ")", "ig");

    searchResults.innerHTML = matches.map(function (m) {
      const pos = m.text.toLowerCase().indexOf(q);
      const start = Math.max(0, pos - 38);
      const snippet = (start > 0 ? "..." : "") + m.text.slice(start, start + 135) + "...";
      const targetHref = basePath + "/" + m.url;
      return (
        '<a class="search-item" href="' + targetHref + '">' +
        '<div class="search-item-head">' +
          '<span class="search-item-title">' + escapeHtml(m.title).replace(hlRe, "<mark>$1</mark>") + "</span>" +
          '<span class="search-item-mod">' + escapeHtml(m.module) + "</span>" +
        "</div>" +
        '<div class="search-item-snippet">' + escapeHtml(snippet).replace(hlRe, "<mark>$1</mark>") + "</div>" +
        "</a>"
      );
    }).join("");

    searchResults.querySelectorAll(".search-item").forEach(function (a) {
      a.addEventListener("click", closeSearch);
    });
  }

  if (searchTrigger) searchTrigger.addEventListener("click", openSearch);
  if (searchClose) searchClose.addEventListener("click", closeSearch);
  if (searchInput) searchInput.addEventListener("input", function (e) { renderSearch(e.target.value); });
  if (searchModal) {
    searchModal.addEventListener("click", function (e) {
      if (e.target === searchModal) closeSearch();
    });
  }
  document.addEventListener("keydown", function (e) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      openSearch();
    } else if (e.key === "Escape") {
      closeSearch();
    }
  });

  // 7. Generic Pitfall / Card Category Filter
  function initPitfallFilter() {
    const filterBtns = document.querySelectorAll("[data-pitfall-filter]");
    const cards = document.querySelectorAll(".pitfall-card");
    const countEl = document.getElementById("pitfall-count");
    if (!filterBtns.length || !cards.length) return;

    function applyFilter(cat) {
      filterBtns.forEach(function (b) {
        b.classList.toggle("active", b.getAttribute("data-pitfall-filter") === cat);
      });
      let visible = 0;
      cards.forEach(function (card) {
        const cats = (card.getAttribute("data-cats") || "").split(",");
        const show = cat === "all" || cats.includes(cat);
        card.classList.toggle("hidden", !show);
        if (show) visible++;
      });
      if (countEl) countEl.textContent = "当前筛选显示 " + visible + " / " + cards.length + " 条线上高频踩坑项";
    }
    filterBtns.forEach(function (b) {
      b.addEventListener("click", function () { applyFilter(b.getAttribute("data-pitfall-filter")); });
    });
    applyFilter("all");
  }
  initPitfallFilter();
})();
