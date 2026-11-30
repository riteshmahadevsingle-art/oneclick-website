(() => {
  const SERVICE_ICONS = {
    'Wedding': '💍',
    'Pre-Wedding': '🌅',
    'Post-Wedding': '✨',
    'Ring Ceremony': '💎',
    'Photoshoot': '📸',
    'Candid': '😊',
    'Cinematic': '🎬',
    'Reels': '📱',
    'Car Delivery': '🚗',
    'Event Shoot': '🎉'
  };

  const MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const TIER_META = [
    { key: 'silver', label: '🥈 Silver Package', badge: '5% Half-Adv Off', css: 'tier-silver', btnClass: 'btn-ghost' },
    { key: 'gold', label: '🥇 Gold Package', badge: 'Most Chosen • 7% Off', css: 'tier-gold', btnClass: 'btn-outline-gold' },
    { key: 'diamond', label: '💎 Diamond Package', badge: 'VIP Royal • 8% Off', css: 'tier-diamond', btnClass: 'btn-gold' }
  ];

  const state = {
    settings: {},
    workflow: [],
    parts: [],
    services: [],
    portfolio: [],
    expandedServiceId: null,
    weddingTier: '',
    portfolioFilter: 'all',
    wizardStep: 1,
    selectedServices: new Set(),
    clientToken: localStorage.getItem('onefilm_client_token') || '',
    clientMobile: localStorage.getItem('onefilm_client_mobile') || '',
    adminToken: localStorage.getItem('onefilm_admin_token') || '',
    adminData: null,
    lastUnreadCount: null,
    pollTimer: null,
    utm: {}
  };

  const $ = (id) => document.getElementById(id);

  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.add('hidden'), 3600);
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function playNotificationChime() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1174, ctx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } catch {
      // ignore autoplay block
    }
  }

  function captureUtm() {
    const params = new URLSearchParams(window.location.search);
    const keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'fbclid'];
    const captured = {};
    keys.forEach((k) => {
      if (params.get(k)) captured[k] = params.get(k);
    });
    if (Object.keys(captured).length > 0) {
      localStorage.setItem('onefilm_utm', JSON.stringify(captured));
    }
    try {
      state.utm = JSON.parse(localStorage.getItem('onefilm_utm') || '{}');
    } catch {
      state.utm = {};
    }
  }

  function initMetaPixel(pixelId) {
    if (!pixelId || window._oneFilmPixelLoaded === pixelId) return;
    window._oneFilmPixelLoaded = pixelId;
    !(function (f, b, e, v, n, t, s) {
      if (f.fbq) return;
      n = f.fbq = function () {
        n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
      };
      if (!f._fbq) f._fbq = n;
      n.push = n;
      n.loaded = !0;
      n.version = '2.0';
      n.queue = [];
      t = b.createElement(e);
      t.async = !0;
      t.src = v;
      s = b.getElementsByTagName(e)[0];
      s.parentNode.insertBefore(t, s);
    })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('init', pixelId);
    window.fbq('track', 'PageView');
  }

  function trackMetaEvent(eventName, data = {}) {
    if (typeof window.fbq === 'function') {
      window.fbq('track', eventName, data);
    }
  }

  function fullPhoneDigits(number) {
    const digits = String(number || '8840886358').replace(/\D/g, '');
    return digits.length === 10 ? `91${digits}` : digits;
  }

  // Direct WhatsApp URL (opens WhatsApp app directly on mobile without wa.me Chrome intermediate)
  function waLink(number, text) {
    const full = fullPhoneDigits(number);
    const encoded = encodeURIComponent(text || '');
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    return isMobile
      ? `whatsapp://send?phone=${full}&text=${encoded}`
      : `https://api.whatsapp.com/send?phone=${full}&text=${encoded}`;
  }

  function attachDirectWaHandlers() {
    document.querySelectorAll('.direct-wa-link').forEach((anchor) => {
      if (anchor._waBound) return;
      anchor._waBound = true;
      anchor.addEventListener('click', (e) => {
        const href = anchor.getAttribute('href') || '';
        if (href.startsWith('whatsapp://')) {
          e.preventDefault();
          window.location.href = href;
        }
      });
    });
  }

  function telLink(number) {
    const digits = String(number || '').replace(/\D/g, '');
    const full = digits.length === 10 ? `+91${digits}` : `+${digits}`;
    return `tel:${full}`;
  }

  async function api(path, options = {}) {
    const res = await fetch(`/api${path}`, options);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Request failed');
    }
    return data;
  }

  function populateDaySelect() {
    const sel = $('inqDay');
    for (let d = 1; d <= 31; d += 1) {
      const opt = document.createElement('option');
      opt.value = String(d);
      opt.textContent = String(d);
      sel.appendChild(opt);
    }
  }

  function checkEarlyBirdOffer() {
    const mon = $('inqMonth').value;
    const yr = Number($('inqYear').value);
    if (!mon || !yr) {
      $('earlyBirdAlert').classList.add('hidden');
      return false;
    }
    const mIdx = MONTHS.indexOf(mon);
    const day = Number($('inqDay').value) || 15;
    const target = new Date(yr, mIdx, day);
    const now = new Date();
    const diffDays = (target - now) / (1000 * 60 * 60 * 24);
    const eligible = diffDays >= 85;
    $('earlyBirdAlert').classList.toggle('hidden', !eligible);
    return eligible;
  }

  function init3DCards() {
    if (window.matchMedia('(pointer: coarse)').matches) return;
    document.querySelectorAll('.card-3d, .tier-card, .workflow-card, .svc-overview-card').forEach((card) => {
      if (card._tiltBound) return;
      card._tiltBound = true;
      card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width - 0.5;
        const y = (e.clientY - rect.top) / rect.height - 0.5;
        card.style.transform = `perspective(900px) rotateY(${(x * 4).toFixed(2)}deg) rotateX(${(-y * 4).toFixed(2)}deg) translateY(-2px)`;
      });
      card.addEventListener('mouseleave', () => {
        card.style.transform = '';
      });
    });
  }

  // Order: 1. Work -> 2. Date -> 3. Budget -> 4. Location
  function goToWizardStep(step) {
    state.wizardStep = step;
    const labels = {
      1: 'Step 1 of 4 • Select Work',
      2: 'Step 2 of 4 • Event Date (Month & Year)',
      3: 'Step 3 of 4 • Your Budget',
      4: 'Step 4 of 4 • Event Location & Submit'
    };
    $('wizardStepLabel').textContent = labels[step] || labels[1];

    [1, 2, 3, 4].forEach((n) => {
      $(`wstep-${n}`).classList.toggle('hidden', n !== step);
    });

    $('wizardProgress').querySelectorAll('.wpill').forEach((pill) => {
      const pStep = Number(pill.getAttribute('data-step'));
      pill.classList.toggle('active', pStep === step);
      pill.classList.toggle('done', pStep < step);
    });

    if (step === 4) {
      updateWizardSummary();
    }
  }

  function getSelectedServicesList() {
    const list = Array.from(state.selectedServices).map((name) => {
      if (name === 'Wedding' && state.weddingTier) {
        return `Wedding (${state.weddingTier} Package)`;
      }
      return name;
    });
    const other = $('inqOtherService').value.trim();
    if (other) list.push(other);
    return list;
  }

  function getFormattedEventDate() {
    const day = $('inqDay').value;
    const mon = $('inqMonth').value;
    const yr = $('inqYear').value;
    return [day, mon, yr].filter(Boolean).join(' ');
  }

  function updateWizardSummary() {
    const svcs = getSelectedServicesList();
    const dt = getFormattedEventDate() || 'Date pending';
    const bdg = $('inqBudget').value.trim() || 'Budget pending';
    const early = checkEarlyBirdOffer() ? ' • Flat 5% Early-Bird' : '';
    const adv = $('halfAdvanceOpt').checked ? ' • 5%–8% Half-Advance Off' : '';
    $('wizardSummaryStrip').textContent = `${svcs.join(', ') || 'Select Work'} • ${dt} • ${bdg}${early}${adv}`;
  }

  function updateWeddingInlineVisibility() {
    const hasWedding = state.selectedServices.has('Wedding');
    $('weddingTierInline').classList.toggle('hidden', !hasWedding);
    $('weddingTierBtns').querySelectorAll('.tier-pick-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-tier') === state.weddingTier);
    });
  }

  async function loadBootstrap() {
    const data = await api('/bootstrap');
    state.settings = data.settings || {};
    state.workflow = data.workflow || [];
    state.parts = data.parts || [];
    state.services = data.services || [];
    state.portfolio = data.portfolio || [];

    const wa = state.settings.whatsappNumber || '8840886358';
    $('headerWaBtn').href = waLink(wa, 'Namaste Oneclick.com! I would like to inquire about a shoot.');
    $('heroWaLink').href = waLink(wa, 'Namaste Oneclick.com! I saw your website and want to book a shoot.');
    $('footerWaBtn').href = waLink(wa, 'Namaste Oneclick.com! I would like to connect on WhatsApp.');
    $('stickyWaBtn').href = waLink(wa, 'Namaste Oneclick.com! I would like to inquire about a shoot.');
    attachDirectWaHandlers();

    initMetaPixel(state.settings.metaPixelId);
    renderWorkflow();
    renderServices();
    renderServiceCheckboxes();
    renderPortfolio();
    init3DCards();
  }

  function renderWorkflow() {
    $('workflowGrid').innerHTML = state.workflow
      .map(
        (w) => `
      <article class="workflow-card card-3d">
        <div class="workflow-step">${escapeHtml(w.step)}</div>
        <h3>${escapeHtml(w.title)}</h3>
        <div class="workflow-sub">${escapeHtml(w.subtitle)}</div>
        <p>${escapeHtml(w.description)}</p>
      </article>
    `
      )
      .join('');
  }

  // Services Overview Grid (Silver, Gold, Diamond hidden until user clicks Wedding or any service!)
  function renderServices() {
    $('servicesGrid').innerHTML = state.services
      .map((svc) => {
        const icon = SERVICE_ICONS[svc.name] || '✦';
        const isActive = state.expandedServiceId === svc.id;
        const btnLabel =
          svc.id === 'wedding'
            ? 'View Silver • Gold • Diamond →'
            : 'Choose Package Options →';
        return `
          <article class="svc-overview-card card-3d ${isActive ? 'active-svc' : ''}" data-svc-id="${escapeHtml(svc.id)}">
            <div>
              <span class="service-turnaround">⏱ ${escapeHtml(svc.turnaround)}</span>
              <h3>${icon} ${escapeHtml(svc.name)}</h3>
              <p>${escapeHtml(svc.description)}</p>
            </div>
            <button type="button" class="btn ${isActive ? 'btn-gold' : 'btn-outline-gold'} btn-sm btn-block">
              ${btnLabel}
            </button>
          </article>
        `;
      })
      .join('');

    document.querySelectorAll('.svc-overview-card').forEach((card) => {
      card.addEventListener('click', () => {
        const svcId = card.getAttribute('data-svc-id');
        openPackageDrawer(svcId);
      });
    });

    if (state.expandedServiceId) {
      renderPackageDrawer(state.expandedServiceId);
    }

    init3DCards();
  }

  function openPackageDrawer(svcId) {
    state.expandedServiceId = svcId;
    renderServices();
    renderPackageDrawer(svcId);
    $('servicePackageDrawer').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function renderPackageDrawer(svcId) {
    const svc = state.services.find((s) => s.id === svcId);
    if (!svc) {
      $('servicePackageDrawer').classList.add('hidden');
      return;
    }

    const icon = SERVICE_ICONS[svc.name] || '✦';
    $('drawerServiceBadge').textContent = `3 Exclusive Tiers • ${svc.turnaround}`;
    $('drawerServiceTitle').textContent = `${icon} ${svc.name} — Choose Silver, Gold, or Diamond`;
    $('drawerServiceDesc').textContent = svc.description;

    const pkgs = svc.packages || {};
    $('drawerTierCards').innerHTML = TIER_META.map((tier) => {
      const items = pkgs[tier.key] || [];
      const tierTitle = tier.key.charAt(0).toUpperCase() + tier.key.slice(1);
      return `
        <div class="tier-card ${tier.css} card-3d">
          <div>
            <div class="tier-head-row">
              <span class="tier-badge">${tier.label}</span>
              <span class="tier-popular-tag">${tier.badge}</span>
            </div>
            <ul class="tier-list">
              ${items.map((pt) => `<li>${escapeHtml(pt)}</li>`).join('')}
            </ul>
          </div>
          <button type="button" class="btn ${tier.btnClass} btn-block choose-tier-btn" data-service="${escapeHtml(svc.name)}" data-tier="${escapeHtml(tierTitle)}">
            Choose ${escapeHtml(tierTitle)} &rarr;
          </button>
        </div>
      `;
    }).join('');

    $('servicePackageDrawer').classList.remove('hidden');

    document.querySelectorAll('.choose-tier-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const svcName = btn.getAttribute('data-service');
        const tierName = btn.getAttribute('data-tier');
        state.selectedServices.add(svcName);
        if (svcName === 'Wedding') {
          state.weddingTier = tierName;
        }
        renderServiceCheckboxes();
        $('inqBudget').value = `${tierName} Package`;
        goToWizardStep(1);
        trackMetaEvent('ViewContent', { content_name: `${svcName} - ${tierName}` });
        $('top').scrollIntoView({ behavior: 'smooth' });
        showToast(`${svcName} (${tierName} Package) selected!`);
      });
    });

    init3DCards();
  }

  $('closePackageDrawerBtn').addEventListener('click', () => {
    state.expandedServiceId = null;
    $('servicePackageDrawer').classList.add('hidden');
    renderServices();
  });

  function renderServiceCheckboxes() {
    $('serviceCheckboxes').innerHTML = state.services
      .map((svc) => {
        const checked = state.selectedServices.has(svc.name);
        const icon = SERVICE_ICONS[svc.name] || '✦';
        return `
          <label class="wizard-opt ${checked ? 'checked' : ''}">
            <input type="checkbox" value="${escapeHtml(svc.name)}" ${checked ? 'checked' : ''} />
            <span>${icon}</span>
            <span>${escapeHtml(svc.name)}</span>
          </label>
        `;
      })
      .join('');

    $('serviceCheckboxes').querySelectorAll('input[type="checkbox"]').forEach((cb) => {
      cb.addEventListener('change', () => {
        if (cb.checked) state.selectedServices.add(cb.value);
        else {
          state.selectedServices.delete(cb.value);
          if (cb.value === 'Wedding') state.weddingTier = '';
        }
        cb.closest('.wizard-opt').classList.toggle('checked', cb.checked);
        updateWeddingInlineVisibility();
      });
    });

    updateWeddingInlineVisibility();
  }

  $('weddingTierBtns').querySelectorAll('.tier-pick-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tier = btn.getAttribute('data-tier');
      state.weddingTier = tier;
      $('inqBudget').value = `${tier} Package`;
      updateWeddingInlineVisibility();
      showToast(`Wedding ${tier} Package selected!`);
    });
  });

  $('heroStartBookingBtn').addEventListener('click', () => {
    goToWizardStep(1);
    $('wizardCard').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  function renderPortfolio() {
    const f = state.portfolioFilter;
    const items = state.portfolio.filter((item) => {
      if (f === 'all') return true;
      if (f === 'photo' || f === 'video') return item.mediaType === f;
      return item.part === f;
    });

    if (items.length === 0) {
      $('portfolioGrid').innerHTML = `<p class="hint-text">No uploads in this category yet.</p>`;
      return;
    }

    $('portfolioGrid').innerHTML = items
      .map((item) => {
        const mediaEl =
          item.mediaType === 'video'
            ? `<video src="${escapeHtml(item.url)}" muted playsinline preload="metadata"></video>`
            : `<img src="${escapeHtml(item.url)}" alt="${escapeHtml(item.title)}" loading="lazy" />`;

        return `
          <article class="portfolio-card card-3d">
            <div class="portfolio-thumb" data-media-id="${escapeHtml(item.id)}">
              ${mediaEl}
              <span class="media-type-pill">${item.mediaType === 'video' ? '▶ Video' : '📷 Photo'}</span>
            </div>
            <div class="portfolio-body">
              <div class="portfolio-meta">${escapeHtml(item.category)}</div>
              <h4>${escapeHtml(item.title)}</h4>
              <p>${escapeHtml(item.caption || '')}</p>
            </div>
          </article>
        `;
      })
      .join('');

    document.querySelectorAll('.portfolio-thumb').forEach((thumb) => {
      thumb.addEventListener('click', () => {
        const id = thumb.getAttribute('data-media-id');
        const item = state.portfolio.find((m) => m.id === id);
        if (!item) return;
        $('lightboxTitle').textContent = item.title;
        $('lightboxDesc').textContent = item.caption || '';
        $('lightboxMedia').innerHTML =
          item.mediaType === 'video'
            ? `<video src="${escapeHtml(item.url)}" controls autoplay playsinline></video>`
            : `<img src="${escapeHtml(item.url)}" alt="${escapeHtml(item.title)}" />`;
        $('lightboxModal').classList.remove('hidden');
      });
    });
  }

  function renderClientPortal(mobile, inquiries, albums = [], name = '') {
    const displayLabel = name ? `${name} (+91 ${mobile})` : `+91 ${mobile}`;
    $('clientPortalMobile').textContent = displayLabel;
    $('clientPortalBox').classList.remove('hidden');
    if (!$('inqMobile').value) $('inqMobile').value = mobile;

    // Also unlock Photo Delivery Gallery right below Start Booking
    $('photoPortalAuthBox').classList.add('hidden');
    $('photoPortalGalleryBox').classList.remove('hidden');
    $('photoPortalIdentity').textContent = displayLabel;
    renderClientAlbums(albums);

    if (!inquiries || inquiries.length === 0) {
      $('clientInquiriesList').innerHTML = `<p class="hint-text">No bookings found for this number yet. Submit a new booking above!</p>`;
      return;
    }

    $('clientInquiriesList').innerHTML = inquiries
      .map(
        (inq) => `
      <div class="client-inq-card">
        <div class="inq-head">
          <strong>${escapeHtml(inq.id)}</strong>
          <span class="status-pill">${escapeHtml(inq.status)}</span>
        </div>
        <div class="hint-text">
          <strong>Work:</strong> ${escapeHtml((inq.services || []).join(', '))}<br/>
          <strong>Date:</strong> ${escapeHtml(inq.eventDate)} &bull; <strong>Budget:</strong> ${escapeHtml(inq.budget)}<br/>
          <strong>Location:</strong> ${escapeHtml(inq.location)}
        </div>
        ${
          (inq.replies || []).length > 0
            ? inq.replies
                .map(
                  (r) => `
              <div class="reply-bubble">
                <strong>Oneclick.com Reply:</strong> ${escapeHtml(r.message)}
              </div>
            `
                )
                .join('')
            : `<div class="hint-text" style="margin-top:8px;">Waiting for studio reply...</div>`
        }
      </div>
    `
      )
      .join('');
  }

  function renderClientAlbums(albums) {
    if (!albums || albums.length === 0) {
      $('clientAlbumsContainer').innerHTML = `
        <div class="client-album-box">
          <p class="hint-text">Your mobile number is registered and verified! Once our studio uploads your shoot photos, they will appear right here for 1-click download.</p>
        </div>
      `;
      return;
    }

    $('clientAlbumsContainer').innerHTML = albums
      .map((alb) => {
        const photos = alb.photos || [];
        const hasGoogle = Boolean(alb.googleLink);
        return `
          <div class="client-album-box">
            <div class="album-top-bar">
              <div>
                <h4>${escapeHtml(alb.albumTitle)}</h4>
                <span class="hint-text">${photos.length} Photo(s) Ready</span>
              </div>
              <div class="album-top-actions">
                ${
                  hasGoogle
                    ? `<a href="${escapeHtml(alb.googleLink)}" target="_blank" rel="noopener" class="btn btn-wa btn-sm">☁️ 1-Click Google Download</a>`
                    : ''
                }
                ${
                  photos.length > 0
                    ? `<button type="button" class="btn btn-gold btn-sm download-all-album-btn" data-album-id="${escapeHtml(alb.id)}">⬇️ Download All (${photos.length})</button>`
                    : ''
                }
              </div>
            </div>
            ${
              photos.length > 0
                ? `<div class="client-photos-grid">
                    ${photos
                      .map((p) => {
                        const dlUrl = `/api/client/photos/${encodeURIComponent(p.id)}/download?token=${encodeURIComponent(state.clientToken)}`;
                        return `
                          <div class="client-photo-tile">
                            <img src="${escapeHtml(p.url)}" alt="${escapeHtml(p.filename)}" class="client-photo-preview" data-url="${escapeHtml(p.url)}" data-title="${escapeHtml(alb.albumTitle)}" loading="lazy" />
                            <div class="client-photo-tile-foot">
                              <a href="${dlUrl}" download="${escapeHtml(p.filename)}" class="btn btn-outline-gold btn-xs btn-block">⬇️ 1-Click Download</a>
                            </div>
                          </div>
                        `;
                      })
                      .join('')}
                  </div>`
                : `<p class="hint-text">Use the Google Download button above to download your full-resolution album in 1 click.</p>`
            }
          </div>
        `;
      })
      .join('');

    document.querySelectorAll('.client-photo-preview').forEach((img) => {
      img.addEventListener('click', () => {
        $('lightboxTitle').textContent = img.getAttribute('data-title') || 'Your Photo';
        $('lightboxDesc').textContent = '';
        $('lightboxMedia').innerHTML = `<img src="${escapeHtml(img.getAttribute('data-url'))}" alt="Client photo" />`;
        $('lightboxModal').classList.remove('hidden');
      });
    });

    document.querySelectorAll('.download-all-album-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const box = btn.closest('.client-album-box');
        const links = Array.from(box.querySelectorAll('.client-photo-tile-foot a'));
        links.forEach((a, idx) => {
          setTimeout(() => {
            const tmp = document.createElement('a');
            tmp.href = a.href;
            tmp.download = a.getAttribute('download') || `photo-${idx + 1}.jpg`;
            document.body.appendChild(tmp);
            tmp.click();
            tmp.remove();
          }, idx * 280);
        });
        showToast(`Downloading ${links.length} photo(s) in 1 click!`);
      });
    });
  }

  function logoutClientSession() {
    state.clientToken = '';
    state.clientMobile = '';
    localStorage.removeItem('onefilm_client_token');
    localStorage.removeItem('onefilm_client_mobile');
    $('clientPortalBox').classList.add('hidden');
    $('loginMobileInput').value = '';
    $('photoPortalGalleryBox').classList.add('hidden');
    $('photoPortalAuthBox').classList.remove('hidden');
    $('photoLoginMobile').value = '';
    showToast('Switched client number.');
  }

  async function restoreClientSession() {
    if (!state.clientToken) return;
    try {
      const data = await api('/client/inquiries', {
        headers: { Authorization: `Bearer ${state.clientToken}` }
      });
      state.clientMobile = data.mobile;
      renderClientPortal(data.mobile, data.inquiries, data.clientAlbums || [], data.name || '');
    } catch {
      state.clientToken = '';
      localStorage.removeItem('onefilm_client_token');
    }
  }

  // Photo Portal Auth Tabs (Login / Register)
  $('photoAuthTabs').querySelectorAll('.tab-btn').forEach((tab) => {
    tab.addEventListener('click', () => {
      $('photoAuthTabs').querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      tab.classList.add('active');
      const mode = tab.getAttribute('data-patab');
      $('photoLoginForm').classList.toggle('hidden', mode !== 'login');
      $('photoRegisterForm').classList.toggle('hidden', mode !== 'register');
    });
  });

  async function handleClientMobileLogin(mobile) {
    const data = await api('/client/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile })
    });
    state.clientToken = data.token;
    state.clientMobile = data.mobile;
    localStorage.setItem('onefilm_client_token', data.token);
    localStorage.setItem('onefilm_client_mobile', data.mobile);
    renderClientPortal(data.mobile, data.inquiries, data.clientAlbums || [], data.name || '');
    showToast(`Welcome +91 ${data.mobile}!`);
  }

  $('photoLoginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await handleClientMobileLogin($('photoLoginMobile').value.trim());
    } catch (err) {
      showToast(err.message);
    }
  });

  $('photoRegisterForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const data = await api('/client/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: $('photoRegName').value.trim(),
          mobile: $('photoRegMobile').value.trim()
        })
      });
      state.clientToken = data.token;
      state.clientMobile = data.mobile;
      localStorage.setItem('onefilm_client_token', data.token);
      localStorage.setItem('onefilm_client_mobile', data.mobile);
      renderClientPortal(data.mobile, data.inquiries, data.clientAlbums || [], data.name || '');
      showToast(`Registered & logged in as ${data.name}!`);
    } catch (err) {
      showToast(err.message);
    }
  });

  $('photoPortalLogoutBtn').addEventListener('click', logoutClientSession);

  // Wizard Step Navigation (1. Work -> 2. Date -> 3. Budget -> 4. Location)
  $('nextToStep2').addEventListener('click', () => {
    if (getSelectedServicesList().length === 0) {
      showToast('Please select at least one work/service first!');
      return;
    }
    if (state.selectedServices.has('Wedding') && !state.weddingTier) {
      showToast('Please choose Silver, Gold, or Diamond for your Wedding package!');
      return;
    }
    goToWizardStep(2);
  });

  $('inqMonth').addEventListener('change', checkEarlyBirdOffer);
  $('inqYear').addEventListener('change', checkEarlyBirdOffer);
  $('inqDay').addEventListener('change', checkEarlyBirdOffer);

  $('nextToStep3').addEventListener('click', () => {
    if (!$('inqMonth').value) {
      showToast('Please select your event Month.');
      $('inqMonth').focus();
      return;
    }
    goToWizardStep(3);
  });

  $('nextToStep4').addEventListener('click', () => {
    if (!$('inqBudget').value.trim()) {
      showToast('Please select a package or enter your budget.');
      $('inqBudget').focus();
      return;
    }
    goToWizardStep(4);
    setTimeout(() => $('inqLocation').focus(), 100);
  });

  document.querySelectorAll('[data-goto]').forEach((btn) => {
    btn.addEventListener('click', () => goToWizardStep(Number(btn.getAttribute('data-goto'))));
  });

  $('wizardProgress').querySelectorAll('.wpill').forEach((pill) => {
    pill.addEventListener('click', () => {
      const target = Number(pill.getAttribute('data-step'));
      if (target > 1 && getSelectedServicesList().length === 0) {
        showToast('Please select your work in Step 1 first.');
        return;
      }
      if (target > 2 && !$('inqMonth').value) {
        goToWizardStep(2);
        showToast('Please select Month and Year in Step 2 first.');
        return;
      }
      if (target > 3 && !$('inqBudget').value.trim()) {
        goToWizardStep(3);
        showToast('Please enter or select your budget in Step 3 first.');
        return;
      }
      goToWizardStep(target);
    });
  });

  // Client Login Form (Mobile Only)
  $('clientLoginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await handleClientMobileLogin($('loginMobileInput').value.trim());
    } catch (err) {
      showToast(err.message);
    }
  });

  $('clientLogoutBtn').addEventListener('click', logoutClientSession);

  $('navClientLoginBtn').addEventListener('click', () => {
    $('client-login').scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => $('loginMobileInput').focus(), 400);
  });

  // Budget Preset Chips
  $('budgetPresets').querySelectorAll('.preset-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      $('budgetPresets').querySelectorAll('.preset-chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      $('inqBudget').value = chip.getAttribute('data-budget');
    });
  });

  // Client Inquiry Submission
  $('inquiryForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const services = getSelectedServicesList();
    if (services.length === 0) {
      goToWizardStep(1);
      showToast('Please select at least one work/service.');
      return;
    }
    const eventMonth = $('inqMonth').value;
    const eventYear = $('inqYear').value;
    const eventDay = $('inqDay').value;
    if (!eventMonth || !eventYear) {
      goToWizardStep(2);
      showToast('Please select Month and Year.');
      return;
    }
    const budget = $('inqBudget').value.trim();
    if (!budget) {
      goToWizardStep(3);
      showToast('Please enter or select your budget.');
      return;
    }
    const location = $('inqLocation').value.trim();
    if (!location) {
      showToast('Please enter your event location.');
      $('inqLocation').focus();
      return;
    }

    const offerTags = [];
    if ($('halfAdvanceOpt').checked) offerTags.push('Half Advance 5%-8% Off');
    if (checkEarlyBirdOffer()) offerTags.push('3-Month Early Bird Flat 5% Off');
    if (services.length >= 2) offerTags.push('Combo Free Bonus Reels');
    const userNotes = $('inqNotes').value.trim();
    const combinedNotes = [userNotes, offerTags.length ? `Offers: ${offerTags.join(', ')}` : ''].filter(Boolean).join(' | ');

    const payload = {
      name: $('inqName').value.trim(),
      mobile: $('inqMobile').value.trim(),
      services,
      budget,
      eventDay,
      eventMonth,
      eventYear,
      eventDate: getFormattedEventDate(),
      location,
      notes: combinedNotes,
      utm: state.utm
    };

    try {
      $('submitInquiryBtn').disabled = true;
      const data = await api('/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      trackMetaEvent('Lead', {
        content_name: payload.services.join(', ')
      });

      state.clientToken = data.clientToken;
      state.clientMobile = data.inquiry.mobile;
      localStorage.setItem('onefilm_client_token', data.clientToken);
      localStorage.setItem('onefilm_client_mobile', data.inquiry.mobile);

      const waMsg = `Namaste Oneclick.com! I submitted a booking (${data.inquiry.id}).\nWork: ${services.join(', ')}\nDate: ${payload.eventDate}\nBudget: ${budget}\nLocation: ${location}${offerTags.length ? `\nOffers: ${offerTags.join(', ')}` : ''}`;
      $('successWaBtn').href = waLink(state.settings.whatsappNumber, waMsg);
      attachDirectWaHandlers();

      $('inquiryForm').classList.add('hidden');
      $('wizardProgress').classList.add('hidden');
      $('inquirySuccessBox').classList.remove('hidden');

      await restoreClientSession();
      showToast('Notification sent to Oneclick.com Inbox!');
    } catch (err) {
      showToast(err.message);
    } finally {
      $('submitInquiryBtn').disabled = false;
    }
  });

  $('submitAnotherBtn').addEventListener('click', () => {
    $('inquiryForm').reset();
    state.selectedServices.clear();
    state.weddingTier = '';
    renderServiceCheckboxes();
    $('earlyBirdAlert').classList.add('hidden');
    $('budgetPresets').querySelectorAll('.preset-chip').forEach((c) => c.classList.remove('active'));
    $('inquirySuccessBox').classList.add('hidden');
    $('inquiryForm').classList.remove('hidden');
    $('wizardProgress').classList.remove('hidden');
    goToWizardStep(1);
  });

  // Portfolio Filters
  $('portfolioFilters').querySelectorAll('.chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      $('portfolioFilters').querySelectorAll('.chip').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.portfolioFilter = btn.getAttribute('data-filter');
      renderPortfolio();
    });
  });

  // Modals Close
  document.querySelectorAll('[data-close]').forEach((el) => {
    el.addEventListener('click', () => {
      const target = el.getAttribute('data-close');
      $(target).classList.add('hidden');
      if (target === 'lightboxModal') $('lightboxMedia').innerHTML = '';
    });
  });

  // ================= OWNER NOTIFICATION INBOX & ADMIN =================
  function updateHeaderUnreadBadge(count) {
    const badge = $('headerUnreadBadge');
    if (!state.adminToken || !count) {
      badge.classList.add('hidden');
      badge.textContent = '0';
    } else {
      badge.textContent = String(count);
      badge.classList.remove('hidden');
    }
  }

  async function pollOwnerInbox() {
    if (!state.adminToken) return;
    try {
      const summary = await api('/admin/inbox-summary', {
        headers: { Authorization: `Bearer ${state.adminToken}` }
      });
      const unread = summary.unreadCount || 0;
      updateHeaderUnreadBadge(unread);
      if (state.lastUnreadCount !== null && unread > state.lastUnreadCount) {
        const latest = summary.latestInquiry;
        playNotificationChime();
        const msg = latest
          ? `New Client: ${latest.name} (${(latest.services || []).join(', ')}) — ${latest.location}`
          : 'New client inquiry arrived in your inbox!';
        showToast(`🔔 ${msg}`);
        if (window.Notification && Notification.permission === 'granted') {
          new Notification('Oneclick.com — New Lead Notification', { body: msg });
        }
        if (!$('adminModal').classList.contains('hidden')) {
          await loadAdminDashboard();
        }
      }
      state.lastUnreadCount = unread;
    } catch {
      // ignore transient poll error
    }
  }

  function startInboxPolling() {
    clearInterval(state.pollTimer);
    if (!state.adminToken) return;
    pollOwnerInbox();
    state.pollTimer = setInterval(pollOwnerInbox, 10000);
  }

  function openAdminModal() {
    $('adminModal').classList.remove('hidden');
    if (state.adminToken) {
      loadAdminDashboard();
    } else {
      $('adminLoginView').classList.remove('hidden');
      $('adminDashboardView').classList.add('hidden');
      $('adminLogoutBtn').classList.add('hidden');
    }
  }

  $('openAdminBtn').addEventListener('click', openAdminModal);
  $('footerAdminBtn').addEventListener('click', openAdminModal);

  $('adminLoginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const data = await api('/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: $('adminPasswordInput').value })
      });
      state.adminToken = data.token;
      localStorage.setItem('onefilm_admin_token', data.token);
      $('adminPasswordInput').value = '';
      await loadAdminDashboard();
      startInboxPolling();
      showToast('Owner Notification Inbox Unlocked!');
    } catch (err) {
      showToast(err.message);
    }
  });

  $('adminLogoutBtn').addEventListener('click', () => {
    state.adminToken = '';
    state.lastUnreadCount = null;
    clearInterval(state.pollTimer);
    localStorage.removeItem('onefilm_admin_token');
    updateHeaderUnreadBadge(0);
    $('adminLoginView').classList.remove('hidden');
    $('adminDashboardView').classList.add('hidden');
    $('adminLogoutBtn').classList.add('hidden');
    showToast('Owner logged out.');
  });

  async function loadAdminDashboard() {
    try {
      const data = await api('/admin/dashboard', {
        headers: { Authorization: `Bearer ${state.adminToken}` }
      });
      state.adminData = data;
      state.lastUnreadCount = data.unreadCount || 0;
      updateHeaderUnreadBadge(state.lastUnreadCount);
      $('adminLoginView').classList.add('hidden');
      $('adminDashboardView').classList.remove('hidden');
      $('adminLogoutBtn').classList.remove('hidden');
      renderAdminLeads();
      renderAdminClientPhotos();
      renderAdminMedia();
      renderAdminSettings();
    } catch {
      state.adminToken = '';
      localStorage.removeItem('onefilm_admin_token');
      updateHeaderUnreadBadge(0);
      $('adminLoginView').classList.remove('hidden');
      $('adminDashboardView').classList.add('hidden');
    }
  }

  document.querySelectorAll('.admin-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.admin-tab').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      const id = tab.getAttribute('data-atab');
      document.querySelectorAll('.admin-tab-pane').forEach((p) => p.classList.add('hidden'));
      $(`atab-${id}`).classList.remove('hidden');
    });
  });

  $('markAllReadBtn').addEventListener('click', async () => {
    try {
      await api('/admin/inquiries/mark-all-read', {
        method: 'POST',
        headers: { Authorization: `Bearer ${state.adminToken}` }
      });
      await loadAdminDashboard();
      showToast('All inbox notifications marked as read.');
    } catch (err) {
      showToast(err.message);
    }
  });

  $('enableAlertsBtn').addEventListener('click', async () => {
    playNotificationChime();
    if (!window.Notification) {
      showToast('Sound alert enabled in this tab!');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      new Notification('Oneclick.com Alerts Enabled', {
        body: 'You will receive instant notifications whenever a new client inquiry arrives.'
      });
      showToast('Live browser notifications & sound enabled!');
    } else {
      showToast('Sound alert active; browser notification permission is blocked.');
    }
  });

  function renderAdminLeads() {
    const allLeads = (state.adminData && state.adminData.inquiries) || [];
    const unreadCount = allLeads.filter((i) => i.isRead === false).length;
    $('leadCountBadge').textContent = allLeads.length;
    $('unreadCountBadge').textContent = unreadCount;

    const q = $('leadSearchInput').value.trim().toLowerCase();
    const statusFilter = $('leadStatusFilter').value;

    const filtered = allLeads.filter((inq) => {
      if (statusFilter === 'unread' && inq.isRead !== false) return false;
      if (statusFilter !== 'all' && statusFilter !== 'unread' && inq.status !== statusFilter) return false;
      if (!q) return true;
      const hay = `${inq.name} ${inq.mobile} ${inq.location} ${inq.eventDate} ${(inq.services || []).join(' ')} ${inq.budget}`.toLowerCase();
      return hay.includes(q);
    });

    if (filtered.length === 0) {
      $('adminLeadsList').innerHTML = `<p class="hint-text">No matching notifications in inbox yet.</p>`;
      return;
    }

    $('adminLeadsList').innerHTML = filtered
      .map((inq) => {
        const isUnread = inq.isRead === false;
        const defaultReply = `Namaste ${inq.name}! Thanks for contacting Oneclick.com. We received your inquiry for ${inq.services.join(', ')} (${inq.eventDate}, ${inq.location}, Budget: ${inq.budget}).`;
        const utmText = inq.utm && inq.utm.utm_source ? `📣 Ad: ${inq.utm.utm_source} ${inq.utm.utm_campaign || ''}` : 'Direct Website';
        return `
          <div class="lead-card ${isUnread ? 'unread-lead' : ''}" data-inq-id="${escapeHtml(inq.id)}">
            <div class="lead-top">
              <div>
                <strong>${escapeHtml(inq.name)}</strong> &bull; <span class="gold">+91 ${escapeHtml(inq.mobile)}</span>
                ${isUnread ? '<span class="new-notif-badge">New</span>' : ''}
                <span class="meta-tag" style="margin-left:8px;">${escapeHtml(utmText)}</span>
              </div>
              <select class="lead-status-select" data-id="${escapeHtml(inq.id)}" style="width:auto;">
                ${['New', 'Contacted', 'Confirmed', 'Completed']
                  .map((st) => `<option value="${st}" ${inq.status === st ? 'selected' : ''}>${st}</option>`)
                  .join('')}
              </select>
            </div>

            <div class="lead-meta-grid">
              <div><strong>Work:</strong> ${escapeHtml((inq.services || []).join(', '))}</div>
              <div><strong>Date (Month/Year):</strong> ${escapeHtml(inq.eventDate)}</div>
              <div><strong>Budget / Package:</strong> ${escapeHtml(inq.budget)}</div>
              <div><strong>Location:</strong> ${escapeHtml(inq.location)}</div>
            </div>
            ${inq.notes ? `<p class="hint-text" style="margin-bottom:10px;"><strong>Offers / Notes:</strong> ${escapeHtml(inq.notes)}</p>` : ''}

            <div class="lead-actions">
              <a href="${telLink(inq.mobile)}" class="btn btn-call btn-sm">📞 1-Click Call Client</a>
              <a href="${waLink(inq.mobile, defaultReply)}" target="_blank" rel="noopener" class="btn btn-wa btn-sm direct-wa-link">💬 1-Click WhatsApp Reply</a>
              ${
                isUnread
                  ? `<button type="button" class="btn btn-ghost btn-sm mark-read-btn" data-id="${escapeHtml(inq.id)}">✓ Mark Read</button>`
                  : ''
              }
              <button type="button" class="btn btn-danger btn-sm delete-lead-btn" data-id="${escapeHtml(inq.id)}">Delete</button>
            </div>

            <div class="lead-reply-box">
              <input type="text" class="reply-input" placeholder="Write a message reply for the client portal..." />
              <button type="button" class="btn btn-outline-gold btn-sm send-reply-btn" data-id="${escapeHtml(inq.id)}" data-mobile="${escapeHtml(inq.mobile)}">Send Website Reply</button>
              <button type="button" class="btn btn-wa btn-sm send-reply-wa-btn" data-id="${escapeHtml(inq.id)}" data-mobile="${escapeHtml(inq.mobile)}">Reply + Open WhatsApp</button>
            </div>

            ${(inq.replies || [])
              .map(
                (r) => `
              <div class="reply-bubble">
                <strong>Sent Reply:</strong> ${escapeHtml(r.message)}
              </div>
            `
              )
              .join('')}
          </div>
        `;
      })
      .join('');

    attachDirectWaHandlers();

    document.querySelectorAll('.mark-read-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await api(`/admin/inquiries/${btn.getAttribute('data-id')}`, {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${state.adminToken}`
            },
            body: JSON.stringify({ isRead: true })
          });
          await loadAdminDashboard();
        } catch (err) {
          showToast(err.message);
        }
      });
    });

    document.querySelectorAll('.lead-status-select').forEach((sel) => {
      sel.addEventListener('change', async () => {
        try {
          await api(`/admin/inquiries/${sel.getAttribute('data-id')}`, {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${state.adminToken}`
            },
            body: JSON.stringify({ status: sel.value, isRead: true })
          });
          await loadAdminDashboard();
          showToast('Lead status updated');
        } catch (err) {
          showToast(err.message);
        }
      });
    });

    document.querySelectorAll('.delete-lead-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await api(`/admin/inquiries/${btn.getAttribute('data-id')}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${state.adminToken}` }
          });
          await loadAdminDashboard();
          showToast('Lead deleted');
        } catch (err) {
          showToast(err.message);
        }
      });
    });

    async function handleReply(btn, alsoOpenWa) {
      const card = btn.closest('.lead-card');
      const input = card.querySelector('.reply-input');
      const message = input.value.trim();
      if (!message) {
        showToast('Please enter a reply message first.');
        return;
      }
      const id = btn.getAttribute('data-id');
      const mobile = btn.getAttribute('data-mobile');
      try {
        await api(`/admin/inquiries/${id}/reply`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${state.adminToken}`
          },
          body: JSON.stringify({ message, status: 'Contacted' })
        });
        if (alsoOpenWa) {
          window.open(waLink(mobile, message), '_blank', 'noopener');
        }
        await loadAdminDashboard();
        showToast('Reply saved for client!');
      } catch (err) {
        showToast(err.message);
      }
    }

    document.querySelectorAll('.send-reply-btn').forEach((b) => b.addEventListener('click', () => handleReply(b, false)));
    document.querySelectorAll('.send-reply-wa-btn').forEach((b) => b.addEventListener('click', () => handleReply(b, true)));
  }

  $('leadSearchInput').addEventListener('input', renderAdminLeads);
  $('leadStatusFilter').addEventListener('change', renderAdminLeads);

  function renderAdminClientPhotos() {
    const albums = (state.adminData && state.adminData.clientAlbums) || [];
    const clients = (state.adminData && state.adminData.clients) || [];
    const inquiries = (state.adminData && state.adminData.inquiries) || [];
    $('clientAlbumCountBadge').textContent = albums.length;

    // Populate quick-pick client dropdown from registered clients + inquiries
    const map = new Map();
    clients.forEach((c) => map.set(c.mobile, c.name || `Client ${c.mobile.slice(-4)}`));
    inquiries.forEach((i) => {
      if (!map.has(i.mobile)) map.set(i.mobile, i.name || `Client ${i.mobile.slice(-4)}`);
    });
    const sel = $('cpSelectClient');
    const prev = sel.value;
    sel.innerHTML = `<option value="">-- Select a client or enter mobile below --</option>` +
      Array.from(map.entries())
        .map(([mob, nm]) => `<option value="${escapeHtml(mob)}" data-name="${escapeHtml(nm)}">${escapeHtml(nm)} (+91 ${escapeHtml(mob)})</option>`)
        .join('');
    if (prev) sel.value = prev;

    if (albums.length === 0) {
      $('adminClientAlbumsList').innerHTML = `<p class="hint-text">No client albums delivered yet.</p>`;
      return;
    }

    $('adminClientAlbumsList').innerHTML = albums
      .map((alb) => {
        const photos = alb.photos || [];
        const notifyMsg = `Namaste ${alb.clientName}! Your shoot photos ("${alb.albumTitle}") are ready on Oneclick.com! Open ${getPublicShareUrl()}#client-photos and log in with your mobile number to download in 1 click.`;
        return `
          <div class="lead-card">
            <div class="lead-top">
              <div>
                <strong>${escapeHtml(alb.albumTitle)}</strong> &bull;
                <span>${escapeHtml(alb.clientName)} (+91 ${escapeHtml(alb.clientMobile)})</span>
              </div>
              <span class="status-pill">${photos.length} Photo(s)${alb.googleLink ? ' + Google Link' : ''}</span>
            </div>
            <div class="lead-actions">
              <a href="${waLink(alb.clientMobile, notifyMsg)}" target="_blank" rel="noopener" class="btn btn-wa btn-sm direct-wa-link">💬 Notify Client on WhatsApp</a>
              ${
                alb.googleLink
                  ? `<a href="${escapeHtml(alb.googleLink)}" target="_blank" rel="noopener" class="btn btn-outline-gold btn-sm">☁️ Open Google Link</a>`
                  : ''
              }
              <button type="button" class="btn btn-danger btn-sm delete-client-album-btn" data-id="${escapeHtml(alb.id)}">Delete Album</button>
            </div>
          </div>
        `;
      })
      .join('');

    attachDirectWaHandlers();

    document.querySelectorAll('.delete-client-album-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await api(`/admin/client-photos/${btn.getAttribute('data-id')}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${state.adminToken}` }
          });
          await loadAdminDashboard();
          await restoreClientSession();
          showToast('Client album deleted.');
        } catch (err) {
          showToast(err.message);
        }
      });
    });
  }

  $('cpSelectClient').addEventListener('change', () => {
    const sel = $('cpSelectClient');
    const opt = sel.options[sel.selectedIndex];
    if (sel.value) {
      $('cpMobile').value = sel.value;
      $('cpName').value = opt.getAttribute('data-name') || '';
    }
  });

  $('adminClientPhotoForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('clientMobile', $('cpMobile').value.trim());
    formData.append('clientName', $('cpName').value.trim());
    formData.append('albumTitle', $('cpTitle').value.trim());
    formData.append('googleLink', $('cpGoogleLink').value.trim());

    const files = Array.from($('cpFiles').files || []);
    files.forEach((file, idx) => formData.append(`file_${idx}`, file));
    formData.append('fileCount', String(files.length));

    try {
      $('cpUploadBtn').disabled = true;
      $('cpUploadBtn').textContent = 'Uploading & Delivering...';
      await api('/admin/client-photos', {
        method: 'POST',
        headers: { Authorization: `Bearer ${state.adminToken}` },
        body: formData
      });
      $('adminClientPhotoForm').reset();
      await loadAdminDashboard();
      await restoreClientSession();
      showToast('Client photos delivered! Client can now log in & download in 1 click.');
    } catch (err) {
      showToast(err.message);
    } finally {
      $('cpUploadBtn').disabled = false;
      $('cpUploadBtn').textContent = '🚀 Upload & Deliver to Client';
    }
  });

  function renderAdminMedia() {
    const media = (state.adminData && state.adminData.portfolio) || [];
    $('adminMediaGrid').innerHTML = media
      .map(
        (m) => `
      <div class="admin-media-card">
        ${
          m.mediaType === 'video'
            ? `<video src="${escapeHtml(m.url)}" muted preload="metadata"></video>`
            : `<img src="${escapeHtml(m.url)}" alt="${escapeHtml(m.title)}" />`
        }
        <div class="admin-media-info">
          <strong>${escapeHtml(m.title)}</strong>
          <span class="hint-text">${escapeHtml(m.category)}</span>
          <button type="button" class="btn btn-danger btn-xs delete-media-btn" data-id="${escapeHtml(m.id)}">Remove</button>
        </div>
      </div>
    `
      )
      .join('');

    document.querySelectorAll('.delete-media-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await api(`/admin/media/${btn.getAttribute('data-id')}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${state.adminToken}` }
          });
          await loadBootstrap();
          await loadAdminDashboard();
          showToast('Portfolio item removed.');
        } catch (err) {
          showToast(err.message);
        }
      });
    });
  }

  $('adminUploadForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('title', $('upTitle').value.trim());
    formData.append('part', $('upPart').value);
    formData.append('category', $('upCategory').value);
    formData.append('caption', $('upCaption').value.trim());
    formData.append('externalUrl', $('upExternalUrl').value.trim());
    const file = $('upFile').files[0];
    if (file) {
      formData.append('file', file);
      formData.append('mediaType', file.type.startsWith('video/') ? 'video' : 'photo');
    } else {
      formData.append('mediaType', 'video');
    }

    try {
      $('uploadSubmitBtn').disabled = true;
      $('uploadSubmitBtn').textContent = 'Uploading...';
      await api('/admin/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${state.adminToken}` },
        body: formData
      });
      $('adminUploadForm').reset();
      await loadBootstrap();
      await loadAdminDashboard();
      showToast('Photo/Video published to showcase!');
    } catch (err) {
      showToast(err.message);
    } finally {
      $('uploadSubmitBtn').disabled = false;
      $('uploadSubmitBtn').textContent = 'Upload to Client Showcase';
    }
  });

  function getPublicShareUrl() {
    const isLocal = /localhost|127\.0\.0\.1/i.test(window.location.hostname);
    return isLocal ? 'https://oneclick-studio.onrender.com/' : `${window.location.origin}/`;
  }

  function openShareModal() {
    const shareUrl = getPublicShareUrl();
    const shareMsg = `Namaste! Complete your booking in 4 steps on Oneclick.com (Wedding, Pre-Wedding, Reels, Candid, Cinematic, Photoshoot & Car Delivery) — 5%–8% Off Half Advance & Flat 5% Early-Bird Offer: ${shareUrl}`;
    const encodedUrl = encodeURIComponent(shareUrl);
    const encodedMsg = encodeURIComponent(shareMsg);
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const fbWebUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`;

    $('shareModalUrlInput').value = shareUrl;
    $('shareInstagramSocial').href = isMobile ? 'instagram://story-camera' : 'https://www.instagram.com/';
    $('shareFacebookSocial').href = isMobile ? `fb://facewebmodal/f?href=${encodeURIComponent(fbWebUrl)}` : fbWebUrl;
    $('shareWhatsAppSocial').href = isMobile ? `whatsapp://send?text=${encodedMsg}` : `https://api.whatsapp.com/send?text=${encodedMsg}`;
    $('shareTelegramSocial').href = isMobile
      ? `tg://msg_url?url=${encodedUrl}&text=${encodeURIComponent('Oneclick.com — Complete Your Booking in 4 Steps!')}`
      : `https://t.me/share/url?url=${encodedUrl}&text=${encodeURIComponent('Oneclick.com — Complete Your Booking in 4 Steps!')}`;
    $('shareXSocial').href = `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodeURIComponent('Book Photography, Cinematic Films, Reels & Car Delivery in 4 steps on Oneclick.com!')}`;
    $('shareLinkedInSocial').href = `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`;

    $('shareModal').classList.remove('hidden');
  }

  $('shareInstagramSocial').addEventListener('click', async (e) => {
    await copyShareLinkToClipboard();
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (isMobile) {
      e.preventDefault();
      showToast('Link copied! Opening Instagram Story — tap Sticker -> Link -> Paste!');
      window.location.href = 'instagram://story-camera';
      setTimeout(() => {
        window.open('https://www.instagram.com/', '_blank', 'noopener');
      }, 1400);
    } else {
      showToast('Link copied! Paste on Instagram Story or Bio.');
    }
  });

  $('shareFacebookSocial').addEventListener('click', async (e) => {
    const shareUrl = getPublicShareUrl();
    const fbWebUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (isMobile) {
      e.preventDefault();
      await copyShareLinkToClipboard();
      window.location.href = `fb://facewebmodal/f?href=${encodeURIComponent(fbWebUrl)}`;
      setTimeout(() => {
        window.location.href = fbWebUrl;
      }, 1200);
    }
  });

  $('shareWhatsAppSocial').addEventListener('click', (e) => {
    const href = $('shareWhatsAppSocial').getAttribute('href') || '';
    if (href.startsWith('whatsapp://')) {
      e.preventDefault();
      window.location.href = href;
    }
  });

  $('shareTelegramSocial').addEventListener('click', (e) => {
    const href = $('shareTelegramSocial').getAttribute('href') || '';
    if (href.startsWith('tg://')) {
      e.preventDefault();
      window.location.href = href;
    }
  });

  async function copyShareLinkToClipboard() {
    const shareUrl = getPublicShareUrl();
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      $('shareModalUrlInput').select();
      document.execCommand('copy');
    }
    showToast('Link copied! Paste in WhatsApp, Instagram Story Link Sticker, or anywhere.');
  }

  function generateStoryCardBlob() {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1920;
      const ctx = canvas.getContext('2d');

      // Warm luxury ivory background
      ctx.fillStyle = '#FAF7F2';
      ctx.fillRect(0, 0, 1080, 1920);

      // Gold double border
      ctx.strokeStyle = '#B8860B';
      ctx.lineWidth = 8;
      ctx.strokeRect(48, 48, 984, 1824);
      ctx.lineWidth = 2;
      ctx.strokeRect(72, 72, 936, 1776);

      // Top Navy Badge
      ctx.fillStyle = '#14213D';
      ctx.fillRect(240, 180, 600, 74);
      ctx.fillStyle = '#F5D061';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('NAMASTE • TRUSTED STUDIO', 540, 228);

      // Camera Lens Circle Emblem
      ctx.beginPath();
      ctx.arc(540, 460, 130, 0, Math.PI * 2);
      ctx.fillStyle = '#14213D';
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#B8860B';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(540, 460, 72, 0, Math.PI * 2);
      ctx.strokeStyle = '#F5D061';
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(540, 460, 22, 0, Math.PI * 2);
      ctx.fillStyle = '#F5D061';
      ctx.fill();

      // Brand Name
      ctx.fillStyle = '#14213D';
      ctx.font = 'bold 104px Georgia, serif';
      ctx.fillText('Oneclick.com', 540, 710);

      ctx.fillStyle = '#5A6475';
      ctx.font = '600 34px sans-serif';
      ctx.fillText('Wedding • Pre-Wedding • Reels • Car Delivery', 540, 780);

      // Main CTA Box
      ctx.fillStyle = '#14213D';
      ctx.fillRect(130, 880, 820, 140);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 42px Georgia, serif';
      ctx.fillText('Complete Your Booking in 4 Steps', 540, 965);

      // Offers List
      const offers = [
        '✓ 5%–8% Off on Half Advance Payment',
        '✓ Flat 5% Off (3 Months Early Booking)',
        '✓ Silver, Gold & Diamond Packages',
        '✓ Free Bonus Reels on 2+ Services'
      ];
      ctx.font = 'bold 34px sans-serif';
      offers.forEach((txt, i) => {
        const y = 1130 + i * 95;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(150, y - 54, 780, 72);
        ctx.strokeStyle = '#B8860B';
        ctx.lineWidth = 3;
        ctx.strokeRect(150, y - 54, 780, 72);
        ctx.fillStyle = '#15803D';
        ctx.fillText(txt, 540, y - 6);
      });

      // Story Link Sticker Prompt
      ctx.fillStyle = '#B8860B';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText('TAP LINK STICKER BELOW ↓', 540, 1580);
      ctx.fillStyle = '#14213D';
      ctx.font = '600 30px sans-serif';
      ctx.fillText(getPublicShareUrl(), 540, 1650);

      canvas.toBlob((blob) => resolve(blob), 'image/png');
    });
  }

  document.querySelectorAll('.share-site-btn').forEach((btn) => {
    btn.addEventListener('click', openShareModal);
  });

  $('shareModalCopyBtn').addEventListener('click', copyShareLinkToClipboard);

  $('shareNativeAppsBtn').addEventListener('click', async () => {
    const shareUrl = getPublicShareUrl();
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Oneclick.com — Photography & Video Studio',
          text: 'Namaste! Complete your booking in 4 steps on Oneclick.com:',
          url: shareUrl
        });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    copyShareLinkToClipboard();
  });

  $('downloadStoryCardBtn').addEventListener('click', async () => {
    const blob = await generateStoryCardBlob();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Oneclick-Story-Card.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    copyShareLinkToClipboard();
    showToast('9:16 Story Card downloaded & link copied for Story Link Sticker!');
  });

  $('shareStoryCardBtn').addEventListener('click', async () => {
    const blob = await generateStoryCardBlob();
    const shareUrl = getPublicShareUrl();
    if (blob && navigator.canShare) {
      const file = new File([blob], 'Oneclick-Story-Card.png', { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: 'Oneclick.com',
            text: `Book in 4 steps on Oneclick.com: ${shareUrl}`
          });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
    }
    $('downloadStoryCardBtn').click();
  });

  function renderAdminSettings() {
    const s = (state.adminData && state.adminData.settings) || {};
    const services = (state.adminData && state.adminData.services) || [];
    const baseShare = getPublicShareUrl();
    $('setWaNumber').value = s.whatsappNumber || '8840886358';
    $('setPixelId').value = s.metaPixelId || '';
    $('publicShareUrl').value = baseShare;
    $('metaAdUtmUrl').value = `${baseShare}?utm_source=meta&utm_medium=paid_social&utm_campaign=oneclick_leads`;

    $('adminServicesEditor').innerHTML = services
      .map(
        (svc) => `
      <div class="svc-edit-row" data-svc-id="${escapeHtml(svc.id)}">
        <strong>${escapeHtml(svc.name)}</strong>
        <input type="text" class="svc-turnaround-inp" value="${escapeHtml(svc.turnaround)}" placeholder="Delivery Timeline" />
        <input type="text" class="svc-desc-inp" value="${escapeHtml(svc.description)}" placeholder="Description" />
      </div>
    `
      )
      .join('');
  }

  $('copyShareUrlBtn').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('publicShareUrl').value);
      showToast('Shareable website link copied!');
    } catch {
      $('publicShareUrl').select();
      document.execCommand('copy');
      showToast('Shareable website link copied!');
    }
  });

  $('copyMetaUrlBtn').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('metaAdUtmUrl').value);
      showToast('Meta Ad UTM Link copied!');
    } catch {
      $('metaAdUtmUrl').select();
      document.execCommand('copy');
      showToast('Meta Ad UTM Link copied!');
    }
  });

  $('adminSettingsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const services = Array.from(document.querySelectorAll('.svc-edit-row')).map((row) => ({
      id: row.getAttribute('data-svc-id'),
      turnaround: row.querySelector('.svc-turnaround-inp').value.trim(),
      description: row.querySelector('.svc-desc-inp').value.trim()
    }));

    try {
      await api('/admin/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${state.adminToken}`
        },
        body: JSON.stringify({
          whatsappNumber: $('setWaNumber').value.trim(),
          metaPixelId: $('setPixelId').value.trim(),
          newPassword: $('setNewPassword').value.trim(),
          services
        })
      });
      $('setNewPassword').value = '';
      await loadBootstrap();
      await loadAdminDashboard();
      showToast('Settings & Services saved!');
    } catch (err) {
      showToast(err.message);
    }
  });

  // Init
  populateDaySelect();
  captureUtm();
  loadBootstrap()
    .then(() => {
      restoreClientSession();
      if (state.adminToken) startInboxPolling();
    })
    .catch((err) => showToast(err.message));
})();
