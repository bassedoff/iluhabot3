// Client‑side logic for the Instagram Reels exchange mini‑app

(() => {
  const i18nFiles = {
    en: 'i18n/en.json',
    es: 'i18n/es.json',
    fr: 'i18n/fr.json'
  };
  const translations = {};
  let currentLanguage = localStorage.getItem('language') || 'en';
  let currentUserId = localStorage.getItem('user_id') || null;
  let hasCompletedOnboarding = localStorage.getItem('onboarding_complete') === 'true';

  // Determine API base URL.  If the miniapp is served on port 8000 (e.g. via
  // a simple static server), assume the API server runs on localhost:3000.
  // Otherwise, calls are relative to the current origin.
  const API_BASE = window.location.port === '8000' ? 'http://localhost:3000' : '';

  /**
   * Fetch and cache all translation files.
   */
  async function loadTranslations() {
    const promises = Object.entries(i18nFiles).map(([lang, path]) => {
      return fetch(path)
        .then(r => r.json())
        .then(json => {
          translations[lang] = json;
        })
        .catch(err => console.error('Failed to load translation for', lang, err));
    });
    await Promise.all(promises);
  }

  /**
   * Translate an element’s text content based on its data‑i18n attribute.
   */
  function applyTranslations() {
    const langData = translations[currentLanguage] || {};
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      const text = langData[key] || key;
      el.textContent = text;
    });
    // handle option elements separately
    document.querySelectorAll('[data-i18n-option]').forEach(opt => {
      const key = opt.getAttribute('data-i18n-option');
      const text = langData[key] || key;
      opt.textContent = text;
    });
  }

  /**
   * Update progress bar by activating segments up to the given step (1‑3).
   */
  function updateProgress(step) {
    const segments = document.querySelectorAll('.progress-segment');
    segments.forEach((seg, index) => {
      if (index < step) {
        seg.classList.add('active');
      } else {
        seg.classList.remove('active');
      }
    });
  }

  /**
   * Show only the specified screen and hide others.
   */
  function showScreen(id) {
    document.querySelectorAll('.screen').forEach(el => {
      el.classList.add('hidden');
    });
    const screen = document.getElementById(id);
    if (screen) screen.classList.remove('hidden');
  }

  /**
   * Show tooltip overlay with a translated message key.
   */
  function showTooltip(key) {
    const overlay = document.getElementById('tooltip-overlay');
    const textEl = document.getElementById('tooltip-text');
    textEl.textContent = translations[currentLanguage][key] || '';
    overlay.classList.remove('hidden');
    document.getElementById('tooltip-ok').onclick = () => {
      overlay.classList.add('hidden');
    };
  }

  /**
   * Generate a simple random user identifier if one does not exist.
   */
  function ensureUserId() {
    if (!currentUserId) {
      currentUserId = Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
      localStorage.setItem('user_id', currentUserId);
    }
  }

  /**
   * Validate step 1 inputs: region and language must be selected.
   */
  function validateStep1() {
    const region = document.getElementById('region-select').value;
    const language = document.getElementById('language-select').value;
    const errorEl = document.getElementById('step1-error');
    errorEl.textContent = '';
    if (!region) {
      errorEl.textContent = translations[currentLanguage]['error_region'];
      return false;
    }
    if (!language) {
      errorEl.textContent = translations[currentLanguage]['error_language'];
      return false;
    }
    return true;
  }

  /**
   * Validate step 3 inputs: reel link and code must be correct.
   */
  function validateStep3() {
    const reelLink = document.getElementById('reel-link').value.trim();
    const codeParts = Array.from(document.querySelectorAll('#code-inputs .code-part'));
    const code = codeParts.map(i => i.value.trim()).join('');
    const errorEl = document.getElementById('step3-error');
    errorEl.textContent = '';
    const linkPattern = /^https:\/\/www\.instagram\.com\/reel\//i;
    if (!linkPattern.test(reelLink)) {
      errorEl.textContent = translations[currentLanguage]['error_reel'];
      return false;
    }
    if (!/^\d{9}$/.test(code)) {
      errorEl.textContent = translations[currentLanguage]['error_code'];
      return false;
    }
    return true;
  }

  /**
   * Save user data to the backend via REST API.
   */
  async function saveUserData(data) {
    try {
      const res = await fetch(`${API_BASE}/api/users`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      if (!res.ok) {
        console.error('Failed to save user data', await res.text());
      }
    } catch (e) {
      console.error('Error saving user data', e);
    }
  }

  /**
   * Populate profile view from stored data.
   */
  function populateProfile(user) {
    // Cache references to DOM elements once. Without redeclaring the same
    // variables multiple times, we avoid accidental re‑declaration errors.
    const avatarEl = document.getElementById('profile-avatar');
    const nicknameEl = document.getElementById('profile-nickname');
    const balanceTodayEl = document.getElementById('balance-today');
    const balancePointsEl = document.getElementById('balance-points');
    const linkEl = document.getElementById('profile-link');
    const statusEl = document.getElementById('profile-status');
    if (window.Telegram && Telegram.WebApp && Telegram.WebApp.initDataUnsafe && Telegram.WebApp.initDataUnsafe.user) {
      const userInfo = Telegram.WebApp.initDataUnsafe.user;
      avatarEl.src = userInfo.photo_url || '';
      nicknameEl.textContent = '@' + (userInfo.username || userInfo.first_name || '');
    } else {
      avatarEl.src = 'assets/images/placeholder_avatar.png';
      nicknameEl.textContent = '@' + (user.username || user.first_name || 'user');
    }
    // Balance: show daily points and total points
    const daily = user.daily_points || 0;
    const points = user.points || 0;
    const todayLabel = translations[currentLanguage]['balance_today'] || '+{0} today';
    balanceTodayEl.textContent = todayLabel.replace('{0}', daily);
    balancePointsEl.innerHTML = `${points} ⚡`;
    // Show reel link
    if (user.reels_link) {
      linkEl.textContent = user.reels_link;
    } else {
      const placeholder = translations[currentLanguage]['insert_reel_link'] || 'Insert your reel link';
      linkEl.textContent = placeholder;
    }
    // Show status
    const statusLabel = translations[currentLanguage]['profile_status'] || 'Status';
    const statusKey = 'status_' + (user.reels_status || 'pending');
    const statusText = translations[currentLanguage][statusKey] || (user.reels_status || 'pending');
    statusEl.textContent = `${statusLabel}: ${statusText}`;
  }

  /**
   * Populate leaderboard list from users array.
   */
  function populateLeaderboard(users) {
    const list = document.getElementById('leaderboard-list');
    list.innerHTML = '';
    // sort by points descending
    const sorted = users.slice().sort((a, b) => (b.points || 0) - (a.points || 0));
    sorted.forEach(u => {
      const li = document.createElement('li');
      const left = document.createElement('span');
      left.textContent = u.username || u.first_name || u.user_id;
      const right = document.createElement('span');
      right.textContent = `${u.points || 0} ${translations[currentLanguage]['points']}`;
      li.appendChild(left);
      li.appendChild(right);
      list.appendChild(li);
    });
  }

  /**
   * Switch visible menu view.
   */
  function showMenuView(viewId) {
    document.querySelectorAll('.menu-view').forEach(el => {
      el.classList.add('hidden');
    });
    document.getElementById(viewId + '-view').classList.remove('hidden');
  }

  /**
   * Copy referral link to clipboard.
   */
  function copyReferral() {
    const input = document.getElementById('referral-link');
    input.select();
    input.setSelectionRange(0, 99999);
    try {
      navigator.clipboard.writeText(input.value);
      alert('Copied to clipboard!');
    } catch (e) {
      alert('Unable to copy');
    }
  }

  /**
   * Entry point on DOM ready.
   */
  document.addEventListener('DOMContentLoaded', async () => {
    await loadTranslations();
    ensureUserId();
    applyTranslations();

    // If onboarding completed previously show main menu immediately
    if (hasCompletedOnboarding) {
      const pc=document.querySelector('.progress-container'); if(pc) pc.classList.add('hidden');
      document.getElementById('step1').classList.add('hidden');
      document.getElementById('step2').classList.add('hidden');
      document.getElementById('step3').classList.add('hidden');
      document.getElementById('bottom-menu').classList.remove('hidden');
      showMenuView('profile');
    } else {
      showScreen('step1');
      updateProgress(1);
      showTooltip('tooltip_step1');
    }

    // Step 1 next
    document.getElementById('step1-next').addEventListener('click', () => {
      if (!validateStep1()) return;
      // Persist selected values in localStorage
      const region = document.getElementById('region-select').value;
      const language = document.getElementById('language-select').value;
      localStorage.setItem('region', region);
      localStorage.setItem('language', language);
      currentLanguage = language;
      localStorage.setItem('language', language);
      applyTranslations();
      showScreen('step2');
      updateProgress(2);
      showTooltip('tooltip_step2');
    });

    // Step 2 next
    document.getElementById('step2-next').addEventListener('click', () => {
      showScreen('step3');
      updateProgress(3);
      showTooltip('tooltip_step3');
    });

    // Auto focus numeric code inputs (9 cells)
    const codeInputs = document.querySelectorAll('#code-inputs .code-part');
    codeInputs.forEach((input, idx) => {
      input.addEventListener('input', () => {
        // allow only digits, trim to one digit
        input.value = input.value.replace(/\D/g, '').substring(0, 1);
        if (input.value.length === 1 && idx < codeInputs.length - 1) {
          codeInputs[idx + 1].focus();
        }
      });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !input.value && idx > 0) {
          codeInputs[idx - 1].focus();
        }
      });
    });

    // Step 3 submit
    document.getElementById('step3-submit').addEventListener('click', async () => {
      if (!validateStep3()) return;
      // Build user object
      // Gather user info from Telegram if available
      let telegramId = null;
      let username = '';
      let firstName = '';
      let photoUrl = '';
      if (window.Telegram && Telegram.WebApp && Telegram.WebApp.initDataUnsafe && Telegram.WebApp.initDataUnsafe.user) {
        const tgUser = Telegram.WebApp.initDataUnsafe.user;
        telegramId = tgUser.id;
        username = tgUser.username || '';
        firstName = tgUser.first_name || '';
        photoUrl = tgUser.photo_url || '';
      }
      const nowIso = new Date().toISOString();
      const reelLink = document.getElementById('reel-link').value.trim();
      const code = Array.from(document.querySelectorAll('#code-inputs .code-part')).map(i => i.value.trim()).join('');
      const userData = {
        user_id: currentUserId,
        telegram_id: telegramId || currentUserId,
        username: username,
        first_name: firstName,
        region: localStorage.getItem('region'),
        language: localStorage.getItem('language'),
        reels_link: reelLink,
        code: code,
        reels_status: 'pending',
        updated_at: nowIso,
        moderated_at: null,
        points: 0,
        daily_points: 0,
        last_reset: new Date().toDateString(),
        photo_url: photoUrl,
        referrals: []
      };
      // Save locally
      localStorage.setItem('onboarding_complete', 'true');
      hasCompletedOnboarding = true;
      // Save via API
      await saveUserData(userData);
      // Show success overlay instead of a separate screen.  The overlay
      // appears on top of the current view and hides itself when the
      // user presses OK.  After closing the overlay we reveal the
      // bottom menu and navigate to the profile view.
      const overlay = document.getElementById('success-overlay');
      overlay.classList.remove('hidden');
      const okBtn = document.getElementById('success-ok');
      okBtn.onclick = () => {
        overlay.classList.add('hidden');
        // Hide onboarding and progress completely
        const pc=document.querySelector('.progress-container'); if(pc) pc.classList.add('hidden');
        document.getElementById('step1').classList.add('hidden');
        document.getElementById('step2').classList.add('hidden');
        document.getElementById('step3').classList.add('hidden');
        document.getElementById('bottom-menu').classList.remove('hidden');
        // Navigate to the profile view
        document.querySelector('#bottom-menu .menu-btn[data-view="profile"]').click();
      };
    });

    // Bottom menu navigation
    document.querySelectorAll('#bottom-menu .menu-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const view = btn.getAttribute('data-view');
        // Highlight active button (optional)
        document.querySelectorAll('#bottom-menu .menu-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (view === 'referral') {
        const referralLink = `https://t.me/testofcodebot?start=${currentUserId}`;
          document.getElementById('referral-link').value = referralLink;
          // Load user data to count referrals
          try {
            const res = await fetch(`${API_BASE}/api/users?user_id=${currentUserId}`);
            const user = res.ok ? await res.json() : {};
            const count = (user.referrals || []).length;
            const countLabel = translations[currentLanguage]['referral_count'] || 'Referrals: {0}';
            document.getElementById('referral-count').textContent = countLabel.replace('{0}', count);
          } catch (e) {
            console.error('Failed to load referral count', e);
            document.getElementById('referral-count').textContent = '';
          }
          showMenuView('referral');
        } else if (view === 'profile') {
          // fetch user data
          try {
            const res = await fetch(`${API_BASE}/api/users?user_id=${currentUserId}`);
            const user = res.ok ? await res.json() : {};
            populateProfile(user);
          } catch (e) {
            console.error('Failed to load profile', e);
          }
          showMenuView('profile');
        } else if (view === 'leaderboard') {
          try {
            const res = await fetch(`${API_BASE}/api/users`);
            const users = res.ok ? await res.json() : [];
            populateLeaderboard(users);
          } catch (e) {
            console.error('Failed to load leaderboard', e);
          }
          showMenuView('leaderboard');
        }
      });
    });

    // Copy referral link
    document.getElementById('copy-referral').addEventListener('click', copyReferral);
    // Send referral (placeholder – opens Telegram Web share if available)
    document.getElementById('send-referral').addEventListener('click', () => {
      const link = document.getElementById('referral-link').value;
      if (window.Telegram && Telegram.WebApp) {
        Telegram.WebApp.openTelegramLink(link);
      } else {
        alert('Telegram WebApp not available. Please copy the link manually.');
      }
    });
  });
})();