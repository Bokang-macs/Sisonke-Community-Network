/**
 * Sisonke Community Network
 * Google Maps Platform Interactive Bootstrap & Location Confirmation Widget
 * Uses Maps JavaScript API dynamic importLibrary + AdvancedMarkerElement (DEMO_MAP_ID)
 * paired with server-side Geocoding v4 / Places (New) proxies at /api/geo/confirm-location.
 */
(function () {
  let bootstrapPromise = null;
  let cachedConfigPromise = null;

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function dispatchQuotaExceeded() {
    try {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    } catch {}
  }

  async function getCsrfHeaders() {
    let token = window.SisonkeCore?.state?.csrfToken
      || document.querySelector('meta[name="csrf-token"]')?.getAttribute('content')
      || '';
    if (!token) {
      try {
        const res = await fetch('/api/auth/me', { credentials: 'same-origin' });
        const data = await res.json().catch(() => ({}));
        token = data?.csrfToken || '';
        if (token && window.SisonkeCore?.state) {
          window.SisonkeCore.state.csrfToken = token;
        }
      } catch {
        token = '';
      }
    }
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['X-CSRF-Token'] = token;
    return headers;
  }

  async function getMapsConfig(forceRefresh = false) {
    const coreKey = window.SisonkeCore?.state?.mapsApiKey;
    if (coreKey && !forceRefresh) {
      return { ok: true, mapsEnabled: true, mapsApiKey: coreKey };
    }
    if (!cachedConfigPromise || forceRefresh) {
      cachedConfigPromise = fetch('/api/maps/config', { credentials: 'same-origin' })
        .then((r) => r.json())
        .then((j) => {
          const cfg = {
            ok: Boolean(j?.ok),
            mapsEnabled: Boolean(j?.mapsEnabled && j?.mapsApiKey),
            mapsApiKey: String(j?.mapsApiKey || ''),
            region: String(j?.region || 'ZA'),
            language: String(j?.language || 'en'),
          };
          if (cfg.mapsApiKey && window.SisonkeCore?.state) {
            window.SisonkeCore.state.mapsApiKey = cfg.mapsApiKey;
          }
          return cfg;
        })
        .catch(() => ({ ok: false, mapsEnabled: false, mapsApiKey: '', region: 'ZA', language: 'en' }));
    }
    return cachedConfigPromise;
  }

  function loadBootstrap(apiKey) {
    if (!apiKey) return Promise.reject(new Error('Google Maps API key unavailable'));
    if (window.google?.maps?.importLibrary) return Promise.resolve();
    if (bootstrapPromise) return bootstrapPromise;

    bootstrapPromise = new Promise((resolve, reject) => {
      try {
        ((g) => {
          let h;
          let a;
          let k;
          const p = 'The Google Maps JavaScript API';
          const c = 'google';
          const l = 'importLibrary';
          const q = '__ib__';
          const m = document;
          const b = window;
          const root = b[c] || (b[c] = {});
          const d = root.maps || (root.maps = {});
          const r = new Set();
          const e = new URLSearchParams();
          const u = () =>
            h ||
            (h = new Promise((f, n) => {
              a = m.createElement('script');
              e.set('libraries', [...r] + '');
              for (k in g) e.set(k.replace(/[A-Z]/g, (t) => '_' + t[0].toLowerCase()), g[k]);
              e.set('callback', c + '.maps.' + q);
              a.src = `https://maps.${c}apis.com/maps/api/js?` + e;
              d[q] = f;
              a.onerror = () => (h = n(new Error(p + ' could not load.')));
              a.nonce = m.querySelector('script[nonce]')?.nonce || '';
              m.head.append(a);
            }));
          if (d[l]) {
            resolve();
          } else {
            d[l] = (f, ...n) => r.add(f) && u().then(() => d[l](f, ...n));
            resolve();
          }
        })({ key: apiKey, v: 'weekly', language: 'en', region: 'ZA' });
      } catch (err) {
        reject(err);
      }
    });

    return bootstrapPromise;
  }

  function createPinBadge(labelText, colorHex = '#2b4743') {
    const pin = document.createElement('div');
    pin.style.cssText = [
      `background:${colorHex}`,
      'color:#ffffff',
      'padding:5px 10px',
      'border-radius:999px',
      'font-family:DM Sans,sans-serif',
      'font-size:11px',
      'font-weight:700',
      'border:2px solid #d8a22a',
      'box-shadow:0 3px 10px rgba(0,0,0,0.35)',
      'cursor:grab',
      'white-space:nowrap',
    ].join(';');
    pin.textContent = labelText || 'Confirmed Pin';
    return pin;
  }

  /**
   * Mounts an interactive Google Maps Location Confirmation widget into `mountEl`.
   * Preserves all manually entered Ward, Township, Village, Province, District fields.
   */
  function mountLocationConfirmWidget(opts = {}) {
    const mountEl = typeof opts.mount === 'string' ? document.getElementById(opts.mount) : opts.mount;
    if (!mountEl) return null;

    const uid = `gmp-w-${Math.random().toString(36).slice(2, 8)}`;
    mountEl.innerHTML = `
      <div class="gmp-confirm-panel" id="${uid}-panel">
        <div class="gmp-confirm-header">
          <div>
            <strong>Google Maps Location Verification</strong>
            <div class="meta-line">Confirm your village, township, or ward on Google Maps — drag the pin or click anywhere on the map to fine-tune.</div>
          </div>
          <span id="${uid}-badge" class="gmp-confirm-badge is-unconfirmed">Not yet confirmed</span>
        </div>

        <div class="gmp-confirm-actions">
          <button type="button" id="${uid}-verify-btn" class="btn-teal gmp-action-btn">Confirm on Google Map</button>
          <button type="button" id="${uid}-gemini-btn" class="btn-gold gmp-action-btn">Confirm with Gemini AI</button>
          <button type="button" id="${uid}-gps-btn" class="btn-subtle gmp-action-btn">Center on My GPS</button>
          <button type="button" id="${uid}-toggle-map-btn" class="btn-subtle gmp-action-btn" hidden>Show Map</button>
        </div>

        <div id="${uid}-candidates" class="gmp-candidates-list" hidden></div>

        <div id="${uid}-map-wrap" class="gmp-confirm-map-wrap" hidden>
          <div id="${uid}-map" class="gmp-confirm-map-canvas" aria-label="Interactive Google Map to confirm your location"></div>
          <div class="gmp-confirm-map-tip">Tip: Drag the gold-bordered pin or click anywhere inside your ward/village to set exact coordinates.</div>
        </div>

        <div id="${uid}-summary" class="gmp-confirm-summary" hidden></div>
        <div id="${uid}-gemini-box" class="gmp-gemini-box" hidden aria-live="polite"></div>
      </div>
    `;

    const badgeEl = document.getElementById(`${uid}-badge`);
    const verifyBtn = document.getElementById(`${uid}-verify-btn`);
    const geminiBtn = document.getElementById(`${uid}-gemini-btn`);
    const gpsBtn = document.getElementById(`${uid}-gps-btn`);
    const toggleBtn = document.getElementById(`${uid}-toggle-map-btn`);
    const candidatesEl = document.getElementById(`${uid}-candidates`);
    const mapWrap = document.getElementById(`${uid}-map-wrap`);
    const mapDiv = document.getElementById(`${uid}-map`);
    const summaryEl = document.getElementById(`${uid}-summary`);
    const geminiBoxEl = document.getElementById(`${uid}-gemini-box`);

    let mapInstance = null;
    let markerInstance = null;
    let reverseDebounce = null;
    let lastSelectedCandidate = null;
    let currentZoom = Number(opts.defaultZoom || 13);

    function getRefs() {
      return typeof opts.getInputs === 'function' ? opts.getInputs() || {} : {};
    }

    function readFields() {
      const refs = getRefs();
      const countryRaw = refs.country?.value === '__other__'
        ? refs.countryManual?.value || ''
        : refs.country?.value || '';
      return {
        country_name: String(countryRaw || 'South Africa').trim(),
        province_name: String(refs.province?.value || '').trim(),
        district_name: String(refs.district?.value || '').trim(),
        ward_name: String(refs.ward?.value || '').trim(),
        township_name: String(refs.township?.value || '').trim(),
        village_name: String(refs.village?.value || '').trim(),
        settlement_name: String(refs.settlement?.value || '').trim(),
        lat: refs.lat?.value ? Number(refs.lat.value) : null,
        lng: refs.lng?.value ? Number(refs.lng.value) : null,
        place_id: String(refs.placeId?.value || '').trim(),
        formatted_address: String(refs.formattedAddress?.value || '').trim(),
        location_confirmed: refs.confirmed?.value === '1' || refs.confirmed?.value === 'true',
        granularity: String(refs.granularity?.value || '').trim(),
        gemini_verified: refs.geminiVerified?.value === '1' || refs.geminiVerified?.value === 'true',
        gemini_verification_note: String(refs.geminiNote?.value || '').trim(),
      };
    }

    function writeHiddenConfirmation({ lat, lng, place_id, formatted_address, confirmed, granularity }) {
      const refs = getRefs();
      if (refs.lat && Number.isFinite(Number(lat))) refs.lat.value = Number(lat).toFixed(6);
      if (refs.lng && Number.isFinite(Number(lng))) refs.lng.value = Number(lng).toFixed(6);
      if (refs.placeId) refs.placeId.value = String(place_id || '');
      if (refs.formattedAddress) refs.formattedAddress.value = String(formatted_address || '');
      if (refs.confirmed) refs.confirmed.value = confirmed ? '1' : '0';
      if (refs.granularity) refs.granularity.value = String(granularity || '');
      if (typeof opts.onChange === 'function') {
        opts.onChange({ lat, lng, place_id, formatted_address, confirmed, granularity });
      }
    }

    function writeGeminiConfirmation({ verified, note }) {
      const refs = getRefs();
      if (refs.geminiVerified) refs.geminiVerified.value = verified ? '1' : '0';
      if (refs.geminiNote) refs.geminiNote.value = String(note || '').trim().slice(0, 500);
      if (typeof opts.onChange === 'function') {
        opts.onChange({ gemini_verified: Boolean(verified), gemini_verification_note: String(note || '').slice(0, 500) });
      }
    }

    function renderGeminiResult(data) {
      if (!geminiBoxEl) return;
      geminiBoxEl.hidden = false;
      geminiBoxEl.innerHTML = '';

      if (!data?.ok) {
        const errWrap = document.createElement('div');
        errWrap.className = 'gmp-gemini-error';
        const title = document.createElement('strong');
        title.textContent = 'Gemini Location Verification Unavailable';
        const msg = document.createElement('div');
        msg.className = 'meta-line';
        msg.textContent = data?.error || 'Could not verify location with Gemini API right now.';
        errWrap.append(title, msg);
        geminiBoxEl.appendChild(errWrap);
        return;
      }

      const head = document.createElement('div');
      head.className = 'gmp-gemini-head';
      const titleWrap = document.createElement('div');
      const strong = document.createElement('strong');
      strong.textContent = 'Gemini AI + Google Maps Verification';
      titleWrap.appendChild(strong);
      if (data.query) {
        const qLine = document.createElement('span');
        qLine.className = 'meta-line';
        qLine.style.marginLeft = '8px';
        qLine.textContent = `(${data.query})`;
        titleWrap.appendChild(qLine);
      }

      const pill = document.createElement('span');
      pill.className = 'gmp-confirm-badge is-confirmed';
      pill.textContent = data.maps_grounded ? 'Grounded in Google Maps' : 'Gemini Verified';
      head.append(titleWrap, pill);

      const textBlock = document.createElement('div');
      textBlock.className = 'gmp-gemini-text';
      const paragraphs = String(data.confirmation_text || '').split(/\n+/).map((l) => l.trim()).filter(Boolean);
      for (const pText of paragraphs) {
        const p = document.createElement('p');
        p.textContent = pText;
        textBlock.appendChild(p);
      }

      geminiBoxEl.append(head, textBlock);

      const sources = Array.isArray(data.maps_sources) ? data.maps_sources : [];
      if (sources.length) {
        const srcWrap = document.createElement('div');
        srcWrap.className = 'gmp-gemini-sources';
        const srcLabel = document.createElement('div');
        srcLabel.className = 'meta-line';
        srcLabel.style.fontWeight = '600';
        srcLabel.textContent = 'Google Maps Grounding Sources:';
        srcWrap.appendChild(srcLabel);

        const linkRow = document.createElement('div');
        linkRow.className = 'gmp-cand-chips';
        for (const s of sources) {
          if (s.uri) {
            const a = document.createElement('a');
            a.className = 'gmp-gemini-source-link';
            a.href = s.uri;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            a.textContent = `${s.title || 'View on Google Maps'} ↗`;
            linkRow.appendChild(a);
          } else if (s.title) {
            const span = document.createElement('span');
            span.className = 'gmp-gemini-source-link';
            span.textContent = s.title;
            linkRow.appendChild(span);
          }
        }
        srcWrap.appendChild(linkRow);
        geminiBoxEl.appendChild(srcWrap);
      }
    }

    async function runGeminiConfirm({ overrideCandidate = null } = {}) {
      const fields = readFields();
      const anyLocal = fields.settlement_name || fields.village_name || fields.township_name || fields.ward_name || fields.district_name || fields.province_name || fields.formatted_address;
      const lat = overrideCandidate?.lat ?? fields.lat;
      const lng = overrideCandidate?.lng ?? fields.lng;
      const hasCoords = Number.isFinite(Number(lat)) && Number.isFinite(Number(lng)) && Number(lat) !== 0 && Number(lng) !== 0;

      if (!anyLocal && !hasCoords) {
        updateBadge('is-warning', 'Enter your village, township, ward, or province first');
        return null;
      }

      if (geminiBtn) {
        geminiBtn.disabled = true;
        geminiBtn.textContent = 'Verifying with Gemini...';
      }
      if (geminiBoxEl) {
        geminiBoxEl.hidden = false;
        geminiBoxEl.innerHTML = `<div class="meta-line">Checking location &amp; nearby public landmarks with Google Gemini + Maps Grounding...</div>`;
      }

      try {
        const res = await fetch('/api/geo/gemini-confirm', {
          method: 'POST',
          credentials: 'same-origin',
          headers: await getCsrfHeaders(),
          body: JSON.stringify({
            country_name: fields.country_name,
            province_name: fields.province_name,
            district_name: fields.district_name,
            ward_name: fields.ward_name,
            township_name: fields.township_name,
            village_name: fields.village_name,
            settlement_name: fields.settlement_name,
            formatted_address: overrideCandidate?.formatted_address || fields.formatted_address,
            lat: hasCoords ? Number(lat) : null,
            lng: hasCoords ? Number(lng) : null,
          }),
        });
        const data = await res.json().catch(() => ({ ok: false, error: 'Invalid response from Gemini service.' }));
        if (!res.ok || !data?.ok) {
          writeGeminiConfirmation({ verified: false, note: '' });
          renderGeminiResult({ ok: false, error: data?.error || `Gemini verification unavailable (HTTP ${res.status}).` });
          return null;
        }
        writeGeminiConfirmation({
          verified: true,
          note: String(data.confirmation_text || '').replace(/\s+/g, ' ').trim().slice(0, 500),
        });
        renderGeminiResult(data);
        return data;
      } catch (err) {
        writeGeminiConfirmation({ verified: false, note: '' });
        renderGeminiResult({ ok: false, error: err?.message || 'Could not reach Gemini verification endpoint.' });
        return null;
      } finally {
        if (geminiBtn) {
          geminiBtn.disabled = false;
          geminiBtn.textContent = 'Confirm with Gemini AI';
        }
      }
    }

    function updateBadge(stateType, text) {
      if (!badgeEl) return;
      badgeEl.className = `gmp-confirm-badge ${stateType}`;
      badgeEl.textContent = text;
    }

    function renderSummary(candidate, meta = {}) {
      if (!summaryEl) return;
      if (!candidate || !Number.isFinite(Number(candidate.lat)) || !Number.isFinite(Number(candidate.lng))) {
        summaryEl.hidden = true;
        return;
      }
      lastSelectedCandidate = candidate;
      const detectedProv = candidate.extracted?.province || '';
      const detectedDistrict = candidate.extracted?.district || '';
      const hasExtractedSuggestion = Boolean(detectedProv || detectedDistrict);
      summaryEl.hidden = false;
      summaryEl.innerHTML = `
        <div class="gmp-summary-row">
          <div>
            <strong>${candidate.place_id ? 'Confirmed Google Maps Match' : 'Pinned Location Coordinates'}</strong>
            <div class="gmp-summary-address">${esc(candidate.formatted_address || candidate.display_name || `${Number(candidate.lat).toFixed(5)}, ${Number(candidate.lng).toFixed(5)}`)}</div>
            <div class="meta-line tabular">
              GPS: ${Number(candidate.lat).toFixed(5)}, ${Number(candidate.lng).toFixed(5)}
              ${candidate.granularity ? ` · Precision: ${esc(candidate.granularity)}` : ''}
              ${candidate.place_id ? ` · Place verified` : ''}
            </div>
            ${meta.nearest_community ? `<div class="meta-line">Nearest Sisonke community: <strong>${esc(meta.nearest_community.name)}</strong> (${meta.nearest_community.distance_km} km)</div>` : ''}
            ${meta.nearest_hub ? `<div class="meta-line">Nearest relief hub: <strong>${esc(meta.nearest_hub.name)}</strong> (${meta.nearest_hub.distance_km} km)</div>` : ''}
          </div>
          ${hasExtractedSuggestion ? `
            <button type="button" id="${uid}-apply-admin-btn" class="btn-subtle gmp-apply-btn" title="Copy detected Province and District without changing your Ward/Township/Village">
              Fill Province / District
            </button>
          ` : ''}
        </div>
      `;

      document.getElementById(`${uid}-apply-admin-btn`)?.addEventListener('click', () => {
        const refs = getRefs();
        if (detectedProv && refs.province) refs.province.value = detectedProv;
        if (detectedDistrict && refs.district) refs.district.value = detectedDistrict;
        const suggestedName = candidate.extracted?.locality || '';
        if (suggestedName && refs.settlement && !refs.settlement.value.trim()) {
          refs.settlement.value = suggestedName;
        }
        window.SisonkeCore?.toast?.('Applied detected province/district while keeping your manual settlement names.');
      });
    }

    async function ensureInteractiveMap(centerLat, centerLng, labelText = 'Selected Location') {
      const latNum = Number(centerLat);
      const lngNum = Number(centerLng);
      if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) return null;

      mapWrap.hidden = false;
      if (toggleBtn) {
        toggleBtn.hidden = false;
        toggleBtn.textContent = 'Hide Map';
      }

      const cfg = await getMapsConfig();
      if (!cfg.mapsEnabled || !cfg.mapsApiKey) {
        if (typeof window.L !== 'undefined') {
          if (!mapDiv._leafletMap) {
            mapDiv.innerHTML = '';
            mapDiv.style.minHeight = mapDiv.style.minHeight || '260px';
            const lMap = window.L.map(mapDiv, { zoomControl: true }).setView([latNum, lngNum], Math.max(currentZoom || 12, 11));
            const osm = window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
              maxZoom: 19,
              attribution: '&copy; OpenStreetMap contributors',
            }).addTo(lMap);
            const sat = window.L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
              maxZoom: 19,
              attribution: 'Esri Satellite',
            });
            window.L.control.layers({ 'Street Map': osm, 'Satellite': sat }).addTo(lMap);
            const lMarker = window.L.marker([latNum, lngNum], { draggable: true }).addTo(lMap);
            lMarker.bindPopup(esc(labelText || 'Drag pin or click map to set location')).openPopup();
            lMarker.on('dragend', () => {
              const p = lMarker.getLatLng();
              scheduleReverseConfirm(p.lat, p.lng);
            });
            lMap.on('click', (ev) => {
              lMarker.setLatLng(ev.latlng);
              scheduleReverseConfirm(ev.latlng.lat, ev.latlng.lng);
            });
            mapDiv._leafletMap = lMap;
            mapDiv._leafletMarker = lMarker;
            setTimeout(() => lMap.invalidateSize(), 120);
          } else {
            mapDiv._leafletMap.setView([latNum, lngNum], Math.max(mapDiv._leafletMap.getZoom() || 12, 11));
            mapDiv._leafletMarker.setLatLng([latNum, lngNum]);
            setTimeout(() => mapDiv._leafletMap.invalidateSize(), 80);
          }
          return mapDiv._leafletMap;
        }
        mapDiv.innerHTML = `
          <div class="gmp-no-key-fallback">
            <strong>Coordinates pinned (${latNum.toFixed(5)}, ${lngNum.toFixed(5)})</strong>
            <p class="meta-line" style="margin:4px 0 0">Map library loading. Coordinates remain saved.</p>
          </div>
        `;
        return null;
      }

      await loadBootstrap(cfg.mapsApiKey);
      const [{ Map }, { AdvancedMarkerElement }] = await Promise.all([
        google.maps.importLibrary('maps'),
        google.maps.importLibrary('marker'),
      ]);

      const pos = { lat: latNum, lng: lngNum };
      if (!mapInstance) {
        mapInstance = new Map(mapDiv, {
          center: pos,
          zoom: currentZoom,
          mapId: 'DEMO_MAP_ID',
          gestureHandling: 'greedy',
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
        });

        markerInstance = new AdvancedMarkerElement({
          map: mapInstance,
          position: pos,
          gmpDraggable: true,
          title: labelText || 'Drag pin to exact village, township, or ward',
        });
        markerInstance.append(createPinBadge(labelText));

        markerInstance.addListener('dragend', () => {
          const p = markerInstance.position;
          const nextLat = typeof p.lat === 'function' ? p.lat() : Number(p.lat);
          const nextLng = typeof p.lng === 'function' ? p.lng() : Number(p.lng);
          scheduleReverseConfirm(nextLat, nextLng);
        });

        mapInstance.addListener('click', (ev) => {
          if (!ev?.latLng) return;
          const nextLat = ev.latLng.lat();
          const nextLng = ev.latLng.lng();
          markerInstance.position = { lat: nextLat, lng: nextLng };
          scheduleReverseConfirm(nextLat, nextLng);
        });
      } else {
        mapInstance.panTo(pos);
        if ((mapInstance.getZoom() || 5) < 11) mapInstance.setZoom(13);
        markerInstance.position = pos;
        markerInstance.innerHTML = '';
        markerInstance.append(createPinBadge(labelText));
      }
      return mapInstance;
    }

    function scheduleReverseConfirm(lat, lng) {
      clearTimeout(reverseDebounce);
      updateBadge('is-loading', 'Confirming dragged pin...');
      writeHiddenConfirmation({
        lat,
        lng,
        place_id: '',
        formatted_address: `${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`,
        confirmed: true,
        granularity: 'USER_PIN',
      });
      reverseDebounce = setTimeout(async () => {
        try {
          const fields = readFields();
          const res = await fetch('/api/geo/confirm-location', {
            method: 'POST',
            credentials: 'same-origin',
            headers: await getCsrfHeaders(),
            body: JSON.stringify({
              mode: 'reverse',
              lat,
              lng,
              country_name: fields.country_name,
            }),
          });
          const data = await res.json().catch(() => ({ ok: false }));
          if (res.status === 429 || data?.quotaExceeded || data?.error?.status === 'RESOURCE_EXHAUSTED') {
            dispatchQuotaExceeded();
            updateBadge('is-warning', 'Quota limit reached · GPS pin saved');
            renderSummary({
              lat,
              lng,
              formatted_address: `${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`,
              granularity: 'USER_PIN',
            });
            return;
          }
          if (data?.ok && data.selected) {
            const sel = data.selected;
            writeHiddenConfirmation({
              lat: Number(lat),
              lng: Number(lng),
              place_id: sel.place_id || '',
              formatted_address: sel.formatted_address || `${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`,
              confirmed: true,
              granularity: sel.granularity || 'USER_PIN',
            });
            updateBadge('is-confirmed', data.google_confirmed ? 'Confirmed on Google Maps' : 'GPS Pin Confirmed');
            renderSummary(
              { ...sel, lat: Number(lat), lng: Number(lng) },
              { nearest_hub: data.nearest_hub, nearest_community: data.nearest_community }
            );
          }
        } catch {
          updateBadge('is-confirmed', 'Pin coordinates saved');
        }
      }, 360);
    }

    async function selectCandidate(cand, meta = {}) {
      if (!cand) return;
      const label = cand.extracted?.locality || cand.display_name?.split(',')[0] || 'Confirmed';
      writeHiddenConfirmation({
        lat: cand.lat,
        lng: cand.lng,
        place_id: cand.place_id || '',
        formatted_address: cand.formatted_address || cand.display_name || '',
        confirmed: true,
        granularity: cand.granularity || 'APPROXIMATE',
      });
      updateBadge('is-confirmed', 'Confirmed on Google Maps');
      renderSummary(cand, meta);
      await ensureInteractiveMap(cand.lat, cand.lng, label);
    }

    async function runForwardConfirm() {
      const fields = readFields();
      const anyLocal = fields.settlement_name || fields.village_name || fields.township_name || fields.ward_name || fields.district_name || fields.province_name;
      if (!anyLocal) {
        updateBadge('is-warning', 'Enter your village, township, ward, or province first');
        return;
      }

      verifyBtn.disabled = true;
      verifyBtn.textContent = 'Checking Google Maps...';
      updateBadge('is-loading', 'Searching Google Maps...');
      candidatesEl.hidden = true;

      try {
        const res = await fetch('/api/geo/confirm-location', {
          method: 'POST',
          credentials: 'same-origin',
          headers: await getCsrfHeaders(),
          body: JSON.stringify({
            mode: 'forward',
            force_forward: true,
            country_name: fields.country_name,
            province_name: fields.province_name,
            district_name: fields.district_name,
            ward_name: fields.ward_name,
            township_name: fields.township_name,
            village_name: fields.village_name,
            settlement_name: fields.settlement_name,
          }),
        });
        const data = await res.json().catch(() => ({ ok: false }));
        if (res.status === 429 || data?.quotaExceeded || data?.error?.status === 'RESOURCE_EXHAUSTED') {
          dispatchQuotaExceeded();
          updateBadge('is-warning', 'Google Maps quota reached — try GPS or retry shortly');
          return;
        }
        const candidates = Array.isArray(data?.candidates) ? data.candidates : [];
        if (!candidates.length) {
          updateBadge('is-warning', 'No exact match found — drag the map pin manually or broaden spelling');
          summaryEl.hidden = false;
          summaryEl.innerHTML = `<div class="meta-line">No exact Google Maps match for "<strong>${esc(data?.query || anyLocal)}</strong>". Use <strong>Center on My GPS</strong> or drop the pin manually on the map; your manual ward/township/village names will still be saved.</div>`;
          const fallbackLat = Number.isFinite(fields.lat) ? fields.lat : -25.7479;
          const fallbackLng = Number.isFinite(fields.lng) ? fields.lng : 28.2293;
          await ensureInteractiveMap(fallbackLat, fallbackLng, anyLocal);
          return;
        }

        if (candidates.length > 1) {
          candidatesEl.hidden = false;
          candidatesEl.innerHTML = `
            <div class="meta-line" style="margin-bottom:4px"><strong>Select closest Google Maps match (${candidates.length} found):</strong></div>
            <div class="gmp-cand-chips">
              ${candidates
                .slice(0, 4)
                .map(
                  (c, idx) => `<button type="button" class="gmp-cand-chip ${idx === 0 ? 'is-selected' : ''}" data-cand-idx="${idx}">${esc(c.formatted_address || c.display_name)}</button>`
                )
                .join('')}
            </div>
          `;
          candidatesEl.querySelectorAll('[data-cand-idx]').forEach((btn) => {
            btn.addEventListener('click', () => {
              candidatesEl.querySelectorAll('[data-cand-idx]').forEach((b) => b.classList.remove('is-selected'));
              btn.classList.add('is-selected');
              selectCandidate(candidates[Number(btn.dataset.candIdx)], {
                nearest_hub: data.nearest_hub,
                nearest_community: data.nearest_community,
              });
            });
          });
        }

        await selectCandidate(candidates[0], {
          nearest_hub: data.nearest_hub,
          nearest_community: data.nearest_community,
        });
        // Also run Gemini + Maps Grounding verification in parallel/sequence so both Google services verify the area
        runGeminiConfirm({ overrideCandidate: candidates[0] }).catch(() => {});
      } catch (err) {
        updateBadge('is-warning', err?.message || 'Could not reach location service');
      } finally {
        verifyBtn.disabled = false;
        verifyBtn.textContent = 'Confirm on Google Map';
      }
    }

    verifyBtn?.addEventListener('click', runForwardConfirm);
    geminiBtn?.addEventListener('click', () => runGeminiConfirm());

    gpsBtn?.addEventListener('click', () => {
      if (!navigator.geolocation) {
        updateBadge('is-warning', 'Device GPS not available');
        return;
      }
      gpsBtn.disabled = true;
      updateBadge('is-loading', 'Reading device GPS...');
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          gpsBtn.disabled = false;
          const lat = Number(pos.coords.latitude);
          const lng = Number(pos.coords.longitude);
          await ensureInteractiveMap(lat, lng, 'My GPS Pin');
          scheduleReverseConfirm(lat, lng);
        },
        () => {
          gpsBtn.disabled = false;
          updateBadge('is-warning', 'GPS permission declined — use "Confirm on Google Map" instead');
        },
        { timeout: 7000 }
      );
    });

    toggleBtn?.addEventListener('click', () => {
      const nextHidden = !mapWrap.hidden;
      mapWrap.hidden = nextHidden;
      toggleBtn.textContent = nextHidden ? 'Show Map' : 'Hide Map';
    });

    // Mark edited manually if user changes manual inputs after confirming
    const refs = getRefs();
    [refs.ward, refs.township, refs.village, refs.settlement, refs.province, refs.district].forEach((input) => {
      input?.addEventListener('input', () => {
        if (lastSelectedCandidate) {
          updateBadge('is-edited', 'Edited · click Confirm on Google Map to re-check');
        }
      });
    });

    // Hydrate initial confirmed state if coords are already saved
    const init = readFields();
    if (Number.isFinite(init.lat) && Number.isFinite(init.lng) && init.lat !== 0 && init.lng !== 0) {
      updateBadge(init.location_confirmed ? 'is-confirmed' : 'is-edited', init.location_confirmed ? 'Confirmed on Google Maps' : 'Saved Coordinates');
      renderSummary({
        lat: init.lat,
        lng: init.lng,
        place_id: init.place_id,
        formatted_address: init.formatted_address || `${init.lat.toFixed(5)}, ${init.lng.toFixed(5)}`,
        granularity: init.granularity || 'SAVED',
      });
      if (opts.autoShowMapIfConfirmed !== false) {
        ensureInteractiveMap(init.lat, init.lng, init.settlement_name || init.village_name || 'Saved Location').catch(() => {});
      }
    }
    if (init.gemini_verified && init.gemini_verification_note) {
      renderGeminiResult({
        ok: true,
        query: [init.village_name, init.township_name, init.ward_name, init.province_name, init.country_name].filter(Boolean).join(', '),
        confirmation_text: init.gemini_verification_note,
        maps_sources: [],
        maps_grounded: true,
      });
    }

    return {
      confirmNow: runForwardConfirm,
      confirmWithGemini: runGeminiConfirm,
      showAt: ensureInteractiveMap,
      destroy: () => {
        clearTimeout(reverseDebounce);
        markerInstance = null;
        mapInstance = null;
      },
    };
  }

  window.SisonkeGoogleMaps = {
    getMapsConfig,
    loadBootstrap,
    mountLocationConfirmWidget,
    dispatchQuotaExceeded,
  };
})();
