/* ============================================================================
   Sisonke Community Network — Client Enhancements Module
   - Dark / Light Theme System (persisted + prefers-color-scheme)
   - Global Accessible Password Eye / Eye-Off SVG Toggles
   - Interactive Multi-Step Guided Tour
   - Pure-JS Interactive Leaflet + OpenStreetMap + Nominatim Geocoding Map
   - User Profiles & Biographies + Avatar Upload + Change Password
   - Real-Time Intelligent Donor Discovery & Matching Engine
   - Anti-Trafficking & Community Safety Reporting Module
   - Impact Analytics & Admin Oversight Transparency Charts
   - Fraud Detection & Cybersecurity Threat Intelligence Dashboard (Admin)
   - Real-Time SSE Notifications Bell
   ============================================================================ */

(function () {
  'use strict';

  const core = () => window.SisonkeCore || null;
  const esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const EYE_OPEN_SVG = `<svg class="eye-open" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`;
  const EYE_CLOSED_SVG = `<svg class="eye-closed" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" hidden><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>`;

  function pwdToggleBtn(inputId) {
    return `<button type="button" class="pwd-eye-btn pwd-icon-btn" data-toggle-pwd="${esc(inputId)}" aria-label="Show password" aria-pressed="false" title="Show password">${EYE_OPEN_SVG}${EYE_CLOSED_SVG}</button>`;
  }

  // ---------------------------------------------------------------------------
  // 1. CREATIVE DARK & LIGHT MODE THEME SYSTEM
  // ---------------------------------------------------------------------------
  function getTheme() {
    return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  }

  function applyTheme(next, persist = true) {
    const mode = next === 'dark' ? 'dark' : 'light';
    document.documentElement.classList.add('theme-transitioning');
    document.documentElement.dataset.theme = mode;
    if (persist) {
      try {
        localStorage.setItem('sisonke_theme', mode);
      } catch {
        // ignore storage errors
      }
    }
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.setAttribute('aria-pressed', mode === 'dark' ? 'true' : 'false');
      btn.setAttribute('aria-label', mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
      btn.setAttribute('title', mode === 'dark' ? 'Dark Mode Active — Click for Light Mode' : 'Light Mode Active — Click for Dark Mode');
      const lbl = btn.querySelector('.sidebar-theme-label');
      if (lbl) lbl.textContent = mode === 'dark' ? 'Light Mode' : 'Dark Mode';
    });
    setTimeout(() => document.documentElement.classList.remove('theme-transitioning'), 320);
  }

  function initThemeSystem() {
    applyTheme(getTheme(), false);
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-theme-toggle]');
      if (!btn) return;
      const next = getTheme() === 'dark' ? 'light' : 'dark';
      applyTheme(next, true);
      core()?.toast?.(next === 'dark' ? 'Dark mode enabled' : 'Light mode enabled');
    });
    if (window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (ev) => {
        try {
          if (!localStorage.getItem('sisonke_theme')) {
            applyTheme(ev.matches ? 'dark' : 'light', false);
          }
        } catch {
          // ignore
        }
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 2. GLOBAL ACCESSIBLE PASSWORD VISIBILITY EYE / EYE-OFF TOGGLE
  // ---------------------------------------------------------------------------
  function initPasswordVisibility() {
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-toggle-pwd]');
      if (!btn) return;
      const targetId = btn.getAttribute('data-toggle-pwd');
      const input = targetId ? document.getElementById(targetId) : btn.parentElement?.querySelector('input');
      if (!input) return;
      const willShow = input.type === 'password';
      input.type = willShow ? 'text' : 'password';
      btn.setAttribute('aria-pressed', willShow ? 'true' : 'false');
      btn.setAttribute('aria-label', willShow ? 'Hide password' : 'Show password');
      btn.setAttribute('title', willShow ? 'Hide password' : 'Show password');
      const openIcon = btn.querySelector('.eye-open');
      const closedIcon = btn.querySelector('.eye-closed');
      if (openIcon) openIcon.hidden = willShow;
      if (closedIcon) closedIcon.hidden = !willShow;
    });
  }

  // ---------------------------------------------------------------------------
  // 3. DEMO ACCOUNTS QUICK-FILL HELPER ON SIGN-IN FORM
  // ---------------------------------------------------------------------------
  function injectDemoHelper(customPassword = false) {
    const loginForm = document.getElementById('login-form');
    if (!loginForm) return;
    const prev = loginForm.querySelector('.demo-accounts-box');
    if (prev) prev.remove();
    const box = document.createElement('details');
    box.className = 'demo-accounts-box';
    box.open = true;
    const note = customPassword
      ? 'Click a role to autofill its email, then enter the <code>DEMO_PASSWORD</code> from your <code>.env</code> file:'
      : 'Choose a role to fill its demo email and password (<code>Machete@15</code>):';
    box.innerHTML = `
      <summary>Quick Demo Access · 4 Accounts</summary>
      <p style="margin:6px 0 4px;opacity:0.85">${note}</p>
      <div style="display:flex;flex-wrap:wrap;gap:6px">
        <button type="button" class="demo-fill-btn" data-demo-email="thandi.member@sisonke.test">01 Member (Thandi)</button>
        <button type="button" class="demo-fill-btn" data-demo-email="donor.ubuntu@sisonke.test">02 Donor (Ubuntu)</button>
        <button type="button" class="demo-fill-btn" data-demo-email="kagiso.volunteer@sisonke.test">03 Volunteer (Kagiso)</button>
        <button type="button" class="demo-fill-btn" data-demo-email="admin@sisonke.test">04 Admin (Nomsa)</button>
      </div>
    `;
    loginForm.appendChild(box);
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-demo-email]');
      if (!b) return;
      const emailInput = loginForm.querySelector('input[name="email"]');
      const pwdInput = loginForm.querySelector('input[name="password"]');
      if (emailInput) emailInput.value = b.dataset.demoEmail;
      if (pwdInput && !customPassword) {
        pwdInput.value = 'Machete@15';
        emailInput?.focus();
      } else {
        pwdInput?.focus();
      }
    });
  }

  function syncDemoHelper(enabled, customPassword = false) {
    const existing = document.querySelector('#login-form .demo-accounts-box');
    if (!enabled) {
      if (existing) existing.remove();
      return;
    }
    injectDemoHelper(customPassword);
  }

  // ---------------------------------------------------------------------------
  // 4. INTERACTIVE MULTI-STEP GUIDED TOUR
  // ---------------------------------------------------------------------------
  const TOUR_SLIDES = [
    {
      kicker: 'STEP 01 · WELCOME TO SISONKE',
      title: 'Learn. Share. Grow. — One Accountable Network',
      desc: 'Sisonke Community Network unites members, donors, volunteers, and platform administrators (including public & government oversight reporting) into one transparent African assistance platform.',
      bullets: [
        'Verified identities & strict POPIA data isolation keep vulnerable households safe.',
        'Switch anytime between Light Mode & Dark Mode using the animated Sun/Moon orb in the top bar.',
        'Every password field features an accessible Show/Hide Eye icon.',
      ],
      jumpView: 'overview',
      showLogo: true,
    },
    {
      kicker: 'STEP 02 · INTELLIGENT DONOR DISCOVERY',
      title: 'Search Specific Groups & Needs in Real Time',
      desc: 'Type natural queries like "boys age 13-20 needing clothing", "girls school uniforms", "students laptops", or "elderly blankets" and get instant scored matches.',
      bullets: [
        'Filters by beneficiary group, safe age band, category, province, municipality, urgency & distance.',
        'Every result explains WHY it matched (transparent 0–99% match score).',
        'Strict minor safeguarding: individual children are NEVER searchable — only aggregated verified counts.',
      ],
      jumpView: 'discover',
    },
    {
      kicker: 'STEP 03 · JAVASCRIPT INTERACTIVE MAPPING',
      title: 'Identify Places, Hubs & Nearest Relief Centres',
      desc: 'Powered by Leaflet.js, OpenStreetMap, Nominatim geocoding, and your browser Geolocation API — zero external API key required.',
      bullets: [
        'Search any city, ward, town, or depot directly inside the map panel.',
        'Click anywhere on the map to reverse-geocode the place & locate the nearest verified relief hub.',
        'Use "Near Me" + radius filter (10–150 km) to calculate live distances to drop-off points.',
      ],
      jumpView: 'communities',
    },
    {
      kicker: 'STEP 04 · USER PROFILES & BIOGRAPHIES',
      title: 'Tell Your Story While Protecting Your Privacy',
      desc: 'Every user gets a rich profile with a biography, avatar photo, interests, skills, organisation affiliation, and safe age category.',
      bullets: [
        'Update your bio, interests, and skills anytime — they power personalized donation recommendations.',
        'Change your password securely inside My Profile & Bio with verified bcrypt hashing.',
        'No one else can access your private workspace or sensitive contact details.',
      ],
      jumpView: 'profile',
    },
    {
      kicker: 'STEP 05 · ANTI-TRAFFICKING & SAFETY SHIELD',
      title: 'Confidential Community Protection Reporting',
      desc: 'Report suspected human trafficking, suspicious recruitment, fraudulent campaigns, fake NGOs, or urgent safety concerns — anonymously if preferred.',
      bullets: [
        'Immediate Danger banner lists verified emergency hotlines (SAPS 10111, Trafficking 0800 222 777, Childline 116).',
        'Generates a unique tracking reference (SAFE-2026-XXXX) & notifies authorised administrators.',
        'Allegations are NEVER displayed publicly and every admin access is audit-logged.',
      ],
      jumpView: 'safety',
    },
    {
      kicker: 'STEP 06 · ADMIN OVERSIGHT & IMPACT ANALYTICS',
      title: 'Transparent Data From Pledge to Delivery',
      desc: 'Track real-time requested, pledged, received, and distributed assistance across wards, provinces, and categories.',
      bullets: [
        'Public & government oversight reporting is unified inside the Platform Administrator role.',
        'Interactive D3.js ward distribution, province, category, and monthly trend charts adapt to Dark & Light mode.',
        'Admins export CSV, Excel-readable .xls, and branded PDF reports with the official Sisonke logo and watermark.',
      ],
      jumpView: 'analytics',
    },
    {
      kicker: 'STEP 07 · CYBERSECURITY & THREAT INTELLIGENCE',
      title: 'Built-In Fraud Monitoring & Live Reputation Scans',
      desc: 'Administrators inspect security alerts, repeated login failures, and scan suspicious URLs, IPs, and file hashes directly from the server.',
      bullets: [
        'CIRCL Hashlookup runs for file hashes; public URL and IP reputation checks use configured providers.',
        'Server-side VirusTotal v3, AbuseIPDB v2, and AlienVault OTX ready via environment secrets.',
        'Private files are hashed locally on the server (MD5/SHA-1/SHA-256) — never leaked externally.',
      ],
      jumpView: 'security',
    },
  ];

  function openGuidedTour() {
    const c = core();
    if (!c) return;
    let idx = 0;

    function renderSlide() {
      const s = TOUR_SLIDES[idx];
      const pct = Math.round(((idx + 1) / TOUR_SLIDES.length) * 100);
      const isSignedIn = Boolean(c.state?.user);
      const canJump = isSignedIn && (c.state.allowedViews || []).includes(s.jumpView);

      const html = `
        <div class="tour-shell" id="tour-shell-active">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.78rem;color:var(--ink-muted)">
            <span class="kicker-teal" style="margin:0">${esc(s.kicker)}</span>
            <span class="tabular">${idx + 1} / ${TOUR_SLIDES.length}</span>
          </div>
          <div class="tour-progress-bar"><div class="tour-progress-fill" style="width:${pct}%"></div></div>
          <div class="tour-slide-stage">
            <div class="tour-slide-header">
              ${s.showLogo ? `<div class="tour-logo-hero"><img src="${esc(window.SisonkeAsset ? window.SisonkeAsset('assets/images/logo.png') : '/public/assets/images/logo.png')}" alt="Sisonke Logo"></div>` : ''}
              <div>
                <h3 style="font-size:1.12rem;margin:0 0 4px">${esc(s.title)}</h3>
                <p style="margin:0;font-size:0.88rem;color:var(--ink-muted)">${esc(s.desc)}</p>
              </div>
            </div>
            <ul class="tour-bullets">
              ${s.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}
            </ul>
            ${canJump ? `<div style="margin-top:12px"><button type="button" class="btn-secondary" data-tour-jump="${esc(s.jumpView)}" style="font-size:0.8rem;padding:6px 12px">Open this feature now →</button></div>` : ''}
          </div>
          <div class="tour-dots" role="tablist" aria-label="Tour slides">
            ${TOUR_SLIDES.map((_, i) => `<button type="button" class="tour-dot ${i === idx ? 'is-active' : ''}" data-tour-dot="${i}" aria-label="Go to slide ${i + 1}"></button>`).join('')}
          </div>
          <div class="tour-nav-row">
            <button type="button" id="tour-prev-btn" class="btn-secondary" ${idx === 0 ? 'disabled' : ''}>← Previous</button>
            <button type="button" id="tour-skip-btn" class="inline-link-btn">Close Tour</button>
            <button type="button" id="tour-next-btn" class="btn-gold">${idx === TOUR_SLIDES.length - 1 ? 'Finish Tour ✓' : 'Next →'}</button>
          </div>
        </div>
      `;
      c.openModal('Interactive Guided Tour — Sisonke Community Network', html);

      document.getElementById('tour-prev-btn')?.addEventListener('click', () => {
        if (idx > 0) { idx--; renderSlide(); }
      });
      document.getElementById('tour-next-btn')?.addEventListener('click', () => {
        if (idx < TOUR_SLIDES.length - 1) { idx++; renderSlide(); }
        else { cleanupKey(); c.closeModal(); }
      });
      document.getElementById('tour-skip-btn')?.addEventListener('click', () => {
        cleanupKey();
        c.closeModal();
      });
      document.querySelectorAll('[data-tour-dot]').forEach((d) => {
        d.addEventListener('click', () => {
          idx = Number(d.dataset.tourDot);
          renderSlide();
        });
      });
      document.querySelector('[data-tour-jump]')?.addEventListener('click', (ev) => {
        const v = ev.currentTarget.dataset.tourJump;
        cleanupKey();
        c.closeModal();
        c.switchView(v);
      });
    }

    function onKey(e) {
      const modal = document.getElementById('action-modal');
      if (!modal || modal.hidden || !document.getElementById('tour-shell-active')) {
        cleanupKey();
        return;
      }
      if (e.key === 'ArrowRight' && idx < TOUR_SLIDES.length - 1) { idx++; renderSlide(); }
      else if (e.key === 'ArrowLeft' && idx > 0) { idx--; renderSlide(); }
      else if (e.key === 'Escape') { cleanupKey(); c.closeModal(); }
    }
    function cleanupKey() {
      document.removeEventListener('keydown', onKey);
    }
    document.addEventListener('keydown', onKey);
    renderSlide();
  }

  // ---------------------------------------------------------------------------
  // 5. PURE-JS INTERACTIVE MAPPING (Leaflet.js + OpenStreetMap + Nominatim)
  // ---------------------------------------------------------------------------
  let leafletMap = null;
  let markersLayer = null;
  let radiusCircle = null;
  let userLocation = null; // { lat, lng }
  let cachedOrgLocations = [];
  let identifiedPin = null;

  function statusColorHex(status) {
    if (status === 'urgent_food') return '#dc3e42';
    if (status === 'high_clothing') return '#e76f1f';
    if (status === 'recently_supported') return '#269049';
    return '#d99b18';
  }

  function haversineKmClient(lat1, lng1, lat2, lng2) {
    const rad = (v) => (Number(v) * Math.PI) / 180;
    const dLat = rad(lat2 - lat1);
    const dLng = rad(lng2 - lng1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
    return Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
  }

  async function ensureLeafletMap() {
    const mapEl = document.getElementById('leaflet-needs-map');
    const wsEl = document.getElementById('workspace');
    if (!mapEl || !wsEl || wsEl.hidden || typeof window.L === 'undefined') return null;

    mapEl.hidden = false;
    if (!leafletMap) {
      leafletMap = window.L.map(mapEl, { zoomControl: true, scrollWheelZoom: true }).setView([-28.5, 25.5], 5);
      const osmLayer = window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(leafletMap);
      const satLayer = window.L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 19,
        attribution: 'Esri Satellite',
      });
      window.L.control.layers({ 'OpenStreetMap': osmLayer, 'Satellite': satLayer }).addTo(leafletMap);
      markersLayer = window.L.layerGroup().addTo(leafletMap);
      window.L.control.scale({ imperial: false }).addTo(leafletMap);
      if (typeof window.ResizeObserver !== 'undefined') {
        new window.ResizeObserver(() => leafletMap?.invalidateSize()).observe(mapEl);
      }

      const showAll = window.L.control({ position: 'topright' });
      showAll.onAdd = () => {
        const btn = window.L.DomUtil.create('button', 'map-chip-btn');
        btn.type = 'button';
        btn.textContent = 'Show all pins';
        window.L.DomEvent.disableClickPropagation(btn);
        window.L.DomEvent.on(btn, 'click', () => {
          if (leafletMap._sisonkePts?.length) leafletMap.fitBounds(leafletMap._sisonkePts, { padding: [26, 26], maxZoom: 12 });
        });
        return btn;
      };
      showAll.addTo(leafletMap);

      const count = window.L.control({ position: 'bottomleft' });
      count.onAdd = () => {
        const box = window.L.DomUtil.create('div', 'map-chip-btn');
        box.id = 'map-pin-count';
        box.setAttribute('role', 'status');
        return box;
      };
      count.addTo(leafletMap);

      // Click anywhere on the map to identify the approximate place & nearest relief hub!
      leafletMap.on('click', async (ev) => {
        const { lat, lng } = ev.latlng;
        const c = core();
        if (!c?.state?.user) return;
        const card = document.getElementById('map-selected-card');
        if (card) card.innerHTML = `<p class="map-empty-hint">Identifying location (${lat.toFixed(4)}, ${lng.toFixed(4)})…</p>`;
        try {
          const data = await c.api(`/api/geo/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`);
          if (identifiedPin) leafletMap.removeLayer(identifiedPin);
          identifiedPin = window.L.circleMarker([lat, lng], {
            radius: 7,
            color: '#ffffff',
            weight: 2,
            fillColor: '#14b8a6',
            fillOpacity: 0.95,
          }).addTo(leafletMap);
          if (card) {
            card.innerHTML = `
              <div style="font-size:0.82rem;display:grid;gap:5px">
                <strong style="color:#5eead4">Identified Place (Approximate)</strong>
                <div>${esc(data.place_name)}</div>
                <div class="tabular" style="font-size:0.74rem;opacity:0.8">Coords: ${lat.toFixed(4)}, ${lng.toFixed(4)}</div>
                ${data.nearest_community ? `<div>Nearest community: <strong>${esc(data.nearest_community.name)}</strong> (${data.nearest_community.distance_km} km)</div>` : ''}
                ${data.nearest_hub ? `<div>Nearest verified hub: <strong>${esc(data.nearest_hub.name)}</strong> (${data.nearest_hub.distance_km} km)</div>` : ''}
                <button type="button" id="map-search-near-pin" class="map-chip-btn" style="justify-self:start;margin-top:2px">Search donor needs near here</button>
              </div>
            `;
            document.getElementById('map-search-near-pin')?.addEventListener('click', () => {
              userLocation = { lat, lng };
              c.switchView('discover');
              setTimeout(() => runDiscoverSearch(), 80);
            });
          }
        } catch {
          if (card) card.innerHTML = `<p class="map-empty-hint">Point selected: ${lat.toFixed(4)}, ${lng.toFixed(4)}</p>`;
        }
      });

      bindMapGeoControls();
    }

    setTimeout(() => leafletMap?.invalidateSize(), 120);
    return leafletMap;
  }

  async function syncLeafletMap() {
    const c = core();
    if (!c?.state?.user) return;
    bindMapGeoControls();

    const layerFilter = document.getElementById('map-layer-filter')?.value || 'all';
    const radiusKm = Number(document.getElementById('map-radius-select')?.value || 0) || null;

    if (!cachedOrgLocations.length) {
      try {
        const res = await c.api('/api/locations');
        cachedOrgLocations = res.locations || [];
      } catch {
        cachedOrgLocations = [];
      }
    }

    if (c.state.mapsApiKey && typeof c.renderGoogleWorkspaceMap === 'function') {
      const ok = await c.renderGoogleWorkspaceMap({
        userLocation,
        orgLocations: cachedOrgLocations,
        radiusKm,
        layerFilter,
        onUsePinForDiscover: (lat, lng) => {
          userLocation = { lat, lng };
          c.switchView('discover');
          setTimeout(() => runDiscoverSearch(), 80);
        },
      });
      if (ok) return;
    }

    const map = await ensureLeafletMap();
    if (!map || !markersLayer) return;

    markersLayer.clearLayers();
    if (radiusCircle) {
      map.removeLayer(radiusCircle);
      radiusCircle = null;
    }

    if (userLocation) {
      window.L.circleMarker([userLocation.lat, userLocation.lng], {
        radius: 8,
        color: '#ffffff',
        weight: 2.5,
        fillColor: '#06b6d4',
        fillOpacity: 1,
      })
        .bindPopup('<strong>Your Selected / Current Location</strong><br>Approximate reference for distance calculation.')
        .addTo(markersLayer);

      if (radiusKm) {
        radiusCircle = window.L.circle([userLocation.lat, userLocation.lng], {
          radius: radiusKm * 1000,
          color: '#2dd4bf',
          weight: 1.5,
          fillColor: '#14968c',
          fillOpacity: 0.12,
        }).addTo(map);
      }
    }

    const boundsPts = [];
    let communityCount = 0;
    const urgentPins = [];

    // 1. Communities
    if (layerFilter === 'all' || layerFilter === 'communities') {
      const comms = c.filteredCommunities ? c.filteredCommunities() : (c.state.data?.communities || []);
      for (const comm of comms) {
        if (!Number.isFinite(Number(comm.lat)) || !Number.isFinite(Number(comm.lng))) continue;
        const dist = userLocation ? haversineKmClient(userLocation.lat, userLocation.lng, comm.lat, comm.lng) : null;
        if (radiusKm && dist !== null && dist > radiusKm) continue;
        const col = statusColorHex(comm.support_status);
        const m = window.L.circleMarker([Number(comm.lat), Number(comm.lng)], {
          radius: 9,
          color: '#ffffff',
          weight: 2,
          fillColor: col,
          fillOpacity: 0.92,
        }).addTo(markersLayer);

        m.bindPopup(`
          <div style="min-width:175px;font-size:12px">
            <strong>${esc(comm.name)}</strong><br>
            <span style="text-transform:capitalize">${esc(comm.settlement_type || 'community')}</span> · <span>${esc(comm.province)}, ${esc(comm.country)}</span><br>
            <span>Est. households: <strong>${esc(comm.household_estimate)}</strong> · Members: <strong>${esc(comm.member_count || 1)}</strong></span>
            ${dist !== null ? `<br><span>Distance: <strong>${dist} km</strong></span>` : ''}
            <br><small style="opacity:0.75">Approximate settlement pin · No household PII</small>
          </div>
        `);
        const statusLabel = { urgent_food: 'Urgent food', high_clothing: 'High clothing', recently_supported: 'Supported' }[comm.support_status] || 'Moderate need';
        m.bindTooltip(`${esc(comm.name)} · ${statusLabel}`);
        if (comm.support_status === 'urgent_food') urgentPins.push(m);
        communityCount += 1;
        m.on('click', () => {
          c.updateMapSelectedCard?.(comm);
        });
        boundsPts.push([Number(comm.lat), Number(comm.lng)]);
      }
    }

    // 2. Verified Organisations, Collection Points & Depots
    if (layerFilter !== 'communities') {
      for (const loc of cachedOrgLocations) {
        if (layerFilter !== 'all' && loc.location_type !== layerFilter) continue;
        const dist = userLocation ? haversineKmClient(userLocation.lat, userLocation.lng, loc.lat, loc.lng) : null;
        if (radiusKm && dist !== null && dist > radiusKm) continue;
        const isDepot = loc.location_type === 'collection_point' || loc.location_type === 'distribution_centre';
        const m = window.L.circleMarker([Number(loc.lat), Number(loc.lng)], {
          radius: 7.5,
          color: '#ffffff',
          weight: 2,
          fillColor: isDepot ? '#d8a22a' : '#2563eb',
          fillOpacity: 0.94,
        }).addTo(markersLayer);

        const typeLabel = loc.location_type.replace(/_/g, ' ');
        m.bindPopup(`
          <div style="min-width:185px;font-size:12px">
            <strong>${esc(loc.name)}</strong><br>
            <span style="text-transform:capitalize;color:#0f766e;font-weight:600">✓ Verified ${esc(typeLabel)}</span><br>
            <span>${esc(loc.municipality)}, ${esc(loc.province)}</span><br>
            <span>Needs: ${esc((loc.needs_categories || []).join(', '))}</span><br>
            <span>Hours: ${esc(loc.operating_hours)}</span>
            ${dist !== null ? `<br><span>Distance: <strong>${dist} km</strong></span>` : ''}
            <br><a href="https://www.google.com/maps/dir/?api=1&destination=${Number(loc.lat)},${Number(loc.lng)}" target="_blank" rel="noopener noreferrer">Get directions</a>
          </div>
        `);
        m.bindTooltip(`${esc(loc.name)} · ${esc(typeLabel)}`);
        m.on('click', () => {
          const card = document.getElementById('map-selected-card');
          if (card) {
            card.innerHTML = `
              <div style="font-size:0.82rem;display:grid;gap:4px">
                <strong>${esc(loc.name)}</strong>
                <span style="color:#fde047;text-transform:capitalize">✓ Verified ${esc(typeLabel)}${dist !== null ? ` · ${dist} km away` : ''}</span>
                <div>${esc(loc.municipality)}, ${esc(loc.province)}, ${esc(loc.country)}</div>
                <div>Accepting: <strong>${esc((loc.needs_categories || []).join(', '))}</strong></div>
                <div>Hours: ${esc(loc.operating_hours)}</div>
                <div style="opacity:0.85">${esc(loc.contact_summary)}</div>
              </div>
            `;
          }
        });
        boundsPts.push([Number(loc.lat), Number(loc.lng)]);
      }
    }

    urgentPins.forEach((pin) => pin.bringToFront());
    const countBox = document.getElementById('map-pin-count');
    if (countBox) {
      const hubCount = boundsPts.length - communityCount;
      countBox.textContent = radiusKm && !userLocation
        ? 'Choose “Near me” or search a place to use the distance filter'
        : boundsPts.length ? `Communities: ${communityCount} · Hubs: ${hubCount}` : 'No pins match these filters';
    }

    // Re-fit whenever the visible pins change, but leave the user's pan/zoom alone otherwise
    map._sisonkePts = boundsPts;
    const fitKey = JSON.stringify([boundsPts, userLocation, radiusKm]);
    if (fitKey !== map._sisonkeFitKey) {
      map._sisonkeFitKey = fitKey;
      if (radiusCircle) map.fitBounds(radiusCircle.getBounds(), { padding: [20, 20], maxZoom: 12 });
      else if (boundsPts.length) map.fitBounds(boundsPts, { padding: [26, 26], maxZoom: 9 });
    }
  }

  function focusMapPoint(lat, lng, label) {
    const c = core();
    if (c?.state?.mapsApiKey && typeof c.focusGoogleMapPoint === 'function') {
      c.focusGoogleMapPoint(lat, lng, label).then((handled) => {
        if (handled) return;
        ensureLeafletMap().then((map) => {
          if (!map) return;
          map.flyTo([Number(lat), Number(lng)], 11, { duration: 0.7 });
        });
      });
      return;
    }
    ensureLeafletMap().then((map) => {
      if (!map) return;
      map.flyTo([Number(lat), Number(lng)], 11, { duration: 0.7 });
      if (label) {
        window.L.popup()
          .setLatLng([Number(lat), Number(lng)])
          .setContent(`<strong>${esc(label)}</strong><br><small>Approximate community location</small>`)
          .openOn(map);
      }
    });
  }

  let geoControlsBound = false;
  function bindMapGeoControls() {
    if (geoControlsBound) return;
    geoControlsBound = true;

    const searchInput = document.getElementById('map-place-search');
    const resultsBox = document.getElementById('map-place-results');
    const nearMeBtn = document.getElementById('map-near-me-btn');
    const radiusSel = document.getElementById('map-radius-select');
    const layerSel = document.getElementById('map-layer-filter');

    let timer = null;
    let searchSequence = 0;
    const searchCache = new Map();
    searchInput?.addEventListener('input', () => {
      clearTimeout(timer);
      searchSequence++;
      const q = searchInput.value.trim();
      if (q.length < 3) {
        if (resultsBox) resultsBox.hidden = true;
        return;
      }
      const normalizedQuery = q.toLocaleLowerCase();
      timer = setTimeout(async () => {
        const requestSequence = searchSequence;
        try {
          let data = searchCache.get(normalizedQuery);
          if (!data) {
            data = await core().api(`/api/geo/search?q=${encodeURIComponent(q)}`);
            if (searchCache.size >= 50) searchCache.delete(searchCache.keys().next().value);
            searchCache.set(normalizedQuery, data);
          }
          if (requestSequence !== searchSequence) return;
          const places = data.places || [];
          if (!places.length) {
            resultsBox.innerHTML = `<div class="map-place-item" style="opacity:0.7">No matching places found.</div>`;
            resultsBox.hidden = false;
            return;
          }
          resultsBox.innerHTML = places
            .map(
              (p, i) =>
                `<button type="button" class="map-place-item" data-place-idx="${i}">${esc(p.display_name)}</button>`
            )
            .join('');
          resultsBox.hidden = false;
          resultsBox.querySelectorAll('[data-place-idx]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const p = places[Number(btn.dataset.placeIdx)];
              resultsBox.hidden = true;
              searchInput.value = p.display_name.split(',')[0];
              focusMapPoint(p.lat, p.lng, p.display_name);
              const card = document.getElementById('map-selected-card');
              if (card) {
                card.innerHTML = `<div style="font-size:0.86rem"><strong>${esc(p.display_name)}</strong><div class="meta-line">${[p.name, p.province, p.country].filter(Boolean).map(esc).join(' · ')}</div><div class="tabular" style="font-size:0.76rem;opacity:0.8">${p.lat.toFixed(4)}, ${p.lng.toFixed(4)} · ${p.source === 'google_geocoding' ? 'Google Maps live result' : 'Sisonke directory'}</div>${p.types?.length ? `<div class="meta-line">Place type: ${p.types.map(esc).join(', ')}</div>` : ''}</div>`;
              }
            });
          });
        } catch {
          if (requestSequence !== searchSequence) return;
          resultsBox.innerHTML = `<div class="map-place-item" role="status">Place search is unavailable. Please try again.</div>`;
          resultsBox.hidden = false;
        }
      }, 700);
    });

    document.addEventListener('click', (e) => {
      if (resultsBox && !e.target.closest('.map-search-box')) resultsBox.hidden = true;
    });

    nearMeBtn?.addEventListener('click', () => {
      if (!navigator.geolocation) {
        core()?.toast?.('Browser geolocation is not supported on this device.');
        return;
      }
      nearMeBtn.disabled = true;
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          nearMeBtn.disabled = false;
          userLocation = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          if (radiusSel && !radiusSel.value) radiusSel.value = '50';
          syncLeafletMap();
          core()?.toast?.(`Location detected (${userLocation.lat.toFixed(2)}, ${userLocation.lng.toFixed(2)}). Distances updated.`);
        },
        () => {
          nearMeBtn.disabled = false;
          // Friendly fallback reference pin (Mbombela, SA) so user can still test distance filtering
          userLocation = { lat: -25.4753, lng: 30.9694 };
          if (radiusSel && !radiusSel.value) radiusSel.value = '50';
          syncLeafletMap();
          core()?.toast?.('Geolocation permission declined — centered on Mbombela regional hub for distance demo.');
        },
        { timeout: 6000 }
      );
    });

    radiusSel?.addEventListener('change', syncLeafletMap);
    layerSel?.addEventListener('change', syncLeafletMap);
  }

  // ---------------------------------------------------------------------------
  // 6. USER PROFILES & BIOGRAPHIES + CHANGE PASSWORD (injected into Profile view)
  // ---------------------------------------------------------------------------
  function enhanceProfileView(container) {
    const c = core();
    if (!c?.state?.user) return;
    const u = c.state.user;

    // Update sidebar avatar if user has a custom photo
    const sideAv = document.getElementById('sidebar-avatar');
    if (sideAv && u.avatar_url) {
      sideAv.innerHTML = `<img src="${esc(u.avatar_url)}" alt="${esc(u.display_name || u.name)}" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`;
    }

    const filledFields = [
      u.display_name || u.name,
      u.bio,
      u.general_location,
      (u.interests || []).length > 0,
      (u.skills_list || []).length > 0,
      u.community_involvement,
      u.organisation_affiliation,
      u.age_band && u.age_band !== 'unspecified',
    ].filter(Boolean).length;
    const pct = Math.round((filledFields / 8) * 100);
    const initials = (u.display_name || u.name || 'SC')
      .split(/\s+/)
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    const bioCard = document.createElement('section');
    bioCard.className = 'card anim-rise';
    bioCard.style.marginBottom = '16px';
    bioCard.innerHTML = `
      <div class="profile-bio-header">
        <div class="profile-avatar-lg" id="bio-avatar-preview">
          ${u.avatar_url ? `<img src="${esc(u.avatar_url)}" alt="Profile photograph">` : esc(initials)}
        </div>
        <div style="flex:1;min-width:200px">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <h3 style="margin:0">${esc(u.display_name || u.name)}</h3>
            <span class="mini-tag verified">${esc(u.role_label)}</span>
            ${u.age_band === 'under_13' || u.age_band === '13-20' ? '<span class="mini-tag minor-safe">Minor Privacy Shield Active</span>' : ''}
          </div>
          <p style="margin:4px 0;font-size:0.86rem;color:var(--ink-muted)">
            ${esc(u.general_location || `${u.province_name || ''}, ${u.country_name || 'South Africa'}`)}
            ${u.created_at ? ` · Member since ${esc(String(u.created_at).slice(0, 10))}` : ''}
          </p>
          <div style="display:flex;align-items:center;gap:10px;margin-top:6px">
            <div class="progress-track" style="max-width:220px;margin:0"><div class="progress-fill" style="width:${pct}%"></div></div>
            <span style="font-size:0.76rem;color:var(--ink-muted)">Profile completeness: <strong>${pct}%</strong></span>
          </div>
        </div>
      </div>

      <form id="bio-profile-form" class="stack-sm">
        <h4 style="margin:0 0 4px">Personal Biography &amp; Community Profile</h4>
        <div class="form-grid">
          <label>Approved Display Name
            <input type="text" name="display_name" maxlength="120" value="${esc(u.display_name || u.name)}" required>
          </label>
          <label>General Location (Never exact home address)
            <input type="text" name="general_location" maxlength="160" value="${esc(u.general_location || '')}" placeholder="e.g. Mbombela, Mpumalanga">
          </label>
        </div>

        <label>Biography / About Me
          <textarea name="bio" rows="3" maxlength="1200" placeholder="Tell the community about yourself, your mission, how you help, or what causes you care about...">${esc(u.bio || '')}</textarea>
        </label>

        <div class="form-grid">
          <label>Safe Age Band (Exact birth dates are never stored publicly)
            <select name="age_band">
              <option value="unspecified" ${u.age_band === 'unspecified' ? 'selected' : ''}>Prefer not to say</option>
              <option value="13-20" ${u.age_band === '13-20' ? 'selected' : ''}>Youth (13–20 · Minor Safeguarded)</option>
              <option value="21-35" ${u.age_band === '21-35' ? 'selected' : ''}>Young Adult (21–35)</option>
              <option value="36-59" ${u.age_band === '36-59' ? 'selected' : ''}>Adult (36–59)</option>
              <option value="60+" ${u.age_band === '60+' ? 'selected' : ''}>Senior (60+)</option>
            </select>
          </label>
          <label>Organisation Affiliation (Optional)
            <input type="text" name="organisation_affiliation" maxlength="180" value="${esc(u.organisation_affiliation || '')}" placeholder="e.g. Ehlanzeni Food Relief NGO">
          </label>
        </div>

        <div class="form-grid">
          <label>Interests (comma-separated — powers Donor Recommendations)
            <input type="text" name="interests" value="${esc((u.interests || []).join(', '))}" placeholder="Food Parcels, School Uniforms, Youth Sports">
          </label>
          <label>Skills (comma-separated)
            <input type="text" name="skills_list" value="${esc((u.skills_list || []).join(', '))}" placeholder="Driving, First Aid, Tutoring, Accounting">
          </label>
        </div>

        <label>Community Involvement
          <textarea name="community_involvement" rows="2" maxlength="600" placeholder="Describe wards, schools, soup kitchens, or drives you participate in...">${esc(u.community_involvement || '')}</textarea>
        </label>

        <div class="form-grid">
          <label>Profile Photograph (Upload PNG/JPG, max 200KB)
            <input type="file" id="bio-avatar-file" accept="image/png,image/jpeg,image/webp">
          </label>
          <label>Or Safe Image URL (https://)
            <input type="url" name="avatar_url" id="bio-avatar-url" value="${esc(u.avatar_url && !u.avatar_url.startsWith('data:') ? u.avatar_url : '')}" placeholder="https://example.org/photo.jpg">
          </label>
        </div>

        <p style="margin:0;font-size:0.76rem;color:var(--ink-muted)">
          Privacy Shield: Phone numbers, exact street addresses, and identity verification digits are never exposed publicly. Minors cannot be searched individually by strangers.
        </p>
        <div>
          <button type="submit" class="btn-gold">Save Biography &amp; Profile</button>
        </div>
      </form>
    `;

    const pwdCard = document.createElement('section');
    pwdCard.className = 'card anim-rise';
    pwdCard.style.marginTop = '16px';
    pwdCard.innerHTML = `
      <h4 style="margin:0 0 8px">Account Security — Change Password</h4>
      <form id="change-password-form" class="stack-sm">
        <div class="form-grid">
          <label>Current Password
            <div class="pwd-input-wrap">
              <input type="password" id="cp-current" name="current_password" required autocomplete="current-password" placeholder="Enter current password">
              ${pwdToggleBtn('cp-current')}
            </div>
          </label>
          <label>New Password (8+ chars)
            <div class="pwd-input-wrap">
              <input type="password" id="cp-new" name="new_password" minlength="8" required autocomplete="new-password" placeholder="Create new password">
              ${pwdToggleBtn('cp-new')}
            </div>
          </label>
        </div>
        <label style="max-width:360px">Confirm New Password
          <div class="pwd-input-wrap">
            <input type="password" id="cp-confirm" name="confirm_password" minlength="8" required autocomplete="new-password" placeholder="Re-enter new password">
            ${pwdToggleBtn('cp-confirm')}
          </div>
        </label>
        <div><button type="submit" class="btn-secondary">Update Password</button></div>
      </form>
    `;

    container.prepend(bioCard);
    container.appendChild(pwdCard);

    let uploadedAvatarData = u.avatar_url?.startsWith('data:') ? u.avatar_url : '';
    document.getElementById('bio-avatar-file')?.addEventListener('change', (ev) => {
      const file = ev.target.files?.[0];
      if (!file) return;
      if (file.size > 200 * 1024) {
        c.toast('Please choose an image smaller than 200 KB.');
        ev.target.value = '';
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        uploadedAvatarData = String(reader.result || '');
        const prev = document.getElementById('bio-avatar-preview');
        if (prev && uploadedAvatarData.startsWith('data:image/')) {
          prev.innerHTML = `<img src="${esc(uploadedAvatarData)}" alt="Preview">`;
        }
      };
      reader.readAsDataURL(file);
    });

    document.getElementById('bio-profile-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.currentTarget);
      const payload = Object.fromEntries(fd.entries());
      if (uploadedAvatarData && !payload.avatar_url) payload.avatar_url = uploadedAvatarData;
      try {
        const res = await c.api('/api/profile', { method: 'PATCH', body: JSON.stringify(payload) });
        c.state.user = res.user;
        c.updateUserChrome?.();
        c.toast('Biography and profile saved!');
        c.switchView('profile');
      } catch (err) {
        c.toast(err.message || 'Could not save biography.');
      }
    });

    document.getElementById('change-password-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.currentTarget);
      const payload = Object.fromEntries(fd.entries());
      try {
        const res = await c.api('/api/profile/password', { method: 'POST', body: JSON.stringify(payload) });
        ev.currentTarget.reset();
        c.toast(res.message || 'Password updated successfully.');
      } catch (err) {
        c.toast(err.message || 'Failed to update password.');
      }
    });
  }

  // ---------------------------------------------------------------------------
  // 7. REAL-TIME INTELLIGENT DONOR DISCOVERY & MATCHING VIEW
  // ---------------------------------------------------------------------------
  let discoverDebounce = null;
  let lastDiscoverResults = [];

  function renderDiscoverView(container) {
    container.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap">
          <div>
            <span class="kicker-teal">INTELLIGENT REAL-TIME MATCHING ENGINE</span>
            <h2 style="margin:2px 0 4px">Discover Verified Community Needs</h2>
            <p style="margin:0;font-size:0.86rem;color:var(--ink-muted)">
              Search naturally by beneficiary group, age band, item, or province — e.g. <em>"boys age 13-20 needing clothing"</em> or <em>"girls school uniforms"</em>.
            </p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" id="disc-save-search-btn" class="btn-secondary" style="font-size:0.8rem">★ Save Current Search</button>
          </div>
        </div>

        <div class="discover-hero-search">
          <input type="search" id="disc-q" placeholder="Try: boys age 13-20, girls uniforms, students laptops, elderly blankets, food within 20km..." autocomplete="off">
          <button type="button" id="disc-clear-btn" class="btn-secondary">Reset</button>
        </div>

        <div class="quick-chips-row">
          <button type="button" class="q-chip" data-quick-q="boys age 13-20 clothing">Boys 13–20 · Clothing</button>
          <button type="button" class="q-chip" data-quick-q="girls age 13-20 school uniforms">Girls 13–20 · Uniforms</button>
          <button type="button" class="q-chip" data-quick-q="children 6-12 food">Children · Food</button>
          <button type="button" class="q-chip" data-quick-q="families groceries">Families · Groceries</button>
          <button type="button" class="q-chip" data-quick-q="students laptops">Students · Laptops</button>
          <button type="button" class="q-chip" data-quick-q="elderly 60+ blankets">Elderly · Blankets</button>
          <button type="button" class="q-chip" data-quick-q="schools stationery">Schools · Stationery</button>
        </div>

        <div class="discover-filters-grid">
          <select id="disc-group" aria-label="Beneficiary category">
            <option value="">All Beneficiary Groups</option>
            <option value="boys">Boys (Aggregated)</option>
            <option value="girls">Girls (Aggregated)</option>
            <option value="children">Children (Aggregated)</option>
            <option value="youth">Youth</option>
            <option value="students">Students &amp; Learners</option>
            <option value="schools">Schools</option>
            <option value="families">Families / Households</option>
            <option value="elderly">Elderly / Seniors</option>
            <option value="organisations">Organisations / NGOs</option>
          </select>
          <select id="disc-age" aria-label="Age band">
            <option value="">All Safe Age Bands</option>
            <option value="0-5">0–5 (Early Childhood)</option>
            <option value="6-12">6–12 (Primary)</option>
            <option value="13-20">13–20 (Teens &amp; Youth)</option>
            <option value="21-35">21–35 (Young Adults)</option>
            <option value="36-59">36–59 (Adults)</option>
            <option value="60+">60+ (Seniors)</option>
          </select>
          <select id="disc-cat" aria-label="Assistance category">
            <option value="">All Resource Types</option>
            <option value="food">Food &amp; Groceries</option>
            <option value="clothing">Clothing &amp; Blankets</option>
            <option value="school_uniforms">School Uniforms</option>
            <option value="educational_materials">Laptops &amp; Educational</option>
            <option value="stationery">Stationery</option>
            <option value="hygiene">Hygiene &amp; Dignity</option>
            <option value="water">Clean Water &amp; Borehole Support</option>
            <option value="shelter">Shelter</option>
          </select>
          <select id="disc-province" aria-label="Province">
            <option value="">All Provinces / Regions</option>
            <option value="Mpumalanga">Mpumalanga</option>
            <option value="Gauteng">Gauteng</option>
            <option value="Turkana">Turkana (Kenya)</option>
          </select>
          <select id="disc-urgency" aria-label="Urgency">
            <option value="">All Urgencies</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="moderate">Moderate</option>
          </select>
          <select id="disc-radius" aria-label="Distance filter">
            <option value="">Any Distance</option>
            <option value="20">Within 20 km</option>
            <option value="50">Within 50 km</option>
            <option value="150">Within 150 km</option>
            <option value="500">Within 500 km</option>
          </select>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;font-size:0.79rem;color:var(--ink-muted)">
          <span id="disc-status-line">Searching verified community needs…</span>
          <label style="display:inline-flex;align-items:center;gap:6px;margin:0;cursor:pointer">
            <input type="checkbox" id="disc-verified-only" checked> Verified organisations only
          </label>
        </div>
        <div id="disc-saved-bar" class="quick-chips-row" style="margin-top:8px;margin-bottom:0"></div>
      </div>

      <div id="disc-results" style="margin-top:14px"></div>

      <div class="card" style="margin-top:16px">
        <span class="kicker-teal">PERSONALIZED FOR YOU</span>
        <h3 style="margin:2px 0 8px">Recommended Community Needs</h3>
        <div id="disc-recs"></div>
      </div>

      <div class="card" style="margin-top:16px">
        <h3 style="margin:0 0 8px">My Recorded Donation Pledges</h3>
        <div id="disc-pledges"></div>
      </div>
    `;

    const resetDiscoverPage = () => {
      if (core()?.state?.pages) core().state.pages.discover_results = 1;
    };
    const trigger = () => {
      resetDiscoverPage();
      clearTimeout(discoverDebounce);
      discoverDebounce = setTimeout(runDiscoverSearch, 200);
    };

    document.getElementById('disc-q')?.addEventListener('input', trigger);
    ['disc-group', 'disc-age', 'disc-cat', 'disc-province', 'disc-urgency', 'disc-radius', 'disc-verified-only'].forEach((id) => {
      document.getElementById(id)?.addEventListener('change', () => {
        resetDiscoverPage();
        if (id === 'disc-radius' && document.getElementById(id).value && !userLocation) {
          userLocation = { lat: -25.4753, lng: 30.9694 };
          core()?.toast?.('Using Mbombela hub as reference point. Click "Near Me" on the map for your exact GPS.');
        }
        runDiscoverSearch();
      });
    });

    container.querySelectorAll('[data-quick-q]').forEach((chip) => {
      chip.addEventListener('click', () => {
        resetDiscoverPage();
        document.getElementById('disc-q').value = chip.dataset.quickQ;
        ['disc-group', 'disc-age', 'disc-cat', 'disc-province', 'disc-urgency'].forEach((id) => {
          const el = document.getElementById(id);
          if (el) el.value = '';
        });
        runDiscoverSearch();
      });
    });

    document.getElementById('disc-clear-btn')?.addEventListener('click', () => {
      resetDiscoverPage();
      document.getElementById('disc-q').value = '';
      ['disc-group', 'disc-age', 'disc-cat', 'disc-province', 'disc-urgency', 'disc-radius'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      runDiscoverSearch();
    });

    document.getElementById('disc-save-search-btn')?.addEventListener('click', async () => {
      const q = document.getElementById('disc-q')?.value.trim() || '';
      const filters = {
        group: document.getElementById('disc-group')?.value || '',
        age_band: document.getElementById('disc-age')?.value || '',
        category: document.getElementById('disc-cat')?.value || '',
        province: document.getElementById('disc-province')?.value || '',
        urgency: document.getElementById('disc-urgency')?.value || '',
      };
      const label = q || [filters.group, filters.age_band, filters.category, filters.province].filter(Boolean).join(' · ') || 'All Verified Needs';
      try {
        await core().api('/api/discover/saved-searches', {
          method: 'POST',
          body: JSON.stringify({ label, query_text: q, filters }),
        });
        core().toast(`Saved search "${label}".`);
        loadSavedSearches();
      } catch (err) {
        core().toast(err.message);
      }
    });


    runDiscoverSearch();
    loadSavedSearches();
    loadRecommendations();
    loadMyPledges();
  }

  function paintDiscoverResults() {
    const c = core();
    const resBox = document.getElementById('disc-results');
    if (!c || !resBox) return;
    if (!lastDiscoverResults.length) {
      resBox.innerHTML = `<div class="card"><p style="margin:0;color:var(--ink-muted)">No matching verified campaigns found. Try broadening your filters or clearing the distance limit.</p></div>`;
      return;
    }

    const pg = c.paginateList(lastDiscoverResults, 'discover_results', 15);
    resBox.innerHTML = pg.slice
      .map(
        (item) => `
        <article class="discover-card">
          <div class="discover-card-top">
            <div>
              <h3 style="margin:0 0 3px;font-size:1.04rem">${esc(item.title)}</h3>
              <div style="font-size:0.81rem;color:var(--ink-muted)">
                <strong>${esc(item.verified_org_name)}</strong> · ${esc(item.municipality)}, ${esc(item.province)}, ${esc(item.country)}
                ${item.distance_km !== null ? ` · <span class="tabular"><strong>${item.distance_km} km</strong> away</span>` : ''}
              </div>
            </div>
            <span class="match-badge">★ ${item.match_score}% · ${esc(item.match_strength)}</span>
          </div>

          <div class="tag-row">
            <span class="mini-tag urg-${esc(item.urgency_level || item.urgency || "normal")}">${esc(String(item.urgency_level || item.urgency || "normal").toUpperCase())}</span>
            ${item.seasonal_drive ? `<span class="mini-tag verified">★ ${esc(item.season_tag || 'Seasonal Drive')}</span>` : ''}
            ${item.is_verified ? '<span class="mini-tag verified">✓ Verified Org</span>' : ''}
            <span class="mini-tag">Group: ${esc(item.beneficiary_group)}</span>
            <span class="mini-tag">Age: ${esc(item.age_band)}</span>
            <span class="mini-tag">Type: ${esc(item.category.replace(/_/g, ' '))}</span>
            ${item.minor_privacy_protected ? '<span class="mini-tag minor-safe">🔒 Aggregated Minor Safe</span>' : ''}
          </div>

          <p style="margin:9px 0 6px;font-size:0.87rem">${esc(item.description)}</p>
          <div class="match-explain-bar">${esc(item.match_explanation)}</div>

          <div class="progress-track"><div class="progress-fill" style="width:${item.progress_pct}%"></div></div>
          <div style="display:flex;justify-content:space-between;font-size:0.78rem;color:var(--ink-muted);flex-wrap:wrap;gap:6px">
            <span><strong>${item.pledged_quantity}</strong> pledged of <strong>${item.target_quantity}</strong> units (${item.progress_pct}%) · <strong>${item.outstanding_quantity}</strong> still needed</span>
            <span>Beneficiaries: <strong>${item.beneficiary_count}</strong> · Drop-off: ${esc(item.collection_point)}</span>
          </div>

          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:11px">
            <button type="button" class="btn-gold" data-pledge-id="${item.id}">Pledge Donation</button>
            <button type="button" class="btn-secondary" data-follow-id="${item.id}">${item.is_followed ? '★ Following' : '☆ Follow Campaign'}</button>
            <button type="button" class="btn-secondary" data-focus-lat="${item.lat}" data-focus-lng="${item.lng}" data-focus-name="${esc(item.title)}">View on Map</button>
          </div>
        </article>
      `
      )
      .join('') + c.renderPaginationBar(pg, 'discover_results');

    c.bindPagination(resBox, paintDiscoverResults);
    resBox.querySelectorAll('[data-pledge-id]').forEach((b) => {
      b.addEventListener('click', () => {
        const item = lastDiscoverResults.find((x) => x.id === Number(b.dataset.pledgeId));
        if (item) openPledgeModal(item);
      });
    });
    resBox.querySelectorAll('[data-follow-id]').forEach((b) => {
      b.addEventListener('click', async () => {
        const id = Number(b.dataset.followId);
        const out = await c.api(`/api/discover/follow/${id}`, { method: 'POST', body: '{}' });
        b.textContent = out.followed ? '★ Following' : '☆ Follow Campaign';
        c.toast(out.followed ? 'Following campaign updates.' : 'Unfollowed campaign.');
      });
    });
    resBox.querySelectorAll('[data-focus-lat]').forEach((b) => {
      b.addEventListener('click', () => {
        focusMapPoint(b.dataset.focusLat, b.dataset.focusLng, b.dataset.focusName);
      });
    });
  }

  async function runDiscoverSearch() {
    const c = core();
    const resBox = document.getElementById('disc-results');
    const statusLine = document.getElementById('disc-status-line');
    if (!c || !resBox) return;

    const params = new URLSearchParams();
    const q = document.getElementById('disc-q')?.value.trim() || '';
    if (q) params.set('q', q);
    const mapIds = [
      ['group', 'disc-group'],
      ['age_band', 'disc-age'],
      ['category', 'disc-cat'],
      ['province', 'disc-province'],
      ['urgency', 'disc-urgency'],
      ['radius_km', 'disc-radius'],
    ];
    for (const [k, id] of mapIds) {
      const val = document.getElementById(id)?.value;
      if (val) params.set(k, val);
    }
    if (document.getElementById('disc-verified-only')?.checked) params.set('verified_only', '1');
    if (userLocation) {
      params.set('lat', String(userLocation.lat));
      params.set('lng', String(userLocation.lng));
    }

    try {
      const data = await c.api(`/api/discover/search?${params.toString()}`);
      lastDiscoverResults = data.results || [];
      if (statusLine) {
        statusLine.textContent = `Showing ${data.total} verified match${data.total === 1 ? '' : 'es'} · ${data.privacy_notice}`;
      }
      paintDiscoverResults();
    } catch (err) {
      resBox.innerHTML = `<div class="card"><p style="color:var(--red)">${esc(err.message)}</p></div>`;
    }
  }

  function openPledgeModal(campaign) {
    const c = core();
    c.openModal(
      `Pledge to ${campaign.title}`,
      `<form class="stack-sm" id="pledge-modal-form">
        <p style="margin:0;font-size:0.84rem;color:var(--ink-muted)">
          Verified partner: <strong>${esc(campaign.verified_org_name)}</strong> · Outstanding: <strong>${campaign.outstanding_quantity} units</strong><br>
          Collection point: ${esc(campaign.collection_point)}
        </p>
        <input type="hidden" name="campaign_id" value="${campaign.id}">
        <label>Pledge Type
          <select name="pledge_type" id="pm-type">
            <option value="physical_goods">Physical Goods / Parcels</option>
            <option value="monetary">Monetary Contribution Pledge (ZAR)</option>
          </select>
        </label>
        <label>Item / Contribution Description
          <input type="text" name="item_description" value="${esc(campaign.category.replace(/_/g, ' '))} pack for ${esc(campaign.beneficiary_group)} (${esc(campaign.age_band)})" required>
        </label>
        <div class="form-grid">
          <label>Units / Quantity Equivalent
            <input type="number" name="quantity" min="1" max="5000" value="${Math.min(10, Math.max(1, campaign.outstanding_quantity))}" required>
          </label>
          <label id="pm-amount-wrap" hidden>Amount (ZAR)
            <input type="number" name="monetary_amount" min="10" step="10" placeholder="e.g. 500">
          </label>
        </div>
        <label>Delivery / Fulfilment Method
          <select name="delivery_method">
            <option value="Drop-off at authorised collection point">Drop-off at authorised collection point</option>
            <option value="Request volunteer pickup">Request verified volunteer pickup</option>
            <option value="Direct NGO bank reference">Direct verified NGO EFT reference</option>
          </select>
        </label>
        <label>Notes (Optional)
          <textarea name="notes" rows="2" placeholder="Sizes, drop-off day, or handling notes..."></textarea>
        </label>
        <button type="submit" class="btn-gold">Confirm Donation Pledge</button>
      </form>`,
      async (data) => {
        const res = await c.api('/api/discover/pledge', { method: 'POST', body: JSON.stringify(data) });
        c.toast(`Pledge confirmed! Reference: ${res.pledge.reference_number}`);
        runDiscoverSearch();
        loadMyPledges();
        refreshNotifications();
      }
    );
    document.getElementById('pm-type')?.addEventListener('change', (ev) => {
      const wrap = document.getElementById('pm-amount-wrap');
      if (wrap) wrap.hidden = ev.target.value !== 'monetary';
    });
  }

  async function loadSavedSearches() {
    const bar = document.getElementById('disc-saved-bar');
    if (!bar) return;
    try {
      const data = await core().api('/api/discover/saved-searches');
      const items = data.saved_searches || [];
      if (!items.length) { bar.innerHTML = ''; return; }
      bar.innerHTML = `<span style="font-size:0.75rem;color:var(--ink-muted);align-self:center">Saved:</span>` +
        items.map((s) => `<button type="button" class="q-chip" data-saved-id="${s.id}">★ ${esc(s.label)}</button>`).join('');
      bar.querySelectorAll('[data-saved-id]').forEach((b) => {
        b.addEventListener('click', () => {
          const s = items.find((x) => x.id === Number(b.dataset.savedId));
          if (!s) return;
          document.getElementById('disc-q').value = s.query_text || '';
          if (s.filters?.group !== undefined) document.getElementById('disc-group').value = s.filters.group;
          if (s.filters?.age_band !== undefined) document.getElementById('disc-age').value = s.filters.age_band;
          if (s.filters?.category !== undefined) document.getElementById('disc-cat').value = s.filters.category;
          if (s.filters?.province !== undefined) document.getElementById('disc-province').value = s.filters.province;
          if (s.filters?.urgency !== undefined) document.getElementById('disc-urgency').value = s.filters.urgency;
          runDiscoverSearch();
        });
      });
    } catch { /* ignore */ }
  }

  async function loadRecommendations() {
    const box = document.getElementById('disc-recs');
    if (!box) return;
    try {
      const data = await core().api('/api/discover/recommendations');
      const recs = data.recommendations || [];
      box.innerHTML = recs
        .map(
          (r) => `
          <div class="row-card" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:12px;margin-bottom:8px;border-radius:10px;border:1px solid var(--border)">
            <div>
              <strong>${esc(r.title)}</strong>
              <div style="font-size:0.8rem;color:var(--ink-muted)">${esc(r.recommendation_reason)}</div>
            </div>
            <span class="match-badge">${r.match_score}% fit</span>
          </div>`
        )
        .join('') || '<p style="color:var(--ink-muted)">No recommendations available yet.</p>';
    } catch { /* ignore */ }
  }

  async function loadMyPledges() {
    const box = document.getElementById('disc-pledges');
    const c = core();
    if (!box || !c) return;
    const statusBadge = (p) => {
      const s = String(p.status || '').toLowerCase();
      if (s === 'pending_admin_review' || s === 'pending_review') return '<span class="badge-status is-pending">Pending Admin Approval</span>';
      if (s === 'accepted' || s === 'approved' || s === 'matched' || s === 'confirmed') return '<span class="badge-status is-accepted">Accepted</span>';
      if (s === 'rejected') return '<span class="badge-status is-rejected">Rejected</span>';
      if (s === 'plan_changed') return '<span class="badge-status is-warning">Plan Changed</span>';
      if (s === 'delivered') return '<span class="badge-status is-accepted">Delivered</span>';
      return `<span class="badge-status">${esc(s.replace(/_/g, ' '))}</span>`;
    };
    try {
      const data = await c.api('/api/discover/pledges');
      const list = data.pledges || [];
      if (!list.length) {
        box.innerHTML = `<p style="margin:0;font-size:0.85rem;color:var(--ink-muted)">You have not recorded a pledge yet. Click "Pledge Donation" on any verified campaign above. Every pledge starts Pending Admin Approval.</p>`;
        return;
      }
      const paintPledges = () => {
        const pg = c.paginateList(list, 'discover_pledges', 15);
        box.innerHTML = `<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:0.82rem">
          <thead><tr><th style="text-align:left;padding:6px">Ref</th><th style="text-align:left;padding:6px">Campaign</th><th style="text-align:left;padding:6px">Contribution</th><th style="text-align:left;padding:6px">Admin Status</th><th style="text-align:left;padding:6px">Date</th><th style="text-align:left;padding:6px">Action</th></tr></thead>
          <tbody>
            ${pg.slice.map((p) => {
              const s = String(p.status || '').toLowerCase();
              const canPlanChange = !['rejected', 'delivered', 'plan_changed'].includes(s);
              return `<tr>
              <td class="tabular" style="padding:6px">${esc(p.reference_number)}</td>
              <td style="padding:6px">
                <div>${esc(p.campaign_title)}</div>
                ${p.rejection_reason ? `<div class="muted" style="font-size:0.75rem;color:var(--red)">Reason: ${esc(p.rejection_reason)}</div>` : ''}
                ${p.plan_change_note ? `<div class="muted" style="font-size:0.75rem">Plan change note: ${esc(p.plan_change_note)}</div>` : ''}
              </td>
              <td style="padding:6px">${p.pledge_type === 'monetary' ? `R${esc(p.monetary_amount)} (${esc(p.quantity)} units)` : `${esc(p.quantity)} × ${esc(p.item_description)}`}</td>
              <td style="padding:6px">${statusBadge(p)}</td>
              <td class="tabular" style="padding:6px">${esc(String(p.created_at).slice(0, 10))}</td>
              <td style="padding:6px">${canPlanChange ? `<button type="button" class="btn-subtle btn-sm" data-disc-plan-change="${p.id}" data-disc-ref="${esc(p.reference_number)}">Say Early: Plan Change</button>` : '—'}</td>
            </tr>`;
            }).join('')}
          </tbody>
        </table></div>${c.renderPaginationBar(pg, 'discover_pledges')}`;
        c.bindPagination(box, paintPledges);
        box.querySelectorAll('[data-disc-plan-change]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = btn.dataset.discPlanChange;
            const ref = btn.dataset.discRef || '';
            c.openModal(
              `Say Early if Plans Change — ${ref}`,
              `<form id="disc-plan-change-form" class="stack-sm">
                <p class="muted" style="margin:0;font-size:0.84rem">Thank you for letting Administrators and communities know early so supply schedules can adjust safely.</p>
                <label>What changed (delivery date, quantity, or cancel)?
                  <textarea name="note" rows="3" required minlength="5" placeholder="e.g. Truck delayed by 3 days, or partial stock available..."></textarea>
                </label>
                <button type="submit" class="btn-gold">Send Early Plan-Change Notice</button>
              </form>`
            );
            document.getElementById('disc-plan-change-form')?.addEventListener('submit', async (ev) => {
              ev.preventDefault();
              const fd = new FormData(ev.target);
              try {
                const res = await c.api(`/api/discover/pledges/${id}/plan-change`, {
                  method: 'POST',
                  body: JSON.stringify({ note: fd.get('note') }),
                });
                if (res?.ok) {
                  c.toast('Early plan-change notice sent to Admin.');
                  const m = document.getElementById('action-modal');
                  if (m) m.hidden = true;
                  loadMyPledges();
                } else {
                  c.toast(res?.error || 'Could not update pledge.', 'error');
                }
              } catch (err) {
                c.toast(err.message || 'Could not update pledge.', 'error');
              }
            });
          });
        });
      };
      paintPledges();
    } catch { /* ignore */ }
  }

  // ---------------------------------------------------------------------------
  // 8. SAFETY, ANTI-TRAFFICKING & COMMUNITY PROTECTION VIEW
  // ---------------------------------------------------------------------------
  function renderSafetyView(container) {
    const isAdmin = core()?.state?.user?.role === 'platform_admin';
    container.innerHTML = `
      <div class="emergency-banner">
        <h3>Immediate Danger? Call Emergency Services Immediately</h3>
        <p style="margin:0;font-size:0.85rem;opacity:0.94">
          <strong>Never confront a suspected trafficker or dangerous individual yourself.</strong> Move to a safe location and contact authorised emergency services right away.
        </p>
        <div class="hotline-grid">
          <div class="hotline-chip"><span>SAPS Police Emergency</span><strong>10111</strong></div>
          <div class="hotline-chip"><span>SA Human Trafficking</span><strong>0800 222 777</strong></div>
          <div class="hotline-chip"><span>Childline South Africa</span><strong>116</strong></div>
          <div class="hotline-chip"><span>GBV Command Centre</span><strong>0800 428 428</strong></div>
          <div class="hotline-chip"><span>Ambulance / Medical</span><strong>10177</strong></div>
        </div>
      </div>

      <div class="card">
        <span class="kicker-teal">CONFIDENTIAL SAFEGUARDING DESK</span>
        <h2 style="margin:2px 0 6px">Submit a Community Safety Report</h2>
        <p style="margin:0 0 12px;font-size:0.84rem;color:var(--ink-muted)">
          Reports are strictly confidential, restricted to authorised safeguarding reviewers, and NEVER published publicly. Anonymous reporting is supported.
        </p>

        <form id="safety-report-form" class="stack-sm">
          <div class="form-grid">
            <label>Incident Category
              <select name="category" required>
                <option value="suspected_human_trafficking">Suspected Human Trafficking</option>
                <option value="suspicious_recruitment">Suspicious Recruitment Activity</option>
                <option value="suspected_exploitation">Suspected Exploitation / Child Endangerment</option>
                <option value="suspicious_individual">Suspicious Individual</option>
                <option value="fraudulent_campaign">Fraudulent Donation Campaign</option>
                <option value="fake_organisation">Fake Organisation / Impersonation</option>
                <option value="suspicious_collection">Suspicious Collection Activity</option>
                <option value="harassment_threats">Harassment or Threats</option>
                <option value="other_safety_concern">Other Community Safety Concern</option>
              </select>
            </label>
            <label>Date &amp; Approximate Time
              <input type="datetime-local" name="incident_datetime">
            </label>
          </div>

          <label>General Location / Area / Landmark
            <input type="text" name="general_location" maxlength="200" placeholder="e.g. Near Matsulu Taxi Rank / Main Road" required>
          </label>

          <label>Description of What Happened (min 15 chars)
            <textarea name="description" rows="3" minlength="15" maxlength="2500" placeholder="Share factual, safely observed details..." required></textarea>
          </label>

          <div class="form-grid">
            <label>Urgency / Severity Level
              <select name="severity">
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent (Immediate Escalation — auto-set for child/danger)</option>
              </select>
            </label>
            <label>Optional Reported Account / Alias
              <input type="text" name="reported_user_alias" maxlength="80" placeholder="Optional name/alias if known">
            </label>
          </div>

          <div style="display:flex;gap:18px;flex-wrap:wrap;padding:6px 0">
            <label style="display:inline-flex;align-items:center;gap:6px;margin:0"><input type="checkbox" name="is_ongoing" value="1"> Situation is ongoing</label>
            <label style="display:inline-flex;align-items:center;gap:6px;margin:0;color:var(--red);font-weight:600"><input type="checkbox" name="immediate_danger" value="1"> Someone may be in immediate danger</label>
            <label style="display:inline-flex;align-items:center;gap:6px;margin:0"><input type="checkbox" name="is_anonymous" value="1"> Submit anonymously (hide my identity)</label>
            <label style="display:inline-flex;align-items:center;gap:6px;margin:0"><input type="checkbox" name="delay_accused_notice" value="1"> Delay notifying reported party during initial review</label>
          </div>

          <details style="border:1px solid var(--border);border-radius:10px;padding:10px 12px">
            <summary style="cursor:pointer;font-weight:600;font-size:0.86rem">Optional: Suspect, Vehicle &amp; Evidence Details (only if safely observed)</summary>
            <div class="stack-sm" style="margin-top:10px">
              <div class="form-grid">
                <label>Vehicle Registration Number <input type="text" name="vehicle_reg" maxlength="40" placeholder="e.g. MP 000 GP"></label>
                <label>Vehicle Colour <input type="text" name="vehicle_colour" maxlength="40" placeholder="e.g. White / Silver"></label>
              </div>
              <div class="form-grid">
                <label>Vehicle Make &amp; Model <input type="text" name="vehicle_make_model" maxlength="100" placeholder="e.g. Toyota Quantum"></label>
                <label>Vehicle Type <input type="text" name="vehicle_type" maxlength="60" placeholder="e.g. Minibus, Sedan, Bakkie"></label>
              </div>
              <label>Physical Description of Vehicle <input type="text" name="vehicle_description" maxlength="400" placeholder="Stickers, tinted windows, dents..."></label>
              <div class="form-grid">
                <label>Person Description (if safely observed) <input type="text" name="person_description" maxlength="500"></label>
                <label>Clothing Description <input type="text" name="clothing_description" maxlength="300"></label>
              </div>
              <div class="form-grid">
                <label>Direction of Travel <input type="text" name="direction_of_travel" maxlength="120" placeholder="e.g. Heading east on N4"></label>
                <label>Lawful Supporting Evidence Note <input type="text" name="evidence_note" maxlength="300" placeholder="Describe any photos/docs held safely"></label>
              </div>
            </div>
          </details>

          <div>
            <button type="submit" class="btn-gold">Submit Confidential Report</button>
          </div>
        </form>
      </div>

      <div class="card" style="margin-top:16px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px">
          <h3 style="margin:0">${isAdmin ? 'Confidential Safety Reports — Admin Review Queue (Urgent First)' : 'My Submitted Safety Reports (Private)'}</h3>
          ${isAdmin ? `
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button type="button" id="ai-safety-rank-btn" class="btn-secondary" style="font-size:0.8rem">AI Priority Ranking (Advisory)</button>
              <button type="button" id="ai-safety-notice-btn" class="btn-secondary" style="font-size:0.8rem">AI Draft Notice</button>
            </div>
          ` : ''}
        </div>
        <p style="margin:0 0 10px;font-size:0.78rem;color:var(--ink-muted)">
          Note: All entries distinguish unverified allegations from verified outcomes. Every admin access is recorded in the platform audit log.
        </p>
        <div id="ai-safety-assistant-box" hidden style="margin-bottom:10px;padding:10px;border:1px solid var(--border);border-radius:10px"></div>
        <div id="safety-reports-list">Loading…</div>
      </div>

      <div id="safety-against-me-card" class="card" style="margin-top:16px" hidden>
        <h3 style="margin:0 0 6px">Investigation Notices Involving Your Account</h3>
        <p style="margin:0 0 10px;font-size:0.78rem;color:var(--ink-muted)">Reporter identities and private evidence remain confidential. You may submit a factual response or appeal below.</p>
        <div id="safety-against-me-list"></div>
      </div>
    `;

    document.getElementById('safety-report-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const form = ev.currentTarget;
      const btn = form.querySelector('button[type="submit"]');
      if (btn) btn.disabled = true;
      const fd = new FormData(form);
      const payload = Object.fromEntries(fd.entries());
      payload.is_ongoing = form.querySelector('[name="is_ongoing"]').checked;
      payload.immediate_danger = form.querySelector('[name="immediate_danger"]').checked;
      payload.is_anonymous = form.querySelector('[name="is_anonymous"]').checked;
      payload.delay_accused_notice = Boolean(form.querySelector('[name="delay_accused_notice"]')?.checked);
      try {
        const res = await core().api('/api/safety/reports', { method: 'POST', body: JSON.stringify(payload) });
        form.reset();
        core().toast(`Confidential report logged! Reference: ${res.reference_number}`);
        loadSafetyReports();
        refreshNotifications();
      } catch (err) {
        core().toast(err.message);
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    document.getElementById('ai-safety-rank-btn')?.addEventListener('click', async () => {
      const box = document.getElementById('ai-safety-assistant-box');
      if (!box) return;
      box.hidden = false;
      box.innerHTML = '<span class="meta-line">Generating advisory priority ranking…</span>';
      try {
        const res = await core().api('/api/ai/safety/rank');
        const list = res.ranked || [];
        box.innerHTML = `
          <strong>AI Safety Queue Advisory (${esc(res.source || 'deterministic')})</strong>
          <div class="meta-line" style="margin-bottom:6px">${esc(res.note || 'Admin makes final decisions.')}</div>
          ${list.map((item) => `<div style="font-size:0.82rem;margin-bottom:3px"><strong>${esc(item.reference_number)}</strong> [${esc(item.severity)}] — ${esc(item.rationale)}</div>`).join('') || '<span class="meta-line">No open reports.</span>'}
        `;
      } catch (err) {
        box.innerHTML = `<span style="color:var(--red)">${esc(err.message)}</span>`;
      }
    });

    document.getElementById('ai-safety-notice-btn')?.addEventListener('click', () => {
      core().openModal(
        'AI Notice Drafter (Admin Review Required)',
        `<form class="stack-sm">
          <label>Notice Kind
            <select name="kind">
              <option value="investigation_notice">Investigation Notice to Reported Party</option>
              <option value="suspension_notice">Account Suspension Notice</option>
              <option value="outcome_notice">Investigation Outcome Summary</option>
            </select>
          </label>
          <label>Factual Context (No PII / IDs)<textarea name="context" rows="3" required placeholder="e.g. Report of fee solicitation on connection CON-2026-0001; awaiting response."></textarea></label>
          <button type="submit" class="btn-gold">Generate Draft Text</button>
        </form>`,
        async (data) => {
          const out = await core().api('/api/ai/admin/draft-notice', { method: 'POST', body: JSON.stringify(data) });
          const box = document.getElementById('ai-safety-assistant-box');
          if (box) {
            box.hidden = false;
            box.innerHTML = `<strong>Draft Notice (${esc(out.source || 'fallback')}) — Review &amp; Edit Before Sending:</strong><pre style="white-space:pre-wrap;font-size:0.82rem;margin:6px 0 0">${esc(out.draft)}</pre>`;
          }
          core().toast('Draft notice ready for Admin review.');
        }
      );
    });

    loadSafetyReports();
  }

  async function loadSafetyReports() {
    const box = document.getElementById('safety-reports-list');
    const againstCard = document.getElementById('safety-against-me-card');
    const againstList = document.getElementById('safety-against-me-list');
    const c = core();
    if (!box || !c) return;
    const isAdmin = c.state?.user?.role === 'platform_admin';
    try {
      const data = await c.api('/api/safety/reports');
      const list = data.reports || [];
      const againstMe = data.against_me || [];
      if (againstCard && againstList) {
        if (againstMe.length) {
          againstCard.hidden = false;
          againstList.innerHTML = againstMe.map((r) => `
            <div class="safety-card" style="border:1px solid var(--border);border-radius:12px;padding:13px;margin-bottom:10px">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
                <strong><span class="tabular">${esc(r.reference_number)}</span> · ${esc(r.category.replace(/_/g, ' '))}</strong>
                <span class="mini-tag verified">Stage: ${esc(r.status_stage || 'Investigating')}</span>
              </div>
              <div style="font-size:0.8rem;color:var(--ink-muted);margin:4px 0">
                Reporter: <strong>${esc(r.reporter_label || 'Confidential Reporter (Identity Protected)')}</strong> · ${esc(r.created_at)}
              </div>
              <p style="margin:6px 0;font-size:0.86rem">${esc(r.summary || '')}</p>
              ${r.outcome_summary ? `<div style="font-size:0.82rem"><strong>Outcome:</strong> ${esc(r.outcome_summary)}</div>` : ''}
              ${r.accused_response ? `<div style="font-size:0.8rem;color:var(--teal-deep);margin-top:4px">Your submitted ${r.accused_response.is_appeal ? 'appeal' : 'response'}: "${esc(r.accused_response.message)}"</div>` : ''}
              <form class="safety-accused-respond stack-sm" data-accused-report="${r.id}" style="margin-top:8px">
                <textarea name="message" rows="2" minlength="8" required placeholder="Submit your response or appeal explanation..."></textarea>
                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
                  <label style="display:inline-flex;align-items:center;gap:6px;margin:0"><input type="checkbox" name="is_appeal" value="1"> Submit as formal appeal</label>
                  <button type="submit" class="btn-gold">Submit Response / Appeal</button>
                </div>
              </form>
            </div>
          `).join('');
          againstList.querySelectorAll('.safety-accused-respond').forEach((f) => {
            f.addEventListener('submit', async (ev) => {
              ev.preventDefault();
              const fd = new FormData(f);
              await c.api(`/api/safety/reports/${f.dataset.accusedReport}/respond`, {
                method: 'POST',
                body: JSON.stringify({
                  message: fd.get('message'),
                  is_appeal: Boolean(f.querySelector('[name="is_appeal"]')?.checked),
                }),
              });
              c.toast('Response submitted for Administrator review.');
              loadSafetyReports();
            });
          });
        } else {
          againstCard.hidden = true;
        }
      }

      if (!list.length) {
        box.innerHTML = `<p style="margin:0;color:var(--ink-muted);font-size:0.85rem">No reports to display. Anonymous reports are hidden from personal lists to protect your privacy.</p>`;
        return;
      }
      const paintReports = () => {
        const pg = c.paginateList(list, 'safety_reports', 15);
        box.innerHTML = pg.slice
          .map(
            (r) => `
            <div class="safety-card" style="border:1px solid var(--border);border-radius:12px;padding:13px;margin-bottom:10px">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
                <strong><span class="tabular">${esc(r.reference_number)}</span> · ${esc(r.category.replace(/_/g, ' '))}</strong>
                <div style="display:flex;gap:6px;flex-wrap:wrap">
                  <span class="mini-tag ${r.severity === 'urgent' ? 'urg-critical' : r.severity === 'high' ? 'urg-high' : ''}">${esc(String(r.severity || 'normal').toUpperCase())}</span>
                  <span class="mini-tag verified">${esc(r.status_stage || 'New')} · ${esc(r.status.replace(/_/g, ' '))}</span>
                </div>
              </div>
              <div style="font-size:0.8rem;color:var(--ink-muted);margin:4px 0">
                Location: <strong>${esc(r.general_location)}</strong> · Submitted by: ${esc(r.reporter_label)}${r.assigned_admin_name ? ` · Assigned: <strong>${esc(r.assigned_admin_name)}</strong>` : ''} · ${esc(r.created_at)}
              </div>
              <p style="margin:6px 0;font-size:0.86rem">${esc(r.description)}</p>
              ${r.outcome_summary ? `<div style="font-size:0.82rem;color:var(--teal-deep)"><strong>Outcome:</strong> ${esc(r.outcome_summary)}</div>` : ''}
              ${r.accused_response ? `<div style="font-size:0.8rem;margin-top:4px"><strong>Reported Party ${r.accused_response.is_appeal ? 'Appeal' : 'Response'}:</strong> ${esc(r.accused_response.message)}</div>` : ''}
              ${r.vehicle_info?.registration || r.vehicle_info?.make_model ? `<div style="font-size:0.79rem;color:var(--ink-muted)">Vehicle: ${esc([r.vehicle_info.colour, r.vehicle_info.make_model, r.vehicle_info.registration].filter(Boolean).join(' · '))}</div>` : ''}
              ${isAdmin ? `
                <form class="safety-admin-update" data-report-id="${r.id}" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
                  <select name="status_stage" style="padding:6px 8px;border-radius:8px;font-size:0.8rem">
                    ${['New', 'Investigating', 'Resolved']
                      .map((st) => `<option value="${st}" ${(r.status_stage || 'New') === st ? 'selected' : ''}>Stage: ${st}</option>`)
                      .join('')}
                  </select>
                  <select name="severity" style="padding:6px 8px;border-radius:8px;font-size:0.8rem">
                    ${['urgent', 'high', 'normal']
                      .map((sv) => `<option value="${sv}" ${(r.severity || 'normal') === sv ? 'selected' : ''}>Severity: ${sv}</option>`)
                      .join('')}
                  </select>
                  <input type="text" name="outcome_summary" value="${esc(r.outcome_summary || '')}" placeholder="Investigation note / outcome..." style="flex:1;min-width:180px;padding:6px 9px;border-radius:8px;font-size:0.8rem">
                  <button type="submit" class="btn-secondary" style="font-size:0.8rem;padding:6px 12px">Save Stage</button>
                  ${r.reported_user_id && !r.accused_notified_at ? `<button type="button" class="btn-subtle" data-notify-accused="${r.id}">Notify Reported Party</button>` : ''}
                  ${r.connection_id ? `<button type="button" class="btn-subtle" data-resume-conn="${r.id}">Resume Connection</button>` : ''}
                </form>
              ` : ''}
            </div>
          `
          )
          .join('') + c.renderPaginationBar(pg, 'safety_reports');

        c.bindPagination(box, paintReports);
        box.querySelectorAll('.safety-admin-update').forEach((f) => {
          f.addEventListener('submit', async (ev) => {
            ev.preventDefault();
            const id = f.dataset.reportId;
            const fd = new FormData(f);
            const payload = Object.fromEntries(fd.entries());
            payload.note = payload.outcome_summary;
            await c.api(`/api/safety/reports/${id}`, {
              method: 'PATCH',
              body: JSON.stringify(payload),
            });
            c.toast('Safety case updated.');
            loadSafetyReports();
          });
        });
        box.querySelectorAll('[data-notify-accused]').forEach((b) => {
          b.addEventListener('click', async () => {
            await c.api(`/api/safety/reports/${b.dataset.notifyAccused}`, {
              method: 'PATCH',
              body: JSON.stringify({ notify_accused: true, status_stage: 'Investigating', note: 'Reported party notified to provide response.' }),
            });
            c.toast('Reported party notified safely.');
            loadSafetyReports();
          });
        });
        box.querySelectorAll('[data-resume-conn]').forEach((b) => {
          b.addEventListener('click', async () => {
            await c.api(`/api/safety/reports/${b.dataset.resumeConn}`, {
              method: 'PATCH',
              body: JSON.stringify({ resume_connection: true, note: 'Connection resumed after Admin review.' }),
            });
            c.toast('Linked connection resumed.');
            loadSafetyReports();
          });
        });
      };
      paintReports();
    } catch (err) {
      box.innerHTML = `<p style="color:var(--red)">${esc(err.message)}</p>`;
    }
  }

  // ---------------------------------------------------------------------------
  // 9. IMPACT ANALYTICS & ADMIN OVERSIGHT TRANSPARENCY VIEW
  // ---------------------------------------------------------------------------
  async function renderAnalyticsView(container) {
    container.innerHTML = `<div class="card"><p>Loading live aggregated impact analytics…</p></div>`;
    const c = core();
    const canExport = c.state.user?.role === 'platform_admin';

    try {
      const { summary } = await c.api('/api/analytics/summary');
      const k = summary.kpis || {};
      const p = summary.pipeline || { requested: 0, pledged: 0, received: 0, distributed: 0 };
      const maxPipe = Math.max(1, p.requested, p.pledged, p.received, p.distributed);
      const maxProv = Math.max(1, ...(summary.by_province || []).map((x) => x.requested));
      const maxCat = Math.max(1, ...(summary.by_category || []).map((x) => x.requested));

      container.innerHTML = `
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap">
            <div>
              <span class="kicker-teal">ADMIN OVERSIGHT &amp; PUBLIC TRANSPARENCY</span>
              <h2 style="margin:2px 0 4px">Community Impact Analytics</h2>
              <p style="margin:0;font-size:0.83rem;color:var(--ink-muted)">${esc(summary.privacy_notice)}</p>
            </div>
            ${canExport ? `
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button type="button" class="btn-secondary" data-analytics-export="csv">Export CSV</button>
                <button type="button" class="btn-secondary" data-analytics-export="excel">Export Excel (.xls)</button>
                <button type="button" class="btn-gold" data-analytics-export="pdf">Export PDF (Watermarked)</button>
              </div>
            ` : `<span class="mini-tag">Read-only summary (Exports managed by Admin)</span>`}
          </div>

          <div class="kpi-grid" style="margin-top:14px">
            <div class="kpi-card"><span>Registered Users</span><strong class="tabular">${k.total_registered_users}</strong></div>
            <div class="kpi-card"><span>Verified Locations</span><strong class="tabular">${k.verified_organisations}</strong></div>
            <div class="kpi-card"><span>Active Campaigns</span><strong class="tabular">${k.active_campaigns}</strong></div>
            <div class="kpi-card"><span>Outstanding Units</span><strong class="tabular">${k.outstanding_units}</strong></div>
            <div class="kpi-card"><span>Avg Completion</span><strong class="tabular">${k.avg_campaign_completion_pct}%</strong></div>
            <div class="kpi-card"><span>Monetary Pledged</span><strong class="tabular">R${Number(k.total_monetary_pledged_zar || 0).toLocaleString()}</strong></div>
          </div>
        </div>

        <div id="analytics-line-charts-mount" style="margin-top:14px;margin-bottom:14px"></div>

        <div class="analytics-grid">
          <div class="analytics-chart-card">
            <h3 style="margin:0 0 10px;font-size:0.98rem">Assistance Pipeline (Units)</h3>
            ${[
              ['Requested', p.requested, 'bar-fill-gold'],
              ['Pledged by Donors', p.pledged, 'bar-fill-primary'],
              ['Received in Depot', p.received, 'bar-fill-primary'],
              ['Successfully Distributed', p.distributed, 'bar-fill-primary'],
            ].map(([lbl, val, cls]) => `
              <div class="bar-row">
                <div class="bar-row-head"><span>${lbl}</span><strong class="tabular">${val}</strong></div>
                <div class="bar-track"><div class="${cls}" style="width:${Math.round((val / maxPipe) * 100)}%"></div></div>
              </div>
            `).join('')}
          </div>

          <div class="analytics-chart-card">
            <h3 style="margin:0 0 10px;font-size:0.98rem">Assistance by Province</h3>
            <div id="analytics-province-rows"></div>
          </div>

          <div class="analytics-chart-card">
            <h3 style="margin:0 0 10px;font-size:0.98rem">Most Requested Categories</h3>
            ${(summary.by_category || []).length ? (summary.by_category || []).map((row) => `
              <div class="bar-row">
                <div class="bar-row-head"><span style="text-transform:capitalize">${esc(row.category.replace(/_/g, ' '))}</span><strong class="tabular">${row.requested} units</strong></div>
                <div class="bar-track"><div class="bar-fill-gold" style="width:${Math.round((row.requested / maxCat) * 100)}%"></div></div>
              </div>
            `).join('') : '<p class="meta-line" style="margin:0">No data yet.</p>'}
          </div>

          <div class="analytics-chart-card" style="grid-column:1/-1">
            <div class="d3-chart-head">
              <div>
                <h3 style="margin:0 0 2px;font-size:0.98rem">Monthly Food Parcel Distribution by District</h3>
                <p style="margin:0;font-size:0.78rem">Beneficiary-confirmed receipts over the latest 12 months. Pending deliveries and disputes are excluded.</p>
              </div>
              <label class="d3-district-filter">District
                <select id="analytics-food-district" class="input" aria-label="Filter food parcel trend by district"><option value="">Top districts</option></select>
              </label>
            </div>
            <div id="analytics-food-district-chart" class="d3-chart-wrap" style="min-height:260px"></div>
          </div>

          <div class="analytics-chart-card">
            <div class="d3-chart-head">
              <div>
                <h3 style="margin:0 0 2px;font-size:0.98rem">Monthly Trend (Pledged vs Distributed)</h3>
                <p style="margin:0;font-size:0.78rem">Interactive D3 line graph tracking monthly pledges vs confirmed distributions</p>
              </div>
              <div class="d3-legend">
                <span class="d3-legend-item"><span class="d3-legend-swatch" style="background:#14968c"></span>Pledged</span>
                <span class="d3-legend-item"><span class="d3-legend-swatch" style="background:#d8a22a"></span>Distributed</span>
              </div>
            </div>
            <div id="analytics-monthly-line-chart" class="d3-chart-wrap" style="min-height:210px"></div>
          </div>
        </div>
      `;

      container.querySelectorAll('[data-analytics-export]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const fmt = btn.dataset.analyticsExport;
          const ext = fmt === 'excel' ? 'xlsx' : fmt;
          c.downloadExportFile(`/api/analytics/export?format=${encodeURIComponent(fmt)}`, {
            filename: `sisonke-impact-analytics.${ext}`,
          });
        });
      });

      const paintProvinceRows = () => {
        const box = document.getElementById('analytics-province-rows');
        if (!box) return;
        const provRows = summary.by_province || [];
        if (!provRows.length) {
          box.innerHTML = '<p class="meta-line" style="margin:0">No data yet.</p>';
          return;
        }
        const pg = c.paginateList(provRows, 'analytics_provinces', 15);
        box.innerHTML = pg.slice.map((row) => `
          <div class="bar-row">
            <div class="bar-row-head"><span>${esc(row.province)} (${row.beneficiaries} people)</span><strong class="tabular">${row.pledged}/${row.requested}</strong></div>
            <div class="bar-track"><div class="bar-fill-primary" style="width:${Math.round((row.requested / maxProv) * 100)}%"></div></div>
          </div>
        `).join('') + c.renderPaginationBar(pg, 'analytics_provinces');
        c.bindPagination(box, paintProvinceRows);
      };
      paintProvinceRows();

      renderNeedsAndStrugglingLineCharts(document.getElementById('analytics-line-charts-mount'), {
        needsTimeline: summary.category_trends || [],
        strugglingCommunities: summary.struggling_communities || [],
        categoryTrends: summary.category_trends || [],
        scopeLabel: 'Platform-Wide Urgency & Community Distress Trends',
      });
      const foodDistrictData = summary.monthly_food_by_district || { months: [], districts: {} };
      const districtSelect = container.querySelector('#analytics-food-district');
      Object.keys(foodDistrictData.districts || {}).forEach((district) => {
        const option = document.createElement('option');
        option.value = district;
        option.textContent = district;
        districtSelect?.appendChild(option);
      });
      const paintFoodDistrictChart = () => drawD3MonthlyFoodDistrictChart(
        container.querySelector('#analytics-food-district-chart'), foodDistrictData, districtSelect?.value || ''
      );
      districtSelect?.addEventListener('change', paintFoodDistrictChart);
      paintFoodDistrictChart();
      drawD3MonthlyTrendLineChart(document.getElementById('analytics-monthly-line-chart'), summary.monthly_trend || []);
      window.SisonkeAnimations?.countUp?.(container);
    } catch (err) {
      container.innerHTML = `<div class="card"><p style="color:var(--red)">${esc(err.message)}</p></div>`;
    }
  }

  // ---------------------------------------------------------------------------
  // 10. FRAUD DETECTION & CYBERSECURITY THREAT INTEL VIEW (Admin-Only)
  // ---------------------------------------------------------------------------
  async function renderSecurityView(container) {
    container.innerHTML = `<div class="card"><p>Loading Fraud Detection &amp; Threat Intelligence engine…</p></div>`;
    const c = core();
    try {
      const data = await c.api('/api/security/overview');
      const k = data.kpis;
      container.innerHTML = `
        <div class="card">
          <span class="kicker-teal">ADMIN CYBERSECURITY COMMAND</span>
          <h2 style="margin:2px 0 6px">Fraud Detection &amp; Threat Intelligence</h2>
          <p style="margin:0 0 10px;font-size:0.83rem;color:var(--ink-muted)">
            All external lookups execute strictly on the backend. Unavailable or unconfigured providers report <code>unable_to_scan</code> and are never represented as clean checks.
          </p>
          <div class="tag-row" style="margin-bottom:12px">
            ${(data.providers || []).map((p) => `<span class="mini-tag ${p.configured ? 'verified' : ''}">${p.configured ? '● Active' : '○ Key Needed'}: ${esc(p.name)}${!p.configured && p.env_var ? ` (${esc(p.env_var)})` : ''}</span>`).join('')}
          </div>
          <div class="kpi-grid">
            <div class="kpi-card"><span>Total Alerts</span><strong class="tabular">${k.total_alerts}</strong></div>
            <div class="kpi-card"><span>Open High-Risk</span><strong class="tabular">${k.high_risk_open}</strong></div>
            <div class="kpi-card"><span>Suspicious Accounts</span><strong class="tabular">${k.suspicious_accounts}</strong></div>
            <div class="kpi-card"><span>Fraud Reports</span><strong class="tabular">${k.fraud_campaign_reports}</strong></div>
            <div class="kpi-card"><span>Failed Logins (24h)</span><strong class="tabular">${k.failed_logins_24h}</strong></div>
            <div class="kpi-card"><span>Threat Scans Run</span><strong class="tabular">${k.total_scans}</strong></div>
          </div>
        </div>

        <div class="analytics-grid">
          <div class="sec-card" style="border:1px solid var(--border);border-radius:14px;padding:15px">
            <h3 style="margin:0 0 8px;font-size:0.98rem">Unified Indicator Scanner</h3>
            <form id="ti-scan-form" class="stack-sm">
              <label>Indicator Type
                <select name="type" id="ti-type">
                  <option value="url">URL (VirusTotal + OTX)</option>
                  <option value="ip">Public IP (AbuseIPDB + VirusTotal + OTX)</option>
                  <option value="hash">File Hash MD5/SHA-1/SHA-256 (CIRCL + VT + OTX)</option>
                </select>
              </label>
              <label>Indicator Value
                <input type="text" name="value" placeholder="https://example.org or 8.8.8.8 or SHA-256 hash" required>
              </label>
              <button type="submit" class="btn-gold">Run Live Threat Scan</button>
            </form>
            <div id="ti-scan-output" style="margin-top:10px"></div>
          </div>

          <div class="sec-card" style="border:1px solid var(--border);border-radius:14px;padding:15px">
            <h3 style="margin:0 0 8px;font-size:0.98rem">Local File Hash &amp; CIRCL Hashlookup</h3>
            <p style="margin:0 0 8px;font-size:0.78rem;color:var(--ink-muted)">
              Hashes are calculated on our server — file bytes are NEVER uploaded to third-party services.
            </p>
            <form id="ti-hash-form" class="stack-sm">
              <label>Choose File to Hash (max 1 MB)
                <input type="file" id="ti-file-input" required>
              </label>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button type="submit" class="btn-secondary">Compute Hashes &amp; Query CIRCL</button>
                <button type="button" id="ti-circl-info-btn" class="btn-secondary">CIRCL DB Info</button>
              </div>
            </form>
            <div id="ti-hash-output" style="margin-top:10px"></div>
          </div>
        </div>

        <div class="card" style="margin-top:14px">
          <h3 style="margin:0 0 8px">Security Alerts &amp; Investigation Queue</h3>
          <p style="margin:0 0 10px;font-size:0.78rem;color:var(--ink-muted)">Human-in-the-loop rule: AI and threat rules assist triage; accounts are never suspended solely on unverified suspicion.</p>
          <div id="sec-alerts-list"></div>
        </div>

        <div class="card" style="margin-top:14px">
          <h3 style="margin:0 0 8px">Recent Threat Intelligence Scan History</h3>
          <div id="sec-scans-list"></div>
        </div>
      `;

      const paintAlerts = () => {
        const box = document.getElementById('sec-alerts-list');
        if (!box) return;
        const pg = c.paginateList(data.alerts || [], 'security_alerts', 15);
        box.innerHTML = pg.slice.map((a) => `
          <div style="border:1px solid var(--border);border-radius:10px;padding:11px;margin-bottom:8px">
            <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">
              <strong>#${a.id} · ${esc(a.title)}</strong>
              <div>
                <span class="mini-tag urg-${esc(a.risk_level)}">${esc(a.risk_level.toUpperCase())} (${a.risk_score})</span>
                <span class="mini-tag">${esc(a.status)}</span>
              </div>
            </div>
            <p style="margin:4px 0;font-size:0.83rem;color:var(--ink-muted)">${esc(a.description)}</p>
            <form class="sec-alert-form" data-alert-id="${a.id}" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">
              <select name="status" style="padding:5px 8px;border-radius:7px;font-size:0.79rem">
                ${['open', 'investigating', 'escalated', 'resolved', 'dismissed'].map((st) => `<option value="${st}" ${a.status === st ? 'selected' : ''}>${st}</option>`).join('')}
              </select>
              <input type="text" name="note" placeholder="Add investigation decision/note..." style="flex:1;min-width:160px;padding:5px 8px;border-radius:7px;font-size:0.79rem">
              <button type="submit" class="btn-secondary" style="font-size:0.79rem;padding:5px 10px">Save</button>
            </form>
          </div>
        `).join('') + c.renderPaginationBar(pg, 'security_alerts');
        c.bindPagination(box, paintAlerts);
        box.querySelectorAll('.sec-alert-form').forEach((f) => {
          f.addEventListener('submit', async (ev) => {
            ev.preventDefault();
            const fd = new FormData(f);
            await c.api(`/api/security/alerts/${f.dataset.alertId}`, {
              method: 'PATCH',
              body: JSON.stringify(Object.fromEntries(fd.entries())),
            });
            c.toast('Security alert updated.');
            renderSecurityView(container);
          });
        });
      };

      const paintScans = () => {
        const box = document.getElementById('sec-scans-list');
        if (!box) return;
        const scans = data.scans || [];
        if (!scans.length) {
          box.innerHTML = '<p style="margin:0;color:var(--ink-muted);font-size:0.84rem">No scans run yet.</p>';
          return;
        }
        const pg = c.paginateList(scans, 'security_scans', 15);
        box.innerHTML = pg.slice.map((s) => `
          <div style="border-bottom:1px solid var(--border);padding:8px 0;font-size:0.81rem">
            <span class="verdict-pill verdict-${esc(s.overall)}">${esc(s.overall)}</span>
            <strong>${esc(s.type.toUpperCase())}</strong>: <code style="word-break:break-all">${esc(s.indicator)}</code>
            <span style="color:var(--ink-muted)"> · ${esc(String(s.checked_at).slice(0, 19).replace('T', ' '))}</span>
          </div>
        `).join('') + c.renderPaginationBar(pg, 'security_scans');
        c.bindPagination(box, paintScans);
      };

      paintAlerts();
      paintScans();

      document.getElementById('ti-scan-form')?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const out = document.getElementById('ti-scan-output');
        out.innerHTML = `<p style="font-size:0.82rem;color:var(--ink-muted)">Querying external threat intelligence feeds…</p>`;
        const fd = new FormData(ev.currentTarget);
        try {
          const res = await c.api('/api/security/scan', { method: 'POST', body: JSON.stringify(Object.fromEntries(fd.entries())) });
          const sc = res.scan;
          out.innerHTML = `
            <div style="border:1px solid var(--border);border-radius:10px;padding:10px;font-size:0.81rem">
              <div style="margin-bottom:6px">Overall Verdict: <span class="verdict-pill verdict-${esc(sc.overall)}">${esc(sc.overall)}</span> (Risk: <strong>${esc(sc.risk_level)}</strong>)</div>
              ${sc.summary ? `<p class="meta-line">${esc(sc.summary)}</p>` : ''}
              ${sc.results.map((r) => `<div style="margin:4px 0"><strong>${esc(r.source)}</strong>: <span class="verdict-pill verdict-${esc(r.status)}">${esc(r.status)}</span> — ${esc(r.detail)}</div>`).join('')}
            </div>
          `;
        } catch (err) {
          out.innerHTML = `<p style="color:var(--red);font-size:0.82rem">${esc(err.message)}</p>`;
        }
      });

      document.getElementById('ti-hash-form')?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const file = document.getElementById('ti-file-input')?.files?.[0];
        const out = document.getElementById('ti-hash-output');
        if (!file) return;
        out.innerHTML = `<p style="font-size:0.82rem;color:var(--ink-muted)">Computing cryptographic hashes on server…</p>`;
        const reader = new FileReader();
        reader.onload = async () => {
          const b64 = String(reader.result || '').split(',')[1] || '';
          try {
            const res = await c.api('/api/security/hash-file', {
              method: 'POST',
              body: JSON.stringify({ filename: file.name, encoding: 'base64', content: b64 }),
            });
            const r = res.record;
            out.innerHTML = `
              <div style="border:1px solid var(--border);border-radius:10px;padding:10px;font-size:0.78rem;word-break:break-all">
                <div><strong>${esc(r.label)}</strong> (${r.bytes} bytes)</div>
                <div class="tabular">MD5: ${esc(r.md5)}</div>
                <div class="tabular">SHA-1: ${esc(r.sha1)}</div>
                <div class="tabular">SHA-256: ${esc(r.sha256)}</div>
                <div style="margin-top:6px">CIRCL Hashlookup: <span class="verdict-pill verdict-${esc(r.circl_result.status)}">${esc(r.circl_result.status)}</span> — ${esc(r.circl_result.detail)}</div>
              </div>
            `;
          } catch (err) {
            out.innerHTML = `<p style="color:var(--red);font-size:0.82rem">${esc(err.message)}</p>`;
          }
        };
        reader.readAsDataURL(file);
      });

      document.getElementById('ti-circl-info-btn')?.addEventListener('click', async () => {
        const out = document.getElementById('ti-hash-output');
        out.innerHTML = `<p style="font-size:0.82rem">Checking CIRCL Hashlookup /info…</p>`;
        try {
          const r = await c.api('/api/security/circl/info');
          out.innerHTML = r.ok
            ? `<pre style="font-size:0.74rem;overflow:auto;max-height:140px;padding:8px;border-radius:8px;border:1px solid var(--border)">${esc(JSON.stringify(r.info, null, 2))}</pre>`
            : `<p style="color:var(--ink-muted);font-size:0.81rem">CIRCL unavailable: ${esc(r.detail)}</p>`;
        } catch (err) {
          out.innerHTML = `<p style="color:var(--red)">${esc(err.message)}</p>`;
        }
      });
    } catch (err) {
      container.innerHTML = `<div class="card"><p style="color:var(--red)">${esc(err.message)}</p></div>`;
    }
  }

  // ---------------------------------------------------------------------------
  // 11. REAL-TIME NOTIFICATIONS (SSE + BELL POPOVER)
  // ---------------------------------------------------------------------------
  let sseSource = null;

  async function refreshNotifications() {
    const c = core();
    if (!c?.state?.user) return;
    try {
      const data = await c.api('/api/notifications');
      const badge = document.getElementById('notif-badge');
      const list = document.getElementById('notif-list');
      if (badge) {
        badge.textContent = String(data.unread || 0);
        badge.hidden = !(data.unread > 0);
      }
      if (list) {
        const items = data.notifications || [];
        list.innerHTML = items.length
          ? items
              .map(
                (n) => `
              <div class="notif-item ${n.is_read ? '' : 'is-unread'}" data-notif-id="${n.id}" data-notif-post="${n.related_post_id || ''}" data-notif-view="${esc(n.link_view || 'notifications')}">
                <strong>${esc(n.title || n.type || 'Update')}${n.match_score ? ` · ${n.match_score}%` : ''}</strong>
                <div>${esc(n.message || '')}</div>
                <small class="tabular">${esc(n.created_at || '')}</small>
              </div>`
              )
              .join('')
          : `<p style="margin:6px;font-size:0.82rem;color:var(--ink-muted)">No notifications yet.</p>`;

        list.querySelectorAll('[data-notif-view]').forEach((item) => {
          item.addEventListener('click', async () => {
            document.getElementById('notif-popover').hidden = true;
            const nid = item.dataset.notifId;
            if (nid) {
              await c.api(`/api/notifications/${nid}/read`, { method: 'POST', body: '{}' }).catch(() => {});
              refreshNotifications();
            }
            const postId = Number(item.dataset.notifPost || 0);
            const v = item.dataset.notifView;
            if (postId && window.SisonkeOpportunityHub?.openOpportunityPostModal) {
              if ((c.state.allowedViews || []).includes('opportunities')) c.switchView('opportunities');
              window.SisonkeOpportunityHub.openOpportunityPostModal(postId);
              return;
            }
            if ((c.state.allowedViews || []).includes(v)) c.switchView(v);
          });
        });
      }
    } catch { /* ignore */ }
  }

  function connectNotificationStream() {
    if (sseSource) {
      sseSource.close();
      sseSource = null;
    }
    if (!core()?.state?.user || typeof window.EventSource === 'undefined') return;
    sseSource = new window.EventSource('/api/notifications/stream');
    sseSource.onmessage = (ev) => {
      try {
        const payload = JSON.parse(ev.data);
        if (payload.event === 'notification') {
          refreshNotifications();
          core()?.toast?.(`🔔 ${payload.notification.title}`);
          if (typeof window.Notification !== 'undefined' && window.Notification.permission === 'granted') {
            try {
              const notifIcon = document.querySelector('link[rel="icon"]')?.href || (window.SisonkeAsset ? window.SisonkeAsset('assets/images/logo.png') : '/public/assets/images/logo.png');
              const browserNotif = new window.Notification(payload.notification.title || 'Sisonke Opportunity Match', {
                body: payload.notification.message || '',
                icon: notifIcon,
              });
              browserNotif.onclick = () => {
                window.focus();
                if (payload.notification.related_post_id && window.SisonkeOpportunityHub?.openOpportunityPostModal) {
                  core()?.switchView?.('opportunities');
                  window.SisonkeOpportunityHub.openOpportunityPostModal(Number(payload.notification.related_post_id));
                } else {
                  core()?.switchView?.('notifications');
                }
              };
            } catch { /* ignore browser notification errors */ }
          }
        }
      } catch { /* ignore */ }
    };
  }

  function initNotificationBell() {
    const bell = document.getElementById('notif-bell-btn');
    const pop = document.getElementById('notif-popover');
    const markAll = document.getElementById('notif-mark-all');
    const openCentre = document.getElementById('notif-open-centre');
    const wsTour = document.getElementById('ws-tour-btn');

    bell?.addEventListener('click', () => {
      const opening = pop.hidden;
      pop.hidden = !opening;
      bell.setAttribute('aria-expanded', opening ? 'true' : 'false');
      if (opening) refreshNotifications();
    });

    openCentre?.addEventListener('click', () => {
      if (pop) pop.hidden = true;
      core()?.switchView?.('notifications');
    });

    markAll?.addEventListener('click', async () => {
      await core()?.api?.('/api/notifications/read-all', { method: 'POST', body: '{}' });
      refreshNotifications();
    });

    wsTour?.addEventListener('click', openGuidedTour);

    document.addEventListener('click', (e) => {
      if (pop && !pop.hidden && !e.target.closest('.notif-wrap')) {
        pop.hidden = true;
        bell?.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // ---------------------------------------------------------------------------
  // 12. VERIFIED ORGANISATIONS & DROP-OFF HUBS VIEW
  // ---------------------------------------------------------------------------
  async function renderOrganisationsView(container) {
    const c = core();
    const isAdmin = c?.state?.user?.role === 'platform_admin';
    container.innerHTML = `<div class="card"><p>Loading verified organisations and drop-off hubs…</p></div>`;

    try {
      const qs = userLocation ? `?lat=${encodeURIComponent(userLocation.lat)}&lng=${encodeURIComponent(userLocation.lng)}` : '';
      const data = await c.api(`/api/locations${qs}`);
      cachedOrgLocations = data.locations || [];

      container.innerHTML = `
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap">
            <div>
              <span class="kicker-teal">VERIFIED PARTNER DIRECTORY</span>
              <h2 style="margin:2px 0 4px">Organisations, Collection Points &amp; Depots</h2>
              <p style="margin:0;font-size:0.84rem;color:var(--ink-muted)">
                Authorised public drop-off hubs and verified NGOs. No private beneficiary residences are listed.
              </p>
            </div>
            <select id="org-type-filter" style="padding:7px 10px;border-radius:9px;font-size:0.82rem">
              <option value="all">All Types (${cachedOrgLocations.length})</option>
              <option value="verified_organisation">Verified NGOs</option>
              <option value="collection_point">Collection Points</option>
              <option value="distribution_centre">Distribution Depots</option>
              <option value="community_project">Community Projects</option>
            </select>
          </div>
          <div id="org-cards-list" style="margin-top:12px"></div>
        </div>

        ${isAdmin ? `
          <div class="card" style="margin-top:14px">
            <span class="kicker-teal">ADMIN LOCATION MANAGEMENT</span>
            <h3 style="margin:2px 0 8px">Register New Verified Organisation / Drop-off Hub</h3>
            <form id="admin-add-loc-form" class="stack-sm">
              <div class="form-grid">
                <label>Organisation / Hub Name <input type="text" name="name" required maxlength="160" placeholder="e.g. Soweto Youth Relief Depot"></label>
                <label>Location Type
                  <select name="location_type">
                    <option value="verified_organisation">Verified Organisation</option>
                    <option value="collection_point">Collection Point</option>
                    <option value="distribution_centre">Distribution Centre</option>
                    <option value="community_project">Community Project</option>
                  </select>
                </label>
              </div>
              <div class="form-grid">
                <label>Province / Region <input type="text" name="province" required placeholder="e.g. Gauteng"></label>
                <label>Municipality / District <input type="text" name="municipality" required placeholder="e.g. City of Johannesburg"></label>
              </div>
              <div class="form-grid">
                <label>Approximate Latitude <input type="number" name="lat" step="0.0001" required placeholder="-26.2678"></label>
                <label>Approximate Longitude <input type="number" name="lng" step="0.0001" required placeholder="27.8585"></label>
              </div>
              <div class="form-grid">
                <label>Operating Hours <input type="text" name="operating_hours" value="Mon–Fri 08:00–16:00"></label>
                <label>Public Contact Desk <input type="text" name="contact_summary" placeholder="NPO Reg / Reception Phone"></label>
              </div>
              <div><button type="submit" class="btn-gold">Verify &amp; Pin on Map</button></div>
            </form>
          </div>
        ` : ''}
      `;

      const paintList = (filterType) => {
        const box = document.getElementById('org-cards-list');
        const rows = cachedOrgLocations.filter((l) => filterType === 'all' || l.location_type === filterType);
        const pg = c.paginateList(rows, 'org_locations', 15);
        box.innerHTML = rows.length
          ? pg.slice
              .map(
                (l) => `
              <div class="discover-card">
                <div class="discover-card-top">
                  <div>
                    <h3 style="margin:0 0 2px;font-size:1rem">${esc(l.name)}</h3>
                    <div style="font-size:0.8rem;color:var(--ink-muted)">
                      ${esc(l.municipality)}, ${esc(l.province)}, ${esc(l.country)}
                      ${l.distance_km !== null && l.distance_km !== undefined ? ` · <strong class="tabular">${l.distance_km} km</strong> away` : ''}
                    </div>
                  </div>
                  <span class="mini-tag verified">✓ ${esc(l.location_type.replace(/_/g, ' '))}</span>
                </div>
                <div class="tag-row">
                  ${(l.needs_categories || []).map((cat) => `<span class="mini-tag">${esc(cat.replace(/_/g, ' '))}</span>`).join('')}
                </div>
                <div style="font-size:0.82rem;color:var(--ink-muted);margin-top:8px">
                  Hours: <strong>${esc(l.operating_hours)}</strong> · Desk: ${esc(l.contact_summary)}
                </div>
                <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">
                  <button type="button" class="btn-secondary" data-org-focus="${l.lat},${l.lng}" data-org-name="${esc(l.name)}">Focus on Map</button>
                  <button type="button" class="btn-secondary" data-org-discover="${esc(l.province)}">View Needs in ${esc(l.province)}</button>
                </div>
              </div>`
              )
              .join('') + c.renderPaginationBar(pg, 'org_locations')
          : `<p style="color:var(--ink-muted)">No verified locations match this filter.</p>`;

        c.bindPagination(box, () => paintList(filterType));
        box.querySelectorAll('[data-org-focus]').forEach((b) => {
          b.addEventListener('click', () => {
            const [lat, lng] = b.dataset.orgFocus.split(',');
            focusMapPoint(Number(lat), Number(lng), b.dataset.orgName);
          });
        });
        box.querySelectorAll('[data-org-discover]').forEach((b) => {
          b.addEventListener('click', () => {
            const province = b.dataset.orgDiscover || '';
            const allowed = c.state?.allowedViews || [];
            // Donors have the full Discover page; every other role is not allowed on it,
            // so they get the Communities & Needs page filtered to the same province.
            if (allowed.includes('discover')) {
              c.switchView('discover');
              setTimeout(() => {
                const sel = document.getElementById('disc-province');
                if (sel) {
                  if (province && !Array.from(sel.options).some((o) => o.value === province)) {
                    sel.add(new Option(province, province));
                  }
                  sel.value = province;
                }
                runDiscoverSearch();
              }, 90);
              return;
            }
            if (c.state?.filters) {
              c.state.filters.search = province;
              c.state.filters.country = '';
              c.state.filters.status = '';
              c.state.filters.quick = 'all';
            }
            if (c.state?.pages) c.state.pages.communities = 1;
            const searchBox = document.getElementById('filter-search');
            if (searchBox) searchBox.value = province;
            const countryBox = document.getElementById('filter-country');
            if (countryBox) countryBox.value = '';
            const statusBox = document.getElementById('filter-status');
            if (statusBox) statusBox.value = '';
            document.querySelectorAll('.seg-tab').forEach((t) => t.classList.toggle('is-active', t.dataset.quickFilter === 'all'));
            c.renderGoogleMapMarkers?.();
            c.switchView('communities');
            c.toast?.(`Showing communities and needs in ${province}.`);
          });
        });
      };

      paintList('all');
      document.getElementById('org-type-filter')?.addEventListener('change', (ev) => {
        if (c.state?.pages) c.state.pages.org_locations = 1;
        paintList(ev.target.value);
      });

      document.getElementById('admin-add-loc-form')?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const fd = new FormData(ev.currentTarget);
        const payload = Object.fromEntries(fd.entries());
        try {
          await c.api('/api/locations', { method: 'POST', body: JSON.stringify(payload) });
          cachedOrgLocations = [];
          c.toast('Verified organisation pinned to the live map!');
          syncLeafletMap();
          renderOrganisationsView(container);
        } catch (err) {
          c.toast(err.message);
        }
      });
    } catch (err) {
      container.innerHTML = `<div class="card"><p style="color:var(--red)">${esc(err.message)}</p></div>`;
    }
  }

  // ---------------------------------------------------------------------------
  // 13. ACCOUNT SETTINGS & PREFERENCES VIEW
  // ---------------------------------------------------------------------------
  function renderSettingsView(container) {
    const c = core();
    const u = c.state.user;
    const currentTheme = getTheme();
    let prefs = { emailAlerts: true, matchAlerts: true, safetyAlerts: true };
    try {
      const saved = JSON.parse(localStorage.getItem('sisonke_prefs') || 'null');
      if (saved) prefs = { ...prefs, ...saved };
    } catch { /* ignore */ }

    container.innerHTML = `
      <div class="card">
        <span class="kicker-teal">APPEARANCE &amp; ACCESSIBILITY</span>
        <h2 style="margin:2px 0 8px">Account Settings &amp; Preferences</h2>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin:10px 0 14px">
          <button type="button" class="${currentTheme === 'light' ? 'btn-gold' : 'btn-secondary'}" data-set-theme="light">☀ Light Mode</button>
          <button type="button" class="${currentTheme === 'dark' ? 'btn-gold' : 'btn-secondary'}" data-set-theme="dark">☾ Dark Mode</button>
          <button type="button" class="btn-secondary" data-set-theme="system">◐ Match Device</button>
        </div>
        <p style="margin:0;font-size:0.82rem;color:var(--ink-muted)">Your theme preference is saved automatically and restored whenever you return.</p>
      </div>

      <div class="card" style="margin-top:14px">
        <h3 style="margin:0 0 8px">Notification Preferences</h3>
        <div class="stack-sm">
          <label style="display:flex;align-items:center;gap:8px;margin:0"><input type="checkbox" id="pref-match" ${prefs.matchAlerts ? 'checked' : ''}> Alert me when matching community needs are posted</label>
          <label style="display:flex;align-items:center;gap:8px;margin:0"><input type="checkbox" id="pref-safety" ${prefs.safetyAlerts ? 'checked' : ''}> Live updates on my safety reports &amp; followed campaigns</label>
          <label style="display:flex;align-items:center;gap:8px;margin:0"><input type="checkbox" id="pref-email" ${prefs.emailAlerts ? 'checked' : ''}> Security &amp; password change alerts</label>
          <div><button type="button" id="save-prefs-btn" class="btn-secondary">Save Preferences</button></div>
        </div>
      </div>

      <div class="card" style="margin-top:14px">
        <h3 style="margin:0 0 8px">Privacy, POPIA &amp; Quick Links</h3>
        <p style="margin:0 0 10px;font-size:0.84rem;color:var(--ink-muted)">
          Signed in as <strong>${esc(u.display_name || u.name)}</strong> (${esc(u.role_label)}) · Verification: <strong>${esc(u.verification_status)}</strong>.
          Your personal workspace is strictly isolated — other members cannot inspect your private pages, phone number, or exact address.
        </p>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn-secondary" id="set-go-bio">Edit Biography &amp; Password</button>
          <button type="button" class="btn-secondary" id="set-go-tour">Replay Guided Tour</button>
          <button type="button" class="btn-secondary" id="set-go-safety">Open Safety Reporting</button>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-set-theme]').forEach((b) => {
      b.addEventListener('click', () => {
        const mode = b.dataset.setTheme;
        if (mode === 'system') {
          try { localStorage.removeItem('sisonke_theme'); } catch { /* ignore */ }
          const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
          applyTheme(prefersDark ? 'dark' : 'light', false);
          c.toast('Theme matched to device preference.');
        } else {
          applyTheme(mode, true);
          c.toast(mode === 'dark' ? 'Dark mode enabled.' : 'Light mode enabled.');
        }
        renderSettingsView(container);
      });
    });

    document.getElementById('save-prefs-btn')?.addEventListener('click', () => {
      const next = {
        matchAlerts: document.getElementById('pref-match').checked,
        safetyAlerts: document.getElementById('pref-safety').checked,
        emailAlerts: document.getElementById('pref-email').checked,
      };
      try { localStorage.setItem('sisonke_prefs', JSON.stringify(next)); } catch { /* ignore */ }
      c.toast('Notification preferences saved.');
    });

    document.getElementById('set-go-bio')?.addEventListener('click', () => c.switchView('profile'));
    document.getElementById('set-go-tour')?.addEventListener('click', openGuidedTour);
    document.getElementById('set-go-safety')?.addEventListener('click', () => c.switchView('safety'));
  }

  // ---------------------------------------------------------------------------
  // 13. ADMIN VIEW — D3.JS DONATION DISTRIBUTION DASHBOARD
  // ---------------------------------------------------------------------------
  function getOrCreateD3Tooltip() {
    let tip = document.getElementById('sisonke-d3-tooltip');
    if (!tip) {
      tip = document.createElement('div');
      tip.id = 'sisonke-d3-tooltip';
      tip.className = 'd3-tooltip';
      document.body.appendChild(tip);
    }
    return tip;
  }

  function showD3Tooltip(tip, evt, text) {
    tip.textContent = text;
    tip.style.opacity = '1';
    const x = Math.min(window.innerWidth - 270, evt.clientX + 14);
    const y = Math.max(12, evt.clientY - 12);
    tip.style.left = `${Math.max(10, x)}px`;
    tip.style.top = `${y}px`;
  }

  function hideD3Tooltip(tip) {
    tip.style.opacity = '0';
  }

  function renderNeedsAndStrugglingLineCharts(mountEl, { needsTimeline = [], strugglingCommunities = [], categoryTrends = [], scopeLabel = '' } = {}) {
    if (!mountEl) return;
    const timeline = (needsTimeline && needsTimeline.length ? needsTimeline : categoryTrends) || [];
    const struggling = (strugglingCommunities || []).slice(0, 10);

    mountEl.innerHTML = `
      <div class="d3-dist-grid">
        <div class="d3-chart-card">
          <div class="d3-chart-head">
            <div>
              <h3>Most Urgent Needs &amp; Fulfilment Trajectory</h3>
              <p>${esc(scopeLabel || 'Monthly community demand across core categories vs fulfilled deliveries')}</p>
            </div>
            <div class="d3-legend">
              <span class="d3-legend-item"><span class="d3-legend-swatch" style="background:#dc3e42"></span>Food</span>
              <span class="d3-legend-item"><span class="d3-legend-swatch" style="background:#e76f1f"></span>Clothing</span>
              <span class="d3-legend-item"><span class="d3-legend-swatch" style="background:#d8a22a"></span>School</span>
              <span class="d3-legend-item"><span class="d3-legend-swatch" style="background:#2563eb"></span>Hygiene</span>
              <span class="d3-legend-item"><span class="d3-legend-swatch" style="background:#269049"></span>Fulfilled</span>
            </div>
          </div>
          <div id="d3-needs-line-mount" class="d3-chart-wrap" style="min-height:230px"></div>
        </div>

        <div class="d3-chart-card">
          <div class="d3-chart-head">
            <div>
              <h3>Struggling Communities — Unmet Shortfall vs. Coverage %</h3>
              <p>Ranked hardest-hit wards comparing unmet unit gap (red) against support coverage % (teal dashed)</p>
            </div>
            <div class="d3-legend">
              <span class="d3-legend-item"><span class="d3-legend-swatch" style="background:#dc3e42"></span>Shortfall Units</span>
              <span class="d3-legend-item"><span class="d3-legend-swatch" style="background:#14968c"></span>Coverage %</span>
            </div>
          </div>
          <div id="d3-struggling-line-mount" class="d3-chart-wrap" style="min-height:230px"></div>
        </div>
      </div>
    `;

    drawD3UrgentNeedsLineChart(mountEl.querySelector('#d3-needs-line-mount'), timeline);
    drawD3StrugglingCommunitiesLineChart(mountEl.querySelector('#d3-struggling-line-mount'), struggling);
  }

  function drawD3UrgentNeedsLineChart(targetEl, rows) {
    if (!targetEl) return;
    targetEl.textContent = '';
    if (!window.d3) {
      targetEl.textContent = 'Chart engine loading...';
      return;
    }
    if (!rows.length) {
      targetEl.textContent = 'No data yet — no urgent needs timeline recorded.';
      return;
    }
    const normRows = rows.map((r) => ({
      ...r,
      label: String(r.period || r.month || ''),
      food_parcels: Number(r.food_parcels ?? r.food ?? 0),
      clothing_blankets: Number(r.clothing_blankets ?? r.clothing ?? 0),
      school_supplies: Number(r.school_supplies ?? r.school ?? 0),
      hygiene: Number(r.hygiene ?? 0),
      fulfilled: Number(r.fulfilled ?? r.distributed ?? 0),
    }));
    const d3 = window.d3;
    const tip = getOrCreateD3Tooltip();
    const width = 620;
    const height = 250;
    const margin = { top: 18, right: 20, bottom: 38, left: 48 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = d3.select(targetEl).append('svg').attr('viewBox', `0 0 ${width} ${height}`).attr('role', 'img');
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const seriesDefs = [
      { key: 'food_parcels', label: 'Food Parcels', color: '#dc3e42', dashed: false },
      { key: 'clothing_blankets', label: 'Clothing & Blankets', color: '#e76f1f', dashed: false },
      { key: 'school_supplies', label: 'School Supplies', color: '#d8a22a', dashed: false },
      { key: 'hygiene', label: 'Hygiene Packs', color: '#2563eb', dashed: false },
      { key: 'fulfilled', label: 'Fulfilled Units', color: '#269049', dashed: true },
    ];

    const labels = normRows.map((r) => r.label);
    const x = d3.scalePoint().domain(labels).range([0, innerW]).padding(0.25);
    const maxY = d3.max(normRows, (r) => Math.max(
      r.food_parcels,
      r.clothing_blankets,
      r.school_supplies,
      r.hygiene,
      r.fulfilled
    )) || 100;
    const y = d3.scaleLinear().domain([0, maxY * 1.15]).nice().range([innerH, 0]);

    g.append('g').attr('class', 'd3-grid').call(d3.axisLeft(y).ticks(5).tickSize(-innerW).tickFormat(''));
    g.append('g').attr('class', 'd3-axis').call(d3.axisLeft(y).ticks(5));
    g.append('g').attr('class', 'd3-axis').attr('transform', `translate(0,${innerH})`).call(d3.axisBottom(x));

    seriesDefs.forEach((s) => {
      const lineGen = d3.line()
        .x((d) => x(d.label))
        .y((d) => y(Number(d[s.key] || 0)))
        .curve(d3.curveMonotoneX);

      const path = g.append('path')
        .datum(normRows)
        .attr('fill', 'none')
        .attr('stroke', s.color)
        .attr('stroke-width', s.dashed ? 2.6 : 2.2)
        .attr('d', lineGen);
      if (s.dashed) path.attr('stroke-dasharray', '5 4');

      g.selectAll(`.dot-${s.key}`)
        .data(normRows)
        .enter()
        .append('circle')
        .attr('cx', (d) => x(d.label))
        .attr('cy', (d) => y(Number(d[s.key] || 0)))
        .attr('r', normRows.length === 1 ? 6 : 4)
        .attr('fill', s.color)
        .attr('stroke', '#ffffff')
        .attr('stroke-width', 1.4)
        .attr('data-series', s.label)
        .attr('data-val', (d) => Number(d[s.key] || 0))
        .attr('data-x', (d) => d.label)
        .on('mousemove', (evt, d) => {
          showD3Tooltip(
            tip,
            evt,
            `${d.label} — ${s.label}: ${Number(d[s.key] || 0).toLocaleString()} units\nFood: ${d.food_parcels} · Clothing: ${d.clothing_blankets} · Fulfilled: ${d.fulfilled}`
          );
        })
        .on('mouseleave', () => hideD3Tooltip(tip));
    });
  }

  function drawD3StrugglingCommunitiesLineChart(targetEl, rows) {
    if (!targetEl) return;
    targetEl.textContent = '';
    if (!window.d3) {
      targetEl.textContent = 'Chart engine loading...';
      return;
    }
    if (!rows.length) {
      targetEl.textContent = 'No data yet — no struggling community records available.';
      return;
    }
    const normRows = rows.map((r) => ({
      ...r,
      short_name: String(r.community || r.name || r.ward_name || 'Ward').split(' ')[0],
      full_name: String(r.community || r.name || r.ward_name || 'Community'),
      shortfall_units: Number(r.shortfall_units || 0),
      coverage_pct: Number(r.coverage_pct || 0),
    }));
    const d3 = window.d3;
    const tip = getOrCreateD3Tooltip();
    const width = 620;
    const height = 250;
    const margin = { top: 18, right: 48, bottom: 54, left: 52 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = d3.select(targetEl).append('svg').attr('viewBox', `0 0 ${width} ${height}`).attr('role', 'img');
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const labels = normRows.map((r) => r.short_name);
    const x = d3.scalePoint().domain(labels).range([0, innerW]).padding(0.25);
    const maxGap = d3.max(normRows, (r) => r.shortfall_units) || 50;
    const yGap = d3.scaleLinear().domain([0, maxGap * 1.18]).nice().range([innerH, 0]);
    const yPct = d3.scaleLinear().domain([0, 100]).range([innerH, 0]);

    g.append('g').attr('class', 'd3-grid').call(d3.axisLeft(yGap).ticks(5).tickSize(-innerW).tickFormat(''));
    g.append('g').attr('class', 'd3-axis').call(d3.axisLeft(yGap).ticks(5));
    g.append('g').attr('class', 'd3-axis').attr('transform', `translate(${innerW},0)`).call(d3.axisRight(yPct).ticks(5).tickFormat((v) => `${v}%`));
    g.append('g')
      .attr('class', 'd3-axis')
      .attr('transform', `translate(0,${innerH})`)
      .call(d3.axisBottom(x))
      .selectAll('text')
      .attr('transform', 'rotate(-16)')
      .style('text-anchor', 'end');

    const gapArea = d3.area()
      .x((d) => x(d.short_name))
      .y0(innerH)
      .y1((d) => yGap(d.shortfall_units))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(normRows)
      .attr('fill', 'rgba(220, 62, 66, 0.14)')
      .attr('d', gapArea);

    const gapLine = d3.line()
      .x((d) => x(d.short_name))
      .y((d) => yGap(d.shortfall_units))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(normRows)
      .attr('fill', 'none')
      .attr('stroke', '#dc3e42')
      .attr('stroke-width', 2.5)
      .attr('d', gapLine);

    const covLine = d3.line()
      .x((d) => x(d.short_name))
      .y((d) => yPct(d.coverage_pct))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(normRows)
      .attr('fill', 'none')
      .attr('stroke', '#14968c')
      .attr('stroke-width', 2.3)
      .attr('stroke-dasharray', '5 4')
      .attr('d', covLine);

    const tooltipText = (d) =>
      `${d.full_name} (${d.province})\nShortfall Gap: ${d.shortfall_units.toLocaleString()} units\nCoverage: ${d.coverage_pct}% · ${d.days_since_support} days since support\nTop Need: ${d.primary_need_category || 'Food & Basics'}`;

    g.selectAll('.dot-gap')
      .data(normRows)
      .enter()
      .append('circle')
      .attr('cx', (d) => x(d.short_name))
      .attr('cy', (d) => yGap(d.shortfall_units))
      .attr('r', 4.5)
      .attr('fill', '#dc3e42')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1.4)
      .attr('data-series', 'Shortfall (units)')
      .attr('data-val', (d) => d.shortfall_units)
      .attr('data-x', (d) => `${d.full_name} (${d.province || ''})`)
      .attr('data-note', (d) => `${d.days_since_support} days since support · Top need: ${d.primary_need_category || 'Food & Basics'}`)
      .on('mousemove', (evt, d) => showD3Tooltip(tip, evt, tooltipText(d)))
      .on('mouseleave', () => hideD3Tooltip(tip));

    g.selectAll('.dot-cov')
      .data(normRows)
      .enter()
      .append('circle')
      .attr('cx', (d) => x(d.short_name))
      .attr('cy', (d) => yPct(d.coverage_pct))
      .attr('r', 4)
      .attr('fill', '#14968c')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1.4)
      .attr('data-series', 'Coverage')
      .attr('data-val', (d) => d.coverage_pct)
      .attr('data-unit', '%')
      .attr('data-x', (d) => `${d.full_name} (${d.province || ''})`)
      .attr('data-note', (d) => `${d.days_since_support} days since support · Top need: ${d.primary_need_category || 'Food & Basics'}`)
      .on('mousemove', (evt, d) => showD3Tooltip(tip, evt, tooltipText(d)))
      .on('mouseleave', () => hideD3Tooltip(tip));
  }

  function drawD3StatusBarChart(targetEl, items, ariaLabel) {
    if (!targetEl) return;
    targetEl.textContent = '';
    if (!window.d3) {
      targetEl.textContent = 'Chart engine loading...';
      return;
    }
    if (!items || !items.length) {
      targetEl.textContent = 'No data yet.';
      return;
    }
    const d3 = window.d3;
    const tip = getOrCreateD3Tooltip();
    const width = 580;
    const height = 240;
    const margin = { top: 18, right: 20, bottom: 52, left: 46 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = d3.select(targetEl).append('svg').attr('viewBox', `0 0 ${width} ${height}`).attr('role', 'img').attr('aria-label', ariaLabel || 'Status bar graph');
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const x = d3.scaleBand().domain(items.map((d) => d.label)).range([0, innerW]).padding(0.28);
    const maxY = Math.max(4, d3.max(items, (d) => Number(d.value || 0)) || 4);
    const y = d3.scaleLinear().domain([0, maxY * 1.2]).nice().range([innerH, 0]);

    g.append('g').attr('class', 'd3-grid').call(d3.axisLeft(y).ticks(4).tickSize(-innerW).tickFormat(''));
    g.append('g').attr('class', 'd3-axis').call(d3.axisLeft(y).ticks(4));
    g.append('g')
      .attr('class', 'd3-axis')
      .attr('transform', `translate(0,${innerH})`)
      .call(d3.axisBottom(x))
      .selectAll('text')
      .attr('transform', 'rotate(-14)')
      .style('text-anchor', 'end');

    g.selectAll('.status-bar')
      .data(items)
      .enter()
      .append('rect')
      .attr('class', 'status-bar')
      .attr('x', (d) => x(d.label))
      .attr('width', x.bandwidth())
      .attr('rx', 5)
      .attr('fill', (d) => d.color || '#14968c')
      .attr('data-series', 'Total')
      .attr('data-val', (d) => Number(d.value || 0))
      .attr('data-x', (d) => d.label)
      .attr('y', innerH)
      .attr('height', 0)
      .on('mousemove', (evt, d) => showD3Tooltip(tip, evt, `${d.label}: ${d.value}`))
      .on('mouseleave', () => hideD3Tooltip(tip))
      .transition()
      .duration(800)
      .attr('y', (d) => y(Number(d.value || 0)))
      .attr('height', (d) => Math.max(0, innerH - y(Number(d.value || 0))));

    g.selectAll('.status-val')
      .data(items)
      .enter()
      .append('text')
      .attr('x', (d) => x(d.label) + x.bandwidth() / 2)
      .attr('y', (d) => y(Number(d.value || 0)) - 6)
      .attr('text-anchor', 'middle')
      .style('font-size', '11px')
      .style('font-weight', '700')
      .style('fill', 'currentColor')
      .text((d) => d.value);
  }

  function drawD3MultiLineChart(targetEl, rows, seriesDefs, xKey = 'period') {
    if (!targetEl) return;
    targetEl.textContent = '';
    if (!window.d3) {
      targetEl.textContent = 'Chart engine loading...';
      return;
    }
    if (!rows || !rows.length) {
      targetEl.textContent = 'No data yet.';
      return;
    }
    const d3 = window.d3;
    const tip = getOrCreateD3Tooltip();
    const width = 580;
    const height = 240;
    const margin = { top: 18, right: 20, bottom: 40, left: 48 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = d3.select(targetEl).append('svg').attr('viewBox', `0 0 ${width} ${height}`).attr('role', 'img');
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const labels = rows.map((r) => String(r[xKey] || r.month || r.period || ''));
    const x = d3.scalePoint().domain(labels).range([0, innerW]).padding(0.25);
    const maxY = Math.max(5, d3.max(rows, (r) => Math.max(...seriesDefs.map((s) => Number(r[s.key] || 0)))) || 10);
    const y = d3.scaleLinear().domain([0, maxY * 1.18]).nice().range([innerH, 0]);

    g.append('g').attr('class', 'd3-grid').call(d3.axisLeft(y).ticks(4).tickSize(-innerW).tickFormat(''));
    g.append('g').attr('class', 'd3-axis').call(d3.axisLeft(y).ticks(4));
    g.append('g').attr('class', 'd3-axis').attr('transform', `translate(0,${innerH})`).call(d3.axisBottom(x));

    seriesDefs.forEach((s) => {
      const lineGen = d3.line()
        .x((d) => x(String(d[xKey] || d.month || d.period || '')))
        .y((d) => y(Number(d[s.key] || 0)))
        .curve(d3.curveMonotoneX);
      const path = g.append('path')
        .datum(rows)
        .attr('fill', 'none')
        .attr('stroke', s.color)
        .attr('stroke-width', 2.4)
        .attr('d', lineGen);
      if (s.dashed) path.attr('stroke-dasharray', '5 4');

      g.selectAll(`.dot-ml-${s.key}`)
        .data(rows)
        .enter()
        .append('circle')
        .attr('cx', (d) => x(String(d[xKey] || d.month || d.period || '')))
        .attr('cy', (d) => y(Number(d[s.key] || 0)))
        .attr('r', 4)
        .attr('fill', s.color)
        .attr('stroke', '#ffffff')
        .attr('stroke-width', 1.4)
        .attr('data-series', s.label)
        .attr('data-val', (d) => Number(d[s.key] || 0))
        .attr('data-x', (d) => String(d[xKey] || d.month || d.period || ''))
        .on('mousemove', (evt, d) => {
          const summary = seriesDefs.map((sd) => `${sd.label}: ${Number(d[sd.key] || 0)}`).join(' · ');
          showD3Tooltip(tip, evt, `${d[xKey] || d.month || d.period}\n${summary}`);
        })
        .on('mouseleave', () => hideD3Tooltip(tip));
    });
  }

  async function renderRoleOverviewCharts(mountEl, role, payload = {}) {
    if (!mountEl) return;
    if (role === 'platform_admin') {
      renderNeedsAndStrugglingLineCharts(mountEl, payload);
      return;
    }
    const c = core();
    if (!c) return;

    if (role === 'donor') {
      mountEl.innerHTML = `<div class="card"><p class="muted" style="margin:0">Loading donor activity charts...</p></div>`;
      try {
        const stats = await c.api('/api/donor/dashboard-stats');
        const sb = stats.status_breakdown || {};
        const statusBars = [
          { label: 'Pending Admin', value: Number(sb.pending || 0), color: '#d8a22a' },
          { label: 'Accepted', value: Number(sb.accepted || 0), color: '#14968c' },
          { label: 'Delivered', value: Number(sb.delivered || 0), color: '#269049' },
          { label: 'Plan Changed', value: Number(sb.plan_changed || 0), color: '#e76f1f' },
          { label: 'Rejected', value: Number(sb.rejected || 0), color: '#dc3e42' },
        ];
        mountEl.innerHTML = `
          <div class="d3-dist-grid">
            <div class="d3-chart-card">
              <div class="d3-chart-head">
                <div>
                  <h3>My Donation &amp; Pledge Approval Status</h3>
                  <p>Every pledge starts Pending Admin Review before allocation and delivery</p>
                </div>
              </div>
              <div id="donor-status-bar-mount" class="d3-chart-wrap" style="min-height:220px"></div>
            </div>
            <div class="d3-chart-card">
              <div class="d3-chart-head">
                <div>
                  <h3>Monthly Pledged vs. Delivered Units</h3>
                  <p>Aggregated community units pledged and confirmed delivered over time (Zero PII)</p>
                </div>
                <div class="d3-legend">
                  <span class="d3-legend-item"><span class="d3-legend-swatch" style="background:#d8a22a"></span>Pledged</span>
                  <span class="d3-legend-item"><span class="d3-legend-swatch" style="background:#14968c"></span>Delivered</span>
                </div>
              </div>
              <div id="donor-timeline-line-mount" class="d3-chart-wrap" style="min-height:220px"></div>
            </div>
          </div>
        `;
        drawD3StatusBarChart(mountEl.querySelector('#donor-status-bar-mount'), statusBars, 'Donor status breakdown bar graph');
        drawD3MultiLineChart(
          mountEl.querySelector('#donor-timeline-line-mount'),
          stats.timeline || [],
          [
            { key: 'pledged', label: 'Pledged Units', color: '#d8a22a', dashed: false },
            { key: 'delivered', label: 'Delivered Units', color: '#14968c', dashed: true },
          ],
          'period'
        );
      } catch (err) {
        mountEl.innerHTML = `<div class="card"><p class="muted" style="margin:0">${esc(err?.message || 'Could not load donor charts.')}</p></div>`;
      }
      return;
    }

    if (role === 'volunteer') {
      mountEl.innerHTML = `<div class="card"><p class="muted" style="margin:0">Loading volunteer task &amp; delivery charts...</p></div>`;
      try {
        const stats = await c.api('/api/volunteer/dashboard-stats');
        const sb = stats.status_breakdown || {};
        const statusBars = [
          { label: 'Pending Admin', value: Number(sb.pending || 0), color: '#d8a22a' },
          { label: 'Active Assigned', value: Number(sb.assigned || 0), color: '#2563eb' },
          { label: 'Completed', value: Number(sb.completed || 0), color: '#269049' },
          { label: 'Cannot Complete', value: Number(sb.unable || 0), color: '#e76f1f' },
          { label: 'Rejected Claim', value: Number(sb.rejected || 0), color: '#dc3e42' },
        ];
        mountEl.innerHTML = `
          <div class="d3-dist-grid">
            <div class="d3-chart-card">
              <div class="d3-chart-head">
                <div>
                  <h3>My Field Tasks &amp; Admin Claim Status</h3>
                  <p>Track pending approvals, active field deliveries, completed drops &amp; early inability notices</p>
                </div>
              </div>
              <div id="volunteer-status-bar-mount" class="d3-chart-wrap" style="min-height:220px"></div>
            </div>
            <div class="d3-chart-card">
              <div class="d3-chart-head">
                <div>
                  <h3>Monthly Community Deliveries &amp; Households Reached</h3>
                  <p>Confirmed field delivery volume across served wards</p>
                </div>
                <div class="d3-legend">
                  <span class="d3-legend-item"><span class="d3-legend-swatch" style="background:#14968c"></span>Units Delivered</span>
                  <span class="d3-legend-item"><span class="d3-legend-swatch" style="background:#269049"></span>Households Reached</span>
                </div>
              </div>
              <div id="volunteer-timeline-line-mount" class="d3-chart-wrap" style="min-height:220px"></div>
            </div>
          </div>
        `;
        drawD3StatusBarChart(mountEl.querySelector('#volunteer-status-bar-mount'), statusBars, 'Volunteer task status bar graph');
        drawD3MultiLineChart(
          mountEl.querySelector('#volunteer-timeline-line-mount'),
          stats.timeline || [],
          [
            { key: 'delivered_units', label: 'Units Delivered', color: '#14968c', dashed: false },
            { key: 'households', label: 'Households Reached', color: '#269049', dashed: true },
          ],
          'period'
        );
      } catch (err) {
        mountEl.innerHTML = `<div class="card"><p class="muted" style="margin:0">${esc(err?.message || 'Could not load volunteer charts.')}</p></div>`;
      }
    }
  }

  function drawD3MonthlyTrendLineChart(targetEl, rows) {
    if (!targetEl) return;
    targetEl.textContent = '';
    if (!window.d3 || !rows.length) {
      targetEl.textContent = 'No data yet.';
      return;
    }
    const d3 = window.d3;
    const tip = getOrCreateD3Tooltip();
    const width = 520;
    const height = 210;
    const margin = { top: 14, right: 16, bottom: 32, left: 46 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = d3.select(targetEl).append('svg').attr('viewBox', `0 0 ${width} ${height}`).attr('role', 'img');
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
    const x = d3.scalePoint().domain(rows.map((r) => r.month)).range([0, innerW]).padding(0.25);
    const maxY = d3.max(rows, (r) => Math.max(Number(r.pledged || 0), Number(r.distributed || 0))) || 50;
    const y = d3.scaleLinear().domain([0, maxY * 1.18]).nice().range([innerH, 0]);

    g.append('g').attr('class', 'd3-grid').call(d3.axisLeft(y).ticks(4).tickSize(-innerW).tickFormat(''));
    g.append('g').attr('class', 'd3-axis').call(d3.axisLeft(y).ticks(4));
    g.append('g').attr('class', 'd3-axis').attr('transform', `translate(0,${innerH})`).call(d3.axisBottom(x));

    [
      { key: 'pledged', label: 'Pledged', color: '#14968c', dashed: false },
      { key: 'distributed', label: 'Distributed', color: '#d8a22a', dashed: true },
    ].forEach((s) => {
      const lineGen = d3.line().x((d) => x(d.month)).y((d) => y(Number(d[s.key] || 0))).curve(d3.curveMonotoneX);
      const path = g.append('path').datum(rows).attr('fill', 'none').attr('stroke', s.color).attr('stroke-width', 2.4).attr('d', lineGen);
      if (s.dashed) path.attr('stroke-dasharray', '5 4');
      g.selectAll(`.m-dot-${s.key}`)
        .data(rows)
        .enter()
        .append('circle')
        .attr('cx', (d) => x(d.month))
        .attr('cy', (d) => y(Number(d[s.key] || 0)))
        .attr('r', 4)
        .attr('fill', s.color)
        .attr('stroke', '#ffffff')
        .attr('stroke-width', 1.3)
        .attr('data-series', s.label)
        .attr('data-val', (d) => Number(d[s.key] || 0))
        .attr('data-x', (d) => d.month)
        .on('mousemove', (evt, d) => showD3Tooltip(tip, evt, `${d.month}: Pledged ${d.pledged} · Distributed ${d.distributed}`))
        .on('mouseleave', () => hideD3Tooltip(tip));
    });
  }

  function drawD3MonthlyFoodDistrictChart(targetEl, dataset, selectedDistrict = '') {
    if (!targetEl) return;
    targetEl.textContent = '';
    if (!window.d3) { targetEl.textContent = 'D3.js chart library is unavailable.'; return; }
    const d3 = window.d3;
    const months = Array.isArray(dataset?.months) ? dataset.months : [];
    const districts = dataset?.districts || {};
    const names = Object.keys(districts);
    if (!months.length || !names.length) {
      targetEl.textContent = 'No beneficiary-confirmed food parcel distributions are recorded for the latest 12 months.';
      return;
    }
    const palette = ['#14968c', '#d8a22a', '#dc3e42', '#2563eb', '#269049', '#e76f1f'];
    const shownNames = selectedDistrict ? [selectedDistrict] : names.slice(0, 5);
    const rows = shownNames.map((name) => ({
      name,
      values: months.map((month, i) => ({ month, value: Number((districts[name] || [])[i] || 0) })),
    }));
    const width = 760;
    const height = 290;
    const margin = { top: 18, right: 22, bottom: 46, left: 56 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;
    const x = d3.scalePoint().domain(months).range([0, innerW]).padding(0.18);
    const maxValue = d3.max(rows, (series) => d3.max(series.values, (d) => d.value)) || 1;
    const y = d3.scaleLinear().domain([0, maxValue * 1.18]).nice().range([innerH, 0]);
    const svg = d3.select(targetEl).append('svg').attr('viewBox', `0 0 ${width} ${height}`).attr('role', 'img')
      .attr('aria-label', 'Monthly beneficiary-confirmed food parcel distributions by district');
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
    g.append('g').attr('class', 'd3-grid').call(d3.axisLeft(y).ticks(5).tickSize(-innerW).tickFormat(''));
    g.append('g').attr('class', 'd3-axis').call(d3.axisLeft(y).ticks(5));
    const visibleTicks = months.filter((_, i) => i === 0 || i === months.length - 1 || i % 2 === 0);
    g.append('g').attr('class', 'd3-axis').attr('transform', `translate(0,${innerH})`)
      .call(d3.axisBottom(x).tickValues(visibleTicks).tickFormat((value) => {
        const date = new Date(`${value}-01T00:00:00Z`);
        return date.toLocaleDateString('en', { month: 'short', year: '2-digit', timeZone: 'UTC' });
      }));
    const line = d3.line().x((d) => x(d.month)).y((d) => y(d.value)).curve(d3.curveMonotoneX);
    const tip = getOrCreateD3Tooltip();
    rows.forEach((series, i) => {
      const color = palette[i % palette.length];
      const path = g.append('path').datum(series.values).attr('fill', 'none').attr('stroke', color)
        .attr('stroke-width', 2.8).attr('d', line);
      const length = path.node()?.getTotalLength?.() || 0;
      if (length) path.attr('stroke-dasharray', `${length} ${length}`).attr('stroke-dashoffset', length)
        .transition().duration(1600).ease(d3.easeCubicOut).attr('stroke-dashoffset', 0);
      g.selectAll(`.food-district-dot-${i}`).data(series.values).enter().append('circle')
        .attr('cx', (d) => x(d.month)).attr('cy', (d) => y(d.value)).attr('r', 0)
        .attr('fill', color).attr('stroke', '#fff').attr('stroke-width', 1.2)
        .attr('data-series', series.name).attr('data-val', (d) => d.value).attr('data-x', (d) => d.month)
        .on('mousemove', (event, d) => showD3Tooltip(tip, event, `${series.name}\n${d.month}: ${d.value.toLocaleString()} confirmed parcels`))
        .on('mouseleave', () => hideD3Tooltip(tip))
        .transition().delay((_, index) => index * 45).duration(700).attr('r', 4.5);
    });
    const legend = document.createElement('div');
    legend.className = 'd3-legend d3-district-legend';
    legend.innerHTML = rows.map((series, i) => `<span class="d3-legend-item"><span class="d3-legend-swatch" style="background:${palette[i % palette.length]}"></span>${esc(series.name)}</span>`).join('');
    targetEl.appendChild(legend);
  }

  function drawD3VolumeGroupedBars(targetEl, wards) {
    targetEl.textContent = '';
    if (!window.d3) {
      targetEl.textContent = 'D3.js library is loading... please click Refresh.';
      return;
    }
    if (!wards.length) {
      targetEl.textContent = 'No ward volume records match the current filters.';
      return;
    }
    const d3 = window.d3;
    const tip = getOrCreateD3Tooltip();
    const width = 640;
    const height = 290;
    const margin = { top: 18, right: 18, bottom: 56, left: 50 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = d3
      .select(targetEl)
      .append('svg')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('role', 'img')
      .attr('aria-label', 'Grouped bar chart comparing requested, pledged, and delivered units per ward');

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
    const keys = ['requested', 'pledged', 'delivered'];
    const labels = { requested: 'Requested', pledged: 'Pledged', delivered: 'Delivered' };
    const colors = { requested: '#64748b', pledged: '#d8a22a', delivered: '#14968c' };

    const x0 = d3.scaleBand().domain(wards.map((d) => d.ward_name)).range([0, innerW]).paddingInner(0.24).paddingOuter(0.08);
    const x1 = d3.scaleBand().domain(keys).range([0, x0.bandwidth()]).padding(0.1);
    const maxVal = d3.max(wards, (d) => Math.max(d.requested, d.pledged, d.delivered)) || 10;
    const y = d3.scaleLinear().domain([0, maxVal * 1.15]).nice().range([innerH, 0]);

    g.append('g').attr('class', 'd3-grid').call(d3.axisLeft(y).ticks(5).tickSize(-innerW).tickFormat(''));
    g.append('g').attr('class', 'd3-axis').call(d3.axisLeft(y).ticks(5));
    g.append('g')
      .attr('class', 'd3-axis')
      .attr('transform', `translate(0,${innerH})`)
      .call(d3.axisBottom(x0))
      .selectAll('text')
      .attr('transform', 'rotate(-16)')
      .style('text-anchor', 'end');

    const groups = g
      .selectAll('.ward-group')
      .data(wards)
      .enter()
      .append('g')
      .attr('class', 'ward-group')
      .attr('transform', (d) => `translate(${x0(d.ward_name)},0)`);

    groups
      .selectAll('rect')
      .data((d) => keys.map((k) => ({ key: k, value: d[k], ward: d })))
      .enter()
      .append('rect')
      .attr('x', (d) => x1(d.key))
      .attr('width', x1.bandwidth())
      .attr('rx', 3)
      .attr('fill', (d) => colors[d.key])
      .attr('y', innerH)
      .attr('height', 0)
      .on('mousemove', (evt, d) => {
        showD3Tooltip(
          tip,
          evt,
          `${d.ward.ward_name} (${d.ward.province})\n${labels[d.key]}: ${d.value.toLocaleString()} units\nFulfilment: ${d.ward.fulfilment_rate_pct}% · Avg Speed: ${d.ward.avg_turnaround_hours || '—'} hrs`
        );
      })
      .on('mouseleave', () => hideD3Tooltip(tip))
      .transition()
      .duration(850)
      .attr('y', (d) => y(d.value))
      .attr('height', (d) => Math.max(0, innerH - y(d.value)));
  }

  function drawD3SpeedBubbleChart(targetEl, wards) {
    targetEl.textContent = '';
    if (!window.d3) return;
    const active = wards.filter((w) => w.deliveries_count > 0);
    if (!active.length) {
      targetEl.textContent = 'No confirmed deliveries yet for the selected filters.';
      return;
    }
    const d3 = window.d3;
    const tip = getOrCreateD3Tooltip();
    const width = 640;
    const height = 290;
    const margin = { top: 20, right: 24, bottom: 48, left: 54 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = d3
      .select(targetEl)
      .append('svg')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('role', 'img')
      .attr('aria-label', 'Bubble chart comparing delivery volume against average turnaround hours per ward');

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
    const maxDelivered = d3.max(active, (d) => d.delivered) || 100;
    const maxHours = Math.max(30, d3.max(active, (d) => d.avg_turnaround_hours) || 48);
    const maxHouseholds = d3.max(active, (d) => d.households) || 50;

    const x = d3.scaleLinear().domain([0, maxDelivered * 1.2]).nice().range([0, innerW]);
    const y = d3.scaleLinear().domain([0, maxHours * 1.2]).nice().range([innerH, 0]);
    const r = d3.scaleSqrt().domain([0, maxHouseholds]).range([8, 28]);
    const tierColor = (t) => (t === 'fast' ? '#269049' : t === 'moderate' ? '#d8a22a' : '#dc3e42');

    g.append('g').attr('class', 'd3-grid').call(d3.axisLeft(y).ticks(5).tickSize(-innerW).tickFormat(''));
    g.append('g').attr('class', 'd3-axis').call(d3.axisLeft(y).ticks(5));
    g.append('g').attr('class', 'd3-axis').attr('transform', `translate(0,${innerH})`).call(d3.axisBottom(x).ticks(5));

    // 24h SLA Target Line
    if (y(24) >= 0 && y(24) <= innerH) {
      g.append('line')
        .attr('x1', 0)
        .attr('x2', innerW)
        .attr('y1', y(24))
        .attr('y2', y(24))
        .attr('stroke', '#14968c')
        .attr('stroke-width', 1.5)
        .attr('stroke-dasharray', '6 4');
      g.append('text')
        .attr('x', innerW - 4)
        .attr('y', y(24) - 6)
        .attr('text-anchor', 'end')
        .attr('fill', '#14968c')
        .style('font-size', '10px')
        .style('font-weight', '600')
        .text('24h Rapid-Relief SLA Target');
    }

    // Axis labels
    g.append('text')
      .attr('x', innerW / 2)
      .attr('y', innerH + 38)
      .attr('text-anchor', 'middle')
      .attr('class', 'd3-axis')
      .style('font-size', '11px')
      .style('fill', 'currentColor')
      .text('Units Delivered (Volume)');

    g.append('text')
      .attr('transform', 'rotate(-90)')
      .attr('x', -innerH / 2)
      .attr('y', -40)
      .attr('text-anchor', 'middle')
      .style('font-size', '11px')
      .style('fill', 'currentColor')
      .text('Avg Hours to Deliver (Lower = Faster)');

    const nodes = g.selectAll('.ward-bubble').data(active).enter().append('g').attr('class', 'ward-bubble');

    nodes
      .append('circle')
      .attr('cx', (d) => x(d.delivered))
      .attr('cy', (d) => y(d.avg_turnaround_hours))
      .attr('r', 0)
      .attr('fill', (d) => tierColor(d.speed_tier))
      .attr('fill-opacity', 0.78)
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1.6)
      .on('mousemove', (evt, d) => {
        showD3Tooltip(
          tip,
          evt,
          `${d.ward_name} (${d.province})\nDelivered: ${d.delivered.toLocaleString()} units (${d.deliveries_count} drops)\nAvg Speed: ${d.avg_turnaround_hours} hrs (min ${d.min_hours}h / max ${d.max_hours}h)\nHouseholds Reached: ${d.households.toLocaleString()}`
        );
      })
      .on('mouseleave', () => hideD3Tooltip(tip))
      .transition()
      .duration(900)
      .attr('r', (d) => r(d.households));

    nodes
      .append('text')
      .attr('x', (d) => x(d.delivered))
      .attr('y', (d) => y(d.avg_turnaround_hours) - r(d.households) - 4)
      .attr('text-anchor', 'middle')
      .style('font-size', '10px')
      .style('font-weight', '600')
      .style('fill', 'currentColor')
      .text((d) => d.ward_name.split(' ')[0]);
  }

  function drawD3SpeedRankingBars(targetEl, wards) {
    targetEl.textContent = '';
    if (!window.d3) return;
    const ranked = [...wards].filter((w) => w.deliveries_count > 0).sort((a, b) => a.avg_turnaround_hours - b.avg_turnaround_hours);
    if (!ranked.length) {
      targetEl.textContent = 'No turnaround speed samples recorded yet.';
      return;
    }
    const d3 = window.d3;
    const tip = getOrCreateD3Tooltip();
    const width = 960;
    const rowH = 38;
    const margin = { top: 14, right: 70, bottom: 32, left: 160 };
    const height = Math.max(180, ranked.length * rowH + margin.top + margin.bottom);
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = d3
      .select(targetEl)
      .append('svg')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('role', 'img')
      .attr('aria-label', 'Horizontal bar chart ranking wards by fastest average delivery speed');

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
    const maxH = Math.max(24, d3.max(ranked, (d) => d.avg_turnaround_hours) || 48);
    const x = d3.scaleLinear().domain([0, maxH * 1.15]).nice().range([0, innerW]);
    const y = d3.scaleBand().domain(ranked.map((d) => d.ward_name)).range([0, innerH]).padding(0.28);
    const tierColor = (t) => (t === 'fast' ? '#269049' : t === 'moderate' ? '#d8a22a' : '#dc3e42');

    g.append('g').attr('class', 'd3-grid').call(d3.axisBottom(x).ticks(6).tickSize(innerH).tickFormat(''));
    g.append('g').attr('class', 'd3-axis').call(d3.axisLeft(y));
    g.append('g').attr('class', 'd3-axis').attr('transform', `translate(0,${innerH})`).call(d3.axisBottom(x).ticks(6).tickFormat((v) => `${v}h`));

    g.selectAll('.speed-bar')
      .data(ranked)
      .enter()
      .append('rect')
      .attr('class', 'speed-bar')
      .attr('y', (d) => y(d.ward_name))
      .attr('height', y.bandwidth())
      .attr('x', 0)
      .attr('rx', 4)
      .attr('fill', (d) => tierColor(d.speed_tier))
      .attr('width', 0)
      .on('mousemove', (evt, d) => {
        showD3Tooltip(
          tip,
          evt,
          `${d.ward_name}\nAvg Turnaround: ${d.avg_turnaround_hours} hrs\nRange: ${d.min_hours}h – ${d.max_hours}h across ${d.deliveries_count} deliveries`
        );
      })
      .on('mouseleave', () => hideD3Tooltip(tip))
      .transition()
      .duration(850)
      .attr('width', (d) => x(d.avg_turnaround_hours));

    g.selectAll('.speed-label')
      .data(ranked)
      .enter()
      .append('text')
      .attr('x', (d) => x(d.avg_turnaround_hours) + 8)
      .attr('y', (d) => y(d.ward_name) + y.bandwidth() / 2 + 4)
      .style('font-size', '11px')
      .style('font-weight', '600')
      .style('fill', 'currentColor')
      .text((d) => `${d.avg_turnaround_hours} hrs`);
  }

  async function renderDistributionDashboardView(container) {
    const c = core();
    if (!c) return;
    if (c.state.user?.role !== 'platform_admin') {
      container.innerHTML = `<div class="panel"><h3>Administrator Access Required</h3><p class="muted">The Donation Distribution D3.js dashboard is restricted to Platform Administrators.</p></div>`;
      return;
    }

    container.innerHTML = `<div id="d3-dashboard-root">
      <div class="panel" style="margin-bottom:16px">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
          <div>
            <h2 style="margin:0 0 4px">Donation Distribution — Volume &amp; Speed by Ward</h2>
            <p class="muted" style="margin:0;font-size:0.86rem">Interactive D3.js analytics tracking verified resource volume, 24h rapid-relief turnaround speed, and the two-stage Admin approval workflow.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <select id="d3-filter-category" class="input" style="min-width:155px">
              <option value="">All Categories</option>
            </select>
            <select id="d3-filter-province" class="input" style="min-width:145px">
              <option value="">All Provinces</option>
            </select>
            <select id="d3-sort-wards" class="input" style="min-width:145px">
              <option value="delivered_desc">Sort: Most Delivered</option>
              <option value="speed_asc">Sort: Fastest Speed</option>
              <option value="requested_desc">Sort: Highest Need</option>
            </select>
            <button type="button" id="d3-refresh-btn" class="btn-secondary">Refresh</button>
          </div>
        </div>
      </div>

      <div id="d3-kpi-row" class="stats-grid" style="margin-bottom:18px"></div>

      <div class="d3-dist-grid">
        <div class="d3-chart-card">
          <div class="d3-chart-head">
            <div>
              <h3>Resource Volume by Community Ward</h3>
              <p>Requested vs. immediate donor pledges vs. volunteer-confirmed deliveries</p>
            </div>
            <div class="d3-legend">
              <span class="d3-legend-item"><span class="d3-legend-swatch" style="background:#64748b"></span>Requested</span>
              <span class="d3-legend-item"><span class="d3-legend-swatch" style="background:#d8a22a"></span>Pledged</span>
              <span class="d3-legend-item"><span class="d3-legend-swatch" style="background:#14968c"></span>Delivered</span>
            </div>
          </div>
          <div id="d3-volume-chart" class="d3-chart-wrap">Loading D3 volume chart...</div>
        </div>

        <div class="d3-chart-card">
          <div class="d3-chart-head">
            <div>
              <h3>Distribution Speed vs. Volume</h3>
              <p>Avg hours from dispatch to confirmation (bubble size = households reached)</p>
            </div>
            <div class="d3-legend">
              <span class="d3-legend-item"><span class="d3-legend-swatch" style="background:#269049"></span>&le; 24h Fast</span>
              <span class="d3-legend-item"><span class="d3-legend-swatch" style="background:#d8a22a"></span>&le; 48h Moderate</span>
              <span class="d3-legend-item"><span class="d3-legend-swatch" style="background:#dc3e42"></span>&gt; 48h Delayed</span>
            </div>
          </div>
          <div id="d3-bubble-chart" class="d3-chart-wrap">Loading D3 speed chart...</div>
        </div>
      </div>

      <div class="d3-chart-card" style="margin-bottom:18px">
        <div class="d3-chart-head">
          <div>
            <h3>Ward Turnaround Speed Ranking</h3>
            <p>Fastest-to-slowest average delivery duration in hours across active wards</p>
          </div>
        </div>
        <div id="d3-speed-rank-chart" class="d3-chart-wrap" style="min-height:190px">Loading D3 ranking...</div>
      </div>

      <div class="panel" style="margin-bottom:18px">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px">
          <div>
            <h3 style="margin:0 0 2px">Two-Stage Request Workflow &amp; Dispatch Controls</h3>
            <p class="muted" style="margin:0;font-size:0.82rem">Stage 1 verifies Member requests before opening for immediate Donor pledges. Stage 2 coordinates Volunteer assignment &amp; closure.</p>
          </div>
        </div>
        <div class="table-wrap" id="d3-workflow-table">Loading workflow queue...</div>
      </div>

      <div class="panel">
        <h3 style="margin:0 0 10px">Confirmed Volunteer Deliveries (Live D3 Feed)</h3>
        <div class="table-wrap" id="d3-deliveries-table">Loading confirmed deliveries...</div>
      </div>
    </div>`;

    const catSel = document.getElementById('d3-filter-category');
    const provSel = document.getElementById('d3-filter-province');
    const sortSel = document.getElementById('d3-sort-wards');
    let filtersHydrated = false;
    let cachedMetrics = null;

    async function loadMetrics(forceRefresh = false) {
      let data = cachedMetrics;
      if (forceRefresh || !data) {
        const params = new URLSearchParams();
        if (catSel.value) params.set('category', catSel.value);
        if (provSel.value) params.set('province', provSel.value);
        data = await c.api(`/api/admin/distribution-metrics?${params.toString()}`);
        if (data?.ok) cachedMetrics = data;
      }
      if (!data?.ok) {
        c.toast(data?.error || 'Could not load distribution metrics.', 'error');
        return;
      }

      if (!filtersHydrated && data.filters) {
        for (const cat of data.filters.categories || []) {
          const opt = document.createElement('option');
          opt.value = cat;
          opt.textContent = cat;
          catSel.appendChild(opt);
        }
        for (const prov of data.filters.provinces || []) {
          const opt = document.createElement('option');
          opt.value = prov;
          opt.textContent = prov;
          provSel.appendChild(opt);
        }
        filtersHydrated = true;
      }

      const k = data.kpis;
      document.getElementById('d3-kpi-row').innerHTML = `
        <div class="stat-card"><span class="stat-label">Wards Served</span><strong class="stat-val tabular">${esc(String(k.wards_served))} / ${esc(String(k.total_wards))}</strong><span class="stat-sub">${esc(String(k.deliveries_count))} confirmed drops</span></div>
        <div class="stat-card"><span class="stat-label">Units Delivered</span><strong class="stat-val tabular">${esc(k.total_delivered.toLocaleString())}</strong><span class="stat-sub">of ${esc(k.total_requested.toLocaleString())} requested</span></div>
        <div class="stat-card"><span class="stat-label">Fulfilment Rate</span><strong class="stat-val tabular">${esc(String(k.fulfilment_rate_pct))}%</strong><span class="stat-sub">${esc(k.total_pledged.toLocaleString())} pledged immediately</span></div>
        <div class="stat-card"><span class="stat-label">Avg Delivery Speed</span><strong class="stat-val tabular">${esc(String(k.avg_turnaround_hours))}h</strong><span class="stat-sub">SLA target &le; 24.0 hrs</span></div>
        <div class="stat-card"><span class="stat-label">Households Reached</span><strong class="stat-val tabular">${esc(k.total_households.toLocaleString())}</strong><span class="stat-sub">${esc(String(k.pending_stage1_count))} awaiting Stage 1</span></div>
      `;
      window.SisonkeAnimations?.countUp?.(document.getElementById('d3-kpi-row'));

      const wards = [...(data.wards || [])];
      if (sortSel.value === 'speed_asc') {
        wards.sort((a, b) => (a.avg_turnaround_hours || 9999) - (b.avg_turnaround_hours || 9999));
      } else if (sortSel.value === 'requested_desc') {
        wards.sort((a, b) => b.requested - a.requested);
      } else {
        wards.sort((a, b) => b.delivered - a.delivered);
      }

      drawD3VolumeGroupedBars(document.getElementById('d3-volume-chart'), wards);
      drawD3SpeedBubbleChart(document.getElementById('d3-bubble-chart'), wards);
      drawD3SpeedRankingBars(document.getElementById('d3-speed-rank-chart'), wards);

      const paintWorkflowTable = () => {
        const wfBox = document.getElementById('d3-workflow-table');
        if (!wfBox) return;
        const pg = c.paginateList(data.workflow_requests || [], 'd3_workflow', 15);
        const wfRows = pg.slice.map((r) => {
          const s1Btns = ['PENDING_ADMIN_REVIEW', 'MORE_INFORMATION_REQUIRED'].includes(r.status)
            ? `<button type="button" class="btn-sm btn-gold" data-wf-review="${r.id}" data-stage="stage_1_verification" data-decision="approved">Stage 1: Approve</button>
               <button type="button" class="btn-sm btn-secondary" data-wf-review="${r.id}" data-stage="stage_1_verification" data-decision="rejected">Reject</button>`
            : '';
          const s2Btns = ['APPROVED_OPEN_FOR_SUPPORT', 'PARTIALLY_PLEDGED', 'FULLY_PLEDGED', 'IN_COORDINATION'].includes(r.status)
            ? `<button type="button" class="btn-sm btn-secondary" data-wf-review="${r.id}" data-stage="stage_2_coordination" data-decision="assigned_volunteer">Stage 2: Assign Vol.</button>`
            : '';
          const dlvBtn = ['VOLUNTEER_ASSIGNED', 'IN_TRANSIT', 'IN_COORDINATION'].includes(r.status)
            ? `<button type="button" class="btn-sm btn-gold" data-wf-deliver="${r.id}">Log Delivery</button>`
            : '';
          const closeBtn = ['DELIVERED', 'FULFILLED', 'PARTIALLY_FULFILLED'].includes(r.status)
            ? `<button type="button" class="btn-sm btn-secondary" data-wf-review="${r.id}" data-stage="stage_2_coordination" data-decision="closed">Close</button>`
            : '';
          return `
            <tr>
              <td class="tabular"><strong>${esc(r.reference_number)}</strong></td>
              <td>${esc(r.title)}<div class="muted" style="font-size:0.76rem">${esc(r.ward_name)} · ${esc(r.province)}</div></td>
              <td><span class="badge">${esc(r.status.replace(/_/g, ' '))}</span></td>
              <td class="tabular">${esc(String(r.pledged_quantity))} / ${esc(String(r.requested_quantity))}</td>
              <td class="tabular">${esc(String(r.delivered_quantity))}</td>
              <td><div style="display:flex;gap:6px;flex-wrap:wrap">${s1Btns}${s2Btns}${dlvBtn}${closeBtn}</div></td>
            </tr>
          `;
        }).join('');

        wfBox.innerHTML = `
          <table class="data-table">
            <thead><tr><th>Ref</th><th>Request &amp; Ward</th><th>Workflow Status</th><th>Pledged / Req</th><th>Delivered</th><th>Admin Stage Action</th></tr></thead>
            <tbody>${wfRows || '<tr><td colspan="6" class="muted">No workflow requests found.</td></tr>'}</tbody>
          </table>
          ${c.renderPaginationBar(pg, 'd3_workflow')}
        `;
        c.bindPagination(wfBox, paintWorkflowTable);
      };

      const paintDeliveriesTable = () => {
        const dlvBox = document.getElementById('d3-deliveries-table');
        if (!dlvBox) return;
        const pg = c.paginateList(data.recent_deliveries || [], 'd3_deliveries', 15);
        const dlvRows = pg.slice.map((d) => {
          const tier = d.turnaround_hours <= 24 ? 'fast' : d.turnaround_hours <= 48 ? 'moderate' : 'slow';
          return `
            <tr>
              <td class="tabular"><strong>${esc(d.reference_number)}</strong></td>
              <td>${esc(d.ward_name)}<div class="muted" style="font-size:0.76rem">${esc(d.province)}</div></td>
              <td>${esc(d.category)}</td>
              <td>${esc(d.volunteer_name)}</td>
              <td class="tabular">${esc(String(d.quantity_delivered))} / ${esc(String(d.quantity_dispatched))}</td>
              <td class="tabular">${esc(String(d.households_reached))}</td>
              <td><span class="speed-badge ${tier}">${esc(String(d.turnaround_hours))}h</span></td>
              <td>${d.member_confirmed ? '<span class="speed-badge fast">Confirmed</span>' : '<span class="speed-badge moderate">Pending Receipt</span>'}</td>
            </tr>
          `;
        }).join('');

        dlvBox.innerHTML = `
          <table class="data-table">
            <thead><tr><th>Ref</th><th>Ward</th><th>Category</th><th>Volunteer</th><th>Delivered / Disp.</th><th>Households</th><th>Turnaround</th><th>Member Receipt</th></tr></thead>
            <tbody>${dlvRows || '<tr><td colspan="8" class="muted">No confirmed deliveries found.</td></tr>'}</tbody>
          </table>
          ${c.renderPaginationBar(pg, 'd3_deliveries')}
        `;
        c.bindPagination(dlvBox, paintDeliveriesTable);
      };

      paintWorkflowTable();
      paintDeliveriesTable();
    }

    document.getElementById('d3-dashboard-root')?.addEventListener('click', async (e) => {
      const reviewBtn = e.target.closest('[data-wf-review]');
      if (reviewBtn) {
        const id = reviewBtn.dataset.wfReview;
        const stage = reviewBtn.dataset.stage;
        const decision = reviewBtn.dataset.decision;
        if (decision === 'assigned_volunteer') {
          const vols = (data?.volunteers || []).filter((v) => !v.verification_status || v.verification_status === 'verified');
          const reqItem = (data?.workflow_requests || []).find((x) => String(x.id) === String(id));
          c.openModal(
            `Assign Volunteer — ${reqItem?.reference_number || `#${id}`}`,
            `<form class="stack-sm">
              <p class="meta-line" style="margin:0">Choose an active, verified volunteer from the dropdown to assign this delivery.</p>
              <label>Verified Volunteer
                <select name="volunteer_id" required>
                  <option value="">${vols.length ? '-- Select a verified volunteer --' : '-- No active, verified volunteers available --'}</option>
                  ${vols.map((v) => `<option value="${v.id}">${esc(v.full_name)}${v.province ? ` (${esc(v.province)})` : ''}</option>`).join('')}
                </select>
              </label>
              <label>Coordination Note (Optional)<input name="notes" placeholder="Dispatch route instructions..."></label>
              <button type="submit" class="btn-gold" ${vols.length ? '' : 'disabled'}>Assign Selected Volunteer</button>
            </form>`,
            async (formData) => {
              const res = await c.api(`/api/workflow/requests/${encodeURIComponent(id)}/review`, {
                method: 'POST',
                body: JSON.stringify({
                  stage,
                  decision,
                  volunteer_id: formData.volunteer_id ? Number(formData.volunteer_id) : null,
                  notes: formData.notes || 'Assigned via Admin Distribution Dashboard.',
                }),
              });
              c.toast(`Assigned volunteer → ${res.request.assigned_volunteer_name || res.request.status}`);
              loadMetrics(true);
            }
          );
          return;
        }
        const res = await c.api(`/api/workflow/requests/${encodeURIComponent(id)}/review`, {
          method: 'POST',
          body: JSON.stringify({ stage, decision, notes: `Completed via Admin Distribution Dashboard (${decision}).` }),
        });
        if (res?.ok) {
          c.toast(`Updated ${res.request.reference_number} → ${res.request.status.replace(/_/g, ' ')}`);
          loadMetrics(true);
        } else {
          c.toast(res?.error || 'Could not update workflow stage.', 'error');
        }
        return;
      }
      const dlvBtn = e.target.closest('[data-wf-deliver]');
      if (dlvBtn) {
        const id = Number(dlvBtn.dataset.wfDeliver);
        const reqItem = (data?.workflow_requests || []).find((x) => Number(x.id) === id);
        const rem = Math.max(1, Number(reqItem?.remaining_quantity ?? ((reqItem?.requested_quantity || 10) - (reqItem?.delivered_quantity || 0))));
        c.openModal(
          `Log Partial or Full Delivery — ${reqItem?.reference_number || `#${id}`}`,
          `<form class="stack-sm">
            <p class="meta-line" style="margin:0">Remaining open quantity: <strong>${rem}</strong> units. If you deliver fewer, the request remains open for the balance.</p>
            <div class="form-grid">
              <label>Quantity Delivered (1 to ${rem})<input type="number" name="quantity_delivered" min="1" max="${rem}" value="${Math.min(10, rem)}" required></label>
              <label>Households Reached<input type="number" name="households_reached" min="1" value="${Math.min(10, rem)}" required></label>
            </div>
            <label>Delivery Notes<textarea name="notes" rows="2" placeholder="Field handoff notes..."></textarea></label>
            <button type="submit" class="btn-gold">Record Delivery</button>
          </form>`,
          async (formData) => {
            const res = await c.api('/api/workflow/deliveries', {
              method: 'POST',
              body: JSON.stringify({
                request_id: id,
                quantity_dispatched: Number(formData.quantity_delivered),
                quantity_delivered: Number(formData.quantity_delivered),
                households_reached: Number(formData.households_reached),
                turnaround_hours: 15.5,
                notes: formData.notes || 'Confirmed dispatch logged from Admin Distribution Dashboard.',
              }),
            });
            c.toast(`Delivery ${res.delivery.reference_number} recorded! Remaining open: ${res.remaining_quantity}`);
            loadMetrics(true);
          }
        );
      }
    });

    const reloadFilteredMetrics = () => {
      cachedMetrics = null;
      return loadMetrics(true);
    };
    catSel.addEventListener('change', reloadFilteredMetrics);
    provSel.addEventListener('change', reloadFilteredMetrics);
    sortSel.addEventListener('change', () => loadMetrics());
    document.getElementById('d3-refresh-btn')?.addEventListener('click', reloadFilteredMetrics);

    await loadMetrics(true);
  }

  // ---------------------------------------------------------------------------
  // EXPORT & BOOT
  // ---------------------------------------------------------------------------
  function renderView(view, container) {
    if (view === 'discover') return renderDiscoverView(container);
    if (view === 'organisations') return renderOrganisationsView(container);
    if (view === 'distribution_dashboard') return renderDistributionDashboardView(container);
    if (view === 'safety') return renderSafetyView(container);
    if (view === 'analytics') return renderAnalyticsView(container);
    if (view === 'security') return renderSecurityView(container);
    if (view === 'settings') return renderSettingsView(container);
  }

  function onAuthStateChanged() {
    if (core()?.state?.user) {
      bindMapGeoControls();
      syncLeafletMap();
      refreshNotifications();
      connectNotificationStream();
      const sideAv = document.getElementById('sidebar-avatar');
      const u = core().state.user;
      if (sideAv && u.avatar_url) {
        sideAv.innerHTML = `<img src="${esc(u.avatar_url)}" alt="${esc(u.display_name || u.name)}" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`;
      }
    } else if (sseSource) {
      sseSource.close();
      sseSource = null;
    }
  }

  window.SisonkeEnhancements = {
    openGuidedTour,
    renderView,
    enhanceProfileView,
    syncLeafletMap,
    focusMapPoint,
    getUserLocation: () => userLocation,
    searchDiscoverNear: (lat, lng) => {
      userLocation = { lat, lng };
      core()?.switchView?.('discover');
      setTimeout(() => runDiscoverSearch(), 80);
    },
    onAuthStateChanged,
    syncDemoHelper,
    applyTheme,
    getTheme,
    renderNeedsAndStrugglingLineCharts,
    renderRoleOverviewCharts,
  };

  document.addEventListener('DOMContentLoaded', () => {
    initThemeSystem();
    initPasswordVisibility();
    initNotificationBell();

    // Observe workspace visibility changes (login/logout transitions)
    const ws = document.getElementById('workspace');
    if (ws && typeof window.MutationObserver !== 'undefined') {
      const obs = new window.MutationObserver(() => {
        if (!ws.hidden) {
          setTimeout(() => onAuthStateChanged(), 120);
        }
      });
      obs.observe(ws, { attributes: true, attributeFilter: ['hidden'] });
    }
  });
})();

/* Mobile menu bars are position:fixed on small screens (see responsive.css);
   keep the content offset in sync with their real height. */
(function () {
  function measure() {
    var root = document.documentElement;
    var nav = document.querySelector('.front-navbar');
    if (nav && nav.offsetHeight) root.style.setProperty('--front-nav-h', nav.offsetHeight + 'px');
    var bar = document.querySelector('.workspace-mobile-bar');
    if (bar && bar.offsetHeight) root.style.setProperty('--ws-bar-h', bar.offsetHeight + 'px');
  }
  window.addEventListener('resize', measure);
  window.addEventListener('orientationchange', measure);
  window.addEventListener('load', measure);
  document.addEventListener('DOMContentLoaded', measure);
  if (typeof ResizeObserver === 'function') {
    var ro = new ResizeObserver(measure);
    var attach = function () {
      document.querySelectorAll('.front-navbar, .workspace-mobile-bar').forEach(function (n) { ro.observe(n); });
      measure();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', attach); else attach();
  }
  // the workspace bar only has a height once it is shown after sign-in
  setInterval(function () { if (!document.hidden) measure(); }, 4000);
})();
