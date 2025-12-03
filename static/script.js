// Netflix-like UX: cards, hover previews, carousels, search, My List, profiles
document.addEventListener('DOMContentLoaded', () => {
  const qs  = (sel, root = document) => root.querySelector(sel);
  const qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* ------------------------------------------------------------------
     Helpers
  ------------------------------------------------------------------ */
  const supportsSmooth = () => {
    try {
      return 'scrollBehavior' in document.documentElement.style;
    } catch {
      return false;
    }
  };

  const smoothOpts = (dx) =>
    supportsSmooth()
      ? { left: dx, behavior: 'smooth' }
      : { left: dx };

  /* ------------------------------------------------------------------
     CARD INTERACTIONS (click + keyboard)
  ------------------------------------------------------------------ */
  qsa('.movie-card').forEach(card => {
    const playBtn = card.querySelector('.btn.play');
    const addBtn  = card.querySelector('.btn.add');

    // Keyboard hints for screen readers
    if (playBtn && !playBtn.hasAttribute('aria-keyshortcuts')) {
      playBtn.setAttribute('aria-keyshortcuts', 'Enter P');
    }
    if (addBtn && !addBtn.hasAttribute('aria-keyshortcuts')) {
      addBtn.setAttribute('aria-keyshortcuts', 'L');
    }

    // Click on card (but not on buttons) → open main link
    card.addEventListener('click', (e) => {
      if (e.target.closest('.btn')) return;
      const mainLink = card.querySelector('a.thumb, a[href]');
      if (mainLink) {
        mainLink.click();
      }
    });

    // Keyboard support (Enter/Space, P, L)
    card.addEventListener('keydown', (event) => {
      const key = event.key;

      // Enter / Space → open movie
      if (key === 'Enter' || key === ' ' || key === 'NumpadEnter') {
        event.preventDefault();
        const link = card.querySelector('a.thumb, a[href]');
        if (link) link.click();
        return;
      }

      // P → play
      if (key === 'p' || key === 'P') {
        const btn = card.querySelector('.btn.play, a.thumb');
        if (btn) {
          event.preventDefault();
          btn.click();
        }
      }

      // L → My List toggle
      if (key === 'l' || key === 'L') {
        const btn = card.querySelector('.btn.add');
        if (btn) {
          event.preventDefault();
          btn.click();
        }
      }
    });

    // Ensure focused card is visible in row
    card.addEventListener('focusin', () => {
      const parentRow = card.closest('.movie-row');
      if (!parentRow) return;
      const cardRect = card.getBoundingClientRect();
      const rowRect  = parentRow.getBoundingClientRect();
      const dxLeft   = cardRect.left - rowRect.left;
      const dxRight  = cardRect.right - rowRect.right;

      if (dxLeft < 0) {
        parentRow.scrollBy(smoothOpts(dxLeft - 16));
      } else if (dxRight > 0) {
        parentRow.scrollBy(smoothOpts(dxRight + 16));
      }
    });
  });

  /* ------------------------------------------------------------------
     HOVER PREVIEWS (video on hover/focus)
  ------------------------------------------------------------------ */
  qsa('.movie-card').forEach(card => {
    const video = qs('.preview', card);
    if (!video) return;

    let hoverTimer;

    const startPreview = () => {
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => {
        try {
          video.currentTime = 0;
          const p = video.play();
          if (p && typeof p.then === 'function') {
            p.catch(() => {}); // ignore autoplay errors
          }
        } catch {}
      }, 250); // small delay so it doesn't feel jittery
    };

    const stopPreview = () => {
      clearTimeout(hoverTimer);
      try {
        video.pause();
        video.currentTime = 0;
      } catch {}
    };

    card.addEventListener('mouseenter', startPreview);
    card.addEventListener('mouseleave', stopPreview);
    card.addEventListener('focusin',   startPreview);
    card.addEventListener('focusout',  stopPreview);
  });

  /* ------------------------------------------------------------------
     CAROUSELS / ROW ARROWS
  ------------------------------------------------------------------ */
  const updateArrowState = (row, left, right) => {
    const maxScroll = row.scrollWidth - row.clientWidth;
    const x = row.scrollLeft || 0;

    if (!left || !right) return;

    if (x <= 2) {
      left.classList.add('disabled');
    } else {
      left.classList.remove('disabled');
    }

    if (x >= maxScroll - 2) {
      right.classList.add('disabled');
    } else {
      right.classList.remove('disabled');
    }
  };

  qsa('.category-section').forEach(section => {
    const row   = qs('.movie-row', section);
    const left  = qs('.arrow.left', section);
    const right = qs('.arrow.right', section);

    if (!row || !left || !right) return;

    const firstCard = qs('.movie-card', row);
    const cardWidth = firstCard
      ? firstCard.getBoundingClientRect().width
      : 260;
    const step = Math.max(260, Math.floor(cardWidth) * 2);

    left.addEventListener('click', () => {
      row.scrollBy(smoothOpts(-step));
    });

    right.addEventListener('click', () => {
      row.scrollBy(smoothOpts(step));
    });

    // Mouse wheel → horizontal scroll (like Netflix)
    row.addEventListener(
      'wheel',
      (e) => {
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
          e.preventDefault();
          const dx = e.deltaY * 1.1;
          row.scrollBy(
            supportsSmooth()
              ? { left: dx, behavior: 'smooth' }
              : { left: dx }
          );
        }
      },
      { passive: false }
    );

    // Keep arrows in sync
    row.addEventListener('scroll', () => updateArrowState(row, left, right));
    window.addEventListener('resize', () => updateArrowState(row, left, right));

    // Initial
    updateArrowState(row, left, right);
  });

  /* ------------------------------------------------------------------
     LIVE SEARCH (header search input)
  ------------------------------------------------------------------ */
  const searchInput = qs('#search');
  let noResultsEl = null;

  const ensureNoResultsElement = () => {
    if (noResultsEl) return noResultsEl;
    const main = qs('.main-content') || document.body;
    const el = document.createElement('div');
    el.id = 'search-empty';
    el.textContent = 'No titles match your search.';
    el.style.display    = 'none';
    el.style.margin     = '2rem auto';
    el.style.textAlign  = 'center';
    el.style.fontSize   = '1.1rem';
    el.style.color      = '#b3b3b3';
    main.appendChild(el);
    noResultsEl = el;
    return el;
  };

  if (searchInput) {
    const allCards    = qsa('.movie-card');
    const allSections = qsa('.category-section');

    const applySearch = () => {
      const q = searchInput.value.toLowerCase().trim();
      let anyVisibleCard = false;

      allCards.forEach(card => {
        const title =
          (card.dataset.title ||
            qs('.movie-title', card)?.textContent ||
            '').toLowerCase();
        const match = !q || title.includes(q);
        card.style.display = match ? '' : 'none';
        if (match) anyVisibleCard = true;
      });

      // Hide entire category if all its cards are hidden
      allSections.forEach(section => {
        const cards   = qsa('.movie-card', section);
        const visible = cards.some(c => c.style.display !== 'none');
        section.style.display = visible ? '' : 'none';
      });

      const msg = ensureNoResultsElement();
      if (!q) {
        msg.style.display = 'none';
      } else {
        msg.style.display = anyVisibleCard ? 'none' : 'block';
      }
    };

    searchInput.addEventListener('input', () => {
      if (searchInput._searchTimer) {
        clearTimeout(searchInput._searchTimer);
      }
      searchInput._searchTimer = setTimeout(applySearch, 120);
    });
  }

  /* ------------------------------------------------------------------
     MY LIST (localStorage)
  ------------------------------------------------------------------ */
  const LIST_KEY = 'myList';

  const getList = () => {
    try {
      return JSON.parse(localStorage.getItem(LIST_KEY) || '[]');
    } catch {
      return [];
    }
  };

  const setList = (arr) => {
    try {
      localStorage.setItem(LIST_KEY, JSON.stringify(arr));
    } catch {}
  };

  const initAddButtons = () => {
    const saved = getList();
    qsa('.btn.add').forEach(btn => {
      const slug =
        btn.dataset.slug ||
        btn.closest('.movie-card')?.dataset?.slug ||
        '';
      if (!slug) return;

      btn.textContent = saved.includes(slug)
        ? '✓ In My List'
        : '+ My List';
    });
  };

  // Click handler for My List
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn.add');
    if (!btn) return;

    e.preventDefault();
    e.stopPropagation();

    const slug =
      btn.dataset.slug ||
      btn.closest('.movie-card')?.dataset?.slug ||
      '';
    if (!slug) return;

    const list = getList();
    const idx  = list.indexOf(slug);

    if (idx === -1) {
      list.push(slug);
      btn.textContent = '✓ In My List';
    } else {
      list.splice(idx, 1);
      btn.textContent = '+ My List';
    }

    setList(list);
  });

  initAddButtons();

  // Sync My List across tabs
  window.addEventListener('storage', (e) => {
    if (e.key === LIST_KEY) initAddButtons();
  });

  /* ------------------------------------------------------------------
     PROFILES OVERLAY (front-end only)
  ------------------------------------------------------------------ */
  const overlay          = qs('#profiles-overlay');
  const navProfileBtn    = qs('#nav-profile-btn');
  const navProfileName   = qs('#nav-profile-name');
  const navProfileInitial= qs('#nav-profile-initial');
  const profileCards     = qsa('.profile-card', overlay || undefined);
  const manageProfilesBtn= qs('#manage-profiles-btn');
  const addProfileBtn    = qs('#add-profile-btn');

  const PROFILE_KEY = 'nfProfile';

  const loadProfile = () => {
    try {
      return JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}');
    } catch {
      return {};
    }
  };

  const saveProfile = (profile) => {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    } catch {}
  };

  const applyProfileToNav = () => {
    if (!navProfileName || !navProfileInitial) return;
    const prof = loadProfile();
    const name = prof.name || 'Profile';
    const initial = (prof.initial || name.charAt(0) || 'N').toUpperCase();
    navProfileName.textContent   = name;
    navProfileInitial.textContent= initial;
  };

  const openProfiles = () => {
    if (!overlay) return;
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
  };

  const closeProfiles = () => {
    if (!overlay) return;
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
  };

  if (navProfileBtn && overlay) {
    navProfileBtn.addEventListener('click', () => {
      openProfiles();
    });

    // Click outside dialog closes overlay
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        closeProfiles();
      }
    });

    // ESC key closes overlay
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && overlay.classList.contains('open')) {
        closeProfiles();
      }
    });

    // Select profile
    profileCards.forEach(card => {
      card.addEventListener('click', () => {
        const name = card.dataset.profileName || 'Profile';
        const initial = name.charAt(0) || 'N';
        saveProfile({ name, initial });
        applyProfileToNav();
        closeProfiles();
      });
    });

    // Manage profiles button (for now, just a simple hint)
    if (manageProfilesBtn) {
      manageProfilesBtn.addEventListener('click', () => {
        alert('Profile management UI can be built here (rename, delete, etc).');
      });
    }

    // Add profile button (simple prompt demo)
    if (addProfileBtn) {
      addProfileBtn.addEventListener('click', () => {
        const name = prompt('Enter new profile name:');
        if (!name) return;
        saveProfile({ name, initial: name.charAt(0).toUpperCase() });
        applyProfileToNav();
        closeProfiles();
      });
    }

    // Apply existing profile from storage
    applyProfileToNav();

    // Sync profile across tabs
    window.addEventListener('storage', (e) => {
      if (e.key === PROFILE_KEY) applyProfileToNav();
    });
  }
});
