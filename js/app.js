// ระบบการทำงานหน้าเว็บ CHELSEA — Phantom Glass Edition
// รองรับแคช localStorage, URL Hash, Hero อัตโนมัติ (Countdown/LIVE/พักครึ่ง), แผนการยืนตาม position.abbreviation, ตารางคะแนนทุกรายการ และขุมกำลังเชลซี

(function () {
  "use strict";

  const LIVE_DATA_URL = "";
  const LIVE_CACHE_KEY = "chelsea_hub_live_cache_v1";
  const SQUAD_STATS_CACHE_KEY = "chelsea_squad_stats_v1";
  const LIVE_CACHE_MAX_AGE_MS = 48 * 60 * 60 * 1000;
  let hasLiveHeroData = false;
  let isSyncingSquadStats = false;

  let state = {
    data: CHELSEA_DATA,
    currentPage: "home",
    activePosition: "ALL",
    activeStandingTab: "pl",
    activeMatchesTab: "recent",
    selectedMatchId: null,
    recentMatches: [],
    allUpcomingFixtures: [],
    searchQuery: ""
  };

  const SOCIAL_ICONS = {
    youtube: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z"/></svg>`,
    instagram: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>`,
    tiktok: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.87a8.16 8.16 0 0 0 4.76 1.52v-3.4a4.85 4.85 0 0 1-1-.3z"/></svg>`,
    x: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>`,
    facebook: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z"/></svg>`,
    web: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`
  };

  // =========================================================
  // Page Navigation (จดจำหน้าเดิมตอนรีเฟรชด้วย URL Hash)
  // =========================================================
  function updateUrlHash(hashValue) {
    try {
      const targetHash = hashValue ? `#${hashValue}` : "#home";
      if (window.location.hash !== targetHash) {
        history.replaceState(null, "", targetHash);
      }
    } catch {
      // ignore if restricted
    }
  }

  function switchPage(pageName, scrollTargetId, skipHashUpdate) {
    state.currentPage = pageName;
    const homeEl = document.getElementById("page-home");
    const squadEl = document.getElementById("page-squad");
    const standingsEl = document.getElementById("page-standings");
    const matchesEl = document.getElementById("page-matches");

    homeEl.classList.toggle("hidden", pageName !== "home");
    squadEl.classList.toggle("hidden", pageName !== "squad");
    standingsEl.classList.toggle("hidden", pageName !== "standings");
    matchesEl.classList.toggle("hidden", pageName !== "matches");

    document.querySelectorAll(".nav-links .nav-link").forEach((btn) => {
      const isMatch =
        btn.dataset.pageTrigger === pageName &&
        ((!scrollTargetId && !btn.dataset.scrollTarget) || btn.dataset.scrollTarget === scrollTargetId);
      btn.classList.toggle("active", isMatch);
    });

    document.querySelectorAll(".mobile-bottom-nav .mobile-nav-item").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.pageTrigger === pageName);
    });

    if (!skipHashUpdate) {
      updateUrlHash(scrollTargetId ? `${pageName}:${scrollTargetId}` : pageName);
    }

    if (scrollTargetId && pageName === "home") {
      const target = document.getElementById(scrollTargetId);
      if (target) {
        target.scrollIntoView({ behavior: "smooth" });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function restoreViewFromHash() {
    const raw = (window.location.hash || "").replace(/^#/, "").trim();
    if (!raw) return;

    if (raw === "lineup" || raw.startsWith("lineup:")) {
      const idx = Number(raw.split(":")[1] || 0);
      activeLineupTeamIdx = Number.isNaN(idx) ? 0 : idx;
      switchPage("home", "", true);
      openLineupModal(true);
      return;
    }

    const [page, scrollTarget] = raw.split(":");
    const validPages = ["home", "matches", "standings", "squad"];
    if (validPages.includes(page)) {
      switchPage(page, scrollTarget || "", true);
    }
  }

  function setupNavigation() {
    document.querySelectorAll("[data-page-trigger]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        closeLineupModal(true);
        switchPage(el.dataset.pageTrigger, el.dataset.scrollTarget || "");
      });
    });

    window.addEventListener("hashchange", restoreViewFromHash);
  }

  // =========================================================
  // 1. Render Phantom Glass Hero Banner
  // =========================================================
  function setHeroLoading(isLoading) {
    const banner = document.getElementById("phantom-banner");
    const loadingEl = document.getElementById("view-hero-loading");
    if (banner) banner.classList.toggle("is-loading", isLoading);
    if (loadingEl) loadingEl.classList.toggle("hidden", !isLoading);

    if (isLoading) {
      document.getElementById("view-live-match").classList.add("hidden");
      document.getElementById("view-countdown").classList.add("hidden");
      document.getElementById("events-bar").classList.add("hidden");
    }
  }

  function renderHero() {
    if (!hasLiveHeroData) {
      setHeroLoading(true);
      return;
    }

    setHeroLoading(false);
    const m = state.data.liveMatch;
    const isUpcoming = m.status === "UPCOMING";
    document.getElementById("match-competition").textContent = (
      isUpcoming ? m.nextCompetition || m.competition : m.competition
    ).toUpperCase();
    document.getElementById("home-team-name").textContent = m.homeTeam.name;
    document.getElementById("home-team-thai").textContent = m.homeTeam.thaiName;
    document.getElementById("home-team-crest").src = m.homeTeam.crest;

    document.getElementById("away-team-name").textContent = m.awayTeam.name;
    document.getElementById("away-team-thai").textContent = m.awayTeam.thaiName;
    document.getElementById("away-team-crest").src = m.awayTeam.crest;

    document.getElementById("home-score").textContent = m.homeTeam.score;
    document.getElementById("away-score").textContent = m.awayTeam.score;
    document.getElementById("match-status-text").textContent =
      m.status === "LIVE"
        ? m.minute === "พักครึ่ง"
          ? "พักครึ่ง"
          : `LIVE ${m.minute}`
        : m.status === "FT"
        ? "FULL TIME"
        : "UPCOMING";

    document.getElementById("countdown-fixture-title").textContent = `CHELSEA vs ${m.nextOpponent}`;
    document.getElementById("countdown-opponent-crest").src = m.nextOpponentCrest;
    document.getElementById("countdown-fixture-meta").textContent = `${m.nextCompetition} • ${m.nextVenue}`;

    const eventsBar = document.getElementById("events-bar");
    const eventsEl = document.getElementById("match-events-list");
    eventsEl.innerHTML = (m.events || [])
      .map((ev) => {
        const icon = ev.type === "goal" ? "⚽" : ev.type === "yellow" ? "🟨" : "🟥";
        return `
          <div class="event-chip ${ev.team === "CHE" ? "is-mci" : ""}" title="${ev.detail}">
            <span class="event-min">${ev.minute}</span>
            <span>${icon}</span>
            <span><strong>${ev.player}</strong> (${ev.team})</span>
          </div>
        `;
      })
      .join("");

    // สลับโหมดอัตโนมัติตามสถานะการแข่ง (UPCOMING = นับถอยหลัง | LIVE / FT = สกอร์สด)
    document.getElementById("view-live-match").classList.toggle("hidden", isUpcoming);
    document.getElementById("view-countdown").classList.toggle("hidden", !isUpcoming);
    eventsBar.classList.toggle("hidden", isUpcoming);

    const statusPill = document.getElementById("hero-status-pill");
    const statusLabel = document.getElementById("hero-status-label");
    statusPill.classList.remove("is-live");
    statusLabel.textContent = isUpcoming
      ? "NEXT MATCHDAY"
      : (m.stadium || "STAMFORD BRIDGE").toUpperCase();
  }

  function updateCountdown() {
    const target = new Date(state.data.liveMatch.nextKickoffISO).getTime();
    const diff = Math.max(0, target - Date.now());
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const mins = Math.floor((diff / (1000 * 60)) % 60);
    const secs = Math.floor((diff / 1000) % 60);

    document.getElementById("cd-days").textContent = String(days).padStart(2, "0");
    document.getElementById("cd-hours").textContent = String(hours).padStart(2, "0");
    document.getElementById("cd-mins").textContent = String(mins).padStart(2, "0");
    document.getElementById("cd-secs").textContent = String(secs).padStart(2, "0");
  }

  // =========================================================
  // 2. Render Club Heritage & Stamford Bridge
  // =========================================================
  function renderClubHeritage() {
    const c = state.data.club;
    const s = c.stadium;
    const grid = document.getElementById("club-heritage-grid");

    grid.innerHTML = `
      <article class="stadium-card">
        <div class="stadium-photo-wrap">
          <img src="${s.image}" alt="${s.name}" />
          <div class="stadium-photo-overlay">
            <span class="stadium-tag">HOME STADIUM</span>
            <h3 class="stadium-title">${s.name}</h3>
          </div>
        </div>
        <div class="stadium-body">
          <p class="stadium-desc">${s.description}</p>
          <div class="stadium-specs">
            <div class="spec-box">
              <span class="spec-label">ความจุสนาม</span>
              <span class="spec-val">${s.capacity}</span>
            </div>
            <div class="spec-box">
              <span class="spec-label">เปิดใช้งาน</span>
              <span class="spec-val">${s.opened}</span>
            </div>
            <div class="spec-box">
              <span class="spec-label">ขนาดพื้นสนาม</span>
              <span class="spec-val">${s.pitchSize}</span>
            </div>
          </div>
        </div>
      </article>

      <article class="heritage-card">
        <div>
          <div class="heritage-top">
            <img src="${state.data.site.crest}" alt="Chelsea FC" class="heritage-crest" />
            <div>
              <h3 class="heritage-name">${c.name}</h3>
              <p class="heritage-sub">${c.thaiName} • ${c.nickname}</p>
            </div>
          </div>

          <div class="heritage-facts" style="margin-top: 18px;">
            <div class="fact-box">
              <span class="fact-label">ปีที่ก่อตั้ง</span>
              <span class="fact-value">${c.foundedYear}</span>
            </div>
            <div class="fact-box">
              <span class="fact-label">ผู้ก่อตั้งสโมสร</span>
              <span class="fact-value">${c.founder}</span>
            </div>
            <div class="fact-box">
              <span class="fact-label">ผู้จัดการทีม</span>
              <span class="fact-value">${c.manager}</span>
            </div>
            <div class="fact-box">
              <span class="fact-label">กลุ่มเจ้าของ</span>
              <span class="fact-value">${c.owner}</span>
            </div>
          </div>
        </div>

        <p class="heritage-story">${c.founderStory}</p>
      </article>
    `;

    const trophiesEl = document.getElementById("trophies-row");
    trophiesEl.innerHTML = c.trophies
      .map(
        (tr) => `
        <article class="trophy-glass-card">
          <div class="trophy-visual">
            <div class="trophy-pedestal-glow" aria-hidden="true"></div>
            <img src="${tr.image}" alt="${tr.name}" class="trophy-3d-img" loading="lazy" />
          </div>
          <div class="trophy-info">
            <div class="trophy-count-row">
              <span class="trophy-count">${tr.count}</span>
              <span class="trophy-x">สมัย</span>
            </div>
            <h3 class="trophy-name">${tr.name}</h3>
            <p class="trophy-thai">${tr.thaiName}</p>
            <span class="trophy-tag">${tr.highlight}</span>
          </div>
        </article>
      `
      )
      .join("");
  }

  // =========================================================
  // 3. Render Man of the Match & Live Player Ratings (Auto)
  // =========================================================
  function renderRatings() {
    const ratings = [...(state.data.liveMatch.playerRatings || [])].sort((a, b) => b.rating - a.rating);
    if (!ratings.length) return;

    const motm = ratings[0];
    const motmCard = document.getElementById("motm-card");

    motmCard.innerHTML = `
      <span class="motm-watermark">${motm.number}</span>
      <div>
        <div class="motm-tag">★ MAN OF THE MATCH</div>
        <div class="motm-hero-row">
          <div class="motm-photo-frame">
            <img src="${motm.photo}" alt="${motm.name}" />
          </div>
          <div>
            <h3 class="motm-name">${motm.name}</h3>
            <p class="motm-thai">${motm.thaiName} • #${motm.number} (${motm.position})</p>
            <div class="motm-score-row">
              <span class="motm-score-big">${motm.rating.toFixed(1)}</span>
              <span class="motm-score-max">/ 10</span>
            </div>
          </div>
        </div>
      </div>

      <div>
        <div class="motm-stats-grid">
          <div class="motm-stat-box">
            <span class="motm-stat-val">${motm.goals}</span>
            <span class="motm-stat-lbl">ประตู (Goals)</span>
          </div>
          <div class="motm-stat-box">
            <span class="motm-stat-val">${motm.assists}</span>
            <span class="motm-stat-lbl">แอสซิสต์ (Assists)</span>
          </div>
        </div>
        <p class="motm-key-note">${motm.keyStat}</p>
      </div>
    `;

    document.getElementById("ratings-count-label").textContent = `${ratings.length} นักเตะในสนาม`;

    const listEl = document.getElementById("ratings-list");
    listEl.innerHTML = ratings
      .map((p, idx) => {
        const isMotm = idx === 0;
        const pct = Math.min(100, Math.round((p.rating / 10) * 100));
        const tierClass = isMotm ? "tier-gold" : p.rating >= 8.0 ? "tier-high" : "tier-good";

        const badges = [];
        if (p.goals > 0) badges.push(`<span class="mini-badge">⚽ ${p.goals}</span>`);
        if (p.assists > 0) badges.push(`<span class="mini-badge">🅰️ ${p.assists}</span>`);
        if (p.cards.includes("yellow")) badges.push(`<span class="mini-badge">🟨</span>`);
        if (p.cards.includes("red")) badges.push(`<span class="mini-badge">🟥</span>`);

        return `
          <div class="rating-row ${isMotm ? "is-motm" : ""}">
            <span class="r-rank">${isMotm ? "★" : idx + 1}</span>
            <div class="r-avatar">
              <img src="${p.photo}" alt="${p.name}" />
            </div>
            <div class="r-player">
              <div class="r-name">
                <span>${p.name}</span>
                ${badges.join("")}
              </div>
              <div class="r-sub">#${p.number} ${p.thaiName} • ${p.keyStat}</div>
            </div>
            <div class="r-bar-wrap">
              <div class="r-bar-fill" style="width: ${pct}%"></div>
            </div>
            <span class="r-pill ${tierClass}">${p.rating.toFixed(1)}</span>
          </div>
        `;
      })
      .join("");
  }

  // =========================================================
  // 4. Render Dedicated Squad Page
  // =========================================================
  function updatePositionFilterCounts() {
    const squad = state.data.squad;
    const loaned = state.data.loanedOut || [];
    const counts = {
      ALL: squad.length,
      GK: squad.filter((p) => p.position === "GK").length,
      DEF: squad.filter((p) => p.position === "DEF").length,
      MID: squad.filter((p) => p.position === "MID").length,
      WNG: squad.filter((p) => p.position === "WNG").length,
      FWD: squad.filter((p) => p.position === "FWD").length,
      LOAN: loaned.length
    };
    const labels = {
      ALL: "ทั้งหมด",
      GK: "ผู้รักษาประตู",
      DEF: "กองหลัง",
      MID: "กองกลาง",
      WNG: "ปีก",
      FWD: "กองหน้า",
      LOAN: "ปล่อยยืมตัว"
    };
    document.querySelectorAll("#position-filters .filter-pill").forEach((btn) => {
      const pos = btn.dataset.pos;
      if (labels[pos] !== undefined) {
        btn.textContent = `${labels[pos]} (${counts[pos]})`;
      }
    });
  }

  function renderPlayerPhotoHtml(player, cssClass) {
    if (player.photo) {
      return `<img src="${player.photo}" alt="${player.name}" class="${cssClass}" loading="lazy" decoding="async" />`;
    }
    return `
      <div class="player-fallback-stage">
        <img src="${state.data.site.crest}" alt="Chelsea FC" class="fallback-crest" />
        <span class="fallback-num">#${player.number}</span>
      </div>
    `;
  }

  function renderSquad() {
    updatePositionFilterCounts();
    const grid = document.getElementById("squad-grid");
    const q = state.searchQuery.trim().toLowerCase();
    const isLoanTab = state.activePosition === "LOAN";
    const sourceList = isLoanTab ? (state.data.loanedOut || []) : state.data.squad;

    const filtered = sourceList.filter((p) => {
      const matchPos = isLoanTab || state.activePosition === "ALL" || p.position === state.activePosition;
      const matchQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.thaiName.toLowerCase().includes(q) ||
        String(p.number).includes(q) ||
        p.nationality.toLowerCase().includes(q) ||
        (p.roleBadge && p.roleBadge.toLowerCase().includes(q)) ||
        (p.loanClub && p.loanClub.toLowerCase().includes(q));
      return matchPos && matchQuery;
    });

    if (!filtered.length) {
      grid.innerHTML = `<p style="color: var(--text-secondary); grid-column: 1 / -1; text-align: center; padding: 36px 0;">ไม่พบนักเตะที่ตรงกับคำค้นหา</p>`;
      return;
    }

    grid.innerHTML = filtered
      .map((p) => {
        const thirdStatVal = p.position === "GK" ? p.stats.cleanSheets : p.stats.assists;
        const thirdStatLbl = p.position === "GK" ? "คลีนชีต" : "แอสซิสต์";
        const roleHtml = p.roleBadge ? `<span class="card-role-badge ${isLoanTab ? "is-loan" : ""}">${p.roleBadge}</span>` : "";

        const footerHtml = isLoanTab
          ? `
            <div class="loan-info-box">
              <div class="loan-info-row">
                <span class="loan-lbl">ยืมตัวไปสโมสร:</span>
                <strong class="loan-val">${p.loanClub}</strong>
              </div>
              <div class="loan-info-row">
                <span class="loan-lbl">กำหนดยืมคืน:</span>
                <strong class="loan-return">${p.loanReturnDate}</strong>
              </div>
            </div>
          `
          : `
            <div class="card-stats">
              <div class="c-stat">
                <span class="c-stat-val">${p.stats.apps}</span>
                <span class="c-stat-lbl">ลงสนาม</span>
              </div>
              <div class="c-stat">
                <span class="c-stat-val">${p.stats.goals}</span>
                <span class="c-stat-lbl">ประตู</span>
              </div>
              <div class="c-stat">
                <span class="c-stat-val">${thirdStatVal}</span>
                <span class="c-stat-lbl">${thirdStatLbl}</span>
              </div>
            </div>
          `;

        return `
          <article class="player-card ${isLoanTab ? "is-loan-card" : ""}" data-player-id="${p.id}" tabindex="0" role="button" aria-label="ดูข้อมูล ${p.name}">
            <div class="player-photo-stage">
              <span class="card-watermark">${p.number}</span>
              ${roleHtml}
              <span class="card-pos-badge">${p.position}</span>
              ${renderPlayerPhotoHtml(p, "player-studio-img")}
            </div>
            <div class="player-card-body">
              <div class="card-name-row">
                <h3 class="card-name">${p.name}</h3>
                <span title="${p.nationality}">${p.flag}</span>
              </div>
              <p class="card-thai">#${p.number} ${p.thaiName} • ${p.positionLabel}</p>
              ${footerHtml}
            </div>
          </article>
        `;
      })
      .join("");

    grid.querySelectorAll(".player-card").forEach((card) => {
      const open = () => openPlayerModal(card.dataset.playerId);
      card.addEventListener("click", open);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open();
        }
      });
    });
  }

  function openPlayerModal(playerId) {
    const allPlayers = [...state.data.squad, ...(state.data.loanedOut || [])];
    const p = allPlayers.find((item) => item.id === playerId);
    if (!p) return;

    const modal = document.getElementById("player-modal");
    const body = document.getElementById("modal-body");

    const loanBannerHtml = p.loanClub
      ? `
        <div class="modal-loan-banner">
          <div>
            <span>สโมสรที่ยืมตัวไป</span>
            <strong>${p.loanClub}</strong>
          </div>
          <div>
            <span>กำหนดวันยืมคืน</span>
            <strong style="color: var(--gold)">${p.loanReturnDate}</strong>
          </div>
        </div>
      `
      : "";

    body.innerHTML = `
      <div class="modal-header">
        <div class="modal-photo-box">
          ${renderPlayerPhotoHtml(p, "")}
        </div>
        <div>
          <span class="modal-num-pill">#${p.number} • ${p.positionLabel}</span>
          <h3 class="modal-name" id="modal-player-name">${p.name}</h3>
          <p class="modal-sub">${p.thaiName} • ${p.flag} ${p.nationality}</p>
        </div>
      </div>

      ${loanBannerHtml}

      <p class="modal-bio">${p.bio}</p>

      <div class="modal-info-row">
        <div class="modal-info-box">
          <strong>${p.age} ปี</strong>
          <span>อายุ</span>
        </div>
        <div class="modal-info-box">
          <strong>${p.height}</strong>
          <span>ส่วนสูง</span>
        </div>
        <div class="modal-info-box">
          <strong>เท้า${p.foot}</strong>
          <span>เท้าถนัด</span>
        </div>
      </div>

      <div class="modal-info-row">
        <div class="modal-info-box">
          <strong>${p.stats.apps}</strong>
          <span>ลงสนามฤดูกาลนี้</span>
        </div>
        <div class="modal-info-box">
          <strong>${p.stats.goals} / ${p.stats.assists}</strong>
          <span>ประตู / แอสซิสต์</span>
        </div>
        <div class="modal-info-box">
          <strong style="color: var(--gold)">${p.stats.rating.toFixed(1)}</strong>
          <span>เรตติ้งเฉลี่ย</span>
        </div>
      </div>

      <div class="modal-traits">
        ${p.traits.map((t) => `<span class="trait-pill">${t}</span>`).join("")}
      </div>

      ${
        p.socials?.instagram || p.socials?.x
          ? `<div class="modal-socials">
        ${
          p.socials?.instagram
            ? `<a class="modal-social-btn" href="${p.socials.instagram}" target="_blank" rel="noopener noreferrer">
          Instagram ↗
        </a>`
            : ""
        }
        ${
          p.socials?.x
            ? `<a class="modal-social-btn" href="${p.socials.x}" target="_blank" rel="noopener noreferrer">
          X (Twitter) ↗
        </a>`
            : ""
        }
      </div>`
          : ""
      }
    `;

    modal.classList.remove("hidden");
  }

  function setupSquadControls() {
    const searchInput = document.getElementById("squad-search");
    const filterButtons = document.querySelectorAll("#position-filters .filter-pill");
    const modal = document.getElementById("player-modal");
    const closeBtn = document.getElementById("modal-close-btn");

    searchInput.addEventListener("input", (e) => {
      state.searchQuery = e.target.value;
      renderSquad();
    });

    filterButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        filterButtons.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.activePosition = btn.dataset.pos;
        renderSquad();
      });
    });

    closeBtn.addEventListener("click", () => modal.classList.add("hidden"));
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.add("hidden");
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") modal.classList.add("hidden");
    });
  }

  // =========================================================
  // 5. Render Fixtures with Real Club Crests & Recent Form
  // =========================================================
  function renderFixtures() {
    const formEl = document.getElementById("recent-form-strip");
    const formPills = state.data.club.recentForm
      .map((res) => `<span class="form-pill ${res}">${res}</span>`)
      .join("");
    formEl.innerHTML = `<span class="form-label">ฟอร์ม 5 นัดหลังสุด:</span> ${formPills}`;

    const grid = document.getElementById("fixtures-grid");
    const cheCrest = state.data.site.crest;

    grid.innerHTML = state.data.upcomingFixtures
      .map((fx) => {
        const leftTeam = fx.isHome
          ? { name: "CHELSEA", crest: cheCrest }
          : { name: fx.opponent.toUpperCase(), crest: fx.opponentCrest };
        const rightTeam = fx.isHome
          ? { name: fx.opponent.toUpperCase(), crest: fx.opponentCrest }
          : { name: "CHELSEA", crest: cheCrest };

        return `
          <article class="fixture-card">
            <div class="fixture-top">
              <span>${fx.competition}</span>
              <span class="upcoming-status-pill">ยังไม่แข่ง • ${fx.date}</span>
            </div>
            <div class="fixture-teams">
              <div class="fixture-team-col">
                <img src="${leftTeam.crest}" alt="${leftTeam.name}" class="fixture-crest" />
                <span class="fixture-team-name">${leftTeam.name}</span>
              </div>
              <div class="fixture-mid">
                <span class="fixture-vs">VS</span>
                <span class="fixture-time-sub">${fx.time}</span>
              </div>
              <div class="fixture-team-col">
                <span class="fixture-team-name">${rightTeam.name}</span>
                <img src="${rightTeam.crest}" alt="${rightTeam.name}" class="fixture-crest" />
              </div>
            </div>
            <p class="fixture-venue">${fx.venue}</p>
          </article>
        `;
      })
      .join("");
  }

  // =========================================================
  // 6. Render Official Social Channels
  // =========================================================
  function renderSocials() {
    const grid = document.getElementById("socials-grid");
    grid.innerHTML = state.data.officialChannels
      .map((ch) => {
        const shortName =
          ch.name === "Official Website"
            ? "Website"
            : ch.name === "X (Twitter)"
            ? "X"
            : ch.name;
        return `
        <a class="social-card" href="${ch.url}" target="_blank" rel="noopener noreferrer" aria-label="${ch.name}">
          <div class="social-icon-box" style="color: ${ch.accent}">
            ${SOCIAL_ICONS[ch.icon] || SOCIAL_ICONS.web}
          </div>
          <span class="social-title-clean">${shortName}</span>
          <span class="social-arrow">↗</span>
        </a>
      `;
      })
      .join("");
  }

  // =========================================================
  // 7. Render Dedicated Standings Page (ตารางคะแนนทุกรายการ)
  // =========================================================
  function renderStandings() {
    const st = state.data.standings;
    if (!st) return;

    document.getElementById("standings-updated-label").textContent = st.updatedLabel;

    const ovGrid = document.getElementById("standings-overview-grid");
    ovGrid.innerHTML = st.overview
      .map(
        (item) => `
        <article class="st-overview-card" data-jump-comp="${item.key}">
          <div class="st-ov-comp">${item.competition}</div>
          <div class="st-ov-thai">${item.thaiLabel}</div>
          <div class="st-ov-rank">${item.rankText}</div>
          <div class="st-ov-pts">${item.pointsText}</div>
          <span class="st-badge ${item.statusType}">${item.statusBadge}</span>
        </article>
      `
      )
      .join("");

    ovGrid.querySelectorAll(".st-overview-card").forEach((card) => {
      card.addEventListener("click", () => {
        state.activeStandingTab = card.dataset.jumpComp;
        updateStandingTabsUI();
        renderStandingTable();
      });
    });

    updateStandingTabsUI();
    renderStandingTable();
  }

  function updateStandingTabsUI() {
    document.querySelectorAll("#standings-tabs .st-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.comp === state.activeStandingTab);
    });
  }

  function renderStandingTable() {
    const st = state.data.standings;
    const container = document.getElementById("standings-table-container");

    if (state.activeStandingTab === "cups") {
      const cheCrest = state.data.site.crest;
      container.innerHTML = `
        <div class="cups-grid">
          ${st.domesticCups
            .map(
              (cup) => `
            <article class="cup-card">
              <div class="cup-top">
                <div>
                  <h3 class="cup-title">${cup.name}</h3>
                  <span style="font-size:0.84rem; color:var(--city-blue-bright)">${cup.thaiName}</span>
                </div>
                <span class="st-badge blue">${cup.stage}</span>
              </div>
              <div class="cup-match-row">
                <img src="${cheCrest}" alt="Chelsea FC" />
                <div style="flex:1">
                  <strong style="font-family:var(--font-display); font-size:1.15rem;">${cup.nextMatch}</strong>
                  <div style="font-size:0.8rem; color:var(--text-secondary)">${cup.date} • ${cup.venue}</div>
                </div>
                <img src="${cup.opponentCrest}" alt="Opponent" />
              </div>
              <p style="font-size:0.86rem; color:var(--text-secondary)">${cup.summary}</p>
            </article>
          `
            )
            .join("")}
        </div>
      `;
      return;
    }

    const rows = st.premierLeague || [];
    const legendText =
      "<span>🔵 อันดับ 1–4: โควต้า UEFA Champions League</span><span>🟡 ไฮไลต์สีน้ำเงินเชลซี: สโมสรฟุตบอลเชลซี</span>";

    container.innerHTML = `
      <div class="table-scroll">
        <table class="standings-table">
          <thead>
            <tr>
              <th>#</th>
              <th class="col-team">สโมสร</th>
              <th>แข่ง</th>
              <th>ชนะ</th>
              <th>เสมอ</th>
              <th>แพ้</th>
              <th>ได้</th>
              <th>เสีย</th>
              <th>ต่าง</th>
              <th>คะแนน</th>
              <th>ฟอร์ม 5 นัด</th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .map((r) => {
                const gd = r.gf - r.ga;
                const gdStr = gd > 0 ? `+${gd}` : `${gd}`;
                const crestHtml = r.crest
                  ? `<img src="${r.crest}" alt="${r.team}" class="st-crest" />`
                  : `<span class="st-crest-fallback">${r.team.slice(0, 3).toUpperCase()}</span>`;
                const formHtml =
                  r.form && r.form.length
                    ? r.form.map((f) => `<span class="st-dot ${f}">${f}</span>`).join("")
                    : `<span style="color: var(--text-muted)">—</span>`;

                return `
                  <tr class="${r.isChelsea ? "is-city-row" : ""}">
                    <td class="st-pos-num">${r.pos}</td>
                    <td class="col-team">
                      <div class="st-team-cell">
                        ${crestHtml}
                        <div>
                          <span>${r.team}</span>
                          <span class="st-team-sub">${r.thai}</span>
                        </div>
                      </div>
                    </td>
                    <td>${r.p}</td>
                    <td>${r.w}</td>
                    <td>${r.d}</td>
                    <td>${r.l}</td>
                    <td>${r.gf}</td>
                    <td>${r.ga}</td>
                    <td>${gdStr}</td>
                    <td class="st-pts-col">${r.pts}</td>
                    <td><div class="st-form-dots">${formHtml}</div></td>
                  </tr>
                `;
              })
              .join("")}
          </tbody>
        </table>
      </div>
      <div class="table-legend">${legendText}</div>
    `;
  }

  function setupStandingsTabs() {
    document.querySelectorAll("#standings-tabs .st-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeStandingTab = btn.dataset.comp;
        updateStandingTabsUI();
        renderStandingTable();
      });
    });
  }

  // =========================================================
  // 8. Render Dedicated Matches Page (รายการแข่งขัน + คะแนน & MOTM รายแมตช์)
  // =========================================================
  function renderMatchesPage() {
    const grid = document.getElementById("matches-list-grid");
    const detailSec = document.getElementById("match-detail-section");
    if (!grid) return;

    document.querySelectorAll("#matches-tabs .st-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.mtab === state.activeMatchesTab);
    });

    if (state.activeMatchesTab === "upcoming") {
      detailSec.classList.add("hidden");
      const list = state.allUpcomingFixtures.length ? state.allUpcomingFixtures : state.data.upcomingFixtures;
      const cheCrest = state.data.site.crest;

      grid.innerHTML = list
        .map((fx) => {
          const leftTeam = fx.isHome
            ? { name: "CHELSEA", crest: cheCrest }
            : { name: fx.opponent.toUpperCase(), crest: fx.opponentCrest };
          const rightTeam = fx.isHome
            ? { name: fx.opponent.toUpperCase(), crest: fx.opponentCrest }
            : { name: "CHELSEA", crest: cheCrest };

          return `
            <article class="fixture-card">
              <div class="fixture-top">
                <span>${fx.competition}</span>
                <span class="upcoming-status-pill">ยังไม่แข่ง • ${fx.date}</span>
              </div>
              <div class="fixture-teams">
                <div class="fixture-team-col">
                  <img src="${leftTeam.crest}" alt="${leftTeam.name}" class="fixture-crest" />
                  <span class="fixture-team-name">${leftTeam.name}</span>
                </div>
                <div class="fixture-mid">
                  <span class="fixture-vs">VS</span>
                  <span class="fixture-time-sub">${fx.time}</span>
                </div>
                <div class="fixture-team-col">
                  <span class="fixture-team-name">${rightTeam.name}</span>
                  <img src="${rightTeam.crest}" alt="${rightTeam.name}" class="fixture-crest" />
                </div>
              </div>
              <p class="fixture-venue">${fx.venue}</p>
            </article>
          `;
        })
        .join("");
      return;
    }

    const list = state.recentMatches.length
      ? state.recentMatches
      : [
          {
            id: "latest",
            leagueSlug: "eng.1",
            state: state.data.liveMatch.status === "LIVE" ? "in" : "post",
            clock: "FT",
            competition: state.data.liveMatch.competition,
            date: state.data.liveMatch.dateThai,
            venue: state.data.liveMatch.stadium,
            resultCode: "W",
            homeName: state.data.liveMatch.homeTeam.name,
            homeCrest: state.data.liveMatch.homeTeam.crest,
            homeScore: state.data.liveMatch.homeTeam.score,
            awayName: state.data.liveMatch.awayTeam.name,
            awayCrest: state.data.liveMatch.awayTeam.crest,
            awayScore: state.data.liveMatch.awayTeam.score
          }
        ];

    grid.innerHTML = list
      .map((m) => {
        const isSelected = state.selectedMatchId === m.id;
        return `
          <article class="match-result-card ${isSelected ? "is-selected" : ""}" data-match-id="${m.id}" data-league-slug="${m.leagueSlug}" tabindex="0" role="button">
            <div class="fixture-top">
              <span>${m.competition}</span>
              <span class="result-pill ${m.resultCode}">${m.resultCode === "LIVE" ? `LIVE ${m.clock}` : m.date}</span>
            </div>
            <div class="fixture-teams">
              <div class="fixture-team-col">
                <img src="${m.homeCrest}" alt="${m.homeName}" class="fixture-crest" />
                <span class="fixture-team-name">${m.homeName}</span>
              </div>
              <span class="match-card-score">${m.homeScore} - ${m.awayScore}</span>
              <div class="fixture-team-col">
                <span class="fixture-team-name">${m.awayName}</span>
                <img src="${m.awayCrest}" alt="${m.awayName}" class="fixture-crest" />
              </div>
            </div>
            <div class="match-card-cta">คลิกเพื่อดูคะแนนนักเตะ & Man of the Match →</div>
          </article>
        `;
      })
      .join("");

    grid.querySelectorAll(".match-result-card").forEach((card) => {
      const openMatch = () => selectMatchForRatings(card.dataset.matchId, card.dataset.leagueSlug);
      card.addEventListener("click", openMatch);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openMatch();
        }
      });
    });
  }

  async function selectMatchForRatings(matchId, leagueSlug) {
    state.selectedMatchId = matchId;
    renderMatchesPage();

    const matchObj = state.recentMatches.find((m) => m.id === matchId);
    const detailSec = document.getElementById("match-detail-section");
    detailSec.classList.remove("hidden");

    const titleEl = document.getElementById("detail-match-title");
    const compEl = document.getElementById("detail-match-comp");
    const metaEl = document.getElementById("detail-match-meta");
    const evListEl = document.getElementById("detail-events-list");
    const evBar = document.getElementById("detail-events-bar");

    if (matchObj) {
      compEl.textContent = `${matchObj.competition.toUpperCase()} • AUTO STATS RATINGS`;
      titleEl.textContent = `${matchObj.homeName} ${matchObj.homeScore} - ${matchObj.awayScore} ${matchObj.awayName}`;
      metaEl.textContent = "กำลังดึงสถิตินักเตะจริงของแมตช์นี้...";
    }

    if (matchId !== "latest" && window.CHELSEA_LIVE_API && window.CHELSEA_LIVE_API.fetchMatchDetailById) {
      try {
        const parsed = await window.CHELSEA_LIVE_API.fetchMatchDetailById(matchId, leagueSlug, state.data.squad);
        if (parsed.playerRatings && parsed.playerRatings.length) {
          state.data.liveMatch.playerRatings = parsed.playerRatings;
        }
        if (parsed.events && parsed.events.length) {
          evBar.classList.remove("hidden");
          evListEl.innerHTML = parsed.events
            .map((ev) => {
              const icon = ev.type === "goal" ? "⚽" : ev.type === "yellow" ? "🟨" : "🟥";
              return `<div class="event-chip ${ev.team === "CHE" ? "is-mci" : ""}"><span class="event-min">${ev.minute}</span><span>${icon}</span><span><strong>${ev.player}</strong> (${ev.team})</span></div>`;
            })
            .join("");
        } else {
          evBar.classList.add("hidden");
        }
        if (matchObj) metaEl.textContent = `${matchObj.date} • ${matchObj.venue}`;
      } catch (err) {
        metaEl.textContent = "แสดงคะแนนจากข้อมูลล่าสุด";
      }
    }

    renderRatings();
    detailSec.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // =========================================================
  // Pitch Formation & Lineup Modal (แผนการยืน 11 ตัวจริงตาม position.abbreviation)
  // =========================================================
  let activeLineupTeamIdx = 0;
  let hasCompletedInitialLiveSync = false;

  function getPositionRowAndSide(posRaw, hasCenterForward) {
    const pos = String(posRaw || "").toUpperCase().trim();

    let side = 0;
    if (["LB", "LWB", "LM", "LW", "LF"].includes(pos)) side = -2;
    else if (pos.endsWith("-L") || ["LCB", "LDM", "LCM", "LAM"].includes(pos)) side = -1;
    else if (["RB", "RWB", "RM", "RW", "RF"].includes(pos)) side = 2;
    else if (pos.endsWith("-R") || ["RCB", "RDM", "RCM", "RAM"].includes(pos)) side = 1;

    if (pos === "G" || pos === "GK") return { row: 0, side: 0 };
    if (["LB", "LWB", "CD-L", "LCB", "CD", "CB", "SW", "CD-R", "RCB", "RB", "RWB", "D"].includes(pos)) {
      return { row: 1, side };
    }
    if (["DM-L", "LDM", "DM", "CDM", "DM-R", "RDM"].includes(pos)) {
      return { row: 2, side };
    }
    if (["LM", "CM-L", "LCM", "CM", "M", "CM-R", "RCM", "RM"].includes(pos)) {
      return { row: 3, side };
    }
    if (["AM-L", "LAM", "LW", "LF", "AM", "CAM", "AM-R", "RAM", "RW", "RF"].includes(pos)) {
      return { row: 4, side };
    }
    if (["CF-L", "CF-R", "SS"].includes(pos)) {
      return { row: hasCenterForward ? 4 : 5, side };
    }
    if (["F", "CF", "ST", "ST-L", "ST-R", "F-L", "F-R"].includes(pos)) {
      return { row: 5, side };
    }
    return { row: 3, side };
  }

  function buildFormationRows(team) {
    const starters = Array.isArray(team?.starters) ? team.starters : [];
    if (!starters.length) return [];

    const hasCenterForward = starters.some((p) => {
      const pos = String(p.position || "").toUpperCase().trim();
      return pos === "F" || pos === "ST" || pos === "CF";
    });

    const buckets = new Map();
    starters.forEach((p, idx) => {
      const info =
        idx === 0 && (!p.position || p.formationPlace === 1)
          ? { row: 0, side: 0 }
          : getPositionRowAndSide(p.position, hasCenterForward);
      if (!buckets.has(info.row)) buckets.set(info.row, []);
      buckets.get(info.row).push({ player: p, side: info.side });
    });

    return Array.from(buckets.keys())
      .sort((a, b) => a - b)
      .map((rowKey) =>
        buckets
          .get(rowKey)
          .sort((a, b) => a.side - b.side || a.player.formationPlace - b.player.formationPlace)
          .map((item) => item.player)
      );
  }

  function renderLineupModalContent() {
    const m = state.data.liveMatch || {};
    const lineups = Array.isArray(m.lineups) ? m.lineups : [];
    const tabsEl = document.getElementById("lineup-team-tabs");
    const bodyEl = document.getElementById("lineup-pitch-body");
    const venueEl = document.getElementById("lineup-modal-venue");

    if (venueEl) {
      venueEl.textContent = `${m.stadium || "Stamford Bridge"}${m.dateThai ? ` • ${m.dateThai}` : ""}`;
    }

    if (!lineups.length) {
      tabsEl.innerHTML = "";
      bodyEl.innerHTML = !hasCompletedInitialLiveSync
        ? `
          <div class="lineup-empty-state">
            <p>กำลังโหลดแผนการยืน 11 ตัวจริง...</p>
            <span>กำลังดึงตำแหน่งผู้เล่นล่าสุดจาก ESPN Live</span>
          </div>
        `
        : `
          <div class="lineup-empty-state">
            <p>ยังไม่มีข้อมูลแผนการยืน 11 ตัวจริงจากระบบ ESPN สำหรับแมตช์นี้</p>
            <span>รายชื่อ 11 ตัวจริงจะอัปเดตอัตโนมัติประมาณ 45–60 นาทีก่อนเริ่มแข่งขัน</span>
          </div>
        `;
      return;
    }

    if (activeLineupTeamIdx >= lineups.length) activeLineupTeamIdx = 0;

    tabsEl.innerHTML = lineups
      .map((t, idx) => {
        const formLabel = t.formation ? ` (${t.formation})` : "";
        return `
          <button type="button" class="lineup-tab-btn ${idx === activeLineupTeamIdx ? "active" : ""}" data-lidx="${idx}">
            ${t.crest ? `<img src="${t.crest}" alt="${t.name}" class="lineup-tab-crest" />` : ""}
            <span>${t.name}${formLabel}</span>
          </button>
        `;
      })
      .join("");

    tabsEl.querySelectorAll(".lineup-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeLineupTeamIdx = Number(btn.dataset.lidx) || 0;
        updateUrlHash(`lineup:${activeLineupTeamIdx}`);
        renderLineupModalContent();
      });
    });

    const team = lineups[activeLineupTeamIdx];
    const rowsBottomToTop = buildFormationRows(team);
    const rowsTopToBottom = [...rowsBottomToTop].reverse();

    const pitchRowsHtml = rowsTopToBottom
      .map(
        (row) => `
          <div class="pitch-row">
            ${row
              .map((p) => {
                const badges = [];
                if (p.goals > 0) badges.push(`<span class="p-ev-badge is-goal" title="ทำประตู">⚽${p.goals > 1 ? p.goals : ""}</span>`);
                if (p.yellowCards > 0) badges.push(`<span class="p-ev-badge is-yellow" title="ใบเหลือง">🟨</span>`);
                if (p.redCards > 0) badges.push(`<span class="p-ev-badge is-red" title="ใบแดง">🟥</span>`);
                if (p.subbedOut) badges.push(`<span class="p-ev-badge is-sub" title="ถูกเปลี่ยนตัวออก">🔻</span>`);

                return `
                  <div class="pitch-player" title="${p.name} (#${p.jersey})">
                    <div class="pitch-node ${team.isChelsea ? "is-city" : "is-opp"}">
                      <span>${p.jersey}</span>
                      ${badges.length ? `<div class="pitch-badges">${badges.join("")}</div>` : ""}
                    </div>
                    <span class="pitch-name">${p.shortName}</span>
                  </div>
                `;
              })
              .join("")}
          </div>
        `
      )
      .join("");

    const subsHtml = (team.subs || []).length
      ? `
        <div class="lineup-subs-section">
          <div class="lineup-subs-title">ตัวสำรอง (Substitutes)</div>
          <div class="lineup-subs-list">
            ${team.subs
              .map(
                (s) => `
                  <span class="sub-chip ${s.subbedIn ? "is-subbed-in" : ""}">
                    <strong>#${s.jersey}</strong> ${s.shortName}${s.subbedIn ? " 🔺" : ""}${s.goals > 0 ? " ⚽" : ""}
                  </span>
                `
              )
              .join("")}
          </div>
        </div>
      `
      : "";

    bodyEl.innerHTML = `
      <div class="tactical-pitch">
        <div class="pitch-markings" aria-hidden="true">
          <div class="pitch-box-top"></div>
          <div class="pitch-midline"></div>
          <div class="pitch-circle"></div>
          <div class="pitch-box-bottom"></div>
        </div>
        <div class="pitch-rows">
          ${pitchRowsHtml}
        </div>
      </div>
      ${subsHtml}
    `;
  }

  function openLineupModal(preserveIdx) {
    const modal = document.getElementById("lineup-modal");
    if (!modal) return;
    if (!preserveIdx) activeLineupTeamIdx = 0;
    renderLineupModalContent();
    modal.classList.remove("hidden");
    updateUrlHash(`lineup:${activeLineupTeamIdx}`);
  }

  function closeLineupModal(skipHashUpdate) {
    const modal = document.getElementById("lineup-modal");
    if (!modal || modal.classList.contains("hidden")) return;
    modal.classList.add("hidden");
    if (!skipHashUpdate) {
      updateUrlHash(state.currentPage || "home");
    }
  }

  function setupLineupModal() {
    const openBtn = document.getElementById("open-lineup-btn");
    const modal = document.getElementById("lineup-modal");
    const closeBtn = document.getElementById("lineup-modal-close-btn");
    if (!openBtn || !modal) return;

    openBtn.addEventListener("click", () => openLineupModal(false));
    if (closeBtn) closeBtn.addEventListener("click", () => closeLineupModal(false));
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeLineupModal(false);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeLineupModal(false);
    });
  }

  function setupMatchesTabs() {
    document.querySelectorAll("#matches-tabs .st-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeMatchesTab = btn.dataset.mtab;
        renderMatchesPage();
      });
    });
  }

  function applyLivePatch(patch) {
    if (!patch || typeof patch !== "object") return;
    if (patch.standings) state.data.standings = patch.standings;
    if (patch.recentForm) state.data.club.recentForm = patch.recentForm;
    if (patch.upcomingFixtures) state.data.upcomingFixtures = patch.upcomingFixtures;
    if (patch.allUpcomingFixtures) state.allUpcomingFixtures = patch.allUpcomingFixtures;
    if (patch.recentMatches) state.recentMatches = patch.recentMatches;
    if (patch.liveMatch) state.data.liveMatch = patch.liveMatch;
  }

  function loadLiveCache() {
    try {
      const raw = localStorage.getItem(LIVE_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.patch || !parsed.savedAt) return null;
      if (Date.now() - parsed.savedAt > LIVE_CACHE_MAX_AGE_MS) return null;
      return parsed.patch;
    } catch {
      return null;
    }
  }

  function saveLiveCache(patch) {
    try {
      const payload = {
        savedAt: Date.now(),
        patch: {
          standings: patch.standings,
          recentForm: patch.recentForm,
          upcomingFixtures: patch.upcomingFixtures,
          allUpcomingFixtures: patch.allUpcomingFixtures,
          recentMatches: patch.recentMatches,
          liveMatch: patch.liveMatch
        }
      };
      localStorage.setItem(LIVE_CACHE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota or private mode errors
    }
  }

  function loadSquadStatsCache() {
    try {
      const raw = localStorage.getItem(SQUAD_STATS_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.statsMap) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function saveSquadStatsCache(signature, statsMap) {
    try {
      localStorage.setItem(
        SQUAD_STATS_CACHE_KEY,
        JSON.stringify({ signature, savedAt: Date.now(), statsMap })
      );
    } catch {
      // ignore storage errors
    }
  }

  function applySquadStatsMap(statsMap) {
    if (!statsMap || !Array.isArray(state.data.squad)) return;
    state.data.squad = state.data.squad.map((p) => {
      const live = statsMap[p.id];
      if (!live) return p;
      return {
        ...p,
        stats: {
          ...p.stats,
          apps: live.apps,
          goals: live.goals,
          assists: live.assists,
          rating: live.rating
        }
      };
    });
  }

  async function syncSquadStatsBackground(matchRefs) {
    if (isSyncingSquadStats || !window.CHELSEA_LIVE_API?.fetchAllCompSquadStats) return;
    if (!Array.isArray(matchRefs) || !matchRefs.length) return;
    const signature = `${matchRefs.length}_${matchRefs[matchRefs.length - 1]?.id || ""}`;
    const cached = loadSquadStatsCache();
    if (cached && cached.signature === signature && cached.statsMap) {
      applySquadStatsMap(cached.statsMap);
      renderSquad();
      return;
    }
    isSyncingSquadStats = true;
    try {
      const statsMap = await window.CHELSEA_LIVE_API.fetchAllCompSquadStats(matchRefs, CHELSEA_DATA.squad);
      if (statsMap) {
        saveSquadStatsCache(signature, statsMap);
        applySquadStatsMap(statsMap);
        renderSquad();
      }
    } catch (err) {
      console.warn("ดึงสถิติรวมทุกรายการของนักเตะไม่สำเร็จ:", err);
    } finally {
      isSyncingSquadStats = false;
    }
  }

  async function syncLiveData() {
    if (!window.CHELSEA_LIVE_API) {
      hasLiveHeroData = true;
      renderHero();
      return;
    }
    const navStatus = document.querySelector(".nav-status span:last-child");
    try {
      if (navStatus) navStatus.innerHTML = '<span class="nav-status-prefix">SYNCING </span>LIVE...';
      const patch = await window.CHELSEA_LIVE_API.fetchLiveChelseaData(state.data);

      applyLivePatch(patch);
      saveLiveCache(patch);
      hasLiveHeroData = true;

      renderHero();
      renderRatings();
      renderFixtures();
      renderStandings();
      renderMatchesPage();
      updateCountdown();

      hasCompletedInitialLiveSync = true;
      const lineupModal = document.getElementById("lineup-modal");
      if (lineupModal && !lineupModal.classList.contains("hidden")) {
        renderLineupModalContent();
      }

      if (navStatus) navStatus.innerHTML = '<span class="nav-status-prefix">AUTO DATA </span>LIVE';
      if (patch.completedMatchRefs) {
        syncSquadStatsBackground(patch.completedMatchRefs);
      }
    } catch (err) {
      hasCompletedInitialLiveSync = true;
      hasLiveHeroData = true;
      renderHero();
      renderRatings();
      renderFixtures();
      renderStandings();
      renderMatchesPage();
      updateCountdown();
      console.warn("ดึงข้อมูลสดไม่สำเร็จ ใช้ข้อมูลล่าสุดในระบบแทน:", err);
      if (navStatus) navStatus.innerHTML = '<span class="nav-status-prefix">OFFLINE </span>CACHE';
    }
  }

  function init() {
    setupNavigation();
    setupLineupModal();

    // โหลดข้อมูลจริงล่าสุดจาก localStorage ทันที (0ms) เพื่อไม่ให้กระพริบตอนรีเฟรช
    const cachedPatch = loadLiveCache();
    if (cachedPatch) {
      applyLivePatch(cachedPatch);
      hasLiveHeroData = true;
    }
    const cachedSquadStats = loadSquadStatsCache();
    if (cachedSquadStats && cachedSquadStats.statsMap) {
      applySquadStatsMap(cachedSquadStats.statsMap);
    }

    renderHero();
    renderClubHeritage();
    renderRatings();
    renderSquad();
    renderFixtures();
    renderSocials();
    renderStandings();
    renderMatchesPage();
    setupSquadControls();
    setupStandingsTabs();
    setupMatchesTabs();
    restoreViewFromHash();

    updateCountdown();
    setInterval(updateCountdown, 1000);

    // ดึงข้อมูลจริงจาก ESPN Public API ทันที และรีเฟรชอัตโนมัติทุก 60 วินาที
    syncLiveData();
    setInterval(syncLiveData, 60000);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
