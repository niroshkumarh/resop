(function () {
  "use strict";

  const main = document.getElementById("main");
  const sideNav = document.getElementById("sideNav");
  const navToggle = document.getElementById("navToggle");
  const tocList = document.getElementById("tocList");
  const searchInput = document.getElementById("searchInput");
  const searchStatus = document.getElementById("searchStatus");
  const quickQuestions = document.getElementById("quickQuestions");
  const printBtn = document.getElementById("printBtn");
  const expandAllBtn = document.getElementById("expandAll");
  const collapseAllBtn = document.getElementById("collapseAll");

  // Smart search: keyword synonyms and related terms
  const searchSynonyms = {
    "funding": ["budget", "money", "fund", "finance", "reimbursement", "capex", "p1", "p2", "p3"],
    "gate": ["stage", "review", "approval", "checkpoint", "gate0", "gate1", "gate2", "gate3"],
    "circle": ["domain", "research circle", "team", "group"],
    "member": ["student", "fellow", "lead", "mentor", "participant"],
    "project": ["research", "experimental", "industrial", "type r", "type e", "type i"],
    "review": ["gate", "board", "approval", "evaluation", "assessment"],
    "output": ["paper", "prototype", "dossier", "tech note", "deliverable"],
    "mentor": ["faculty", "advisor", "supervisor"],
    "lead": ["leader", "head", "administrative fellow", "circle lead"],
    "budget": ["funding", "money", "p1", "p2", "p3", "capex"],
    "reimbursement": ["refund", "claim", "reimburse", "expense"],
    "closure": ["close", "complete", "finish", "end", "gate3"],
    "registration": ["register", "gate0", "proposal"],
    "validation": ["validate", "test", "gate2", "prototype"],
    "quality": ["feasibility", "gate1", "review"],
    "cadence": ["schedule", "timeline", "weekly", "monthly", "quarterly"],
    "kpi": ["metric", "dashboard", "measure", "indicator"],
    "documentation": ["doc", "record", "repository", "archive"],
    "compliance": ["integrity", "plagiarism", "audit", "policy"]
  };

  function expandSearchTerms(query) {
    const terms = query.toLowerCase().split(/\s+/);
    const expanded = new Set(terms);
    terms.forEach(function (term) {
      if (searchSynonyms[term]) {
        searchSynonyms[term].forEach(function (syn) {
          expanded.add(syn);
        });
      }
      // Also check if any synonym key contains this term
      Object.keys(searchSynonyms).forEach(function (key) {
        if (key.includes(term) || term.includes(key)) {
          searchSynonyms[key].forEach(function (syn) {
            expanded.add(syn);
          });
        }
      });
    });
    return Array.from(expanded).join("|");
  }

  // Build table of contents from sections with id and h2.sectionToggle
  function buildToc() {
    const sections = main.querySelectorAll("section.card[id] .sectionToggle, section.card[id] .h2");
    const links = [];
    sections.forEach(function (el) {
      const section = el.closest("section");
      const id = section ? section.id : null;
      const text = el.textContent.trim();
      if (id && text) {
        links.push("<a class=\"navLink\" href=\"#" + escapeAttr(id) + "\">" + escapeHtml(text) + "</a>");
      }
    });
    if (tocList) tocList.innerHTML = links.join("");
  }

  function escapeAttr(s) {
    return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function escapeHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  // Collapsible: toggle section on h2 click
  function initCollapsible() {
    main.querySelectorAll(".collapsible").forEach(function (card) {
      const trigger = card.querySelector(".sectionToggle");
      if (trigger) {
        trigger.addEventListener("click", function () {
          card.classList.toggle("collapsed");
        });
      }
    });
  }

  // Expand all / Collapse all
  function expandAll() {
    main.querySelectorAll(".collapsible.collapsed").forEach(function (el) {
      el.classList.remove("collapsed");
    });
  }
  function collapseAll() {
    main.querySelectorAll(".collapsible").forEach(function (el) {
      el.classList.add("collapsed");
    });
  }

  if (expandAllBtn) expandAllBtn.addEventListener("click", expandAll);
  if (collapseAllBtn) collapseAllBtn.addEventListener("click", collapseAll);

  // Mobile nav toggle
  function toggleNav() {
    if (sideNav) {
      sideNav.classList.toggle("open");
      const expanded = sideNav.classList.contains("open");
      if (navToggle) {
        navToggle.setAttribute("aria-expanded", expanded);
        navToggle.setAttribute("aria-label", expanded ? "Close menu" : "Open menu");
      }
    }
  }
  if (navToggle && sideNav) {
    navToggle.addEventListener("click", toggleNav);
  }

  // Close nav when a TOC link is clicked (mobile)
  main.addEventListener("click", function (e) {
    if (sideNav && sideNav.classList.contains("open") && e.target.closest("a.navLink")) {
      sideNav.classList.remove("open");
      if (navToggle) navToggle.setAttribute("aria-expanded", "false");
    }
  });

  // Active nav link on scroll
  function setActiveSection() {
    const sections = main.querySelectorAll("section.card[id]");
    const scrollY = window.scrollY || window.pageYOffset;
    let current = null;
    sections.forEach(function (sec) {
      const top = sec.getBoundingClientRect().top + scrollY;
      const height = sec.offsetHeight;
      if (scrollY >= top - 120 && scrollY < top + height - 80) {
        current = sec.id;
      }
    });
    if (tocList) {
      tocList.querySelectorAll("a.navLink").forEach(function (a) {
        const href = a.getAttribute("href") || "";
        const id = href.replace("#", "");
        a.classList.toggle("active", id === current);
      });
    }
  }
  window.addEventListener("scroll", setActiveSection, { passive: true });
  setActiveSection();

  // Search: smart highlight with auto-expand
  function clearHighlights() {
    main.querySelectorAll("mark.searchHighlight").forEach(function (m) {
      const parent = m.parentNode;
      if (parent && parent.tagName === "SPAN" && parent.children.length === 1 && parent.children[0] === m) {
        // If span only contains the mark, replace span with text
        parent.parentNode.replaceChild(document.createTextNode(m.textContent), parent);
      } else {
        // Otherwise just unwrap the mark
        parent.replaceChild(document.createTextNode(m.textContent), m);
      }
      if (parent) parent.normalize();
    });
  }

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function highlightText(node, pattern) {
    if (!node || !pattern || pattern.length < 2) return false;
    // Escape each term in the pattern (which is pipe-separated)
    const terms = pattern.split("|").map(function (t) {
      return escapeRegex(t.trim());
    }).filter(function (t) {
      return t.length > 0;
    });
    if (terms.length === 0) return false;
    const regexPattern = "(" + terms.join("|") + ")";
    let found = false;
    
    function walk(n) {
      if (n.nodeType === Node.TEXT_NODE) {
        const text = n.textContent;
        if (!text || text.trim().length === 0) return;
        // Create a fresh regex for each text node
        const regex = new RegExp(regexPattern, "gi");
        const matches = [];
        let match;
        // Collect all matches first
        while ((match = regex.exec(text)) !== null) {
          matches.push({ index: match.index, text: match[0] });
        }
        if (matches.length > 0) {
          found = true;
          const fragment = document.createDocumentFragment();
          let lastIndex = 0;
          matches.forEach(function (m) {
            // Add text before match
            if (m.index > lastIndex) {
              fragment.appendChild(document.createTextNode(text.substring(lastIndex, m.index)));
            }
            // Add highlighted match
            const mark = document.createElement("mark");
            mark.className = "searchHighlight";
            mark.textContent = m.text;
            fragment.appendChild(mark);
            lastIndex = m.index + m.text.length;
          });
          // Add remaining text
          if (lastIndex < text.length) {
            fragment.appendChild(document.createTextNode(text.substring(lastIndex)));
          }
          if (fragment.childNodes.length > 0 && n.parentNode) {
            n.parentNode.replaceChild(fragment, n);
          }
        }
        return;
      }
      if (n.nodeType === Node.ELEMENT_NODE) {
        // Skip script, style, mark tags, and section toggles
        if (n.tagName === "SCRIPT" || n.tagName === "STYLE" || n.tagName === "MARK" || n.classList.contains("sectionToggle")) return;
        // Clone children array to avoid mutation during iteration
        const children = Array.from(n.childNodes);
        children.forEach(function (child) {
          walk(child);
        });
      }
    }
    walk(node);
    return found;
  }

  if (searchInput) {
    var searchDebounce;
    searchInput.addEventListener("input", function () {
      clearTimeout(searchDebounce);
      clearHighlights();
      var q = searchInput.value.trim();
      if (q.length >= 2) {
        searchDebounce = setTimeout(function () {
          const expandedPattern = expandSearchTerms(q);
          const sectionsWithMatches = [];
          // Search all sections, including collapsed ones
          main.querySelectorAll("section.card").forEach(function (section) {
            // Try multiple selectors to find content
            const body = section.querySelector(".sectionBody") || 
                        section.querySelector(".heroCard") || 
                        section.querySelector(".tableWrap") ||
                        section;
            if (body) {
              const found = highlightText(body, expandedPattern);
              if (found && section.classList.contains("collapsible") && section.classList.contains("collapsed")) {
                sectionsWithMatches.push(section);
              }
            }
          });
          // Auto-expand sections with matches
          sectionsWithMatches.forEach(function (sec) {
            sec.classList.remove("collapsed");
            // Smooth scroll to first match after expansion
            setTimeout(function () {
              const firstMatch = sec.querySelector("mark.searchHighlight");
              if (firstMatch) {
                firstMatch.scrollIntoView({ behavior: "smooth", block: "center" });
              }
            }, 300);
          });
          // Update status text
          const totalMatches = main.querySelectorAll("mark.searchHighlight").length;
          if (searchStatus) {
            if (totalMatches === 0) {
              searchStatus.textContent = "No matches found for \"" + q + "\".";
            } else {
              searchStatus.textContent = "Found " + totalMatches + " match" + (totalMatches > 1 ? "es" : "") + " for \"" + q + "\".";
            }
          }
        }, 200);
      } else {
        // Clear highlights if search is too short
        clearHighlights();
        if (searchStatus) {
          searchStatus.textContent = "";
        }
      }
    });
  } else {
    console.error("Search input not found!");
  }

  // Interactive tables: sortable columns
  function initTableSorting() {
    main.querySelectorAll(".dataTable").forEach(function (table) {
      const thead = table.querySelector("thead");
      const tbody = table.querySelector("tbody");
      if (!tbody) return;
      // Skip key-value tables (th in tbody rows, not header row)
      const isKeyValueTable = !thead && tbody.querySelectorAll("tr th").length > 0 && tbody.querySelectorAll("tr").length <= 10;
      if (isKeyValueTable) return;
      // Get headers from thead or first row
      const headerRow = thead ? thead.querySelector("tr") : tbody.querySelector("tr:first-child");
      if (!headerRow) return;
      const headers = Array.from(headerRow.querySelectorAll("th"));
      if (headers.length === 0) return; // No headers to sort
      headers.forEach(function (th, idx) {
        const isNumeric = function (text) {
          return /^[\d₹,.\-]+$/.test(text.trim());
        };
        const getCellValue = function (row, colIdx) {
          const cells = Array.from(row.querySelectorAll("td, th"));
          return cells[colIdx] ? cells[colIdx].textContent.trim() : "";
        };
        th.classList.add("sortable");
        th.style.cursor = "pointer";
        th.addEventListener("click", function () {
          const rows = Array.from(tbody.querySelectorAll("tr"));
          // Skip header row if it's in tbody
          if (!thead && rows.length > 0 && rows[0] === headerRow) {
            rows.shift();
          }
          if (rows.length === 0) return;
          const currentSort = th.classList.contains("sort-asc") ? "asc" : th.classList.contains("sort-desc") ? "desc" : null;
          // Clear other sorts
          headers.forEach(function (h) {
            h.classList.remove("sort-asc", "sort-desc");
          });
          // Toggle sort
          if (currentSort === "asc") {
            th.classList.remove("sort-asc");
            th.classList.add("sort-desc");
            rows.reverse();
          } else {
            th.classList.remove("sort-desc");
            th.classList.add("sort-asc");
            rows.sort(function (a, b) {
              const aVal = getCellValue(a, idx);
              const bVal = getCellValue(b, idx);
              if (isNumeric(aVal) && isNumeric(bVal)) {
                const aNum = parseFloat(aVal.replace(/[₹,]/g, ""));
                const bNum = parseFloat(bVal.replace(/[₹,]/g, ""));
                return aNum - bNum;
              }
              return aVal.localeCompare(bVal);
            });
          }
          // Re-append sorted rows (preserve header row if in tbody)
          if (!thead && headerRow.parentNode === tbody) {
            tbody.insertBefore(headerRow, tbody.firstChild);
          }
          rows.forEach(function (row) {
            tbody.appendChild(row);
          });
        });
      });
    });
  }

  // Print
  if (printBtn) {
    printBtn.addEventListener("click", function () {
      window.print();
    });
  }

  // Quick Questions
  const questions = [
    { q: "How's the org structure?", search: "governance structure rig lead", section: "governance" },
    { q: "What are the research focus areas?", search: "research circles domains", section: "circles" },
    { q: "What's the funding model?", search: "funding p1 p2 p3 budget", section: "funding" },
    { q: "What's in it for students?", search: "member tiers privileges fellow", section: "membership" },
    { q: "What's the approval flow?", search: "gate workflow stage approval", section: "workflow" },
    { q: "How to join Ré?", search: "intake membership entry", section: "membership" },
    { q: "What outputs are required?", search: "outputs paper prototype closure", section: "project-types" },
    { q: "What are the KPIs tracked?", search: "kpi dashboard metrics", section: "kpi" }
  ];

  function buildQuickQuestions() {
    if (!quickQuestions) return;
    const html = questions.map(function (item) {
      return '<button class="questionBtn" data-search="' + escapeAttr(item.search) + '" data-section="' + escapeAttr(item.section) + '">' + escapeHtml(item.q) + '</button>';
    }).join("");
    quickQuestions.innerHTML = html;

    // Add click handlers
    quickQuestions.querySelectorAll(".questionBtn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const search = btn.getAttribute("data-search");
        const section = btn.getAttribute("data-section");
        
        // Set search input and trigger search
        if (searchInput && search) {
          searchInput.value = search;
          searchInput.dispatchEvent(new Event("input", { bubbles: true }));
        }
        
        // Scroll to section after a brief delay
        setTimeout(function () {
          const targetSection = document.getElementById(section);
          if (targetSection) {
            targetSection.scrollIntoView({ behavior: "smooth", block: "start" });
            // Expand if collapsed
            if (targetSection.classList.contains("collapsed")) {
              targetSection.classList.remove("collapsed");
            }
          }
        }, 400);
        
        // Close mobile nav
        if (sideNav && sideNav.classList.contains("open")) {
          sideNav.classList.remove("open");
          if (navToggle) navToggle.setAttribute("aria-expanded", "false");
        }
      });
    });
  }

  buildToc();
  buildQuickQuestions();
  initCollapsible();
  initTableSorting();
})();
