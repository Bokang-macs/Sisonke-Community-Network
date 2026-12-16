// Two-Tier Google Maps Quota & Auth Failure Detection
window.gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};
(() => {
  const origError = console.error;
  console.error = (...args) => {
    origError.apply(console, args);
    const msg = args.map((a) => String(a)).join(' ');
    if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
  };
})();

const PER_PAGE = 15;

const state = {
  csrfToken: '',
  mapsApiKey: '',
  user: null,
  permissions: [],
  allowedViews: ['overview', 'profile'],
  switchableRoles: [],
  roleLabels: {},
  data: null,
  view: 'overview',
  filters: { search: '', country: '', status: '', quick: 'all' },
  donationFilters: { query: '', status: '' },
  pages: {},
  selectedCommunityId: null,
  aiAnswer: '',
  aiError: '',
  aiLoading: false,
  matchAiAnswer: '',
  matchPlan: null,
  matchAiSource: '',
  matchAiLoading: false,
  demoMode: false,
  realtimeAnalysis: null,
  realtimeTimer: null,
};

let googleMapsReadyPromise = null;
let googleMapInstance = null;
let googleInfoWindow = null;
let googleMarkers = [];
let googleRadiusCircle = null;
let googleIdentifiedMarker = null;
let googleCachedOrgLocations = null;
let googleWorkspaceClickBound = false;
let googleWorkspaceFittedOnce = false;

const el = (id) => document.getElementById(id);

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

// Count-up numbers and chart motion live in /js/liveMotion.js (loaded before this file runs).
window.SisonkeAnimations = window.SisonkeAnimations || {};

// The server sends role permissions such as "submit_request"; the pages ask for dotted names.
const PERMISSION_ALIASES = {
  'assistance.request': ['submit_request'],
  // Admin-only: without these the Approve / Reject / Confirm Delivery / Post Assignment controls never appeared.
  'matching.view': ['review_requests'],
  'matching.decide': ['review_requests'],
  'distributions.manage': ['review_requests'],
  'volunteers.assign': ['assign_volunteers'],
};

function can(perm) {
  if (state.permissions.includes('*') || state.permissions.includes(perm)) return true;
  return (PERMISSION_ALIASES[perm] || []).some((alias) => state.permissions.includes(alias));
}

function toast(msg, kind) {
  const box = el('toast-banner');
  if (!box) return;
  box.textContent = msg;
  box.classList.toggle('is-success', kind === 'success');
  box.hidden = false;
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    box.hidden = true;
  }, 4500);
}

function paginateList(items, key, perPage = PER_PAGE) {
  const arr = Array.isArray(items) ? items : [];
  const total = arr.length;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const cur = Math.min(totalPages, Math.max(1, Number(state.pages[key] || 1)));
  state.pages[key] = cur;
  const startIdx = (cur - 1) * perPage;
  const slice = arr.slice(startIdx, startIdx + perPage);
  return {
    slice,
    page: cur,
    perPage,
    totalPages,
    total,
    start: total ? startIdx + 1 : 0,
    end: total ? startIdx + slice.length : 0,
  };
}

function renderPaginationBar(meta, key) {
  if (!meta || meta.total === 0) return '';
  if (meta.totalPages <= 1) {
    return `<div class="pagination-bar"><span class="pagination-meta">Showing ${meta.start}–${meta.end} of ${meta.total} (${meta.perPage} per page)</span></div>`;
  }
  const p = meta.page;
  const tp = meta.totalPages;
  const nums = [];
  const push = (n) => { if (!nums.includes(n) && n >= 1 && n <= tp) nums.push(n); };
  push(1);
  for (let i = p - 2; i <= p + 2; i++) push(i);
  push(tp);
  nums.sort((a, b) => a - b);

  let btns = `<button type="button" class="page-btn" data-pg-key="${esc(key)}" data-pg-num="${p - 1}" ${p <= 1 ? 'disabled' : ''}>Previous</button>`;
  let prevN = 0;
  for (const n of nums) {
    if (prevN && n - prevN > 1) btns += `<span class="page-ellipsis">…</span>`;
    btns += `<button type="button" class="page-btn ${n === p ? 'is-active' : ''}" data-pg-key="${esc(key)}" data-pg-num="${n}">${n}</button>`;
    prevN = n;
  }
  btns += `<button type="button" class="page-btn" data-pg-key="${esc(key)}" data-pg-num="${p + 1}" ${p >= tp ? 'disabled' : ''}>Next</button>`;

  return `
    <div class="pagination-bar">
      <span class="pagination-meta">Showing ${meta.start}–${meta.end} of ${meta.total} · Page ${p} of ${tp} (${meta.perPage} per page)</span>
      <div class="pagination-controls">${btns}</div>
    </div>
  `;
}

function bindPagination(rootEl, rerenderMapOrFn) {
  if (!rootEl) return;
  rootEl.querySelectorAll('[data-pg-key][data-pg-num]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      const key = btn.dataset.pgKey;
      const num = Number(btn.dataset.pgNum);
      if (!key || !Number.isFinite(num)) return;
      state.pages[key] = Math.max(1, num);
      if (typeof rerenderMapOrFn === 'function') {
        rerenderMapOrFn(key, state.pages[key]);
      } else if (rerenderMapOrFn && typeof rerenderMapOrFn[key] === 'function') {
        rerenderMapOrFn[key](state.pages[key]);
      } else {
        renderCurrentView();
      }
    });
  });
}

async function downloadExportFile(url, { method = 'GET', body = null, filename = 'sisonke-export' } = {}) {
  const wantsPdf = /\.pdf$/i.test(filename);
  const wantsExcel = /\.xlsx?$/i.test(filename);
  const printWindow = wantsPdf ? window.open('', '_blank') : null;
  if (wantsPdf && !printWindow) {
    toast('Allow the report preview pop-up to print or save this branded PDF.');
    return false;
  }
  try {
    const m = method.toUpperCase();
    if (m !== 'GET' && !state.csrfToken) {
      const meRes = await fetch('/api/auth/me', { credentials: 'same-origin' });
      const meJson = await meRes.json().catch(() => null);
      if (meJson?.csrfToken) state.csrfToken = meJson.csrfToken;
    }
    const headers = {};
    if (body !== null && body !== undefined) headers['Content-Type'] = 'application/json';
    if (state.csrfToken) headers['X-CSRF-Token'] = state.csrfToken;
    const res = await fetch(url, {
      method: m,
      credentials: 'same-origin',
      headers,
      body: body !== null && body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => null);
      printWindow?.close();
      toast(errJson?.error || `Export failed (HTTP ${res.status}).`);
      return false;
    }
    const blob = await res.blob();
    if (wantsPdf) {
      const raw = await blob.text();
      const rows = parseExportContent(raw);
      const logoPath = window.SisonkeAsset ? window.SisonkeAsset('assets/images/logo.png') : '/assets/images/logo.png';
      const logoUrl = new URL(logoPath, window.location.href).href;
      const title = String(filename).replace(/\.pdf$/i, '').replace(/[-_]+/g, ' ');
      printWindow.document.open();
      printWindow.document.write(brandedPrintDocument(title, rows, logoUrl));
      printWindow.document.close();
      let printStarted = false;
      const startPrint = () => {
        if (printStarted || printWindow.closed) return;
        printStarted = true;
        printWindow.focus();
        printWindow.print();
      };
      printWindow.addEventListener('load', () => setTimeout(startPrint, 350), { once: true });
      setTimeout(startPrint, 900);
      toast('Branded report opened. Choose “Save as PDF” in the print window.');
      return true;
    }
    if (wantsExcel) {
      const rows = parseExportContent(await blob.text());
      const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><table border="1"><tbody>${rows.map((record) => `<tr>${record.map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></body></html>`;
      const excelBlob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8' });
      const excelUrl = URL.createObjectURL(excelBlob);
      const excelLink = document.createElement('a');
      const excelName = (filename || 'sisonke-export.xlsx').replace(/\.xlsx?$/i, '.xls');
      excelLink.href = excelUrl;
      excelLink.download = excelName;
      document.body.appendChild(excelLink);
      excelLink.click();
      excelLink.remove();
      setTimeout(() => URL.revokeObjectURL(excelUrl), 2500);
      toast(`Downloaded Excel-readable ${excelName}`);
      return true;
    }
    const disp = res.headers.get('Content-Disposition') || '';
    const match = disp.match(/filename\*?=(?:UTF-8''|")?([^";\n]+)/i);
    const resolvedName = match ? decodeURIComponent(match[1].replace(/"/g, '').trim()) : filename;
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = resolvedName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objUrl), 2500);
    toast(`Downloaded ${resolvedName}`);
    return true;
  } catch (err) {
    printWindow?.close();
    toast(err.message || 'Export download failed.');
    return false;
  }
}

function parseExportCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const input = String(text || '').replace(/^\uFEFF/, '');
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (char === '"' && quoted && input[i + 1] === '"') { cell += '"'; i++; }
    else if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) { row.push(cell); cell = ''; }
    else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && input[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((part) => part !== '')) rows.push(row);
      row = [];
    } else cell += char;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

function parseExportContent(text) {
  try {
    const parsed = JSON.parse(String(text || ''));
    const source = parsed.popiaExport || parsed.report || parsed;
    if (source?.table?.columns && Array.isArray(source.table.rows)) return [source.table.columns, ...source.table.rows];
    return [['Field', 'Value'], ...Object.entries(source).map(([key, value]) => [key, typeof value === 'string' ? value : JSON.stringify(value)])];
  } catch {
    return parseExportCsv(text);
  }
}

function brandedPrintDocument(title, rows, logoUrl) {
  const safe = (value) => esc(value);
  const head = rows[0] || ['Sisonke Community Network Report'];
  const bodyRows = rows.slice(1);
  return `<!doctype html><html><head><meta charset="utf-8"><title>${safe(title)}</title><style>
    @page{size:A4 landscape;margin:16mm}*{box-sizing:border-box}body{font:12px Arial,sans-serif;color:#17272b;margin:0;position:relative}
    body:before{content:"";position:fixed;inset:12%;z-index:0;background:url('${safe(logoUrl)}') center/contain no-repeat;opacity:.055;pointer-events:none}
    header{display:flex;align-items:center;gap:16px;border-bottom:4px solid #14968c;padding:0 0 12px;margin-bottom:18px}
    header img{width:60px;height:60px;object-fit:contain}header h1{margin:0;color:#102238;font-size:21px;text-transform:capitalize}header p{margin:4px 0 0;color:#53666a}
    header,table,footer{position:relative;z-index:1}
    table{width:100%;border-collapse:collapse;break-inside:auto}thead{display:table-header-group}th{background:#102238;color:white;text-align:left}th,td{border:1px solid #cbd5d8;padding:7px 9px;vertical-align:top;overflow-wrap:anywhere}tr{break-inside:avoid}tbody tr:nth-child(even){background:#f1f8f7}
    footer{margin-top:18px;padding-top:8px;border-top:1px solid #d5dddd;color:#647476;font-size:10px}@media print{body:before{position:fixed}}
  </style></head><body><header><img src="${safe(logoUrl)}" alt="Sisonke logo"><div><h1>${safe(title)}</h1><p>Sisonke Community Network · Together We Build Stronger Communities · ${safe(new Date().toLocaleString())}</p></div></header><table><thead><tr>${head.map((cell) => `<th>${safe(cell)}</th>`).join('')}</tr></thead><tbody>${bodyRows.map((record) => `<tr>${record.map((cell) => `<td>${safe(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table><footer>Official Sisonke Community Network report · Private information is limited to the signed-in administrator.</footer></body></html>`;
}

async function fetchApiWithRetry(url, options = {}, timeoutMs = 45000) {
  const target = new URL(url, window.location.href);
  const retryableGet = (options.method || 'GET').toUpperCase() === 'GET' && target.origin === window.location.origin && target.pathname.startsWith('/api/');
  let attempt = 0;
  while (true) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response;
    try {
      response = await fetch(target.href, { credentials: 'same-origin', ...options, signal: options.signal || controller.signal });
    } catch (error) {
      clearTimeout(timer);
      if (retryableGet && attempt === 0 && error.name !== 'AbortError') {
        attempt++;
        await new Promise((resolve) => setTimeout(resolve, 350));
        continue;
      }
      if (error.name === 'AbortError') throw new Error('The request timed out. Check your connection and try again.');
      throw new Error('Could not reach Sisonke. Check your connection and try again.');
    }
    clearTimeout(timer);
    if (retryableGet && attempt === 0 && [502, 503, 504].includes(response.status)) {
      attempt++;
      await new Promise((resolve) => setTimeout(resolve, 350));
      continue;
    }
    return response;
  }
}

async function api(url, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  if (method !== 'GET' && !state.csrfToken) {
    const meRes = await fetchApiWithRetry('/api/auth/me', { method: 'GET' }, 12000);
    const meJson = await meRes.json().catch(() => null);
    if (meJson?.csrfToken) state.csrfToken = meJson.csrfToken;
  }
  const headers = { ...(options.headers || {}) };
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  if (options.body !== undefined && options.body !== null && !isFormData && !headers['Content-Type'] && !headers['content-type']) headers['Content-Type'] = 'application/json';
  if (state.csrfToken) headers['X-CSRF-Token'] = state.csrfToken;
  const { _csrfRetried, timeoutMs, ...fetchOptions } = options;
  const res = await fetchApiWithRetry(url, { ...fetchOptions, headers }, timeoutMs || (url.includes('/ai/assistant') ? 42000 : 45000));
  const rawBody = await res.text().catch(() => '');
  let json;
  try {
    json = JSON.parse(rawBody);
  } catch {
    const looksLikeHostChallenge = /aes\.js|requires javascript|__test/i.test(rawBody);
    json = {
      ok: false,
      error: looksLikeHostChallenge
        ? 'The hosting security check interrupted the request. Please reload the page and try again.'
        : (res.status >= 500
          ? `The server had a problem (HTTP ${res.status}). Open /api/health to see if the database is connected.`
          : `Unexpected server response (HTTP ${res.status}).`),
    };
  }
  if (json?.csrfToken) {
    state.csrfToken = json.csrfToken;
  }
  if (
    res.status === 403 &&
    !options._csrfRetried &&
    typeof json?.error === 'string' &&
    json.error.toLowerCase().includes('csrf')
  ) {
    const meRes = await fetchApiWithRetry('/api/auth/me', { method: 'GET' }, 12000);
    const meJson = await meRes.json().catch(() => null);
    if (meJson?.csrfToken) {
      state.csrfToken = meJson.csrfToken;
      return api(url, { ...options, _csrfRetried: true });
    }
  }
  if (res.status === 429 && (json?.quotaExceeded || json?.error?.status === 'RESOURCE_EXHAUSTED')) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
  if (!res.ok || !json.ok) {
    if (res.status === 401) showAuthGate();
    const baseMsg = typeof json.error === 'string'
      ? json.error
      : (json?.error?.message || `Request failed (${res.status})`);
    const errMsg = json?.error_id ? `${baseMsg} (Reference: ${json.error_id})` : baseMsg;
    const err = new Error(errMsg);
    err.status = res.status;
    err.payload = json;
    throw err;
  }
  return json;
}

function statusMeta(status) {
  const map = {
    urgent_food: { dot: 'dot-red', color: '#dc3e42', label: 'Urgent food need' },
    high_clothing: { dot: 'dot-orange', color: '#e76f1f', label: 'High clothing need' },
    moderate: { dot: 'dot-yellow', color: '#d99b18', label: 'Moderate need' },
    recently_supported: { dot: 'dot-green', color: '#269049', label: 'Recently supported' },
  };
  return map[status] || map.moderate;
}

function emblemSvg(size = 34) {
  const logoSrc = (typeof window !== 'undefined' && window.SisonkeAsset)
    ? window.SisonkeAsset('assets/images/logo.png')
    : '/public/assets/images/logo.png';
  return `
    <span class="sisonke-logo-badge" style="width:${size}px;height:${size}px" aria-hidden="true">
      <img src="${esc(logoSrc)}" alt="Sisonke logo" width="${size}" height="${size}">
    </span>
  `;
}

// ---------------------------------------------------------------------------
// Shared Footer (Portfolio link strictly covered by creator name)
// ---------------------------------------------------------------------------
function footerMarkup() {
  return `
    <footer class="site-footer">
      <div class="footer-inner">
        <div class="footer-top-grid">
          <div>
            <div class="footer-brand-row">
              ${emblemSvg(34)}
              <span>Sisonke Community Network</span>
            </div>
            <p class="footer-desc">
              Together We Build Stronger Communities. Proactive community intelligence connecting vulnerable wards, verified donors, NGOs, and volunteers across Africa.
            </p>
            <span class="footer-highlight-line">24/7 Community Intelligence · Transparent Resource Distribution</span>
          </div>

          <div class="footer-col">
            <h4>Platform &amp; Governance</h4>
            <ul class="footer-links-list">
              <li><button type="button" class="footer-link-btn" data-footer-modal="about">About Sisonke Community Network</button></li>
              <li><button type="button" class="footer-link-btn" data-footer-modal="contact">Contact &amp; Partnerships</button></li>
              <li><button type="button" class="footer-link-btn" data-footer-modal="popia">POPIA Data Rights</button></li>
              <li><button type="button" class="footer-link-btn" data-footer-modal="privacy">Privacy &amp; Page Isolation</button></li>
              <li><a class="footer-link-btn" href="https://givenmachete.netlify.app" target="_blank" rel="noopener noreferrer">Rotondwa Given Machete</a></li>
            </ul>
          </div>

          <div class="footer-col">
            <h4>Workspaces &amp; Intelligence</h4>
            <ul class="footer-links-list">
              <li><button type="button" class="footer-link-btn" data-footer-nav="overview">Community Overview</button></li>
              <li><button type="button" class="footer-link-btn" data-footer-nav="profile">My Profile &amp; Activity</button></li>
              <li><button type="button" class="footer-link-btn" data-footer-nav="assistance">Assistance Requests</button></li>
              <li><button type="button" class="footer-link-btn" data-footer-nav="donations">Donations &amp; Tracking</button></li>
              <li><button type="button" class="footer-link-btn" data-footer-nav="assistant">AI Community Intelligence</button></li>
            </ul>
          </div>

          <div class="footer-col">
            <h4>How We Serve Communities</h4>
            <ul class="footer-links-list">
              <li><button type="button" class="footer-link-btn" data-footer-nav="communities">Verified Needs Assessments</button></li>
              <li><button type="button" class="footer-link-btn" data-footer-nav="matching">Smart Resource Matching</button></li>
              <li><button type="button" class="footer-link-btn" data-footer-nav="distributions">6-Stage Delivery Tracking</button></li>
              <li><button type="button" class="footer-link-btn" data-footer-nav="opportunities">Youth Opportunities Hub</button></li>
              <li><button type="button" class="footer-link-btn" data-footer-nav="volunteers">Volunteer Skills Network</button></li>
            </ul>
          </div>
        </div>

        <div class="footer-guarantee-box">
          <span class="kicker-teal">COMMUNITY PRIVACY &amp; PAGE ISOLATION GUARANTEE</span>
          <p>
            Community dignity comes first: urgent food needs, donations, and distribution impact are verified transparently without exposing vulnerable families' personal details, while strict ownership checks keep every user's personal page and submissions isolated.
          </p>
          <div class="footer-tags-row">
            <span class="footer-tag-item">Verified Food Relief</span>
            <span class="footer-tag-item">Smart Resource Matching</span>
            <span class="footer-tag-item">POPIA Privacy Shield</span>
            <span class="footer-tag-item">Interactive Ward Maps</span>
            <span class="footer-tag-item">Personal Page Isolation</span>
            <span class="footer-tag-item">Youth Opportunities</span>
          </div>
        </div>

        <div class="footer-bottom-bar">
          <div>
            Designed and crafted by
            <a href="https://givenmachete.netlify.app" target="_blank" rel="noopener noreferrer">Rotondwa Given Machete</a>
          </div>
          <div>© 2026 Sisonke Community Network · Together We Build Stronger Communities</div>
          <div class="footer-bottom-actions">
            <button type="button" class="btn-dark-chip" data-open-tour="1">Guided Tour</button>
            <button type="button" class="footer-admin-stealth" data-open-admin-login="1" title="Administrator Sign In">Admin</button>
          </div>
        </div>
      </div>
    </footer>
  `;
}

function mountFooters() {
  const html = footerMarkup();
  const frontMount = el('front-footer-mount');
  const wsMount = el('workspace-footer-mount');
  if (frontMount) frontMount.innerHTML = html;
  if (wsMount) wsMount.innerHTML = html;

  document.querySelectorAll('[data-open-tour]').forEach((btn) => {
    btn.addEventListener('click', openGuidedTourModal);
  });
  document.querySelectorAll('[data-open-admin-login]').forEach((btn) => {
    btn.addEventListener('click', openAdminLoginModal);
  });
  document.querySelectorAll('[data-footer-modal]').forEach((btn) => {
    btn.addEventListener('click', () => openInfoModal(btn.dataset.footerModal));
  });
  document.querySelectorAll('[data-footer-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.user) {
        switchView(btn.dataset.footerNav);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        setAuthTab('login');
        el('workspace-access')?.scrollIntoView({ behavior: 'smooth' });
        toast('Please sign in or create an account to open workspace tools.');
      }
    });
  });
}

function openAdminLoginModal() {
  if (state.user?.role === 'platform_admin') {
    switchView('audit');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  openModal(
    'Administrator Sign In',
    `<form id="admin-stealth-login-form" class="stack-sm">
      <p style="margin:0;font-size:0.84rem;color:var(--ink-muted)">
        Restricted to Platform Administrators for anti-scam user verification, smart resource matching, and audit oversight.
      </p>
      <label>Administrator Email
        <input type="email" name="email" placeholder="admin@sisonke.test" required>
      </label>
      <label>Administrator Password
        <div class="pwd-input-wrap">
          <input type="password" id="admin-modal-password" name="password" placeholder="Enter administrator password" required>
          <button type="button" class="pwd-eye-btn pwd-icon-btn" data-toggle-pwd="admin-modal-password" aria-label="Show password" aria-pressed="false" title="Show password">
            <svg class="eye-open" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
            <svg class="eye-closed" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" hidden><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>
          </button>
        </div>
      </label>
      <button type="submit" class="btn-gold">Sign In to Admin Desk</button>
    </form>`,
    async (data) => {
      const res = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      if (res.user?.role !== 'platform_admin') {
        await api('/api/auth/logout', { method: 'POST', body: '{}' }).catch(() => {});
        throw new Error('This account does not have Platform Administrator privileges.');
      }
      await bootstrapApp();
      toast('Signed in to Platform Administrator oversight.');
    }
  );
}

function openGuidedTourModal() {
  if (window.SisonkeEnhancements?.openGuidedTour) {
    window.SisonkeEnhancements.openGuidedTour();
    return;
  }
  openModal(
    'Guided Tour — Sisonke Community Network',
    `<div class="stack-sm" style="font-size:0.9rem">
      <p style="margin:0">Welcome to Sisonke Community Network — Learn. Share. Grow.</p>
      <button type="button" id="tour-close-ok" class="btn-gold">Got It</button>
    </div>`
  );
  el('tour-close-ok')?.addEventListener('click', () => {
    el('action-modal').hidden = true;
  });
}

function openInfoModal(topic) {
  const content = {
    about: {
      title: 'About Sisonke Community Network',
      body: 'Sisonke Community Network is a Pan-African Community Intelligence and Resource Distribution platform designed to make community needs visible, donations traceable, and humanitarian interventions measurable.',
    },
    contact: {
      title: 'Contact & Partnerships',
      body: 'Designed and maintained by <a href="https://givenmachete.netlify.app" target="_blank" rel="noopener noreferrer" style="color:var(--teal-deep);font-weight:700">Rotondwa Given Machete</a>. Connect directly via the creator portfolio for collaborations, deployments, and partnerships.',
    },
    popia: {
      title: 'POPIA Data Rights & Community Protection',
      body: 'Public and cross-organisation views only expose aggregated ward/community statistics. Vulnerable household identities remain protected behind authenticated, audited role checks.',
    },
    privacy: {
      title: 'Privacy & Page Isolation Charter',
      body: 'Every login, verification check, submission edit, allocation approval, and delivery confirmation is recorded with CSRF protection, HttpOnly session cookies, and strict user ownership guards so actors cannot open other people’s private pages.',
    },
  }[topic] || { title: 'Sisonke Community Network', body: 'Together We Build Stronger Communities.' };

  openModal(content.title, `<p style="margin:0;font-size:0.92rem;line-height:1.6">${content.body}</p>`);
}

// ---------------------------------------------------------------------------
// 3-Second Rotating Front-Page Headlines (12 Messages)
// ---------------------------------------------------------------------------
const HERO_HEADLINES = [
  { text: 'Every community seen, every resource tracked end-to-end.', tag: 'Pan-African Community Intelligence' },
  { text: 'Every urgent food need mapped cleanly without exposing household PII.', tag: 'POPIA Privacy Shield' },
  { text: 'Every verified donor contribution matched where families wait longest.', tag: 'Smart Resource Matching' },
  { text: 'Every parcel followed from warehouse intake to ward delivery proof.', tag: '6-Stage Accountability' },
  { text: 'Every youth learnership, bursary, and internship within reach.', tag: 'Youth Empowerment Hub' },
  { text: 'Every volunteer driver, educator, and mentor paired to local shortages.', tag: 'Skills & Logistics Network' },
  { text: 'Every vulnerable ward prioritised using transparent, explainable scores.', tag: 'Zero-Bias Prioritisation' },
  { text: 'Every member verified cleanly to stop scams before aid moves.', tag: 'Anti-Scam Verification Desk' },
  { text: 'Every Gemini AI brief grounded strictly in verified non-PII data.', tag: 'Gemini Community Intelligence' },
  { text: 'Every role isolated to the tools and pages meant for its mission.', tag: 'Strict Page Access Control' },
  { text: 'Every township and rural district given one voice in real time.', tag: 'Live Interactive Relief Map' },
  { text: 'Together we build stronger, transparent, connected communities.', tag: 'Sisonke Community Network' },
];

function initHeadlineRotator() {
  const headlineEl = el('front-headline-rotator');
  const counterEl = el('front-headline-counter');
  if (!headlineEl || HERO_HEADLINES.length === 0) return;

  let index = 0;
  clearInterval(initHeadlineRotator._timer);
  initHeadlineRotator._timer = setInterval(() => {
    const gate = el('auth-gate');
    if (gate && gate.hidden) return;
    index = (index + 1) % HERO_HEADLINES.length;
    const item = HERO_HEADLINES[index];
    headlineEl.classList.add('is-swapping');
    setTimeout(() => {
      headlineEl.textContent = item.text;
      if (counterEl) {
        const num = String(index + 1).padStart(2, '0');
        const total = String(HERO_HEADLINES.length).padStart(2, '0');
        counterEl.textContent = `${num} / ${total} · ${item.tag}`;
      }
      headlineEl.classList.remove('is-swapping');
    }, 220);
  }, 3000);
}

// ---------------------------------------------------------------------------
// Dynamic Role-Specific Registration Details & Password Strength Meter
// ---------------------------------------------------------------------------
function renderRoleSpecificFields(roleSlug) {
  const box = el('role-specific-fields');
  if (!box) return;

  if (!roleSlug) {
    box.innerHTML = `<p class="role-details-title" style="margin:0">Select a role above to unlock your role-specific registration fields.</p>`;
    return;
  }

  const templates = {
    community_member: `
      <p class="role-details-title">Community Member Details</p>
      <div class="form-grid">
        <label>Household Size<input type="number" name="household_size" min="1" max="30" value="4"></label>
        <label>Primary Support Focus
          <select name="primary_need_interest">
            <option value="Food Parcels & Groceries">Food Parcels &amp; Groceries</option>
            <option value="Clothing & Blankets">Clothing &amp; Blankets</option>
            <option value="School Uniforms & Supplies">School Uniforms &amp; Supplies</option>
            <option value="Youth Skills & Learnerships">Youth Skills &amp; Learnerships</option>
          </select>
        </label>
      </div>
      <label>Preferred Contact Method
        <select name="contact_preference">
          <option value="Phone / WhatsApp">Phone / WhatsApp</option>
          <option value="SMS Updates">SMS Updates</option>
          <option value="Email Notifications">Email Notifications</option>
        </select>
      </label>
    `,
    donor: `
      <p class="role-details-title">Donor Profile Details</p>
      <div class="form-grid">
        <label>Donor Type
          <select name="donor_type">
            <option value="Individual Donor">Individual Donor</option>
            <option value="Corporate / Business">Corporate / Business</option>
            <option value="Foundation / Trust">Foundation / Trust</option>
          </select>
        </label>
        <label>Organisation / Company (if any)<input name="organisation_name" placeholder="e.g. Lowveld Agri-Foods"></label>
      </div>
      <div class="form-grid">
        <label>Contribution Focus<input name="focus_sector" placeholder="e.g. Food parcels, school uniforms"></label>
        <label>Preferred Collection / Depot<input name="dropoff_point" placeholder="e.g. Mbombela / Johannesburg"></label>
      </div>
    `,
    volunteer: `
      <p class="role-details-title">Volunteer Skills &amp; Availability</p>
      <label>Skills Offered<input name="skills" required placeholder="e.g. Code 10 Driver, Digital Literacy Trainer, Nurse"></label>
      <div class="form-grid">
        <label>Availability<input name="availability" required placeholder="e.g. Saturdays 08:00–14:00"></label>
        <label>Preferred Region<input name="preferred_region" value="Mpumalanga, South Africa"></label>
      </div>
      <label>Transport / Delivery Capacity
        <select name="transport_capacity">
          <option value="On-foot / Local Community Support">On-foot / Local Community Support</option>
          <option value="Licensed Driver / Own Vehicle">Licensed Driver / Own Vehicle</option>
          <option value="Remote Digital Training / Mentoring">Remote Digital Training / Mentoring</option>
        </select>
      </label>
    `,
  };

  box.innerHTML = templates[roleSlug] || templates.community_member;
  box.classList.remove('anim-rise');
  void box.offsetWidth;
  box.classList.add('anim-rise');
}

function updatePasswordStrength(pwd) {
  const bar = el('pwd-strength-bar');
  const label = el('pwd-strength-label');
  if (!bar || !label) return;
  if (!pwd) {
    bar.style.width = '0%';
    label.textContent = 'Enter 8+ chars';
    return;
  }
  let score = 0;
  if (pwd.length >= 8) score += 1;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 1;
  if (/\d/.test(pwd)) score += 1;
  if (/[^A-Za-z0-9]/.test(pwd)) score += 1;

  const tiers = [
    { w: '25%', bg: '#dc3e42', text: 'Weak' },
    { w: '50%', bg: '#e76f1f', text: 'Fair' },
    { w: '75%', bg: '#d8a22a', text: 'Good' },
    { w: '100%', bg: '#269049', text: 'Strong' },
  ];
  const t = tiers[Math.max(0, score - 1)];
  bar.style.width = t.w;
  bar.style.background = t.bg;
  label.textContent = t.text;
}

function loadGoogleMapsBootstrap(apiKey) {
  if (window.SisonkeGoogleMaps?.loadBootstrap) {
    return window.SisonkeGoogleMaps.loadBootstrap(apiKey);
  }
  if (!apiKey) return Promise.reject(new Error('Google Maps API key unavailable'));
  if (window.google?.maps?.importLibrary) return Promise.resolve();
  if (googleMapsReadyPromise) return googleMapsReadyPromise;

  googleMapsReadyPromise = new Promise((resolve, reject) => {
    try {
      ((g) => {
        let h, a, k;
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

  return googleMapsReadyPromise;
}

function haversineKmApp(lat1, lng1, lat2, lng2) {
  const rad = (v) => (Number(v) * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

function syncMapContainerVisibility(useGoogle) {
  const gDiv = el('google-needs-map');
  const lDiv = el('leaflet-needs-map');
  if (gDiv) gDiv.hidden = !useGoogle;
  if (lDiv) lDiv.hidden = Boolean(useGoogle);
}

let googleWorkspaceRenderQueue = Promise.resolve(false);

async function renderGoogleWorkspaceMap(opts = {}) {
  googleWorkspaceRenderQueue = googleWorkspaceRenderQueue
    .catch(() => false)
    .then(() => renderGoogleWorkspaceMapInternal(opts));
  return googleWorkspaceRenderQueue;
}

async function renderGoogleWorkspaceMapInternal(opts = {}) {
  const mapDiv = el('google-needs-map');
  const fallback = el('google-map-fallback');
  const comms = filteredCommunities();
  const activeCommunity = comms.find((c) => c.id === state.selectedCommunityId) || comms[0] || null;

  if (!opts.skipSelectedCard) {
    updateMapSelectedCard(activeCommunity);
  }

  if (!state.mapsApiKey || !mapDiv) {
    syncMapContainerVisibility(false);
    if (fallback && !el('leaflet-needs-map')) fallback.hidden = false;
    return false;
  }

  syncMapContainerVisibility(true);

  const userLocation = opts.userLocation || window.SisonkeEnhancements?.getUserLocation?.() || null;
  const radiusKm = Number(opts.radiusKm ?? el('map-radius-select')?.value ?? 0) || null;
  const layerFilter = opts.layerFilter || el('map-layer-filter')?.value || 'all';

  if (Array.isArray(opts.orgLocations)) {
    googleCachedOrgLocations = opts.orgLocations;
  } else if (!Array.isArray(googleCachedOrgLocations) && state.user) {
    try {
      const res = await api('/api/locations');
      googleCachedOrgLocations = res.locations || [];
    } catch {
      googleCachedOrgLocations = [];
    }
  }

  try {
    await loadGoogleMapsBootstrap(state.mapsApiKey);
    const [{ Map, InfoWindow, Circle }, { AdvancedMarkerElement }, coreLib] = await Promise.all([
      google.maps.importLibrary('maps'),
      google.maps.importLibrary('marker'),
      google.maps.importLibrary('core'),
    ]);

    if (!googleMapInstance) {
      googleMapInstance = new Map(mapDiv, {
        center: { lat: -25.519, lng: 31.344 },
        zoom: 5,
        mapId: 'DEMO_MAP_ID',
        gestureHandling: 'cooperative',
        mapTypeControl: false,
        streetViewControl: false,
        internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
      });
      googleInfoWindow = new InfoWindow({ maxWidth: 270 });
    }

    if (!googleWorkspaceClickBound) {
      googleWorkspaceClickBound = true;
      googleMapInstance.addListener('click', async (ev) => {
        if (!ev?.latLng || !state.user) return;
        const lat = ev.latLng.lat();
        const lng = ev.latLng.lng();
        const card = el('map-selected-card');
        if (card) card.innerHTML = `<p class="map-empty-hint">Identifying location (${lat.toFixed(4)}, ${lng.toFixed(4)})…</p>`;
        try {
          const data = await api(`/api/geo/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`);
          if (googleIdentifiedMarker) googleIdentifiedMarker.map = null;
          const pinEl = document.createElement('div');
          pinEl.style.cssText = 'background:#14b8a6;color:#fff;padding:4px 9px;border-radius:999px;font-family:DM Sans,sans-serif;font-size:11px;font-weight:700;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.35);white-space:nowrap;';
          pinEl.textContent = 'Selected Pin';
          googleIdentifiedMarker = new AdvancedMarkerElement({
            map: googleMapInstance,
            position: { lat, lng },
            title: data.place_name || 'Selected Location',
          });
          googleIdentifiedMarker.append(pinEl);

          if (card) {
            card.innerHTML = `
              <div style="font-size:0.82rem;display:grid;gap:5px">
                <strong style="color:#5eead4">Identified Place (Google Maps)</strong>
                <div>${esc(data.place_name)}</div>
                <div class="tabular" style="font-size:0.74rem;opacity:0.8">Coords: ${lat.toFixed(4)}, ${lng.toFixed(4)}</div>
                ${data.nearest_community ? `<div>Nearest community: <strong>${esc(data.nearest_community.name)}</strong> (${data.nearest_community.distance_km} km)</div>` : ''}
                ${data.nearest_hub ? `<div>Nearest verified hub: <strong>${esc(data.nearest_hub.name)}</strong> (${data.nearest_hub.distance_km} km)</div>` : ''}
                <button type="button" id="map-search-near-pin" class="map-chip-btn" style="justify-self:start;margin-top:2px">Search donor needs near here</button>
              </div>
            `;
            el('map-search-near-pin')?.addEventListener('click', () => {
              if (typeof opts.onUsePinForDiscover === 'function') {
                opts.onUsePinForDiscover(lat, lng);
              } else {
                window.SisonkeEnhancements?.searchDiscoverNear?.(lat, lng);
              }
            });
          }
        } catch (err) {
          if (card) card.innerHTML = `<p class="map-empty-hint">Point selected: ${lat.toFixed(4)}, ${lng.toFixed(4)}${err?.message ? ` · ${esc(err.message)}` : ''}</p>`;
        }
      });
    }

    if (fallback) fallback.hidden = true;

    for (const m of googleMarkers) m.map = null;
    googleMarkers = [];
    if (googleRadiusCircle) {
      googleRadiusCircle.setMap(null);
      googleRadiusCircle = null;
    }

    const bounds = coreLib?.LatLngBounds ? new coreLib.LatLngBounds() : null;
    let pointsCount = 0;

    if (userLocation && Number.isFinite(Number(userLocation.lat)) && Number.isFinite(Number(userLocation.lng))) {
      const uPos = { lat: Number(userLocation.lat), lng: Number(userLocation.lng) };
      const uPin = document.createElement('div');
      uPin.style.cssText = 'background:#06b6d4;color:#fff;padding:4px 9px;border-radius:999px;font-family:DM Sans,sans-serif;font-size:11px;font-weight:700;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.35);white-space:nowrap;';
      uPin.textContent = 'My Location';
      const uMarker = new AdvancedMarkerElement({
        map: googleMapInstance,
        position: uPos,
        title: 'Your Selected / Current Location',
      });
      uMarker.append(uPin);
      googleMarkers.push(uMarker);
      if (bounds) bounds.extend(uPos);
      pointsCount += 1;

      if (radiusKm && Circle) {
        googleRadiusCircle = new Circle({
          map: googleMapInstance,
          center: uPos,
          radius: radiusKm * 1000,
          strokeColor: '#2dd4bf',
          strokeOpacity: 0.85,
          strokeWeight: 1.5,
          fillColor: '#14968c',
          fillOpacity: 0.14,
        });
      }
    }

    if (layerFilter === 'all' || layerFilter === 'communities') {
      for (const c of comms) {
        const lat = Number(c.lat);
        const lng = Number(c.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
        const dist = userLocation ? haversineKmApp(userLocation.lat, userLocation.lng, lat, lng) : null;
        if (radiusKm && dist !== null && dist > radiusKm) continue;

        const meta = statusMeta(c.support_status);
        const isSelected = state.selectedCommunityId === c.id;
        const pinEl = document.createElement('div');
        pinEl.style.cssText = [
          `background:${meta.color}`,
          'color:#ffffff',
          'padding:4px 9px',
          'border-radius:999px',
          'font-family:DM Sans,sans-serif',
          'font-size:11px',
          'font-weight:700',
          `border:2px solid ${isSelected ? '#d8a22a' : '#ffffff'}`,
          'box-shadow:0 2px 8px rgba(0,0,0,0.35)',
          'cursor:pointer',
          'white-space:nowrap',
        ].join(';');
        pinEl.textContent = `${c.name.split(' ')[0]} · ${c.food_need_households}${c.location_confirmed ? ' ✓' : ''}`;

        const marker = new AdvancedMarkerElement({
          map: googleMapInstance,
          position: { lat, lng },
          title: `${c.name} (${meta.label})`,
        });
        marker.append(pinEl);
        marker.addListener('click', () => {
          state.selectedCommunityId = c.id;
          updateMapSelectedCard(c);
          openCommunityInfoWindow(c, marker, dist);
        });
        googleMarkers.push(marker);
        if (bounds) bounds.extend({ lat, lng });
        pointsCount += 1;

        if (isSelected) {
          googleMapInstance.panTo({ lat, lng });
          if ((googleMapInstance.getZoom() || 5) < 7) googleMapInstance.setZoom(9);
          openCommunityInfoWindow(c, marker, dist);
        }
      }
    }

    if (layerFilter !== 'communities' && Array.isArray(googleCachedOrgLocations)) {
      for (const loc of googleCachedOrgLocations) {
        if (layerFilter !== 'all' && loc.location_type !== layerFilter) continue;
        const lat = Number(loc.lat);
        const lng = Number(loc.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
        const dist = userLocation ? haversineKmApp(userLocation.lat, userLocation.lng, lat, lng) : null;
        if (radiusKm && dist !== null && dist > radiusKm) continue;

        const isDepot = loc.location_type === 'collection_point' || loc.location_type === 'distribution_centre';
        const pinEl = document.createElement('div');
        pinEl.style.cssText = [
          `background:${isDepot ? '#d8a22a' : '#2563eb'}`,
          `color:${isDepot ? '#162825' : '#ffffff'}`,
          'padding:4px 8px',
          'border-radius:999px',
          'font-family:DM Sans,sans-serif',
          'font-size:10.5px',
          'font-weight:700',
          'border:2px solid #ffffff',
          'box-shadow:0 2px 8px rgba(0,0,0,0.35)',
          'cursor:pointer',
          'white-space:nowrap',
        ].join(';');
        pinEl.textContent = isDepot ? `Hub · ${loc.name.split(' ')[0]}` : `NGO · ${loc.name.split(' ')[0]}`;

        const marker = new AdvancedMarkerElement({
          map: googleMapInstance,
          position: { lat, lng },
          title: `${loc.name} (${loc.location_type.replace(/_/g, ' ')})`,
        });
        marker.append(pinEl);
        marker.addListener('click', () => {
          const typeLabel = loc.location_type.replace(/_/g, ' ');
          const wrap = document.createElement('div');
          wrap.style.cssText = 'color:#1b2b28;font-family:DM Sans,sans-serif;font-size:12px;line-height:1.45;';
          wrap.innerHTML = `<strong>${esc(loc.name)}</strong><div>✓ Verified ${esc(typeLabel)}</div><div>${esc(loc.municipality)}, ${esc(loc.province)}</div><div>Hours: ${esc(loc.operating_hours)}</div>${dist !== null ? `<div>Distance: <strong>${dist} km</strong></div>` : ''}`;
          googleInfoWindow.setContent(wrap);
          googleInfoWindow.open({ map: googleMapInstance, anchor: marker, shouldFocus: false });

          const card = el('map-selected-card');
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
        googleMarkers.push(marker);
        if (bounds) bounds.extend({ lat, lng });
        pointsCount += 1;
      }
    }

    if (userLocation && googleRadiusCircle && googleRadiusCircle.getBounds) {
      googleMapInstance.fitBounds(googleRadiusCircle.getBounds());
    } else if (bounds && pointsCount > 0 && !googleWorkspaceFittedOnce && !state.selectedCommunityId) {
      googleMapInstance.fitBounds(bounds, 32);
      googleWorkspaceFittedOnce = true;
    }

    return true;
  } catch (err) {
    syncMapContainerVisibility(false);
    if (fallback && typeof window.L === 'undefined') {
      fallback.hidden = false;
      fallback.textContent = `Map view fallback: ${err.message}`;
    }
    return false;
  }
}

async function renderGoogleMapMarkers() {
  const ok = await renderGoogleWorkspaceMap();
  if (!ok && window.SisonkeEnhancements?.syncLeafletMap) {
    window.SisonkeEnhancements.syncLeafletMap();
  }
}

async function focusGoogleMapPoint(lat, lng, label) {
  if (!state.mapsApiKey || !el('google-needs-map')) return false;
  try {
    syncMapContainerVisibility(true);
    await loadGoogleMapsBootstrap(state.mapsApiKey);
    const [{ Map, InfoWindow }, { AdvancedMarkerElement }] = await Promise.all([
      google.maps.importLibrary('maps'),
      google.maps.importLibrary('marker'),
    ]);
    if (!googleMapInstance) {
      await renderGoogleWorkspaceMap({ skipSelectedCard: true });
    }
    if (!googleMapInstance) return false;
    const pos = { lat: Number(lat), lng: Number(lng) };
    googleMapInstance.panTo(pos);
    googleMapInstance.setZoom(12);
    if (googleIdentifiedMarker) googleIdentifiedMarker.map = null;
    const pinEl = document.createElement('div');
    pinEl.style.cssText = 'background:#d8a22a;color:#162825;padding:4px 10px;border-radius:999px;font-family:DM Sans,sans-serif;font-size:11px;font-weight:700;border:2px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.35);white-space:nowrap;';
    pinEl.textContent = (label || 'Selected').split(',')[0].slice(0, 24);
    googleIdentifiedMarker = new AdvancedMarkerElement({
      map: googleMapInstance,
      position: pos,
      title: label || 'Selected Location',
    });
    googleIdentifiedMarker.append(pinEl);
    if (label && googleInfoWindow) {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'color:#1b2b28;font-family:DM Sans,sans-serif;font-size:12px;line-height:1.4;';
      wrap.innerHTML = `<strong>${esc(label)}</strong><br><small>Approximate community location</small>`;
      googleInfoWindow.setContent(wrap);
      googleInfoWindow.open({ map: googleMapInstance, anchor: googleIdentifiedMarker, shouldFocus: false });
    }
    return true;
  } catch {
    return false;
  }
}

function openCommunityInfoWindow(c, marker, distKm = null) {
  if (!googleInfoWindow || !googleMapInstance) return;
  const meta = statusMeta(c.support_status);
  const wrap = document.createElement('div');
  wrap.style.cssText = 'color:#1b2b28;font-family:DM Sans,sans-serif;font-size:12px;line-height:1.45;';
  const title = document.createElement('strong');
  title.textContent = c.name;
  const line1 = document.createElement('div');
  line1.textContent = `${c.province}, ${c.country} · ${meta.label}`;
  const line2 = document.createElement('div');
  line2.textContent = `Food need: ${c.food_need_households} households · Urgency: ${c.urgency_score}/100${distKm !== null ? ` · ${distKm} km` : ''}`;
  wrap.append(title, line1, line2);
  if (c.location_confirmed || c.gemini_verified) {
    const line3 = document.createElement('div');
    line3.style.color = '#166534';
    const labelParts = [];
    if (c.location_confirmed) labelParts.push('Google Maps pin');
    if (c.gemini_verified) labelParts.push('Gemini AI');
    line3.textContent = `✓ Verified by ${labelParts.join(' + ')}${c.formatted_address ? `: ${c.formatted_address}` : ''}`;
    wrap.append(line3);
  }

  googleInfoWindow.setContent(wrap);
  googleInfoWindow.open({ map: googleMapInstance, anchor: marker, shouldFocus: false });
}

function updateMapSelectedCard(selected) {
  const card = el('map-selected-card');
  if (!card) return;
  if (!selected) {
    card.innerHTML = `<p class="map-empty-hint">No communities match the current filter.</p>`;
    return;
  }
  const meta = statusMeta(selected.support_status);
  const memberCount = Number(selected.member_count || 0);
  card.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px">
      <strong>${esc(selected.name)}</strong>
      <span style="font-size:0.75rem;color:#d8a22a">${esc(meta.label)}</span>
    </div>
    <div style="font-size:0.8rem;color:#d6e4e1;margin-bottom:6px">
      <span style="text-transform:capitalize">${esc(selected.settlement_type || 'community')}</span> · ${esc(selected.district ? `${selected.district}, ` : '')}${esc(selected.province)}, ${esc(selected.country)}
    </div>
    <div style="font-size:0.8rem;color:#ffffff">
      Pop. <strong class="tabular">${Number(selected.population_estimate || 0).toLocaleString()}</strong> · Food need: <strong class="tabular">${selected.food_need_households}</strong> · Urgency: <strong class="tabular">${selected.urgency_score}/100</strong>${memberCount > 0 ? ` · Members: <strong class="tabular">${memberCount}</strong>` : ''}
    </div>
  `;
}

// ---------------------------------------------------------------------------
// Auth & Mobile Navigation Events
// ---------------------------------------------------------------------------
function setAuthTab(tab) {
  document.querySelectorAll('[data-auth-tab]').forEach((b) => b.classList.toggle('is-active', b.dataset.authTab === tab));
  document.querySelectorAll('[data-front-auth]').forEach((b) => b.classList.toggle('is-current', b.dataset.frontAuth === tab));
  el('login-form').hidden = tab !== 'login';
  el('register-form').hidden = tab !== 'register';
  el('auth-heading').textContent = tab === 'login' ? 'Sign In' : 'Create Account';
  el('auth-error').hidden = true;
}

function stopRealtimeAnalysisPolling() {
  if (state.realtimeTimer) {
    clearInterval(state.realtimeTimer);
    state.realtimeTimer = null;
  }
}

function resetLoginForm() {
  const form = el('login-form');
  if (!form) return;
  form.reset();
  const pwd = el('login-password-input');
  if (pwd) { pwd.value = ''; pwd.type = 'password'; }
}

function showAuthGate() {
  resetLoginForm();
  closeMobileDrawers();
  stopRealtimeAnalysisPolling();
  state.realtimeAnalysis = null;
  el('auth-gate').hidden = false;
  el('workspace').hidden = true;
  window.SisonkeAiHelper?.unmount?.();
  window.SisonkeProfileLock?.render?.(null);
}

function showWorkspace() {
  closeMobileDrawers();
  el('auth-gate').hidden = true;
  el('workspace').hidden = false;
  window.SisonkeAiHelper?.mountInsideWorkspace?.();
  window.SisonkeProfileLock?.render?.(state.user);
}

function setMenuBtnState(btn, expanded) {
  if (!btn) return;
  btn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
  const label = btn.querySelector('span:last-child');
  if (label) label.textContent = expanded ? 'Close' : 'Menu';
}

function closeMobileDrawers() {
  const frontDrawer = el('front-mobile-drawer');
  const wsDrawer = el('ws-mobile-drawer');
  const backdrop = el('mobile-drawer-backdrop');
  if (frontDrawer) frontDrawer.hidden = true;
  if (wsDrawer) wsDrawer.hidden = true;
  if (backdrop) backdrop.hidden = true;
  setMenuBtnState(el('front-mobile-menu-btn'), false);
  setMenuBtnState(el('ws-mobile-menu-btn'), false);
}

function toggleMobileDrawer(drawerId, btnId) {
  const drawer = el(drawerId);
  const btn = el(btnId);
  const backdrop = el('mobile-drawer-backdrop');
  if (!drawer) return;
  const shouldOpen = drawer.hidden;
  closeMobileDrawers();
  if (shouldOpen) {
    drawer.hidden = false;
    if (backdrop) backdrop.hidden = false;
    setMenuBtnState(btn, true);
  }
}

function syncPopiaLock() {
  const popia = el('reg-popia-checkbox');
  const antiScam = el('reg-anti-scam-checkbox');
  const roleSelect = el('reg-role-select');
  const submitBtn = el('reg-submit-btn');
  const card = el('popia-consent-card');
  const statusText = el('popia-status-text');
  if (!popia || !submitBtn) return;

  const hasRole = Boolean(roleSelect?.value);
  const pledgeOk = Boolean(antiScam?.checked);
  const popiaOk = Boolean(popia.checked);
  const unlocked = hasRole && pledgeOk && popiaOk;

  submitBtn.disabled = !unlocked;
  submitBtn.textContent = unlocked
    ? 'Register & Enter Platform'
    : !hasRole
      ? 'Select Your Role to Proceed'
      : !pledgeOk
        ? 'Confirm Anti-Scam Honesty Pledge'
        : 'Confirm POPIA Consent to Proceed';

  if (card) {
    card.classList.toggle('is-unlocked', unlocked);
    card.classList.toggle('is-locked', !unlocked);
  }
  if (statusText) {
    statusText.textContent = unlocked
      ? 'POPIA & Anti-Scam Shield Active — Ready to Register'
      : 'Select role, confirm honesty pledge & POPIA to proceed';
  }
}

function initAuthEvents() {
  document.querySelectorAll('[data-auth-tab]').forEach((btn) => {
    btn.addEventListener('click', () => setAuthTab(btn.dataset.authTab));
  });
  document.querySelectorAll('[data-front-auth]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setAuthTab(btn.dataset.frontAuth);
      closeMobileDrawers();
      el('workspace-access')?.scrollIntoView({ behavior: 'smooth' });
    });
  });

  // Floating Mobile Menu Button on Front Page
  el('front-mobile-menu-btn')?.addEventListener('click', () => {
    toggleMobileDrawer('front-mobile-drawer', 'front-mobile-menu-btn');
  });
  el('front-mobile-drawer')?.querySelectorAll('a, button').forEach((item) => {
    item.addEventListener('click', closeMobileDrawers);
  });
  el('mobile-drawer-backdrop')?.addEventListener('click', closeMobileDrawers);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMobileDrawers();
  });

  el('front-tour-btn')?.addEventListener('click', openGuidedTourModal);

  // Password visibility SVG buttons are handled globally by enhancements.js ([data-toggle-pwd])
  el('reg-password-input')?.addEventListener('input', (e) => updatePasswordStrength(e.target.value));

  // Role Select Dropdown for Registration
  const roleSelect = el('reg-role-select');
  renderRoleSpecificFields(roleSelect?.value || '');
  roleSelect?.addEventListener('change', (e) => {
    renderRoleSpecificFields(e.target.value);
    syncPopiaLock();
  });

  // POPIA & Anti-Scam Consent Lock on Submit Button
  syncPopiaLock();
  el('reg-popia-checkbox')?.addEventListener('change', syncPopiaLock);
  el('reg-anti-scam-checkbox')?.addEventListener('change', syncPopiaLock);

  el('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    el('auth-error').hidden = true;
    const oldAppeal = document.getElementById('suspension-appeal-box');
    if (oldAppeal) oldAppeal.remove();
    const submitBtn = e.target.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    state.loginInFlight = true;
    const creds = Object.fromEntries(new FormData(e.target));
    try {
      await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(creds),
      });
      await bootstrapApp({ afterLogin: true });
    } catch (err) {
      el('auth-error').textContent = err.message;
      el('auth-error').hidden = false;
      if (err.payload?.account_suspended) {
        const box = document.createElement('div');
        box.id = 'suspension-appeal-box';
        box.className = 'card';
        box.style.marginTop = '10px';
        box.innerHTML = `
          <strong style="color:var(--red)">Account Suspended</strong>
          <p class="meta-line" style="margin:4px 0 8px">Reason: ${esc(err.payload.suspension_reason || 'Safety or policy review')}</p>
          <form id="inline-suspension-appeal-form" class="stack-sm">
            <label>Appeal Explanation (min 10 characters)
              <textarea name="appeal_message" rows="2" minlength="10" required placeholder="Explain why your account should be reinstated..."></textarea>
            </label>
            <button type="submit" class="btn-gold">Submit Suspension Appeal</button>
          </form>
        `;
        el('auth-error').after(box);
        box.querySelector('#inline-suspension-appeal-form')?.addEventListener('submit', async (ev) => {
          ev.preventDefault();
          const aBtn = ev.target.querySelector('button[type="submit"]');
          if (aBtn) aBtn.disabled = true;
          try {
            const msg = ev.target.elements.appeal_message.value;
            const res = await api('/api/account/appeal', {
              method: 'POST',
              body: JSON.stringify({ email: creds.email, password: creds.password, appeal_message: msg }),
            });
            box.innerHTML = `<strong style="color:var(--green)">Appeal Submitted</strong><p class="meta-line" style="margin:4px 0 0">${esc(res.message || 'An Administrator will review your appeal.')}</p>`;
          } catch (appealErr) {
            toast(appealErr.message);
          } finally {
            if (aBtn) aBtn.disabled = false;
          }
        });
      }
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  el('register-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    el('auth-error').hidden = true;
    if (!el('reg-role-select')?.value) {
      syncPopiaLock();
      el('auth-error').textContent = 'Select your role from the dropdown options.';
      el('auth-error').hidden = false;
      return;
    }
    if (!el('reg-anti-scam-checkbox')?.checked || !el('reg-popia-checkbox')?.checked) {
      syncPopiaLock();
      el('auth-error').textContent = 'Confirm both the Anti-Scam Honesty Pledge and POPIA consent to unlock registration.';
      el('auth-error').hidden = false;
      return;
    }
    const payload = window.SisonkeRegWizard?.buildPayload
      ? window.SisonkeRegWizard.buildPayload(e.target)
      : (() => {
          const fd = new FormData(e.target);
          const p = Object.fromEntries(fd);
          p.popia_consent = true;
          p.anti_scam_pledge = true;
          p.community_or_ward = p.settlement_name || p.community_or_ward || '';
          return p;
        })();
    try {
      const regRes = await api('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      window.SisonkeRegWizard?.clearDraft?.();
      await bootstrapApp();
      if (regRes?.community) {
        state.selectedCommunityId = regRes.community.id;
        renderGoogleMapMarkers();
        if (window.SisonkeEnhancements?.focusMapPoint) {
          window.SisonkeEnhancements.focusMapPoint(regRes.community.lat, regRes.community.lng, regRes.community.name);
        }
        const actionMsg =
          regRes.community_action === 'joined_existing'
            ? `Welcome! Joined existing ${regRes.community.settlement_type} "${regRes.community.name}" (${regRes.community.country}).`
            : `Welcome! Created new ${regRes.community.settlement_type} "${regRes.community.name}" in ${regRes.community.country} and placed it on the Relief Map.`;
        toast(actionMsg);
      }
      initPanAfricanGeoControls.refreshSettlements?.();
    } catch (err) {
      if (err.payload?.code === 'CHILD_DEPENDANT_LOCKED' || err.payload?.requires_guardian_release) {
        const refText = err.payload?.release_request_ref ? ` Reference: ${err.payload.release_request_ref}.` : '';
        el('auth-error').innerHTML = `<strong>Access Denied — Dependant Account Locked:</strong> ${esc(err.message)}${esc(refText)}`;
      } else {
        el('auth-error').textContent = err.message;
      }
      el('auth-error').hidden = false;
    }
  });

  el('logout-btn').addEventListener('click', handleLogout);
}

async function handleLogout() {
  window.SisonkeDrafts?.clearAll?.();
  stopRealtimeAnalysisPolling();
  await api('/api/auth/logout', { method: 'POST', body: '{}' }).catch(() => {});
  state.user = null;
  state.data = null;
  state.selectedCommunityId = null;
  state.realtimeAnalysis = null;
  state.view = 'overview';
  googleMapInstance = null;
  googleInfoWindow = null;
  googleMarkers = [];
  googleRadiusCircle = null;
  googleIdentifiedMarker = null;
  googleWorkspaceClickBound = false;
  googleWorkspaceFittedOnce = false;
  showAuthGate();
}

async function bootstrapApp(opts = {}) {
  // After a fresh sign-in, ask for the dashboard at the same time as the profile (one round trip saved).
  const dashboardEarly = opts.afterLogin ? api('/api/dashboard').catch(() => null) : null;
  const me = await api('/api/auth/me');
  state.csrfToken = me.csrfToken;
  state.roleLabels = me.roleLabels || {};
  state.mapsApiKey = me.mapsApiKey || '';
  state.demoMode = Boolean(me.demoMode);
  // Keep the four seeded role shortcuts available on the sign-in screen even
  // when DEMO_MODE is off (for example, after importing database/demo.sql).
  window.SisonkeEnhancements?.syncDemoHelper?.(
    true,
    Boolean(me.demoCustomPassword)
  );
  if (!me.authenticated) {
    showAuthGate();
    return;
  }
  if (opts.fresh) {
    if (state.loginInFlight) return; // the person already started signing in on this page
    // Page load / refresh: never sign anyone in automatically. Drop any session cookie left over
    // from an earlier visit and ask for credentials.
    await api('/api/auth/logout', { method: 'POST', body: '{}' }).catch(() => {});
    state.user = null;
    state.data = null;
    showAuthGate();
    return;
  }
  state.user = me.user;
  state.permissions = me.permissions || [];
  state.allowedViews = me.allowedViews || me.user?.allowed_views || ['overview', 'profile'];
  state.switchableRoles = me.switchableRoles || [];
  showWorkspace();
  updateUserChrome();
  await refreshDashboard(dashboardEarly ? await dashboardEarly : null);
}

async function switchAccountRole(nextRole) {
  try {
    const res = await api('/api/profile/switch-role', {
      method: 'POST',
      body: JSON.stringify({ role_slug: nextRole }),
    });
    state.user = res.user;
    state.permissions = res.permissions || [];
    state.allowedViews = res.allowedViews || res.user?.allowed_views || ['overview', 'profile'];
    if (!state.allowedViews.includes(state.view)) {
      state.view = 'overview';
    }
    updateUserChrome();
    await refreshDashboard();
    toast(`Active account role switched to ${state.user.role_label}.`);
  } catch (err) {
    toast(err.message);
    updateUserChrome();
  }
}

function updateUserChrome() {
  const u = state.user;
  const initials = u.name
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || '')
    .join('');
  el('sidebar-avatar').textContent = initials || 'SC';
  el('sidebar-user-name').textContent = u.name;
  el('sidebar-user-role').textContent = `${u.role_label}${u.system_uid ? ` · ${u.system_uid}` : ''}${u.province_name ? ` · ${u.province_name}` : ''}`;
  el('top-role-badge').textContent = `${u.role_label}${u.is_minor ? ' · Minor Account' : ''}${u.verification_status === 'verified' ? ' · Verified' : ' · Pending Verification'}`;

  const verifPill = el('sidebar-verif-badge');
  if (verifPill) {
    const isVerified = u.verification_status === 'verified';
    verifPill.textContent = u.is_minor ? 'Minor Protected' : (isVerified ? 'Verified Account' : 'Pending Verification');
    verifPill.className = `verif-pill ${isVerified ? 'is-verified' : 'is-pending'}`;
  }

  const switcherBox = el('sidebar-role-switcher');
  const switcherSelect = el('sidebar-role-select');
  if (switcherBox && switcherSelect) {
    const canSwitch = u.role !== 'platform_admin' && state.switchableRoles.length > 0;
    switcherBox.hidden = !canSwitch;
    if (canSwitch) switcherSelect.value = u.role;
  }

  // Enforce strict bidirectional role & verification page isolation on sidebar + floating mobile drawer
  const adminBlockedViews = new Set(['household', 'schemes', 'discover', 'appeals', 'impact_stories']);
  const nonAdminBlockedViews = new Set([
    'admin_approvals', 'matching', 'distribution_dashboard', 'notification_admin',
    'analytics', 'security', 'identity_admin', 'audit',
  ]);
  const allowed = (state.allowedViews || ['overview', 'profile']).filter((v) => {
    if (v === 'needs_search' || v === 'eligibility') return false;
    if (u.role === 'platform_admin') return !adminBlockedViews.has(v);
    return !nonAdminBlockedViews.has(v);
  });
  state.allowedViews = allowed;
  if (!allowed.includes(state.view)) {
    state.view = allowed[0] || 'overview';
  }

  const roleSubtitles = {
    platform_admin: {
      overview: 'Command, needs & gap trends',
      admin_approvals: 'Accept or reject requests & claims',
      assistance: 'Review & stage incoming queues',
      donations: 'Accept/reject stock & intake',
      matching: 'Approve & govern allocations',
      distributions: 'Monitor dispatched drops',
      opportunities: 'Oversee hubs & postings',
      volunteers: 'Approve claims & assign teams',
      safety: 'Investigate alerts & reports',
      analytics: 'Impact line trends & exports',
      audit: 'AAA trail, users & exports',
    },
    donor: {
      overview: 'Status bars & delivery trends',
      discover: 'Search needs & pledge stock',
      donations: 'Track status & report plan changes',
      impact_stories: 'Zero-PII ward impact stories',
      distributions: 'Follow stock to wards',
      opportunities: 'Publish drives & scholarships',
      safety: 'Report fraud or misuse',
    },
    volunteer: {
      overview: 'Task stats & delivery trends',
      volunteers: 'Assigned tasks & unable notice',
      distributions: 'Confirm community deliveries',
      opportunities: 'Publish & join local drives',
      communities: 'Struggling wards & field map',
      safety: 'Report child & safety concerns',
    },
    community_member: {
      overview: 'Aid updates, needs & guidance',
      assistance: 'Request help & confirm receipt',
      schemes: 'Grants, bursaries & food aid',
      appeals: 'Fairness formula & appeals',
      safety: 'Report scams or fee demands',
    },
  };

  const mobileDrawer = el('ws-mobile-drawer');
  mobileDrawer.innerHTML = `
    <div class="mobile-drawer-head">
      <span>Workspace Menu · ${esc(u.role_label)}</span>
      <button type="button" class="drawer-close-btn" id="ws-drawer-close-btn" aria-label="Close workspace menu">×</button>
    </div>
  `;
  el('ws-drawer-close-btn')?.addEventListener('click', closeMobileDrawers);

  if (u.role !== 'platform_admin' && state.switchableRoles.length > 0) {
    const roleRow = document.createElement('div');
    roleRow.className = 'drawer-role-row';
    roleRow.innerHTML = `
      <label class="sidebar-role-label" for="mobile-role-select">Switch Active Role</label>
      <select id="mobile-role-select" class="sidebar-role-select">
        <option value="community_member">Community Member</option>
        <option value="donor">Donor</option>
        <option value="volunteer">Volunteer</option>
      </select>
    `;
    const mSelect = roleRow.querySelector('#mobile-role-select');
    if (mSelect) {
      mSelect.value = u.role;
      mSelect.addEventListener('change', (e) => {
        closeMobileDrawers();
        switchAccountRole(e.target.value);
      });
    }
    mobileDrawer.appendChild(roleRow);
  }

  const roleOverrides = roleSubtitles[u.role] || {};
  document.querySelectorAll('#sidebar-nav .nav-item').forEach((btn) => {
    const view = btn.dataset.view;
    const subEl = btn.querySelector('.nav-sub');
    if (subEl) {
      if (!subEl.dataset.defaultSub) subEl.dataset.defaultSub = subEl.textContent;
      subEl.textContent = roleOverrides[view] || subEl.dataset.defaultSub;
    }
    const visible = allowed.includes(view);
    btn.hidden = !visible;
    btn.classList.toggle('is-active', view === state.view);

    if (visible) {
      const mBtn = btn.cloneNode(true);
      mBtn.addEventListener('click', () => {
        switchView(mBtn.dataset.view);
        closeMobileDrawers();
      });
      mobileDrawer.appendChild(mBtn);
    }
  });

  if (!allowed.includes(state.view)) {
    state.view = 'overview';
  }

  const isDark = document.documentElement.dataset.theme === 'dark';
  const mTheme = document.createElement('button');
  mTheme.type = 'button';
  mTheme.className = 'btn-sidebar-theme';
  mTheme.setAttribute('data-theme-toggle', '1');
  mTheme.style.marginTop = '8px';
  mTheme.innerHTML = `<span class="sidebar-theme-icon" aria-hidden="true">◐</span><span class="sidebar-theme-label">${isDark ? 'Light Mode' : 'Dark Mode'}</span>`;
  mobileDrawer.appendChild(mTheme);

  const mLogout = document.createElement('button');
  mLogout.type = 'button';
  mLogout.className = 'btn-sidebar-logout';
  mLogout.style.marginTop = '8px';
  mLogout.textContent = 'Sign out';
  mLogout.addEventListener('click', () => {
    closeMobileDrawers();
    handleLogout();
  });
  mobileDrawer.appendChild(mLogout);
}

async function refreshDashboard(preloaded) {
  const data = preloaded && preloaded.communities ? preloaded : await api('/api/dashboard');
  state.data = data;
  if (Array.isArray(data.allowed_views)) {
    state.allowedViews = data.allowed_views;
    updateUserChrome();
  }
  const filterCountry = el('filter-country');
  if (filterCountry && window.SisonkeAfrica) {
    const prev = filterCountry.value || state.filters.country || '';
    const knownLower = new Set(window.SisonkeAfrica.COUNTRIES.map((c) => c.name.toLowerCase()));
    const extraCountries = Array.from(
      new Set(
        (data.communities || [])
          .map((c) => String(c.country || '').trim())
          .filter((name) => name && !knownLower.has(name.toLowerCase()))
      )
    );
    let html = window.SisonkeAfrica.buildCountryOptionsHtml(prev, true, false);
    if (extraCountries.length) {
      html += `<optgroup label="Custom Countries">${extraCountries
        .map((n) => `<option value="${esc(n)}"${n.toLowerCase() === prev.toLowerCase() ? ' selected' : ''}>${esc(n)}</option>`)
        .join('')}</optgroup>`;
    }
    filterCountry.innerHTML = html;
    if (prev) {
      const matchOpt = Array.from(filterCountry.options).find((o) => o.value.toLowerCase() === prev.toLowerCase());
      if (matchOpt) filterCountry.value = matchOpt.value;
    }
  }
  el('sidebar-comm-count').textContent = `${data.summary?.registered_communities || data.communities.length} communities`;
  renderGoogleMapMarkers();
  renderCurrentView();
}

function filteredCommunities() {
  const list = state.data?.communities || [];
  const q = state.filters.search.trim().toLowerCase();
  const countryFilter = state.filters.country.trim().toLowerCase();
  return list.filter((c) => {
    if (q && !`${c.name} ${c.province} ${c.district} ${c.ward_name || ''} ${c.township_name || ''} ${c.village_name || ''} ${c.country}`.toLowerCase().includes(q)) return false;
    if (countryFilter && String(c.country || '').trim().toLowerCase() !== countryFilter) return false;
    const statusTarget = state.filters.quick !== 'all' ? state.filters.quick : state.filters.status;
    if (statusTarget && c.support_status !== statusTarget) return false;
    return true;
  });
}

function setPrimaryCta() {
  const btn = el('primary-cta-btn');
  const view = state.view;
  const isVerified = state.user?.verification_status === 'verified' || state.user?.role === 'platform_admin';
  if (!isVerified) {
    btn.textContent = 'Complete Verification';
    btn.hidden = false;
    btn.onclick = () => switchView('profile');
    return;
  }
  if (view === 'communities') {
    btn.textContent = 'Add Ward / Township / Village';
    btn.hidden = false;
    btn.onclick = openRegisterCommunityModal;
  } else if (view === 'donations' && can('donations.create')) {
    btn.textContent = 'Register Donation';
    btn.hidden = false;
    btn.onclick = openRegisterDonationModal;
  } else if (view === 'opportunities' && can('opportunities.publish')) {
    btn.textContent = 'Publish Opportunity';
    btn.hidden = false;
    btn.onclick = openPublishOpportunityModal;
  } else if (view === 'volunteers' && can('volunteers.manage')) {
    btn.textContent = 'Register My Skills';
    btn.hidden = false;
    btn.onclick = openRegisterSkillsModal;
  } else if (view === 'profile' && can('assistance.request') && state.user?.role !== 'platform_admin') {
    btn.textContent = 'New Request';
    btn.hidden = false;
    btn.onclick = openAssistanceRequestModal;
  } else if (can('assistance.request') && state.user?.role !== 'platform_admin') {
    btn.textContent = 'Request Assistance';
    btn.hidden = false;
    btn.onclick = openAssistanceRequestModal;
  } else if (can('donations.create')) {
    btn.textContent = 'Register Donation';
    btn.hidden = false;
    btn.onclick = openRegisterDonationModal;
  } else {
    btn.hidden = true;
  }
}

function renderCurrentView() {
  const allowed = state.allowedViews || ['overview', 'profile'];
  if (!allowed.includes(state.view)) {
    state.view = 'overview';
  }
  setPrimaryCta();
  const container = el('view-container');
  const titles = {
    overview: 'Community Intelligence Overview',
    profile: 'My Private Profile, Biography & Verification',
    notifications: 'Real-Time Notification Centre & Channels',
    admin_approvals: 'Approvals & Appeals Queue (Admin Gatekeeper)',
    household: 'Household & Dependants Dashboard',
    schemes: 'Verified Schemes & Opportunities Directory',
    discover: 'Real-Time Donor Discovery & Smart Matching',
    impact_stories: 'Community Impact Stories (Zero Personal Data)',
    communities: 'Communities & Needs Assessments',
    organisations: 'Verified Organisations & Collection Hubs',
    assistance: 'Food & Resource Assistance Queue',
    donations: 'Multi-Resource Donations & Status',
    matching: 'Smart Resource Matching Engine',
    distributions: 'Distribution Tracking & Accountability',
    distribution_dashboard: 'Donation Distribution Dashboard (D3.js)',
    opportunities: 'Smart Opportunities & Community Support Hub',
    notification_admin: 'Post Moderation & Notification Management',
    volunteers: 'Volunteer Tasks & Skills Marketplace',
    appeals: 'Fairness, Priority Formula & Appeals',
    safety: 'Community Safety & Anti-Trafficking Protection',
    analytics: 'Impact Analytics & Aggregated Reporting',
    security: 'Fraud Detection & Cybersecurity Threat Intelligence',
    identity_admin: 'Identity, Household & Regional Verification Hub',
    assistant: 'AI Community Intelligence Assistant',
    audit: 'Anti-Scam Verification Desk & Audit Log',
    settings: 'Settings, Security & Preferences (10 Sections)',
  };
  el('top-view-title').textContent = titles[state.view] || 'Overview';

  if (state.view === 'notifications' && window.SisonkeOpportunityHub?.renderNotificationCentreView) {
    container.classList.remove('anim-rise');
    window.SisonkeOpportunityHub.renderNotificationCentreView(container);
    void container.offsetWidth;
    container.classList.add('anim-rise');
    return;
  }

  if (state.view === 'opportunities' && window.SisonkeOpportunityHub?.renderOpportunityHubView) {
    container.classList.remove('anim-rise');
    window.SisonkeOpportunityHub.renderOpportunityHubView(container);
    void container.offsetWidth;
    container.classList.add('anim-rise');
    return;
  }

  if (state.view === 'notification_admin' && window.SisonkeOpportunityHub?.renderNotificationAdminView) {
    container.classList.remove('anim-rise');
    window.SisonkeOpportunityHub.renderNotificationAdminView(container);
    void container.offsetWidth;
    container.classList.add('anim-rise');
    return;
  }

  if (state.view === 'settings' && window.SisonkeSettings?.renderSettings) {
    container.classList.remove('anim-rise');
    window.SisonkeSettings.renderSettings(container);
    void container.offsetWidth;
    container.classList.add('anim-rise');
    return;
  }

  if (state.view === 'household' && window.SisonkeSettings?.renderHouseholdView) {
    container.classList.remove('anim-rise');
    window.SisonkeSettings.renderHouseholdView(container);
    void container.offsetWidth;
    container.classList.add('anim-rise');
    return;
  }

  if (state.view === 'identity_admin' && window.SisonkeAdminIdentity?.render) {
    container.classList.remove('anim-rise');
    window.SisonkeAdminIdentity.render(container);
    void container.offsetWidth;
    container.classList.add('anim-rise');
    return;
  }

  if (['schemes', 'appeals', 'impact_stories'].includes(state.view) && window.SisonkeCommunityHub?.renderView) {
    container.classList.remove('anim-rise');
    window.SisonkeCommunityHub.renderView(state.view, container);
    void container.offsetWidth;
    container.classList.add('anim-rise');
    return;
  }


  if (['discover', 'organisations', 'distribution_dashboard', 'safety', 'analytics', 'security'].includes(state.view) && window.SisonkeEnhancements?.renderView) {
    if (Array.isArray(state.allowedViews) && !state.allowedViews.includes(state.view)) {
      container.innerHTML = `<div class="card"><h3>Access Denied (403)</h3><p class="meta-line">You do not have permission to access this resource. Please return to your authorized dashboard.</p><button type="button" class="btn-gold" data-jump-view="overview">Return to My Dashboard</button></div>`;
      return;
    }
    container.classList.remove('anim-rise');
    window.SisonkeEnhancements.renderView(state.view, container);
    void container.offsetWidth;
    container.classList.add('anim-rise');
    return;
  }

  if (state.view === 'assistant' && window.SisonkeAiWorkspace?.renderAiIntelligenceHub) {
    container.classList.remove('anim-rise');
    window.SisonkeAiWorkspace.renderAiIntelligenceHub(container);
    void container.offsetWidth;
    container.classList.add('anim-rise');
    return;
  }

  const renderers = {
    overview: renderOverview,
    admin_approvals: renderAdminApprovals,
    profile: renderProfile,
    communities: renderCommunities,
    assistance: renderAssistance,
    donations: renderDonations,
    matching: renderMatching,
    distributions: renderDistributions,
    opportunities: renderOpportunities,
    volunteers: renderVolunteers,
    assistant: renderAssistant,
    audit: renderAudit,
  };
  container.classList.remove('anim-rise');
  container.innerHTML = (renderers[state.view] || renderOverview)();
  void container.offsetWidth;
  container.classList.add('anim-rise');
  bindViewActions(container);
  bindPagination(container);
  if (state.view === 'overview') {
    const rtMount = container.querySelector('#overview-realtime-analysis-mount');
    if (rtMount) {
      loadAndRenderRealtimeAnalysis(rtMount);
      startRealtimeAnalysisPolling();
    }
    const lineMount = container.querySelector('#overview-line-charts-mount');
    if (lineMount && window.SisonkeEnhancements?.renderRoleOverviewCharts) {
      window.SisonkeEnhancements.renderRoleOverviewCharts(lineMount, state.user?.role, {
        needsTimeline: state.data?.needs_timeline || [],
        strugglingCommunities: state.data?.struggling_communities || [],
        scopeLabel: state.user?.role_label || 'Platform Overview',
      });
    } else if (lineMount && window.SisonkeEnhancements?.renderNeedsAndStrugglingLineCharts) {
      window.SisonkeEnhancements.renderNeedsAndStrugglingLineCharts(lineMount, {
        needsTimeline: state.data?.needs_timeline || [],
        strugglingCommunities: state.data?.struggling_communities || [],
        scopeLabel: state.user?.role_label || 'Platform Overview',
      });
    }
  } else {
    stopRealtimeAnalysisPolling();
  }
  if (state.view === 'admin_approvals') {
    hydrateAdminApprovals(container);
  }
  if (state.view === 'volunteers') {
    const volMount = container.querySelector('#volunteer-ai-mount');
    if (volMount && window.SisonkeAiWorkspace?.renderVolunteerAiPanel) {
      window.SisonkeAiWorkspace.renderVolunteerAiPanel(volMount);
    }
  }
  if (state.view === 'profile') {
    const historyCard = document.createElement('div');
    historyCard.className = 'card';
    historyCard.innerHTML = '<div class="card-header"><h3 class="card-title">My History</h3></div><p class="meta-line">Loading…</p>';
    container.prepend(historyCard);
    api('/api/my/history').then(({ history, total }) => {
      historyCard.querySelector('p').outerHTML = history.length
        ? `<div class="meta-line">${total} record(s), newest first</div><div style="max-height:320px;overflow-y:auto">${history.map((h) => `
            <div style="padding:8px 0;border-bottom:1px solid var(--border)"><strong>${esc(h.title)}</strong>
              <div class="meta-line">${esc([h.type, h.status, h.date].filter(Boolean).join(' · '))}</div></div>`).join('')}</div>`
        : '<p class="meta-line">No data yet — what you do on Sisonke will appear here.</p>';
    }).catch((err) => { historyCard.querySelector('p').textContent = err.message; });
    if (window.SisonkeEnhancements?.enhanceProfileView) {
      window.SisonkeEnhancements.enhanceProfileView(container);
    }
    const oppMount = container.querySelector('#profile-opp-prefs-mount');
    if (oppMount && window.SisonkeOpportunityHub?.renderOpportunityPreferencesSection) {
      window.SisonkeOpportunityHub.renderOpportunityPreferencesSection(oppMount);
    }
  }
  if (window.SisonkeEnhancements?.syncLeafletMap) {
    window.SisonkeEnhancements.syncLeafletMap();
  }
}

function renderOverview() {
  const s = state.data.summary;
  const comms = filteredCommunities();
  const commPage = paginateList(comms, 'overview_communities', PER_PAGE);
  const recs = state.data.recommendations || [];
  const struggling = state.data.struggling_communities || [];
  const mine = state.data.my_workspace || { requests: [], donations: [], applications: [], assignments: [] };
  const isAdmin = state.user?.role === 'platform_admin';
  const isVerified = state.user?.verification_status === 'verified' || isAdmin;
  const canCommunities = state.allowedViews.includes('communities');

  const completionHtml = !isAdmin && window.SisonkeSettings?.renderCompletionCard && state.user?.profile_completion
    ? window.SisonkeSettings.renderCompletionCard(state.user.profile_completion, true)
    : '';

  const roleGuideCard = isAdmin
    ? `
      <div class="card role-command-banner">
        <div class="card-header">
          <div>
            <h2 class="card-title">Administrator Command &amp; Platform Governance</h2>
            <div class="meta-line">Nothing goes live before Admin review: accept or reject requests, pledges, volunteer claims, opportunities &amp; appeals, and export CSV / Excel / watermarked PDF.</div>
          </div>
          <div class="action-row-inline">
            <button type="button" class="btn-gold" data-jump-view="admin_approvals">Open Approvals Queue</button>
            <button type="button" class="btn-subtle" data-jump-view="distribution_dashboard">D3 Distribution Flow</button>
            <button type="button" class="btn-subtle" data-jump-view="audit">Audit &amp; Exports</button>
          </div>
        </div>
      </div>
    `
    : state.user?.role === 'donor'
    ? `
      <div class="card role-command-banner">
        <div class="card-header">
          <div>
            <h2 class="card-title">Donor Standards &amp; My Pledge Status</h2>
            <div class="meta-line">
              Deliver what was pledged on time, give items that are safe and usable, say early if plans change, and contact recipients only through an approved connection. Every pledge &amp; donation shows Pending, Accepted, or Rejected status.
            </div>
          </div>
          <div class="action-row-inline">
            <button type="button" class="btn-gold" data-jump-view="donations">My Donations &amp; Status (${mine.donations.length})</button>
            <button type="button" class="btn-teal" data-jump-view="impact_stories">Impact Stories (Zero-PII)</button>
          </div>
        </div>
      </div>
    `
    : state.user?.role === 'volunteer'
    ? `
      <div class="card role-command-banner">
        <div class="card-header">
          <div>
            <h2 class="card-title">Volunteer Safeguarding &amp; Field Conduct</h2>
            <div class="meta-line">
              Complete tasks on time or report early that you can’t, protect people’s personal information, never ask for payment or favors, and report safety concerns — especially involving children.
            </div>
          </div>
          <div class="action-row-inline">
            <button type="button" class="btn-gold" data-jump-view="volunteers">Assigned Tasks (${mine.assignments.length})</button>
            <button type="button" class="btn-teal" data-jump-view="distributions">Confirm Deliveries</button>
            <button type="button" class="btn-subtle" data-jump-view="safety">Report Safety Concern</button>
          </div>
        </div>
      </div>
    `
    : `
      <div class="card role-command-banner">
        <div class="card-header">
          <div>
            <h2 class="card-title">Community Member Rights &amp; Anti-Scam Charter</h2>
            <div class="meta-line">
              Browse verified schemes, check eligibility, submit assistance requests (${mine.requests.length}), confirm when help is received, and file appeals. Give truthful info, keep contact details updated, and report anyone asking for a fee.
            </div>
          </div>
          <div class="action-row-inline">
            <button type="button" class="btn-gold" data-jump-view="assistance">My Requests &amp; Confirm Receipt</button>
            <button type="button" class="btn-teal" data-jump-view="profile">Update Contact Details</button>
            <button type="button" class="btn-subtle" data-jump-view="safety">Report Scam / Fee</button>
          </div>
        </div>
      </div>
    `;

  const roleBanner = roleGuideCard;

  return `
    ${completionHtml}
    ${!isVerified ? `
      <div class="card verification-banner is-pending">
        <div class="card-header">
          <div>
            <h2 class="card-title">Anti-Scam Verification Pending</h2>
            <div class="meta-line">
              To protect families and donors from scams, operational pages stay locked until your identity is verified.
            </div>
          </div>
          <button type="button" class="btn-gold" data-jump-view="profile">Open Verification &amp; Role Settings</button>
        </div>
      </div>
    ` : ''}

    <div class="kpi-strip">
      <div class="kpi-card">
        <span class="kpi-value tabular">${s.registered_communities}</span>
        <span class="kpi-label">Registered communities</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-value tabular">${s.households_requiring_assistance}</span>
        <span class="kpi-label">Households needing support</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-value tabular">${s.available_food_parcels}</span>
        <span class="kpi-label">Verified food parcels ready</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-value tabular" style="color:${s.food_shortage_gap > 0 ? 'var(--red)' : 'var(--green)'}">${s.food_shortage_gap}</span>
        <span class="kpi-label">Remaining parcel shortage</span>
      </div>
    </div>

    <div id="overview-realtime-analysis-mount"></div>

    <div id="overview-line-charts-mount"></div>

    ${struggling.length ? `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Most Struggling Communities &amp; Highest Unmet Need</h2>
            <div class="meta-line">Ranked by urgency, household shortfall units, and days since last support</div>
          </div>
          ${state.allowedViews.includes('analytics') ? `<button type="button" class="btn-subtle" data-jump-view="analytics">Full Impact Analytics</button>` : ''}
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px">
          ${struggling.slice(0, 4).map((sc) => `
            <div style="border:1px solid var(--border);border-radius:12px;padding:10px 12px">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                <strong>${esc(sc.community || sc.name || 'Community')}</strong>
                <span class="struggle-chip">Gap ${sc.shortfall_units}</span>
              </div>
              <div class="meta-line" style="margin-top:3px">${esc(sc.province)} · ${esc(sc.primary_need_category)}</div>
              <div class="meta-line" style="margin-top:3px">Coverage: <strong class="tabular">${sc.coverage_pct}%</strong> · <span class="tabular">${sc.days_since_support}d</span> since support</div>
            </div>
          `).join('')}
        </div>
      </div>
    ` : ''}

    ${roleBanner}

    ${can('ai.assistant') ? `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Gemini AI Intelligence &amp; Community Support</h2>
            <div class="meta-line">
              ${isAdmin
                ? 'Community intelligence Q&A, needs prediction, fraud/URL safety scanning, natural-language reports &amp; 14-language translation'
                : state.user.role === 'donor'
                ? 'AI opportunity drafting ("Improve with AI"), high-need community discovery, smart search &amp; multilingual translation'
                : state.user.role === 'volunteer'
                ? 'AI volunteer skill &amp; shift recommendations, opportunity matching &amp; 14-language translation'
                : 'Personal opportunity assistant, two-layer AI eligibility matching, natural-language search &amp; 14-language translation'}
            </div>
          </div>
          <div class="action-row-inline">
            <button type="button" class="btn-gold" data-jump-view="assistant">Open AI Intelligence Hub</button>
            ${state.allowedViews.includes('opportunities') ? `<button type="button" class="btn-subtle" data-jump-view="opportunities">Opportunities Hub</button>` : ''}
          </div>
        </div>
      </div>
    ` : ''}

    ${recs.length ? `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Priority Resource Matching Recommendation</h2>
            <div class="meta-line">Explainable matching · Coordinator review required before allocation</div>
          </div>
          ${can('matching.view') || can('matching.decide') ? `<button type="button" class="btn-gold" data-jump-view="matching">Review Match</button>` : ''}
        </div>
        <p style="margin:0;font-size:0.9rem">
          <strong>${esc(recs[0].community_name)}</strong> (${esc(recs[0].province)}) requires <strong class="tabular">${recs[0].households_needing}</strong> units (${esc(recs[0].category)}).
          Verified donation <strong>${esc(recs[0].donation_reference)}</strong> provides <strong class="tabular">${recs[0].available_qty}</strong> units —
          ${recs[0].projected_shortage > 0 ? `leaving a <strong class="tabular" style="color:var(--red)">${recs[0].projected_shortage}-unit shortage</strong>.` : 'fully meeting the need.'}
        </p>
      </div>
    ` : ''}

    ${canCommunities ? `
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Communities Requiring Visibility (${comms.length})</h2>
          <span class="meta-line">${esc(state.data.demo_notice || '')}</span>
        </div>
        ${comms.length ? '' : '<p style="margin:0;color:var(--ink-muted)">No data yet — no communities recorded or matching filters.</p>'}
      </div>

      ${commPage.slice.map((c) => {
        const m = statusMeta(c.support_status);
        return `
          <article class="row-card">
            <div class="row-card-main">
              <div class="status-label"><span class="status-dot ${m.dot}"></span>${esc(m.label)}</div>
              <strong style="font-size:1.02rem">${esc(c.name)}</strong>
              <div class="meta-line">
                <span>${esc(c.district)}, ${esc(c.province)}, ${esc(c.country)}</span>
                <span aria-hidden="true">·</span>
                <span>Pop. <span class="tabular">${c.population_estimate.toLocaleString()}</span></span>
                <span aria-hidden="true">·</span>
                <span>Food need: <strong class="tabular">${c.food_need_households}</strong> households</span>
              </div>
            </div>
            <div class="row-card-actions">
              <span class="tabular" style="font-weight:700;color:var(--teal-deep)">Score ${c.urgency_score}/100</span>
              <button type="button" class="btn-subtle" data-inspect-comm="${c.id}">Inspect on map</button>
            </div>
          </article>
        `;
      }).join('')}
      ${renderPaginationBar(commPage, 'overview_communities')}
    ` : `
      <div class="card">
        <h2 class="card-title">Role-Isolated Workspace Summary</h2>
        <p style="margin:0;font-size:0.88rem;color:var(--ink-muted)">
          ${esc(state.data.demo_notice)} Only pages authorised for your active role (${esc(state.user.role_label)}) and verification level appear in your navigation menu.
        </p>
      </div>
    `}
  `;
}

function renderProfile() {
  const u = state.user;
  const d = u.profile_details || {};
  const v = u.verification_details || {};
  const mine = state.data.my_workspace || { requests: [], donations: [], applications: [], assignments: [] };
  const isVerified = u.verification_status === 'verified' || u.role === 'platform_admin';

  return `
    <div class="card verification-banner ${isVerified ? 'is-verified' : 'is-pending'}">
      <div class="card-header">
        <div>
          <h2 class="card-title">Anti-Scam Identity Verification</h2>
          <div class="meta-line">
            ${isVerified
              ? `Verified identity on file (${esc(v.id_type || 'ID')} · ****${esc(v.id_last4 || '0000')}). Verified ${esc(v.verified_at || 'active')}.`
              : 'Your account is pending verification review. Keep your local reference & ID details accurate to unlock all role pages.'}
          </div>
        </div>
        <span class="verif-pill ${isVerified ? 'is-verified' : 'is-pending'}">
          ${isVerified ? 'Verified Account' : 'Pending Review'}
        </span>
      </div>

      <form id="my-verification-form" class="stack-sm">
        <div class="form-grid">
          <label>Verification Document Type
            <select name="id_type" required>
              <option value="national_id" ${v.id_type === 'national_id' ? 'selected' : ''}>National Identification Number</option>
              <option value="sa_id" ${v.id_type === 'sa_id' ? 'selected' : ''}>South African ID / Smart ID</option>
              <option value="passport" ${v.id_type === 'passport' ? 'selected' : ''}>Passport Number</option>
              <option value="community_voucher" ${v.id_type === 'community_voucher' ? 'selected' : ''}>Ward / Community Voucher</option>
            </select>
          </label>
          <label>Last 4–6 Reference Digits
            <input name="id_last4" minlength="4" maxlength="6" value="${esc(v.id_last4 || '')}" placeholder="e.g. 4821" required>
          </label>
        </div>
        <div class="form-grid">
          <label>Physical Area / Ward
            <input name="physical_area" value="${esc(v.physical_area || '')}" placeholder="e.g. Matsulu Ext 2" required>
          </label>
          <label>Local Reference Person Name
            <input name="reference_name" value="${esc(v.reference_name || '')}" placeholder="e.g. Ward Councillor / Community Elder" required>
          </label>
        </div>
        <div class="form-grid">
          <label>Reference Contact Phone
            <input type="tel" name="reference_phone" value="${esc(v.reference_phone || '')}" placeholder="+27 82 000 0000" required>
          </label>
          <label>Verification Note (Optional)
            <input name="verification_note" value="${esc(v.verification_note || '')}" placeholder="Short note for verification desk">
          </label>
        </div>
        <div class="action-row-inline">
          <button type="submit" class="btn-teal">${isVerified ? 'Update Verification Info' : 'Submit Verification Details'}</button>
          <span class="meta-line">Masked digits only — never share full ID numbers publicly.</span>
        </div>
      </form>
    </div>

    ${u.role !== 'platform_admin' ? `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Switch My Account Role</h2>
            <div class="meta-line">Switch smoothly between Community Member, Donor, and Volunteer inside your account.</div>
          </div>
          <span class="badge-mine">${esc(u.role_label)}</span>
        </div>
        <div class="action-row-inline">
          <select id="profile-role-switch-select" style="width:auto;min-width:220px">
            <option value="community_member" ${u.role === 'community_member' ? 'selected' : ''}>Community Member</option>
            <option value="donor" ${u.role === 'donor' ? 'selected' : ''}>Donor</option>
            <option value="volunteer" ${u.role === 'volunteer' ? 'selected' : ''}>Volunteer</option>
          </select>
          <button type="button" id="profile-role-switch-btn" class="btn-gold">Switch Role</button>
        </div>
      </div>
    ` : ''}

    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">My Personal Profile (Strictly Private Page)</h2>
          <div class="meta-line">Only you can view or edit your personal profile and submissions. Other accounts cannot open your personal page.</div>
        </div>
        <span class="badge-mine">${esc(u.role_label)}</span>
      </div>

      <form id="my-profile-form" class="stack-sm">
        <div class="form-grid">
          <label>Full Name<input name="full_name" value="${esc(u.name)}" required></label>
          <label>Phone / Contact Number<input name="phone" value="${esc(u.phone || '')}" placeholder="+27 ..."></label>
        </div>
        <div class="form-grid">
          <label>Profile Image (PNG, JPEG or WEBP; max 2 MB)
            <input id="profile-avatar-input" type="file" accept="image/png,image/jpeg,image/webp">
          </label>
          <div class="profile-avatar-preview">${u.avatar_url ? `<img src="${esc(u.avatar_url)}" alt="Profile image" loading="lazy" width="72" height="72">` : '<span class="meta-line">No profile image selected</span>'}</div>
        </div>
        <div class="form-grid">
          <label>Country (Select or Type Manually)
            <select name="country_name" id="profile-country-select" required>
              ${window.SisonkeAfrica ? window.SisonkeAfrica.buildCountryOptionsHtml(u.country_name || 'South Africa', false, true) : `<option value="${esc(u.country_name || 'South Africa')}" selected>${esc(u.country_name || 'South Africa')}</option>`}
            </select>
          </label>
          <label>Province / County / Region<input name="province_name" value="${esc(u.province_name || '')}" required></label>
        </div>
        <div id="profile-country-manual-wrap" class="form-grid" hidden>
          <label>Manual Country Name (Any Case)<input name="country_manual" id="profile-country-manual" placeholder="Type any country name"></label>
        </div>
        <div class="form-grid">
          <label>District / Municipality<input name="district_name" value="${esc(u.district_name || d.district_name || '')}" placeholder="e.g. Ehlanzeni"></label>
          <label>Settlement Type
            <select name="settlement_type">
              ${['village', 'township', 'ward', 'suburb', 'settlement']
                .map((st) => `<option value="${st}" ${(u.settlement_type || d.settlement_type || 'village').toLowerCase() === st ? 'selected' : ''}>${st.charAt(0).toUpperCase() + st.slice(1)}</option>`)
                .join('')}
            </select>
          </label>
        </div>
        <div class="form-grid">
          <label>Ward (Manual)<input name="ward_name" value="${esc(u.ward_name || d.ward_name || '')}" placeholder="e.g. Ward 4"></label>
          <label>Township (Manual)<input name="township_name" value="${esc(u.township_name || d.township_name || '')}" placeholder="e.g. Matsulu"></label>
        </div>
        <div class="form-grid">
          <label>Village (Manual)<input name="village_name" value="${esc(u.village_name || d.village_name || '')}" placeholder="e.g. KaNyamazane"></label>
          <label>Primary Village / Township / Ward Name
            <input name="settlement_name" value="${esc(u.settlement_name || d.settlement_name || d.community_or_ward || '')}" placeholder="Updating creates or joins your settlement on the map">
          </label>
        </div>
        <div class="form-grid">
          <label>Preferred Language
            <input name="preferred_language" value="${esc(u.preferred_language || d.preferred_language || 'English')}" placeholder="e.g. isiZulu, Swahili, French, Arabic">
          </label>
          <label>Organisation / Operations Unit
            <input name="${u.role === 'donor' ? 'organisation_name' : u.role === 'platform_admin' ? 'admin_unit' : 'community_or_ward'}"
              value="${esc(d.organisation_name || d.admin_unit || d.community_or_ward || '')}"
              placeholder="Organisation or Operations Unit">
          </label>
        </div>
        <div class="form-grid">
          <label>Skills / Focus Area
            <input name="${u.role === 'volunteer' ? 'skills' : 'focus_sector'}"
              value="${esc(d.skills || d.focus_sector || d.primary_need_interest || '')}"
              placeholder="Skills or support focus">
          </label>
        </div>
        <div class="action-row-inline">
          <button type="submit" class="btn-gold">Save My Profile</button>
          <span class="meta-line">Email: ${esc(u.email)} · ${u.settlement_name ? `Linked Settlement: ${esc(u.settlement_name)} (${esc(u.settlement_type || 'community')})` : 'POPIA Consent: Active'}</span>
        </div>
      </form>
    </div>

    <div id="profile-opp-prefs-mount"></div>

    ${state.user.role === 'platform_admin' ? `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Administrator Governance Scope</h2>
            <div class="meta-line">Administrators manage moderation, verification, matching approvals, distribution oversight, and exports without submitting community assistance requests.</div>
          </div>
          <div class="action-row-inline">
            <button type="button" class="btn-gold" data-jump-view="identity_admin">Identity &amp; Verification Hub</button>
            <button type="button" class="btn-subtle" data-jump-view="audit">Audit &amp; Exports</button>
          </div>
        </div>
      </div>
    ` : (() => {
      const reqPage = paginateList(mine.requests, 'profile_requests', PER_PAGE);
      const appPage = paginateList(mine.applications, 'profile_applications', PER_PAGE);
      const donPage = paginateList(mine.donations, 'profile_donations', PER_PAGE);
      const asgPage = paginateList(mine.assignments, 'profile_assignments', PER_PAGE);
      return `
        ${can('assistance.request') ? `
          <div class="card">
            <div class="card-header">
              <h2 class="card-title">My Assistance Requests (${mine.requests.length})</h2>
              ${isVerified ? `<button type="button" class="btn-subtle" data-open-modal="request">Submit New Request</button>` : ''}
            </div>
            ${mine.requests.length === 0 ? '<p class="meta-line">No data yet — you have not submitted any assistance requests.</p>' : reqPage.slice.map((r) => `
              <div class="row-card" style="box-shadow:none;border:1px solid var(--border)">
                <div class="row-card-main">
                  <div class="meta-line">
                    <strong>${esc(r.community_name)}</strong>
                    <span class="badge-status">${esc(r.status.replace('_', ' '))}</span>
                    <span>${esc(r.category.replace('_', ' '))} · <strong class="tabular">${r.quantity_requested}</strong> households</span>
                  </div>
                  <span style="font-size:0.86rem">${esc(r.details)}</span>
                </div>
                <div class="action-row-inline">
                  ${!['completed', 'withdrawn'].includes(r.status) ? `
                    <button type="button" class="btn-subtle" data-edit-request="${r.id}">Edit</button>
                    <button type="button" class="btn-subtle" data-withdraw-request="${r.id}">Withdraw</button>
                  ` : ''}
                </div>
              </div>
            `).join('')}
            ${renderPaginationBar(reqPage, 'profile_requests')}
          </div>
        ` : ''}

        ${can('opportunities.apply') ? `
          <div class="card">
            <div class="card-header">
              <h2 class="card-title">My Opportunity Applications (${mine.applications.length})</h2>
              ${isVerified && state.allowedViews.includes('opportunities') ? `<button type="button" class="btn-subtle" data-jump-view="opportunities">Browse Opportunities</button>` : ''}
            </div>
            ${mine.applications.length === 0 ? '<p class="meta-line">No data yet — no applications submitted.</p>' : appPage.slice.map((a) => `
              <div class="row-card" style="box-shadow:none;border:1px solid var(--border)">
                <div class="row-card-main">
                  <strong>${esc(a.opportunity_title)}</strong>
                  <div class="meta-line">
                    <span>${esc(a.organisation_name)}</span>
                    <span>·</span>
                    <span class="badge-status">${esc(a.status)}</span>
                    <span>·</span>
                    <span>Applied ${esc(a.created_at)}</span>
                  </div>
                </div>
                ${a.status !== 'withdrawn' ? `<button type="button" class="btn-subtle" data-withdraw-app="${a.id}">Withdraw</button>` : ''}
              </div>
            `).join('')}
            ${renderPaginationBar(appPage, 'profile_applications')}
          </div>
        ` : ''}

        <div class="card">
          <div class="card-header">
            <h2 class="card-title">My Donations (${mine.donations.length}) &amp; Volunteer Tasks (${mine.assignments.length})</h2>
            <div class="action-row-inline">
              ${isVerified && can('donations.create') ? `<button type="button" class="btn-subtle" data-open-modal="donation">Register Donation</button>` : ''}
              ${isVerified && can('volunteers.manage') ? `<button type="button" class="btn-subtle" data-open-modal="skills">Register Skills</button><button type="button" class="btn-subtle" data-jump-view="volunteers">Browse Tasks</button>` : ''}
            </div>
          </div>
          ${donPage.slice.map((dn) => `
            <div class="row-card" style="box-shadow:none;border:1px solid var(--border)">
              <div class="row-card-main">
                <strong>${esc(dn.reference_number)} — ${esc(dn.item_name)}</strong>
                <div class="meta-line"><span>${dn.quantity_available}/${dn.quantity_total} available</span> · <span class="badge-status">${esc(dn.status.replace('_', ' '))}</span></div>
              </div>
              <button type="button" class="btn-subtle" data-edit-donation="${dn.id}">Update Notes</button>
            </div>
          `).join('')}
          ${renderPaginationBar(donPage, 'profile_donations')}
          ${asgPage.slice.map((v) => `
            <div class="row-card" style="box-shadow:none;border:1px solid var(--border)">
              <div class="row-card-main">
                <strong>${esc(v.title)}</strong>
                <div class="meta-line"><span>${esc(v.community_name)}</span> · <span class="badge-status">${esc(v.status)}</span></div>
              </div>
              ${v.status === 'assigned' ? `<button type="button" class="btn-gold" data-complete-assignment="${v.id}">Mark Completed</button>` : ''}
            </div>
          `).join('')}
          ${renderPaginationBar(asgPage, 'profile_assignments')}
          ${mine.donations.length === 0 && mine.assignments.length === 0 ? '<p class="meta-line">No data yet — no personal donations or volunteer tasks recorded.</p>' : ''}
        </div>
      `;
    })()}
  `;
}

function renderCommunities() {
  const comms = filteredCommunities();
  const pageMeta = paginateList(comms, 'communities', PER_PAGE);
  const canAdd = state.user?.verification_status === 'verified' || state.user?.role === 'platform_admin';
  return `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Registered Community Profiles (Wards, Townships &amp; Villages)</h2>
          <div class="meta-line">Manually add or browse countries, provinces, wards, townships, villages, and verified needs data (any case accepted)</div>
        </div>
        ${canAdd ? `<button type="button" class="btn-gold" data-open-modal="community">+ Add Ward / Township / Village</button>` : ''}
      </div>
    </div>
    ${window.SisonkeSupport?.requestFormHtml() || ''}
    ${pageMeta.slice.length ? pageMeta.slice.map((c) => {
      const m = statusMeta(c.support_status);
      const memberCount = Number(c.member_count || 1);
      const subParts = [c.ward_name, c.township_name, c.village_name].filter(Boolean);
      return `
        <div class="card">
          <div class="card-header">
            <div>
              <h3 style="font-size:1.02rem">${esc(c.name)}</h3>
              <div class="meta-line"><span style="text-transform:capitalize;font-weight:600">${esc(c.settlement_type || 'community')}</span> · ${esc(c.district)}, ${esc(c.province)}, ${esc(c.country)}${subParts.length ? ` · (${esc(subParts.join(' / '))})` : ''} · <strong class="tabular">${memberCount}</strong> registered member(s)</div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <span class="status-label"><span class="status-dot ${m.dot}"></span>${esc(m.label)}</span>
              ${window.SisonkeSupport?.communityRequestButtonHtml(c) || ''}
              <button type="button" class="btn-subtle" data-inspect-comm="${c.id}">Inspect on Map</button>
            </div>
          </div>
          <div class="meta-line">
            <span>Population: <strong class="tabular">${Number(c.population_estimate || 0).toLocaleString()}</strong></span>
            <span>·</span>
            <span>Households: <strong class="tabular">${Number(c.household_estimate || 0).toLocaleString()}</strong></span>
            <span>·</span>
            <span>Facilities: ${esc(c.facilities_summary)}</span>
          </div>
          <div class="meta-line">
            <span>Food need: <strong class="tabular">${c.food_need_households}</strong></span>
            <span>·</span>
            <span>Clothing need: <strong class="tabular">${c.clothing_need_households}</strong></span>
            <span>·</span>
            <span>School supplies: <strong class="tabular">${c.school_supply_need ?? c.school_need_households ?? 0}</strong></span>
            <span>·</span>
            <span>Last supported: ${esc(c.last_supported_at || 'None recorded')}</span>
          </div>
          ${window.SisonkeSupport?.communityRequestsHtml(c) || ''}
        </div>
      `;
    }).join('') : '<div class="card"><p class="meta-line" style="margin:0">No data yet.</p></div>'}
    ${renderPaginationBar(pageMeta, 'communities')}
  `;
}

function statusPillHtml(rawStatus) {
  const s = String(rawStatus || '').toLowerCase();
  if (['pending_admin_review', 'pending_review', 'registered', 'under_review', 'submitted', 'stage_1_verification', 'stage_2_coordination'].includes(s)) {
    const label = s === 'registered' || s === 'pending_admin_review' || s === 'pending_review'
      ? 'Pending Admin Approval'
      : s.replace(/_/g, ' ');
    return `<span class="badge-status is-pending">${esc(label)}</span>`;
  }
  if (['verified', 'accepted', 'approved', 'matched', 'delivered', 'impact_recorded', 'completed', 'confirmed', 'upheld'].includes(s)) {
    const label = s === 'verified' ? 'Accepted / Verified' : s.replace(/_/g, ' ');
    return `<span class="badge-status is-accepted">${esc(label)}</span>`;
  }
  if (['rejected', 'declined', 'flagged', 'withdrawn'].includes(s)) {
    return `<span class="badge-status is-rejected">${esc(s.replace(/_/g, ' '))}</span>`;
  }
  if (['plan_changed', 'cannot_complete', 'unable'].includes(s)) {
    return `<span class="badge-status is-warning">${esc(s.replace(/_/g, ' '))}</span>`;
  }
  return `<span class="badge-status">${esc(s.replace(/_/g, ' '))}</span>`;
}

function renderAssistance() {
  const reqs = state.data.requests || [];
  const pageMeta = paginateList(reqs, 'assistance', PER_PAGE);
  const isAdmin = state.user?.role === 'platform_admin';
  return `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Assistance Requests (${reqs.length})</h2>
          <div class="meta-line">Every request requires Admin review before resource allocation. Confirm when help has been received, or appeal if a decision is wrong.</div>
        </div>
        ${can('assistance.request') && !isAdmin ? `<button type="button" class="btn-gold" data-open-modal="request">New Request</button>` : ''}
      </div>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr><th>Community</th><th>Category</th><th>Requested</th><th>Fulfilled</th><th>Status</th><th>Details &amp; Actions</th></tr>
          </thead>
          <tbody>
            ${pageMeta.slice.length ? pageMeta.slice.map((r) => `
              <tr>
                <td>
                  <strong>${esc(r.community_name)}</strong>
                  ${r.urgent ? ' · <span style="color:var(--red);font-weight:600">Urgent</span>' : ''}
                  ${r.is_overdue ? ' · <span class="badge-status is-rejected">Overdue</span>' : ''}
                  ${r.is_mine ? ' <span class="badge-mine">Mine</span>' : ''}
                </td>
                <td>${esc(String(r.category || '').replace(/_/g, ' '))}</td>
                <td class="tabular">${r.quantity_requested}</td>
                <td class="tabular">${r.quantity_fulfilled}</td>
                <td>${statusPillHtml(r.status)}</td>
                <td>
                  <div>${esc(r.details)}</div>
                  ${r.rejection_reason ? `<div class="meta-line" style="color:var(--red);margin-top:4px"><strong>Admin rejection reason:</strong> ${esc(r.rejection_reason)}</div>` : ''}
                  ${r.receipt_confirmed_at ? `<div class="meta-line" style="color:var(--green);margin-top:4px">✓ Help confirmed received (${esc(String(r.receipt_confirmed_at).slice(0, 10))})${r.receipt_note ? ` — "${esc(r.receipt_note)}"` : ''}</div>` : ''}
                  <div class="action-row-inline" style="margin-top:6px">
                    ${isAdmin && ['pending_admin_review', 'under_review'].includes(r.status) ? `
                      <button type="button" class="btn-gold" data-decide-req="${r.id}" data-decision="accept">Accept Request</button>
                      <button type="button" class="btn-subtle" data-decide-req="${r.id}" data-decision="reject">Reject</button>
                    ` : ''}
                    ${r.is_mine && ['allocated', 'in_distribution', 'awaiting_confirmation', 'completed'].includes(r.status) && !r.receipt_confirmed_at ? `
                      <button type="button" class="btn-gold" data-confirm-req-receipt="${r.id}" data-expected="${r.quantity_fulfilled || r.quantity_requested || 1}">Confirm Help Received</button>
                    ` : ''}
                    ${r.is_mine && r.status === 'rejected' && state.allowedViews.includes('appeals') ? `
                      <button type="button" class="btn-teal" data-jump-view="appeals">File Appeal</button>
                    ` : ''}
                    ${r.is_mine && !['completed', 'withdrawn', 'rejected'].includes(r.status) ? `
                      <button type="button" class="btn-subtle" data-edit-request="${r.id}">Edit</button>
                      <button type="button" class="btn-subtle" data-withdraw-request="${r.id}">Withdraw</button>
                    ` : ''}
                    ${window.SisonkeSupport?.offerButtonHtml(r) || ''}
                  </div>
                  ${window.SisonkeSupport?.offersHtml(r) || ''}
                  ${window.SisonkeSupport?.threadHtml(r) || ''}
                </td>
              </tr>
            `).join('') : '<tr><td colspan="6" class="meta-line">No data yet.</td></tr>'}
          </tbody>
        </table>
      </div>
      ${renderPaginationBar(pageMeta, 'assistance')}
    </div>
  `;
}

function renderDonationLifecycle(status) {
  if (status === 'rejected') {
    return `<div class="lifecycle-track"><span class="lifecycle-step is-current" style="border-color:var(--red);color:var(--red)">Rejected by Admin</span></div>`;
  }
  if (status === 'plan_changed') {
    return `<div class="lifecycle-track"><span class="lifecycle-step is-current">Plan Change Reported</span></div>`;
  }
  const stages = [
    { key: 'registered', label: '1. Pending Admin' },
    { key: 'verified', label: '2. Accepted / Verified' },
    { key: 'matched', label: '3. Matched' },
    { key: 'approved', label: '4. Approved' },
    { key: 'delivered', label: '5. Delivered' },
    { key: 'impact_recorded', label: '6. Impact Recorded' },
  ];
  const idx = stages.findIndex((s) => s.key === status);
  return `
    <div class="lifecycle-track">
      ${stages.map((s, i) => `
        <span class="lifecycle-step ${i < idx ? 'is-done' : i === idx ? 'is-current' : ''}">${s.label}</span>
      `).join('')}
    </div>
  `;
}

function renderDonations() {
  const items = state.data.donations || [];
  const query = String(state.donationFilters?.query || '').trim().toLowerCase();
  const statusFilter = String(state.donationFilters?.status || '').toLowerCase();
  const filteredItems = items.filter((d) => {
    const status = String(d.status || '').toLowerCase();
    if (statusFilter && status !== statusFilter) return false;
    const searchable = [d.reference_number, d.category, d.item_name, d.donor_name, d.status, d.rejection_reason, d.plan_change_note, d.notes]
      .map((x) => String(x || '')).join(' ').toLowerCase();
    return !query || searchable.includes(query);
  });
  const pageMeta = paginateList(filteredItems, 'donations', PER_PAGE);
  const isAdmin = state.user?.role === 'platform_admin';
  return `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Multi-Resource Donations &amp; Approval Tracking (${items.length})</h2>
          <div class="meta-line">Deliver safe, usable items on time. Say early if plans change, and contact recipients only through an approved connection.</div>
        </div>
        ${can('donations.create') && !isAdmin ? `<button type="button" class="btn-gold" data-open-modal="donation">Register Donation</button>` : ''}
      </div>
    </div>
    <form id="donations-filter-form" class="card donations-search-form">
      <label>Search donations<input type="search" name="donation_query" value="${esc(state.donationFilters?.query || '')}" placeholder="Reference, item, donor, pending, approved, rejected…" autocomplete="off"></label>
      <label>Status<select name="donation_status">
        <option value="" ${!statusFilter ? 'selected' : ''}>All statuses</option>
        ${Array.from(new Set(items.map((d) => String(d.status || '').toLowerCase()).filter(Boolean))).sort().map((status) => `<option value="${esc(status)}" ${statusFilter === status ? 'selected' : ''}>${esc(status.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()))}</option>`).join('')}
      </select></label>
      <div class="donations-search-actions"><button type="submit" class="btn-teal">Search</button><button type="button" class="btn-subtle" data-donation-reset>Clear</button></div>
      <div class="meta-line donations-search-count">Showing ${filteredItems.length} of ${items.length} database records</div>
    </form>
    ${pageMeta.slice.length ? pageMeta.slice.map((d) => `
      <article class="row-card">
        <div class="row-card-main">
          <div class="meta-line">
            <strong class="tabular">${esc(d.reference_number)}</strong>
            <span>·</span>
            <span>${esc(d.category.replace(/_/g, ' '))}</span>
            ${statusPillHtml(d.status)}
            ${d.is_overdue ? '<span class="badge-status is-rejected">Overdue</span>' : ''}
            ${d.is_mine ? '<span class="badge-mine">Mine</span>' : ''}
          </div>
          <strong>${esc(d.item_name)}</strong>
          <div class="meta-line">
            <span>Donor: ${esc(d.donor_name)}</span>
            <span>·</span>
            <span>Available: <strong class="tabular">${d.quantity_available} / ${d.quantity_total}</strong></span>
          </div>
          ${d.notes ? `<div class="meta-line">${esc(d.notes)}</div>` : ''}
          ${d.rejection_reason ? `<div class="meta-line" style="color:var(--red)"><strong>Admin Rejection Reason:</strong> ${esc(d.rejection_reason)}</div>` : ''}
          ${d.plan_change_note ? `<div class="meta-line"><strong>Early Plan-Change Note:</strong> ${esc(d.plan_change_note)}</div>` : ''}
          ${renderDonationLifecycle(d.status)}
        </div>
        <div class="row-card-actions">
          ${d.status === 'registered' && can('matching.decide')
            ? `<button type="button" class="btn-gold" data-verify-donation="${d.id}">Accept Donation</button>
               <button type="button" class="btn-subtle" data-reject-donation="${d.id}">Reject</button>`
            : `<span class="meta-line">${d.status === 'rejected' ? 'Rejected' : d.quantity_available > 0 ? 'Active in pool' : 'Fully allocated'}</span>`}
          ${d.is_mine && !['rejected', 'delivered', 'impact_recorded', 'plan_changed'].includes(d.status)
            ? `<button type="button" class="btn-teal" data-donation-plan-change="${d.id}" data-donation-ref="${esc(d.reference_number)}">Say Early: Plan Change</button>`
            : ''}
          ${d.is_mine || isAdmin
            ? `<button type="button" class="btn-subtle" data-edit-donation="${d.id}">Update Notes</button>`
            : ''}
        </div>
      </article>
    `).join('') : `<div class="card"><p class="meta-line" style="margin:0">${items.length ? 'No donations match these search filters.' : 'No donation records yet.'}</p></div>`}
    ${renderPaginationBar(pageMeta, 'donations')}
  `;
}

function renderMatchPlanPanel() {
  const plan = state.matchPlan;
  if (!plan) {
    return `<p class="meta-line" style="margin:8px 0 0">Press the button to gather available resources and open needs, match them like-for-like by urgency and location, and get a strategy. Nothing is allocated until you approve a match below.</p>`;
  }
  const r = plan.resources || {};
  const n = plan.needs || {};
  const t = plan.totals || {};
  const stat = (label, value, sub) => `
    <div class="kpi-card"><span class="kpi-value tabular">${esc(String(value))}</span><span class="kpi-label">${esc(label)}</span><span class="meta-line" style="font-size:0.78rem">${esc(sub)}</span></div>`;
  const cats = plan.by_category || [];
  const gaps = (plan.gaps || []).slice(0, 8);
  const surplus = (plan.surplus || []).slice(0, 6);
  const sourceNote = state.matchAiSource === 'gemini'
    ? 'Strategy written by Gemini from the figures above.'
    : 'Rule-based strategy (Gemini is not configured or could not be reached). Figures and matches are the same.';
  return `
    <div class="kpi-strip" style="margin:12px 0">
      ${stat('Resources available', Number(r.units_available || 0).toLocaleString(), `${r.donation_lines || 0} verified donation lines`)}
      ${stat('Open needs', Number(n.units_needed || 0).toLocaleString(), `${n.open_requests || 0} approved requests`)}
      ${stat('Matched', Number(t.matched_units || 0).toLocaleString(), `${(plan.matches || []).length} proposed matches`)}
      ${stat('Need covered', `${t.coverage_pct || 0}%`, `${Number(t.unmet_units || 0).toLocaleString()} units still unmet`)}
    </div>
    ${cats.length ? `
      <div class="table-scroll">
        <table class="data-table">
          <thead><tr><th>Category</th><th>Available</th><th>Needed</th><th>Matched</th><th>Still unmet</th><th>Surplus stock</th></tr></thead>
          <tbody>${cats.map((c) => `
            <tr>
              <td>${esc(c.label)}</td>
              <td class="tabular">${c.available}</td>
              <td class="tabular">${c.needed}</td>
              <td class="tabular">${c.matched}</td>
              <td class="tabular" style="color:${c.unmet > 0 ? 'var(--red)' : 'var(--green)'}">${c.unmet}</td>
              <td class="tabular">${c.surplus}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>` : ''}
    ${gaps.length ? `<p class="meta-line" style="margin:12px 0 4px"><strong>Unmet needs (ask donors for these):</strong></p>
      <ul style="margin:0 0 8px 18px;font-size:0.88rem">${gaps.map((g) => `<li>${esc(g.category_label)} · ${esc(g.community_name)} · ${esc(g.urgency)} urgency · <strong class="tabular">${g.unmet}</strong> of ${g.needed} units unmet</li>`).join('')}</ul>` : ''}
    ${surplus.length ? `<p class="meta-line" style="margin:8px 0 4px"><strong>Stock with no open need yet:</strong></p>
      <ul style="margin:0 0 8px 18px;font-size:0.88rem">${surplus.map((x) => `<li>${esc(x.item_name || x.category_label)} (${esc(x.donation_reference)}) · <strong class="tabular">${x.left}</strong> ${esc(x.unit)} left</li>`).join('')}</ul>` : ''}
    ${(r.awaiting_acceptance || n.awaiting_review) ? `<p class="meta-line" style="margin:8px 0">Waiting on you: ${r.awaiting_acceptance || 0} donation(s) to accept and ${n.awaiting_review || 0} request(s) to review. Approve them so the engine can match more.</p>` : ''}
    ${state.matchAiAnswer ? `<div class="ai-answer-box" style="margin-top:10px">${esc(state.matchAiAnswer)}</div><div class="meta-line" style="margin-top:6px">${esc(sourceNote)}</div>` : ''}`;
}

function renderMatching() {
  const recs = state.data.recommendations || [];
  const pageMeta = paginateList(recs, 'matching', PER_PAGE);
  return `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Smart Resource Matching Engine (${recs.length})</h2>
          <div class="meta-line">Human-in-the-loop prioritisation · Authorised coordinators approve, modify, or reject every match</div>
        </div>
        <button type="button" id="ai-match-insight-btn" class="btn-teal" ${state.matchAiLoading ? 'disabled' : ''}>
          ${state.matchAiLoading ? 'Gathering &amp; matching…' : 'Ask Gemini AI for Match Strategy'}
        </button>
      </div>
      ${renderMatchPlanPanel()}
    </div>
    ${!recs.length ? `
      <div class="card"><p style="margin:0;color:var(--ink-muted)">No unmatched verified donations currently waiting for allocation. Register and verify a donation to generate matches.</p></div>
    ` : pageMeta.slice.map((r) => `
      <div class="card">
        <div class="card-header">
          <div>
            <h3 style="font-size:1.04rem">${esc(r.donation_reference)} → ${esc(r.community_name)}</h3>
            <div class="meta-line">${esc(r.item_name)} · ${esc(r.province)}, ${esc(r.country)}</div>
          </div>
          <span class="tabular" style="font-weight:700;color:var(--teal-deep)">Match Score: ${r.match_score}</span>
        </div>
        <p style="margin:0;font-size:0.88rem">${esc(r.rationale)}</p>
        <div class="meta-line">
          <span>Households needing support: <strong class="tabular">${r.households_needing}</strong></span>
          <span>·</span>
          <span>Available units: <strong class="tabular">${r.available_qty}</strong></span>
          <span>·</span>
          <span>Shortage after allocation: <strong class="tabular" style="color:${r.projected_shortage > 0 ? 'var(--red)' : 'var(--green)'}">${r.projected_shortage}</strong></span>
        </div>
        ${can('matching.decide') ? `
          <form class="matching-decision-form" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:6px">
            <input type="hidden" name="donation_id" value="${r.donation_id}">
            <input type="hidden" name="community_id" value="${r.community_id}">
            <input type="hidden" name="assistance_request_id" value="${r.assistance_request_id}">
            <input type="hidden" name="match_score" value="${r.match_score}">
            <input type="hidden" name="rationale" value="${esc(r.rationale)}">
            <label style="flex-direction:row;align-items:center;gap:8px;width:auto">
              Approve Qty:
              <input type="number" name="quantity" min="1" max="${r.available_qty}" value="${r.recommended_qty}" style="width:90px">
            </label>
            <button type="submit" data-decision="approved" class="btn-gold">Approve Allocation</button>
            <button type="submit" data-decision="rejected" class="btn-subtle">Reject Match</button>
          </form>
        ` : `<p class="meta-line">Review mode: Platform Administrators approve final allocations.</p>`}
      </div>
    `).join('')}
    ${renderPaginationBar(pageMeta, 'matching')}
  `;
}

function renderDistributions() {
  const allocs = (state.data.allocations || []).filter((a) => a.status === 'approved');
  const allocPage = paginateList(allocs, 'distributions_pending', PER_PAGE);
  const dists = state.data.distributions || [];
  const distPage = paginateList(dists, 'distributions_done', PER_PAGE);
  const canConfirm = can('distributions.manage') || can('distributions.confirm');
  return `
    <div class="card">
      <h2 class="card-title">Approved Allocations Awaiting Delivery (${allocs.length})</h2>
      ${allocs.length === 0
        ? '<p style="margin:0;color:var(--ink-muted)">No data yet — no pending deliveries.</p>'
        : allocPage.slice.map((a) => `
          <div class="row-card" style="box-shadow:none;border:1px solid var(--border)">
            <div class="row-card-main">
              <strong>${esc(a.donation_reference)} → ${esc(a.community_name)}</strong>
              <div class="meta-line">${esc(a.item_name)} · Approved Quantity: <strong class="tabular">${a.quantity_allocated}</strong></div>
            </div>
            ${canConfirm ? `
              <button type="button" class="btn-gold" data-confirm-delivery="${a.id}" data-qty="${a.quantity_allocated}">Confirm Delivery</button>
            ` : ''}
          </div>
        `).join('')}
      ${renderPaginationBar(allocPage, 'distributions_pending')}
    </div>

    <div class="card">
      <h2 class="card-title">Completed Distribution &amp; Impact Records (${dists.length})</h2>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr><th>Reference</th><th>Community</th><th>Resource</th><th>Qty</th><th>Households Reached</th><th>Confirmed By</th><th>Date</th></tr>
          </thead>
          <tbody>
            ${distPage.slice.length ? distPage.slice.map((d) => `
              <tr>
                <td class="tabular">${esc(d.donation_reference)}</td>
                <td><strong>${esc(d.community_name)}</strong></td>
                <td>${esc(d.item_name)}</td>
                <td class="tabular">${d.delivered_quantity}</td>
                <td class="tabular">${d.households_reached}</td>
                <td>${esc(d.confirmed_by_name)}</td>
                <td class="tabular">${esc(d.delivered_at)}</td>
              </tr>
            `).join('') : '<tr><td colspan="7" class="meta-line">No data yet.</td></tr>'}
          </tbody>
        </table>
      </div>
      ${renderPaginationBar(distPage, 'distributions_done')}
    </div>
  `;
}

function renderOpportunities() {
  const opps = state.data.opportunities || [];
  const pageMeta = paginateList(opps, 'opportunities', PER_PAGE);
  const canApply = can('opportunities.apply');
  return `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Opportunities &amp; Youth Empowerment Hub (${opps.length})</h2>
          <div class="meta-line">Learnerships, internships, scholarships, bursaries, digital skills &amp; entrepreneurship</div>
        </div>
        ${can('opportunities.publish') ? `<button type="button" class="btn-gold" data-open-modal="opportunity">Publish Opportunity</button>` : ''}
      </div>
    </div>
    ${pageMeta.slice.length ? pageMeta.slice.map((o) => `
      <div class="card">
        <div class="card-header">
          <div>
            <h3 style="font-size:1.02rem">${esc(o.title)}</h3>
            <div class="meta-line">
              <span>${esc(o.category.replace('_', ' '))}</span>
              <span>·</span>
              <span>${esc(o.organisation_name)}</span>
              <span>·</span>
              <span>${esc(o.country_name)}</span>
            </div>
          </div>
          <div class="action-row-inline">
            <span class="tabular" style="font-size:0.82rem;color:var(--ink-muted)">Closes ${esc(o.closing_date)}</span>
            ${canApply
              ? (o.my_application
                ? `<span class="badge-mine">Applied</span><button type="button" class="btn-subtle" data-withdraw-app="${o.my_application.id}">Withdraw</button>`
                : `<button type="button" class="btn-gold" data-apply-opportunity="${o.id}" data-opp-title="${esc(o.title)}">Apply Now</button>`)
              : '<span class="badge-status">Admin Oversight</span>'}
          </div>
        </div>
        <p style="margin:0;font-size:0.88rem">Eligibility: ${esc(o.eligibility)}</p>
      </div>
    `).join('') : '<div class="card"><p class="meta-line" style="margin:0">No data yet.</p></div>'}
    ${renderPaginationBar(pageMeta, 'opportunities')}
  `;
}

function renderVolunteers() {
  const vols = state.data.volunteers || [];
  const volPage = paginateList(vols, 'volunteers_list', PER_PAGE);
  const assigns = state.data.volunteer_assignments || [];
  const asgPage = paginateList(assigns, 'volunteer_assignments', PER_PAGE);
  const isAdmin = state.user?.role === 'platform_admin';
  return `
    <div class="card role-command-banner">
      <div class="card-header">
        <div>
          <h2 class="card-title">Volunteer Conduct &amp; Child Safeguarding Charter</h2>
          <div class="meta-line">Complete tasks on time or report early if you cannot; protect people’s personal info; never ask for payment or favors; and report safety concerns — especially involving children.</div>
        </div>
        <button type="button" class="btn-subtle" data-jump-view="safety">Report Safety / Child Concern</button>
      </div>
    </div>
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Volunteer &amp; Skills Marketplace (${vols.length})</h2>
          <div class="meta-line">Educators, developers, drivers, mentors, and community logistics</div>
        </div>
        <div class="action-row-inline">
          ${can('volunteers.assign') ? `<button type="button" class="btn-subtle" data-open-modal="assignment">Post Assignment</button>` : ''}
          ${can('volunteers.manage') ? `<button type="button" class="btn-gold" data-open-modal="skills">Register My Skills</button>` : ''}
        </div>
      </div>
      <div class="table-scroll">
        <table class="data-table">
          <thead><tr><th>Volunteer</th><th>Skills</th><th>Availability</th><th>Region</th><th>Completed</th></tr></thead>
          <tbody>
            ${volPage.slice.length ? volPage.slice.map((v) => `
              <tr>
                <td><strong>${esc(v.user_name)}</strong></td>
                <td>${esc(v.skills)}</td>
                <td>${esc(v.availability)}</td>
                <td>${esc(v.preferred_region)}</td>
                <td class="tabular">${v.completed_activities}</td>
              </tr>
            `).join('') : '<tr><td colspan="5" class="meta-line">No data yet.</td></tr>'}
          </tbody>
        </table>
      </div>
      ${renderPaginationBar(volPage, 'volunteers_list')}
    </div>
    <div class="card">
      <h2 class="card-title">Community Tasks &amp; Admin Claim Approvals (${assigns.length})</h2>
      ${asgPage.slice.length ? asgPage.slice.map((a) => `
        <div class="row-card" style="box-shadow:none;border:1px solid var(--border)">
          <div class="row-card-main">
            <strong>${esc(a.title)}</strong>
            <div class="meta-line">
              <span>${esc(a.community_name)}</span>
              <span>·</span>
              <span>Skill: ${esc(a.required_skill)}</span>
              <span>·</span>
              ${statusPillHtml(a.status)}
              ${a.is_overdue ? '<span class="badge-status is-rejected">Overdue</span>' : ''}
              ${a.assigned_to ? `<span>· Assigned to ${esc(a.assigned_to)}</span>` : ''}
            </div>
            ${a.my_claim_status === 'rejected' ? `<div class="meta-line" style="color:var(--red)"><strong>Your claim was Rejected by Admin:</strong> ${esc(a.my_claim_reason || 'Reviewed by coordinator')}</div>` : ''}
            ${a.unable_reason ? `<div class="meta-line"><strong>Early Inability Notice:</strong> ${esc(a.unable_reason)}</div>` : ''}
          </div>
          <div class="action-row-inline">
            ${a.status === 'open' && can('distributions.confirm') ? `<button type="button" class="btn-gold" data-claim-assignment="${a.id}">Request / Claim Task</button>` : ''}
            ${a.status === 'pending_admin_review' && isAdmin ? `
              <button type="button" class="btn-gold" data-decide-assignment="${a.id}" data-decision="accept">Accept Claim</button>
              <button type="button" class="btn-subtle" data-decide-assignment="${a.id}" data-decision="reject">Reject Claim</button>
            ` : ''}
            ${a.status === 'assigned' && (a.is_mine || isAdmin)
              ? `<button type="button" class="btn-teal" data-complete-assignment="${a.id}">Confirm Completed</button>
                 <button type="button" class="btn-subtle" data-unable-assignment="${a.id}">Report Cannot Complete</button>`
              : ''}
          </div>
        </div>
      `).join('') : '<p class="meta-line" style="margin:0">No data yet.</p>'}
      ${renderPaginationBar(asgPage, 'volunteer_assignments')}
    </div>
    <div id="volunteer-ai-mount"></div>
  `;
}

function renderAdminApprovals() {
  if (state.user?.role !== 'platform_admin') {
    return `<div class="card"><p class="form-alert">Access denied: Approvals &amp; Appeals Command is restricted to Platform Administrators.</p></div>`;
  }
  return `<div id="admin-approvals-mount" class="card"><p class="muted" style="margin:0">Loading unified Admin approvals queue (nothing goes live before Admin review)…</p></div>`;
}

async function hydrateAdminApprovals(rootContainer) {
  const mount = rootContainer.querySelector('#admin-approvals-mount');
  if (!mount) return;
  try {
    const [data, errRes] = await Promise.all([
      api('/api/admin/approvals'),
      api('/api/admin/errors').catch(() => ({ errors: [] })),
    ]);
    const c = data.counts || {};
    const queues = data.queues || {};
    const recentErrors = errRes?.errors || [];

    const paint = () => {
      const reqs = paginateList(queues.assistance_requests || [], 'adm_reqs', PER_PAGE);
      const wfReqs = paginateList(queues.workflow_requests || [], 'adm_wfreqs', PER_PAGE);
      const dons = paginateList(queues.donations || [], 'adm_dons', PER_PAGE);
      const dPledges = paginateList(queues.discover_pledges || [], 'adm_dpledges', PER_PAGE);
      const wfPledges = paginateList(queues.workflow_pledges || [], 'adm_wfpledges', PER_PAGE);
      const claims = paginateList(queues.volunteer_claims || [], 'adm_claims', PER_PAGE);
      const appeals = paginateList(queues.appeals || [], 'adm_appeals', PER_PAGE);
      const scamReports = paginateList(queues.scheme_reports || [], 'adm_scam', PER_PAGE);
      const users = paginateList(queues.pending_users || [], 'adm_users', PER_PAGE);
      const alerts = paginateList(queues.early_alerts || [], 'adm_alerts', PER_PAGE);
      const needCards = (queues.need_cards || []).filter((x) => ['pending_admin', 'pending_admin_review'].includes(x.admin_status));
      const pendingConns = (queues.connections || []).filter((x) => x.status === 'pending_admin');
      const disputedConns = queues.disputed_connections || [];
      const userBlocks = queues.user_blocks || [];
      const popiaReqs = (queues.popia_requests || []).filter((x) => x.status === 'pending');
      const suspendedUsers = queues.suspended_users || [];
      const overdueItems = queues.overdue_items || [];

      mount.outerHTML = `<div id="admin-approvals-mount">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Unified Admin Gatekeeper — Accept or Reject All Platform Submissions</h2>
              <div class="meta-line">Nothing moves forward before Admin acceptance. Rejections require a written reason so members, donors, and volunteers see clear statuses.</div>
            </div>
            <span class="badge-status is-pending">${Number(c.requests || 0) + Number(c.donations_and_pledges || 0) + Number(c.volunteer_claims || 0) + Number(c.appeals_and_reports || 0) + Number(c.users || 0) + Number(c.pending_need_cards || 0) + Number(c.pending_connections || 0) + Number(c.pending_popia_requests || 0)} Pending Items</span>
          </div>
          <div class="kpi-strip">
            <div class="kpi-card"><span class="kpi-value tabular">${c.requests || 0}</span><span class="kpi-label">Assistance Requests</span></div>
            <div class="kpi-card"><span class="kpi-value tabular">${c.donations_and_pledges || 0}</span><span class="kpi-label">Donations &amp; Pledges</span></div>
            <div class="kpi-card"><span class="kpi-value tabular">${(c.pending_need_cards || 0) + (c.pending_connections || 0)}</span><span class="kpi-label">Needs &amp; Connections</span></div>
            <div class="kpi-card"><span class="kpi-value tabular">${c.overdue_items || 0}</span><span class="kpi-label">Overdue Items</span></div>
            <div class="kpi-card"><span class="kpi-value tabular">${(c.pending_popia_requests || 0) + (c.suspended_accounts || 0)}</span><span class="kpi-label">POPIA &amp; Suspensions</span></div>
          </div>
        </div>

        <div class="card">
          <h3 style="margin-top:0">1. Pending Assistance Requests (${reqs.total + wfReqs.total})</h3>
          ${reqs.slice.map((r) => `
            <div class="row-card" style="box-shadow:none;border:1px solid var(--border)">
              <div class="row-card-main">
                <strong>${esc(r.community_name)} · ${esc(String(r.category || '').replace(/_/g, ' '))} (${r.quantity_requested} units)</strong>
                ${r.is_overdue ? '<span class="badge-status is-rejected" style="margin-left:6px">Overdue</span>' : ''}
                <div class="meta-line">${statusPillHtml(r.status)} · ${esc(r.details)}</div>
              </div>
              <div class="action-row-inline">
                <button type="button" class="btn-gold" data-decide-req="${r.id}" data-decision="accept">Accept</button>
                <button type="button" class="btn-subtle" data-decide-req="${r.id}" data-decision="reject">Reject</button>
              </div>
            </div>
          `).join('')}
          ${wfReqs.slice.map((w) => `
            <div class="row-card" style="box-shadow:none;border:1px solid var(--border)">
              <div class="row-card-main">
                <strong>${esc(w.reference_number)} — ${esc(w.ward_name)} (${w.quantity_requested} units)</strong>
                ${w.is_overdue ? '<span class="badge-status is-rejected" style="margin-left:6px">Overdue</span>' : ''}
                <div class="meta-line">${statusPillHtml(w.status)} · ${esc(w.description || w.category)}</div>
              </div>
              <div class="action-row-inline">
                <button type="button" class="btn-gold" data-decide-wf-req="${w.id}" data-decision="approve">Accept</button>
                <button type="button" class="btn-subtle" data-decide-wf-req="${w.id}" data-decision="reject">Reject</button>
              </div>
            </div>
          `).join('')}
          ${reqs.total + wfReqs.total === 0 ? '<p class="muted" style="margin:0">No assistance requests awaiting initial decision.</p>' : ''}
          ${renderPaginationBar(reqs, 'adm_reqs')}
          ${renderPaginationBar(wfReqs, 'adm_wfreqs')}
        </div>

        <div class="card">
          <h3 style="margin-top:0">2. Pending Donations &amp; Donor Pledges (${dons.total + dPledges.total + wfPledges.total})</h3>
          ${dons.slice.map((d) => `
            <div class="row-card" style="box-shadow:none;border:1px solid var(--border)">
              <div class="row-card-main">
                <strong>${esc(d.reference_number)} — ${esc(d.item_name)} (${d.quantity_total} units)</strong>
                ${d.is_overdue ? '<span class="badge-status is-rejected" style="margin-left:6px">Overdue</span>' : ''}
                <div class="meta-line">${statusPillHtml(d.status)} · Donor: ${esc(d.donor_name)}</div>
              </div>
              <div class="action-row-inline">
                <button type="button" class="btn-gold" data-verify-donation="${d.id}">Accept</button>
                <button type="button" class="btn-subtle" data-reject-donation="${d.id}">Reject</button>
              </div>
            </div>
          `).join('')}
          ${dPledges.slice.map((p) => `
            <div class="row-card" style="box-shadow:none;border:1px solid var(--border)">
              <div class="row-card-main">
                <strong>${esc(p.reference_number)} — ${esc(p.campaign_title)} (${p.quantity} units)</strong>
                <div class="meta-line">${statusPillHtml(p.status)} · ${esc(p.donor_name || 'Donor')} · ${esc(p.item_description || '')}</div>
              </div>
              <div class="action-row-inline">
                <button type="button" class="btn-gold" data-decide-disc-pledge="${p.id}" data-decision="accept">Accept</button>
                <button type="button" class="btn-subtle" data-decide-disc-pledge="${p.id}" data-decision="reject">Reject</button>
              </div>
            </div>
          `).join('')}
          ${wfPledges.slice.map((wp) => `
            <div class="row-card" style="box-shadow:none;border:1px solid var(--border)">
              <div class="row-card-main">
                <strong>${esc(wp.reference_number)} — ${esc(wp.ward_name)} (${wp.quantity_pledged} units)</strong>
                <div class="meta-line">${statusPillHtml(wp.status)} · ${esc(wp.donor_name || 'Donor')} · ${esc(wp.notes || '')}</div>
              </div>
              <div class="action-row-inline">
                <button type="button" class="btn-gold" data-decide-wf-pledge="${wp.id}" data-decision="accept">Accept</button>
                <button type="button" class="btn-subtle" data-decide-wf-pledge="${wp.id}" data-decision="reject">Reject</button>
              </div>
            </div>
          `).join('')}
          ${dons.total + dPledges.total + wfPledges.total === 0 ? '<p class="muted" style="margin:0">No donations or pledges awaiting review.</p>' : ''}
          ${renderPaginationBar(dons, 'adm_dons')}
          ${renderPaginationBar(dPledges, 'adm_dpledges')}
          ${renderPaginationBar(wfPledges, 'adm_wfpledges')}
        </div>

        <div class="card">
          <h3 style="margin-top:0">3. Pending Volunteer Task Claims (${claims.total})</h3>
          ${claims.slice.map((a) => `
            <div class="row-card" style="box-shadow:none;border:1px solid var(--border)">
              <div class="row-card-main">
                <strong>${esc(a.title)}</strong>
                <div class="meta-line">${statusPillHtml(a.status)} · Claimant: ${esc(a.claimed_by_name || a.assigned_to || 'Volunteer')}</div>
              </div>
              <div class="action-row-inline">
                <button type="button" class="btn-gold" data-decide-assignment="${a.id}" data-decision="accept">Accept Claim</button>
                <button type="button" class="btn-subtle" data-decide-assignment="${a.id}" data-decision="reject">Reject Claim</button>
              </div>
            </div>
          `).join('') || '<p class="muted" style="margin:0">No volunteer claims waiting for Admin approval.</p>'}
          ${renderPaginationBar(claims, 'adm_claims')}
        </div>

        <div class="card">
          <h3 style="margin-top:0">4. Community Appeals &amp; Fee/Scam Reports (${appeals.total + scamReports.total})</h3>
          ${appeals.slice.map((ap) => `
            <div class="row-card" style="box-shadow:none;border:1px solid var(--border)">
              <div class="row-card-main">
                <strong>${esc(ap.reference_number)} · Req ${esc(ap.request_reference)}</strong>
                <div class="meta-line">${statusPillHtml(ap.status)} · ${esc(ap.reason)}</div>
              </div>
              <div class="action-row-inline">
                <button type="button" class="btn-gold" data-adm-resolve-appeal="${ap.id}" data-outcome="upheld">Uphold</button>
                <button type="button" class="btn-subtle" data-adm-resolve-appeal="${ap.id}" data-outcome="declined">Decline</button>
              </div>
            </div>
          `).join('')}
          ${scamReports.slice.map((sr) => `
            <div class="row-card" style="box-shadow:none;border:1px solid var(--border)">
              <div class="row-card-main">
                <strong>${esc(sr.scheme_name)} (${esc(sr.reason)})</strong>
                <div class="meta-line">${statusPillHtml(sr.status)} · ${esc(sr.details)}</div>
              </div>
              <div class="action-row-inline">
                <button type="button" class="btn-gold" data-resolve-scheme-report="${sr.id}" data-status="resolved">Mark Resolved</button>
                <button type="button" class="btn-subtle" data-resolve-scheme-report="${sr.id}" data-status="dismissed">Dismiss</button>
              </div>
            </div>
          `).join('')}
          ${appeals.total + scamReports.total === 0 ? '<p class="muted" style="margin:0">No open appeals or scheme fee/scam reports.</p>' : ''}
          ${renderPaginationBar(appeals, 'adm_appeals')}
          ${renderPaginationBar(scamReports, 'adm_scam')}
        </div>

        <div class="card">
          <h3 style="margin-top:0">5. Need Cards (${needCards.length}) &amp; Donor Connection Offers (${pendingConns.length})</h3>
          ${needCards.map((nc) => `
            <div class="row-card" style="box-shadow:none;border:1px solid var(--border)">
              <div class="row-card-main">
                <strong>${esc(nc.reference_number)} — ${esc(nc.member_alias)} (${nc.quantity_needed} units)</strong>
                <div class="meta-line">${esc(nc.general_area)} · ${esc(nc.items_summary)}</div>
              </div>
              <div class="action-row-inline">
                <button type="button" class="btn-gold" data-adm-need="${nc.id}" data-decision="approve">Approve</button>
                <button type="button" class="btn-subtle" data-adm-need="${nc.id}" data-decision="reject">Reject</button>
              </div>
            </div>
          `).join('')}
          ${pendingConns.map((cn) => `
            <div class="row-card" style="box-shadow:none;border:1px solid var(--border)">
              <div class="row-card-main">
                <strong>${esc(cn.reference_number)} — ${esc(cn.donor_name || 'Donor')} → ${cn.pledge_quantity} units</strong>
                <div class="meta-line">${esc(cn.offer_note)}</div>
              </div>
              <div class="action-row-inline">
                <button type="button" class="btn-gold" data-adm-conn="${cn.id}" data-decision="approve">Approve to Member</button>
                <button type="button" class="btn-subtle" data-adm-conn="${cn.id}" data-decision="reject">Decline</button>
              </div>
            </div>
          `).join('')}
          ${needCards.length + pendingConns.length + disputedConns.length === 0 ? '<p class="muted" style="margin:0">No pending need cards, donor connections, or disputed deliveries.</p>' : ''}
          ${disputedConns.length ? `
            <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border)">
              <strong>Disputed / Unconfirmed Deliveries (${disputedConns.length})</strong>
              ${disputedConns.map((dc) => `
                <div class="row-card" style="box-shadow:none;border:1px solid var(--red);margin-top:8px">
                  <div class="row-card-main">
                    <strong>${esc(dc.reference_number)} — ${esc(dc.donor_name || 'Donor')} (${dc.delivered_quantity || dc.pledge_quantity} units)</strong>
                    <div class="meta-line">${statusPillHtml(dc.status)} · ${esc(dc.pause_reason || 'Follow-up required')}</div>
                  </div>
                  <div class="action-row-inline">
                    <button type="button" class="btn-gold" data-adm-resolve-conn="${dc.id}" data-outcome="delivery_confirmed" data-conn-ref="${esc(dc.reference_number)}">Delivery confirmed</button>
                    <button type="button" class="btn-subtle" data-adm-resolve-conn="${dc.id}" data-outcome="not_delivered" data-conn-ref="${esc(dc.reference_number)}">Not delivered</button>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : ''}
          ${userBlocks.length ? `
            <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border)">
              <strong>Account Connection Blocks (${userBlocks.length})</strong>
              ${userBlocks.map((blk) => `
                <div class="meta-line" style="margin-top:4px">
                  <code>${esc(blk.reference_number || '')}</code> · ${esc(blk.blocker_role)} (#${blk.blocker_user_id}) blocked ${esc(blk.blocked_role)} (#${blk.blocked_user_id}) on ${esc(String(blk.created_at || '').slice(0, 10))}
                </div>
              `).join('')}
            </div>
          ` : ''}
        </div>

        <div class="card">
          <h3 style="margin-top:0">6. POPIA Data Requests (${popiaReqs.length}) &amp; Suspended Account Appeals (${suspendedUsers.length})</h3>
          ${popiaReqs.map((pr) => {
            const ptype = String(pr.request_type || pr.type || 'request');
            return `
            <div class="row-card" style="box-shadow:none;border:1px solid var(--border)">
              <div class="row-card-main">
                <strong>POPIA ${esc(ptype.toUpperCase())} — ${esc(pr.user_name)}</strong>
                <div class="meta-line">${pr.field ? `${esc(pr.field)} · ` : ''}${esc(pr.details || pr.reason || '')}</div>
              </div>
              <div class="action-row-inline">
                <button type="button" class="btn-gold" data-process-popia="${pr.id}" data-decision="approve">${ptype === 'deletion' || ptype === 'delete' ? 'Approve &amp; Anonymise' : 'Approve'}</button>
                <button type="button" class="btn-subtle" data-process-popia="${pr.id}" data-decision="reject">Decline</button>
              </div>
            </div>`;
          }).join('')}
          ${suspendedUsers.map((su) => `
            <div class="row-card" style="box-shadow:none;border:1px solid var(--border)">
              <div class="row-card-main">
                <strong>${esc(su.full_name)} (${esc(su.role_slug)}) — ${esc(su.account_status)}</strong>
                <div class="meta-line">Reason: ${esc(su.suspension_reason || 'Safety review')}</div>
                ${su.suspension_appeal ? `<div class="meta-line" style="color:var(--teal-deep)"><strong>Appeal:</strong> "${esc(su.suspension_appeal.message)}" (${esc(su.suspension_appeal.status)})</div>` : ''}
              </div>
              <div class="action-row-inline">
                <button type="button" class="btn-gold" data-reinstate-user="${su.id}" data-decision="reinstate">Reinstate</button>
                ${su.suspension_appeal ? `<button type="button" class="btn-subtle" data-reinstate-user="${su.id}" data-decision="reject_appeal">Decline Appeal</button>` : ''}
              </div>
            </div>
          `).join('')}
          ${popiaReqs.length + suspendedUsers.length === 0 ? '<p class="muted" style="margin:0">No pending POPIA requests or suspended accounts.</p>' : ''}
        </div>

        <div class="card">
          <div class="card-header">
            <h3 style="margin:0">7. Overdue Items (${overdueItems.length}) &amp; Early Alerts (${alerts.total})</h3>
            <button type="button" id="run-overdue-check-btn" class="btn-secondary">Check Overdue Items Now</button>
          </div>
          ${overdueItems.map((ov) => `
            <div class="row-card" style="box-shadow:none;border:1px solid var(--red)">
              <div class="row-card-main">
                <strong>[OVERDUE] ${esc(ov.reference)} — ${esc(String(ov.kind || 'item').replace(/_/g, ' '))}</strong>
                <div class="meta-line">${esc(ov.title)} · Due: ${esc(String(ov.due_at).slice(0, 16).replace('T', ' '))}</div>
              </div>
            </div>
          `).join('')}
          ${alerts.slice.map((al) => `
            <div class="row-card" style="box-shadow:none;border:1px solid var(--border)">
              <div class="row-card-main">
                <strong>${esc(String(al.type || al.alertType || 'alert').replace(/_/g, ' '))} — ${esc(al.reference)}</strong>
                <div class="meta-line">${esc(al.summary)}</div>
              </div>
            </div>
          `).join('')}
          ${overdueItems.length + alerts.total === 0 ? '<p class="muted" style="margin:0">No overdue items or early warnings.</p>' : ''}
        </div>

        <div class="card">
          <h3 style="margin-top:0">8. Pending Account Verifications (${users.total})</h3>
          ${users.slice.map((u) => `
            <div class="row-card" style="box-shadow:none;border:1px solid var(--border)">
              <div class="row-card-main">
                <strong>${esc(u.full_name)} (${esc(u.role_slug)})</strong>
                <div class="meta-line">${statusPillHtml(u.verification_status)} · ${esc(u.email)} · ${esc(u.province_name || '')}</div>
              </div>
              <div class="action-row-inline">
                <button type="button" class="btn-gold" data-verify-user="${u.id}">Accept &amp; Verify</button>
                <button type="button" class="btn-subtle" data-suspend-user="${u.id}">Suspend</button>
              </div>
            </div>
          `).join('') || '<p class="muted" style="margin:0">No pending user accounts.</p>'}
          ${renderPaginationBar(users, 'adm_users')}
        </div>

        <div class="card">
          <h3 style="margin-top:0">9. Server Error Log (${recentErrors.length} · No Passwords / IDs Logged)</h3>
          ${recentErrors.slice(0, 10).map((er) => `
            <div class="meta-line" style="margin-bottom:4px">
              <code>${esc(er.error_id)}</code> · ${esc(er.timestamp)} · <strong>${esc(er.method)} ${esc(er.route)}</strong> — ${esc(er.message)}
            </div>
          `).join('') || '<p class="muted" style="margin:0">No server errors logged.</p>'}
        </div>
      </div>`;

      const freshMount = rootContainer.querySelector('#admin-approvals-mount');
      if (freshMount) {
        bindViewActions(freshMount);
        bindPagination(freshMount);
      }
    };

    paint();
  } catch (err) {
    mount.innerHTML = `<p class="form-alert">${esc(err.message || 'Could not load Admin approvals queue.')}</p>`;
  }
}

function renderAssistant() {
  return `
    <div class="card">
      <h2 class="card-title">AI Community Intelligence Assistant (Gemini)</h2>
      <p style="margin:0;font-size:0.88rem;color:var(--ink-muted)">
        Powered by server-side Gemini AI using aggregated, non-PII platform metrics. Explains recommendations transparently and never alters allocations automatically.
      </p>
      <form id="ai-query-form" class="stack-sm">
        <label>Ask an operational intelligence question
          <textarea name="question" rows="3" placeholder="e.g. Which communities have the highest verified food-support needs and what shortage remains after allocating available food parcels?" required></textarea>
        </label>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="submit" class="btn-gold" ${state.aiLoading ? 'disabled' : ''}>${state.aiLoading ? 'Analysing Platform Data…' : 'Ask Gemini Assistant'}</button>
          <button type="button" class="btn-subtle" data-ai-preset="Which communities have the highest verified food-support needs and what is the remaining parcel shortage?">Food Shortage Brief</button>
          <button type="button" class="btn-subtle" data-ai-preset="Which areas have received the least recent assistance and should be prioritised next?">Underserved Areas</button>
          <button type="button" class="btn-subtle" data-ai-preset="Summarise current opportunities and volunteer skills needed across registered communities.">Opportunities &amp; Skills Brief</button>
        </div>
      </form>
      ${state.aiError ? `<p class="form-alert">${esc(state.aiError)}</p>` : ''}
      ${state.aiAnswer ? `<div class="ai-answer-box">${esc(state.aiAnswer)}</div>` : ''}
    </div>
  `;
}

function renderAudit() {
  if (state.user.role !== 'platform_admin') {
    return `<div class="card"><p class="form-alert">Access denied: anti-scam moderation and audit logs are restricted to Platform Administrators.</p></div>`;
  }
  const s = state.data.summary;
  const logs = state.data.audit_logs || [];
  const logPage = paginateList(logs, 'audit_logs', PER_PAGE);
  const stakeholders = state.data.registered_stakeholders || [];
  const stakePage = paginateList(stakeholders, 'audit_stakeholders', PER_PAGE);
  return `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Platform Transparency &amp; AAA Audit Summary</h2>
          <div class="meta-line">
            <span>Total donated stock available: <strong class="tabular">${s.available_donations_units}</strong> units</span>
            <span>·</span>
            <span>Households reached via verified deliveries: <strong class="tabular">${s.households_assisted}</strong></span>
            <span>·</span>
            <span>Outstanding food parcel gap: <strong class="tabular">${s.food_shortage_gap}</strong></span>
          </div>
        </div>
        <div class="export-btn-row">
          <button type="button" class="btn-gold" id="btn-verify-audit-chain">Verify Audit Chain</button>
          <button type="button" class="btn-subtle" data-audit-export="csv">Export CSV</button>
          <button type="button" class="btn-teal" data-audit-export="excel">Export Excel (.xls)</button>
          <button type="button" class="btn-subtle" data-audit-export="pdf">Export PDF (Watermarked)</button>
        </div>
      </div>
      <div id="audit-chain-status" style="margin-top:10px" hidden></div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">User Verification &amp; Anti-Scam Desk (Admin Only · ${stakeholders.length})</h2>
          <div class="meta-line">Approve verified members or suspend suspected scam accounts immediately.</div>
        </div>
      </div>
      <div class="table-scroll">
        <table class="data-table">
          <thead><tr><th>Account &amp; Role</th><th>Verification Ref</th><th>Scam Risk Signals</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            ${stakePage.slice.length ? stakePage.slice.map((u) => {
              const v = u.verification_details || {};
              const flags = u.scam_risk_flags || [];
              const badgeCls = u.verification_status === 'verified' ? 'is-verified' : u.verification_status === 'flagged' ? 'is-flagged' : 'is-pending';
              return `
                <tr>
                  <td>
                    <strong>${esc(u.full_name)}</strong>
                    <div class="meta-line">${esc(u.role_label)} · ${esc(u.phone || 'No phone')} · ${esc(u.province_name || '')}</div>
                  </td>
                  <td>
                    <div>${esc(v.id_type || 'N/A')} · <strong class="tabular">****${esc(v.id_last4 || '----')}</strong></div>
                    <div class="meta-line">${esc(v.physical_area || 'No area')} ${v.reference_name ? `· Ref: ${esc(v.reference_name)}` : ''}</div>
                  </td>
                  <td>${flags.length ? `<span style="color:var(--red);font-weight:600">${esc(flags.join('; '))}</span>` : '<span style="color:var(--green)">No risk flags</span>'}</td>
                  <td><span class="verif-pill ${badgeCls}">${esc(String(u.verification_status).replace('_', ' '))}</span></td>
                  <td>
                    ${u.role_slug !== 'platform_admin' ? `
                      <div class="action-row-inline">
                        ${u.verification_status !== 'verified' ? `<button type="button" class="btn-gold" data-verify-user="${u.id}">Verify User</button>` : ''}
                        ${u.account_status === 'suspended' || u.account_status === 'appealed'
                          ? `<button type="button" class="btn-teal" data-reinstate-user="${u.id}" data-decision="reinstate">Reinstate</button>`
                          : `<button type="button" class="btn-subtle" data-suspend-user="${u.id}">Suspend</button>`}
                      </div>
                    ` : '<span class="meta-line">Root Admin</span>'}
                  </td>
                </tr>
              `;
            }).join('') : '<tr><td colspan="5" class="meta-line">No data yet.</td></tr>'}
          </tbody>
        </table>
      </div>
      ${renderPaginationBar(stakePage, 'audit_stakeholders')}
    </div>

    <div class="card">
      <h2 class="card-title">Immutable AAA Audit Log (${logs.length})</h2>
      <div class="table-scroll">
        <table class="data-table">
          <thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Details</th><th>Chain Hash</th></tr></thead>
          <tbody>
            ${logPage.slice.length ? logPage.slice.map((l) => `
              <tr>
                <td class="tabular">${esc(l.created_at)}</td>
                <td>${esc(l.actor_name)} (${esc(l.actor_role)})</td>
                <td>${esc(l.action)}</td>
                <td>${esc(l.details)}</td>
                <td class="tabular" style="font-size:0.75rem">${l.row_hash ? esc(String(l.row_hash).slice(0, 12)) + '…' : '<span class="meta-line">legacy</span>'}</td>
              </tr>
            `).join('') : '<tr><td colspan="5" class="meta-line">No data yet.</td></tr>'}
          </tbody>
        </table>
      </div>
      ${renderPaginationBar(logPage, 'audit_logs')}
    </div>
  `;
}

function startRealtimeAnalysisPolling() {
  stopRealtimeAnalysisPolling();
  if (!state.user || state.view !== 'overview') return;
  state.realtimeTimer = setInterval(() => {
    if (!state.user || state.view !== 'overview') {
      stopRealtimeAnalysisPolling();
      return;
    }
    const mount = document.getElementById('overview-realtime-analysis-mount');
    if (mount) loadAndRenderRealtimeAnalysis(mount, true);
  }, 10000);
}

async function loadAndRenderRealtimeAnalysis(mountEl, silent = false) {
  if (!mountEl || !state.user) return;
  if (!silent && !state.realtimeAnalysis) {
    mountEl.innerHTML = `<div class="card"><div class="meta-line">Loading live real-time analysis…</div></div>`;
  }
  try {
    const res = await api('/api/analysis/realtime');
    const a = res.analysis || res;
    state.realtimeAnalysis = a;
    if (!document.body.contains(mountEl) || !state.user) return;
    const active = a.has_data !== false && (
      Number(a.total_requests || 0) > 0
      || Number(a.total_donations || 0) > 0
      || Number(a.registered_communities || 0) > 0
      || Number(a.total_distributions || 0) > 0
    );
    const liveKpis = mountEl.querySelectorAll('.kpi-strip .kpi-value');
    if (silent && active && liveKpis.length === 4) {
      // Patch values in place: each number glides from what it showed to the new value.
      const next = [
        String(Number(a.pending_requests || 0)),
        String(Number(a.fulfilled_requests || 0)),
        String(Number(a.available_donation_units || 0)),
        `${Number(a.coverage_pct ?? 0)}%`,
      ];
      liveKpis.forEach((node, i) => {
        if ((node.textContent || '').trim() !== next[i] && node.__lmCount?.final !== next[i]) node.textContent = next[i];
      });
      const strongs = mountEl.querySelectorAll('.meta-line strong');
      if (strongs[0]) strongs[0].textContent = a.top_urgent_category || 'None';
      if (strongs[1]) strongs[1].textContent = a.highest_gap_community || 'None';
      if (strongs[2] && (strongs[2].textContent || '').trim() !== String(Number(a.total_distributions || 0))) {
        strongs[2].textContent = String(Number(a.total_distributions || 0));
      }
      const stamp = mountEl.querySelector('.card-header .meta-line');
      if (stamp) stamp.textContent = `Auto-computed from live verified records · Updated ${String(a.generated_at || '').slice(11, 19) || 'now'} UTC`;
      return;
    }
    mountEl.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title"><span class="live-pulse-dot" aria-hidden="true"></span>Live Real-Time Platform Analysis</h2>
            <div class="meta-line">Auto-computed from live verified records · Updated ${esc(String(a.generated_at || '').slice(11, 19) || 'now')} UTC</div>
          </div>
          <button type="button" id="rt-analysis-refresh-btn" class="btn-subtle">Refresh Now</button>
        </div>
        ${active ? `
          <div class="kpi-strip">
            <div class="kpi-card"><span class="kpi-value tabular">${Number(a.pending_requests || 0)}</span><span class="kpi-label">Pending requests</span></div>
            <div class="kpi-card"><span class="kpi-value tabular">${Number(a.fulfilled_requests || 0)}</span><span class="kpi-label">Fulfilled requests</span></div>
            <div class="kpi-card"><span class="kpi-value tabular">${Number(a.available_donation_units || 0)}</span><span class="kpi-label">Available stock units</span></div>
            <div class="kpi-card"><span class="kpi-value tabular">${Number(a.coverage_pct ?? 0)}%</span><span class="kpi-label">Live demand coverage</span></div>
          </div>
          <div class="meta-line" style="margin-top:8px">
            <span>Top Urgent Need: <strong>${esc(a.top_urgent_category || 'None')}</strong></span>
            <span>·</span>
            <span>Highest-Gap Community: <strong>${esc(a.highest_gap_community || 'None')}</strong></span>
            <span>·</span>
            <span>Deliveries Completed: <strong class="tabular">${Number(a.total_distributions || 0)}</strong></span>
          </div>
        ` : '<p class="meta-line" style="margin:0">No data yet — live analysis will update automatically as communities, requests, and donations are recorded.</p>'}
      </div>
    `;
    mountEl.querySelector('#rt-analysis-refresh-btn')?.addEventListener('click', () => {
      loadAndRenderRealtimeAnalysis(mountEl, false);
    });
  } catch (err) {
    if (!silent && document.body.contains(mountEl)) {
      mountEl.innerHTML = `<div class="card"><p class="meta-line" style="margin:0">${esc(err?.message || 'No data yet.')}</p></div>`;
    }
  }
}

function bindViewActions(container) {
  window.SisonkeSupport?.bind(container);
  const donationSearch = container.querySelector('#donations-filter-form');
  donationSearch?.addEventListener('submit', (event) => {
    event.preventDefault();
    const formData = new FormData(donationSearch);
    state.donationFilters = {
      query: String(formData.get('donation_query') || '').trim(),
      status: String(formData.get('donation_status') || '').toLowerCase(),
    };
    state.pages.donations = 1;
    renderCurrentView();
  });
  donationSearch?.querySelector('[name="donation_status"]')?.addEventListener('change', () => donationSearch.requestSubmit());
  container.querySelector('[data-donation-reset]')?.addEventListener('click', () => {
    state.donationFilters = { query: '', status: '' };
    state.pages.donations = 1;
    renderCurrentView();
  });
  container.querySelectorAll('[data-jump-view]').forEach((b) => {
    b.addEventListener('click', () => switchView(b.dataset.jumpView));
  });
  container.querySelectorAll('[data-inspect-comm]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = Number(b.dataset.inspectComm);
      state.selectedCommunityId = id;
      renderGoogleMapMarkers();
      const target = (state.data?.communities || []).find((c) => c.id === id);
      if (target && window.SisonkeEnhancements?.focusMapPoint) {
        window.SisonkeEnhancements.focusMapPoint(target.lat, target.lng, target.name);
      }
    });
  });
  container.querySelectorAll('[data-open-modal]').forEach((b) => {
    b.addEventListener('click', () => {
      const m = b.dataset.openModal;
      if (m === 'community') openRegisterCommunityModal();
      if (m === 'request') openAssistanceRequestModal();
      if (m === 'donation') openRegisterDonationModal();
      if (m === 'opportunity') openPublishOpportunityModal();
      if (m === 'skills') openRegisterSkillsModal();
      if (m === 'assignment') openPostAssignmentModal();
    });
  });

  // Switch Active Role inside Profile
  el('profile-role-switch-btn')?.addEventListener('click', () => {
    const nextRole = el('profile-role-switch-select')?.value;
    if (nextRole) switchAccountRole(nextRole);
  });

  // Anti-Scam Identity Verification Evidence Form
  el('my-verification-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await api('/api/profile/verification', {
        method: 'POST',
        body: JSON.stringify(Object.fromEntries(new FormData(e.target))),
      });
      state.user = res.user;
      updateUserChrome();
      toast('Identity verification details submitted for review.');
      await refreshDashboard();
    } catch (err) {
      toast(err.message);
    }
  });

  // Admin Verification & Flagging Controls
  container.querySelectorAll('[data-verify-user]').forEach((b) => {
    b.addEventListener('click', async () => {
      try {
        await api(`/api/admin/users/${b.dataset.verifyUser}/verify`, { method: 'POST', body: '{}' });
        toast('Account verified and unlocked.');
        await refreshDashboard();
      } catch (err) {
        toast(err.message);
      }
    });
  });

  container.querySelectorAll('[data-flag-user], [data-suspend-user]').forEach((b) => {
    b.addEventListener('click', () => {
      const uid = b.dataset.suspendUser || b.dataset.flagUser;
      openModal(
        'Suspend Account — Reason Required',
        `<form class="stack-sm">
          <p class="meta-line" style="margin:0">Suspending immediately blocks login &amp; protected actions, revokes sessions, and returns open tasks to Admin.</p>
          <label>Suspension Reason (Required, min 5 chars)
            <textarea name="reason" rows="3" minlength="5" required placeholder="e.g. Fee solicitation report under investigation"></textarea>
          </label>
          <button type="submit" class="btn-gold">Confirm Suspend Account</button>
        </form>`,
        async (data) => {
          const out = await api(`/api/admin/users/${uid}/suspend`, {
            method: 'POST',
            body: JSON.stringify({ reason: data.reason }),
          });
          toast(`Account suspended. Returned tasks: ${out.returned_tasks_count || 0}`);
        }
      );
    });
  });

  container.querySelectorAll('[data-reinstate-user]').forEach((b) => {
    b.addEventListener('click', async () => {
      const uid = b.dataset.reinstateUser;
      const decision = b.dataset.decision || 'reinstate';
      try {
        await api(`/api/admin/users/${uid}/reinstate`, {
          method: 'POST',
          body: JSON.stringify({ decision, note: decision === 'reinstate' ? 'Account reinstated after review.' : 'Suspension upheld.' }),
        });
        toast(decision === 'reinstate' ? 'Account reinstated.' : 'Appeal declined.');
        await refreshDashboard();
      } catch (err) { toast(err.message); }
    });
  });

  container.querySelectorAll('[data-adm-need]').forEach((b) => {
    b.addEventListener('click', async () => {
      const id = b.dataset.admNeed;
      const dec = b.dataset.decision;
      if (dec === 'approve') {
        await api(`/api/needs/cards/${id}/decide`, { method: 'POST', body: JSON.stringify({ decision: 'approve' }) });
        toast('Need card approved.');
        await refreshDashboard();
        return;
      }
      openModal(
        'Reject Need Card',
        `<form class="stack-sm"><label>Reason<textarea name="reason" rows="3" minlength="5" required></textarea></label><button type="submit" class="btn-gold">Reject</button></form>`,
        async (data) => {
          await api(`/api/needs/cards/${id}/decide`, { method: 'POST', body: JSON.stringify({ decision: 'reject', reason: data.reason }) });
          toast('Need card rejected.');
        }
      );
    });
  });

  container.querySelectorAll('[data-adm-conn]').forEach((b) => {
    b.addEventListener('click', async () => {
      const id = b.dataset.admConn;
      const dec = b.dataset.decision;
      await api(`/api/connections/${id}/admin-decide`, { method: 'POST', body: JSON.stringify({ decision: dec }) });
      toast(dec === 'approve' ? 'Connection approved for Member consent.' : 'Connection declined.');
      await refreshDashboard();
    });
  });

  container.querySelectorAll('[data-process-popia]').forEach((b) => {
    b.addEventListener('click', async () => {
      const id = b.dataset.processPopia;
      const dec = b.dataset.decision;
      try {
        await api(`/api/admin/popia-requests/${id}/process`, {
          method: 'POST',
          body: JSON.stringify({ decision: dec, admin_note: dec === 'approve' ? 'Processed under POPIA guidelines.' : 'Declined by Administrator.' }),
        });
        toast(`POPIA request ${dec === 'approve' ? 'processed' : 'declined'}.`);
        await refreshDashboard();
      } catch (err) { toast(err.message); }
    });
  });

  container.querySelector('#run-overdue-check-btn')?.addEventListener('click', async () => {
    try {
      const res = await api('/api/admin/overdue/check', { method: 'POST', body: '{}' });
      toast(`Overdue check done: ${res.overdue_marked || 0} item(s) flagged.`);
      await refreshDashboard();
    } catch (err) { toast(err.message); }
  });

  // Personal Profile Update
  el('profile-country-select')?.addEventListener('change', (e) => {
    const wrap = el('profile-country-manual-wrap');
    if (wrap) wrap.hidden = e.target.value !== '__other__';
  });
  el('my-profile-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const payload = Object.fromEntries(new FormData(e.target));
      const avatarInput = e.target.querySelector('#profile-avatar-input');
      const avatarFile = avatarInput?.files?.[0];
      if (avatarFile) {
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(avatarFile.type) || avatarFile.size > 2 * 1024 * 1024) {
          throw new Error('Profile image must be PNG, JPEG, or WEBP and no larger than 2 MB.');
        }
        payload.avatar_data = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(new Error('The profile image could not be read.'));
          reader.readAsDataURL(avatarFile);
        });
      }
      if (payload.country_name === '__other__') {
        payload.country_name = String(payload.country_manual || '').trim();
      }
      delete payload.country_manual;
      const res = await api('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      state.user = res.user;
      updateUserChrome();
      toast('Your personal profile was updated.');
      await refreshDashboard();
    } catch (err) {
      toast(err.message);
    }
  });

  // Edit & Withdraw Own Requests
  container.querySelectorAll('[data-edit-request]').forEach((b) => {
    b.addEventListener('click', () => {
      const reqId = Number(b.dataset.editRequest);
      const item = (state.data?.requests || []).find((r) => r.id === reqId);
      if (!item) return;
      openModal(
        'Edit Assistance Request',
        `<form class="stack-sm">
          <label>Households Affected<input type="number" name="households_affected" min="1" value="${item.households_affected}" required></label>
          <label>Request Details<textarea name="details" rows="3" minlength="8" required>${esc(item.details)}</textarea></label>
          <button type="submit" class="btn-gold">Save Changes</button>
        </form>`,
        async (data) => {
          await api(`/api/requests/${reqId}`, { method: 'PATCH', body: JSON.stringify(data) });
          toast('Assistance request updated.');
        }
      );
    });
  });

  container.querySelectorAll('[data-withdraw-request]').forEach((b) => {
    b.addEventListener('click', async () => {
      try {
        await api(`/api/requests/${b.dataset.withdrawRequest}/withdraw`, { method: 'POST', body: '{}' });
        toast('Assistance request withdrawn.');
        await refreshDashboard();
      } catch (err) {
        toast(err.message);
      }
    });
  });

  // Edit Own Donation Notes
  container.querySelectorAll('[data-edit-donation]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = Number(b.dataset.editDonation);
      const d = (state.data?.donations || []).find((x) => x.id === id);
      if (!d) return;
      openModal(
        `Update Notes — ${d.reference_number}`,
        `<form class="stack-sm">
          <label>Logistics / Depot Notes<textarea name="notes" rows="3">${esc(d.notes || '')}</textarea></label>
          <button type="submit" class="btn-gold">Save Notes</button>
        </form>`,
        async (data) => {
          await api(`/api/donations/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
          toast('Donation notes updated.');
        }
      );
    });
  });

  container.querySelectorAll('[data-verify-donation]').forEach((b) => {
    b.addEventListener('click', async () => {
      try {
        await api(`/api/donations/${b.dataset.verifyDonation}/verify`, { method: 'POST', body: '{}' });
        toast('Donation accepted and added to smart matching pool.');
        await refreshDashboard();
      } catch (err) {
        toast(err.message);
      }
    });
  });

  container.querySelectorAll('[data-reject-donation]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.rejectDonation;
      openModal(
        'Reject Donation — Reason Required',
        `<form class="stack-sm">
          <label>Reason for Rejection (visible to Donor)
            <textarea name="reason" rows="3" required minlength="5" placeholder="e.g. Expired goods / unsafe packaging / unverified pickup location..."></textarea>
          </label>
          <button type="submit" class="btn-gold">Confirm Reject Donation</button>
        </form>`,
        async (data) => {
          await api(`/api/donations/${id}/reject`, { method: 'POST', body: JSON.stringify({ reason: data.reason }) });
          toast('Donation rejected with written reason.');
        }
      );
    });
  });

  container.querySelectorAll('[data-donation-plan-change]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.donationPlanChange;
      const ref = b.dataset.donationRef || '';
      openModal(
        `Say Early if Plans Change — ${ref}`,
        `<form class="stack-sm">
          <p class="muted" style="margin:0;font-size:0.84rem">Let Administrators know early if delivery timing, quantity, or availability changes.</p>
          <label>Plan Change Details
            <textarea name="note" rows="3" required minlength="5" placeholder="e.g. Quantity reduced to 30 parcels or pickup delayed until Friday..."></textarea>
          </label>
          <button type="submit" class="btn-gold">Send Plan-Change Notice</button>
        </form>`,
        async (data) => {
          await api(`/api/donations/${id}/plan-change`, { method: 'POST', body: JSON.stringify({ note: data.note }) });
          toast('Early plan-change notice sent to Admin.');
        }
      );
    });
  });

  container.querySelectorAll('[data-decide-req]').forEach((b) => {
    b.addEventListener('click', async () => {
      const id = b.dataset.decideReq;
      const decision = b.dataset.decision;
      if (decision === 'accept') {
        try {
          await api(`/api/requests/${id}/decide`, { method: 'POST', body: JSON.stringify({ decision: 'accept' }) });
          toast('Assistance request accepted.');
          await refreshDashboard();
        } catch (err) { toast(err.message); }
        return;
      }
      openModal(
        'Reject Assistance Request — Reason Required',
        `<form class="stack-sm">
          <label>Rejection Reason (visible to Member &amp; appealable)
            <textarea name="reason" rows="3" required minlength="10" placeholder="Explain clearly why this request is rejected..."></textarea>
          </label>
          <button type="submit" class="btn-gold">Confirm Reject</button>
        </form>`,
        async (data) => {
          await api(`/api/requests/${id}/decide`, { method: 'POST', body: JSON.stringify({ decision: 'reject', reason: data.reason }) });
          toast('Assistance request rejected.');
        }
      );
    });
  });

  container.querySelectorAll('[data-confirm-req-receipt]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.confirmReqReceipt;
      const expected = Math.max(1, Number(b.dataset.expected || 1));
      openModal(
        'Confirm Help Received',
        `<form class="stack-sm">
          <p class="muted" style="margin:0;font-size:0.84rem">Let us know what arrived. If some arrived, the rest stays open; if nothing arrived, an Administrator is alerted immediately.</p>
          <label>Delivery Outcome
            <select name="outcome" id="req-receipt-outcome" required>
              <option value="all">Received all (${expected} units)</option>
              <option value="some">Received some (enter how many)</option>
              <option value="nothing">Nothing arrived</option>
            </select>
          </label>
          <label id="req-receipt-qty-wrap">Quantity Received (for "Received some")
            <input type="number" name="quantity_received" min="1" max="${Math.max(1, expected - 1)}" value="${Math.max(1, Math.floor(expected / 2))}">
          </label>
          <label>Note (Optional)
            <textarea name="note" rows="2" placeholder="e.g. Received all parcels safely or only 4 arrived..."></textarea>
          </label>
          <button type="submit" class="btn-gold">Submit Confirmation</button>
        </form>`,
        async (data) => {
          const outcome = data.outcome || 'all';
          await api(`/api/requests/${id}/confirm-receipt`, {
            method: 'POST',
            body: JSON.stringify({
              outcome,
              quantity_received: outcome === 'some' ? Number(data.quantity_received) : undefined,
              note: data.note,
            }),
          });
          toast(
            outcome === 'nothing'
              ? 'Administrator alerted to follow up.'
              : outcome === 'some'
                ? 'Partial receipt confirmed; remaining units reopened.'
                : 'Thank you! All items confirmed received.'
          );
        }
      );
    });
  });

  container.querySelectorAll('[data-decide-wf-req]').forEach((b) => {
    b.addEventListener('click', async () => {
      const id = b.dataset.decideWfReq;
      const decision = b.dataset.decision;
      if (decision === 'approve') {
        try {
          await api(`/api/workflow/requests/${id}/review`, { method: 'POST', body: JSON.stringify({ decision: 'approve', note: 'Accepted by Admin gatekeeper.' }) });
          toast('Workflow request accepted.');
          await refreshDashboard();
        } catch (err) { toast(err.message); }
        return;
      }
      openModal(
        'Reject Workflow Request',
        `<form class="stack-sm"><label>Reason<textarea name="note" rows="3" required minlength="5"></textarea></label><button type="submit" class="btn-gold">Confirm Reject</button></form>`,
        async (data) => {
          await api(`/api/workflow/requests/${id}/review`, { method: 'POST', body: JSON.stringify({ decision: 'reject', note: data.note }) });
          toast('Workflow request rejected.');
        }
      );
    });
  });

  container.querySelectorAll('[data-decide-disc-pledge]').forEach((b) => {
    b.addEventListener('click', async () => {
      const id = b.dataset.decideDiscPledge;
      const decision = b.dataset.decision;
      if (decision === 'accept') {
        try {
          await api(`/api/discover/pledges/${id}/decide`, { method: 'POST', body: JSON.stringify({ decision: 'accept' }) });
          toast('Discover pledge accepted.');
          await refreshDashboard();
        } catch (err) { toast(err.message); }
        return;
      }
      openModal(
        'Reject Discover Pledge',
        `<form class="stack-sm"><label>Reason<textarea name="reason" rows="3" required minlength="5"></textarea></label><button type="submit" class="btn-gold">Confirm Reject</button></form>`,
        async (data) => {
          await api(`/api/discover/pledges/${id}/decide`, { method: 'POST', body: JSON.stringify({ decision: 'reject', reason: data.reason }) });
          toast('Discover pledge rejected.');
        }
      );
    });
  });

  container.querySelectorAll('[data-decide-wf-pledge]').forEach((b) => {
    b.addEventListener('click', async () => {
      const id = b.dataset.decideWfPledge;
      const decision = b.dataset.decision;
      if (decision === 'accept') {
        try {
          await api(`/api/workflow/pledges/${id}/decide`, { method: 'POST', body: JSON.stringify({ decision: 'accept' }) });
          toast('Workflow pledge accepted.');
          await refreshDashboard();
        } catch (err) { toast(err.message); }
        return;
      }
      openModal(
        'Reject Workflow Pledge',
        `<form class="stack-sm"><label>Reason<textarea name="reason" rows="3" required minlength="5"></textarea></label><button type="submit" class="btn-gold">Confirm Reject</button></form>`,
        async (data) => {
          await api(`/api/workflow/pledges/${id}/decide`, { method: 'POST', body: JSON.stringify({ decision: 'reject', reason: data.reason }) });
          toast('Workflow pledge rejected.');
        }
      );
    });
  });

  container.querySelectorAll('[data-adm-resolve-conn]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.admResolveConn;
      const outcome = b.dataset.outcome;
      const ref = b.dataset.connRef || `#${id}`;
      const label = outcome === 'delivery_confirmed' ? 'Delivery confirmed' : 'Not delivered';
      openModal(
        `${label} — ${ref}`,
        `<form class="stack-sm">
          <p class="meta-line" style="margin:0">${outcome === 'delivery_confirmed'
            ? 'Completes this delivery and sends your note to both donor and member.'
            : 'Closes this connection as not delivered, reopens the need card, and sends your note to both sides.'}</p>
          <label>Required Note (Sent to both sides, min 5 chars)
            <textarea name="note" rows="3" minlength="5" required placeholder="Explain the follow-up finding..."></textarea>
          </label>
          <button type="submit" class="btn-gold">Save &amp; Notify Both Sides</button>
        </form>`,
        async (data) => {
          await api(`/api/connections/${id}/admin-resolve-receipt`, {
            method: 'POST',
            body: JSON.stringify({ outcome, note: data.note }),
          });
          toast(`Recorded "${label}" and notified both sides.`);
        }
      );
    });
  });

  container.querySelectorAll('[data-adm-resolve-appeal]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.admResolveAppeal;
      const outcome = b.dataset.outcome;
      openModal(
        `Resolve Appeal (${outcome})`,
        `<form class="stack-sm"><label>Admin Written Response<textarea name="admin_response" rows="3" required minlength="5" placeholder="Written explanation to community member..."></textarea></label><button type="submit" class="btn-gold">Submit Resolution</button></form>`,
        async (data) => {
          await api(`/api/appeals/${id}/resolve`, { method: 'PATCH', body: JSON.stringify({ status: outcome, admin_response: data.admin_response }) });
          toast(`Appeal ${outcome}.`);
        }
      );
    });
  });

  container.querySelectorAll('[data-resolve-scheme-report]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.resolveSchemeReport;
      const status = b.dataset.status;
      openModal(
        `Resolve Scam / Fee Report (${status})`,
        `<form class="stack-sm"><label>Resolution Note<textarea name="admin_note" rows="3" required minlength="5"></textarea></label><button type="submit" class="btn-gold">Save Resolution</button></form>`,
        async (data) => {
          await api(`/api/admin/scheme-reports/${id}/resolve`, { method: 'PATCH', body: JSON.stringify({ status, admin_note: data.admin_note }) });
          toast(`Report marked ${status}.`);
        }
      );
    });
  });

  container.querySelectorAll('.matching-decision-form').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const decision = e.submitter?.dataset.decision || 'approved';
      const fd = new FormData(form);
      try {
        await api('/api/matching/decide', {
          method: 'POST',
          body: JSON.stringify({ ...Object.fromEntries(fd), decision }),
        });
        toast(decision === 'approved' ? 'Allocation approved and ready for delivery tracking.' : 'Match rejected.');
        await refreshDashboard();
      } catch (err) {
        toast(err.message);
      }
    });
  });

  container.querySelectorAll('[data-confirm-delivery]').forEach((b) => {
    b.addEventListener('click', async () => {
      const qty = Number(b.dataset.qty || 1);
      try {
        await api(`/api/distributions/${b.dataset.confirmDelivery}/deliver`, {
          method: 'POST',
          body: JSON.stringify({ households_reached: qty, delivery_notes: 'Delivery confirmed via Distribution Tracker.' }),
        });
        toast('Delivery confirmed and community impact history updated.');
        await refreshDashboard();
      } catch (err) {
        toast(err.message);
      }
    });
  });

  // Opportunities Apply & Withdraw
  container.querySelectorAll('[data-apply-opportunity]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.applyOpportunity;
      const title = b.dataset.oppTitle;
      openModal(
        `Apply — ${title}`,
        `<form class="stack-sm">
          <label>Motivation / Experience Summary
            <textarea name="motivation" rows="3" required placeholder="Share your background, goals, and community connection..."></textarea>
          </label>
          <button type="submit" class="btn-gold">Submit Application</button>
        </form>`,
        async (data) => {
          await api(`/api/opportunities/${id}/apply`, { method: 'POST', body: JSON.stringify(data) });
          toast('Application submitted to your private activity tracker.');
        }
      );
    });
  });

  container.querySelectorAll('[data-withdraw-app]').forEach((b) => {
    b.addEventListener('click', async () => {
      try {
        await api(`/api/opportunities/applications/${b.dataset.withdrawApp}/withdraw`, { method: 'POST', body: '{}' });
        toast('Application withdrawn.');
        await refreshDashboard();
      } catch (err) {
        toast(err.message);
      }
    });
  });

  // Volunteer Assignments Claim, Decide, Report Unable & Complete
  container.querySelectorAll('[data-claim-assignment]').forEach((b) => {
    b.addEventListener('click', async () => {
      try {
        await api(`/api/volunteers/assignments/${b.dataset.claimAssignment}/claim`, { method: 'POST', body: '{}' });
        toast('Task claim submitted — status is Pending Admin Approval.');
        await refreshDashboard();
      } catch (err) {
        toast(err.message);
      }
    });
  });

  container.querySelectorAll('[data-decide-assignment]').forEach((b) => {
    b.addEventListener('click', async () => {
      const id = b.dataset.decideAssignment;
      const decision = b.dataset.decision;
      if (decision === 'accept') {
        try {
          await api(`/api/volunteers/assignments/${id}/decide`, { method: 'POST', body: JSON.stringify({ decision: 'accept' }) });
          toast('Volunteer claim accepted & task assigned.');
          await refreshDashboard();
        } catch (err) { toast(err.message); }
        return;
      }
      openModal(
        'Reject Volunteer Task Claim',
        `<form class="stack-sm"><label>Reason<textarea name="reason" rows="3" required minlength="5"></textarea></label><button type="submit" class="btn-gold">Confirm Reject</button></form>`,
        async (data) => {
          await api(`/api/volunteers/assignments/${id}/decide`, { method: 'POST', body: JSON.stringify({ decision: 'reject', reason: data.reason }) });
          toast('Volunteer claim rejected.');
        }
      );
    });
  });

  container.querySelectorAll('[data-unable-assignment]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.unableAssignment;
      openModal(
        'Report Cannot Complete Task',
        `<form class="stack-sm">
          <p class="muted" style="margin:0;font-size:0.84rem">Thank you for reporting early so an Administrator can reassign this delivery safely.</p>
          <label>Reason you cannot complete on time
            <textarea name="reason" rows="3" required minlength="5" placeholder="e.g. Vehicle breakdown or urgent personal conflict..."></textarea>
          </label>
          <button type="submit" class="btn-gold">Notify Admin &amp; Release Task</button>
        </form>`,
        async (data) => {
          await api(`/api/volunteers/assignments/${id}/report-unable`, { method: 'POST', body: JSON.stringify({ reason: data.reason }) });
          toast('Admin notified — task marked Cannot Complete for reassignment.');
        }
      );
    });
  });

  container.querySelectorAll('[data-complete-assignment]').forEach((b) => {
    b.addEventListener('click', async () => {
      try {
        await api(`/api/volunteers/assignments/${b.dataset.completeAssignment}/complete`, { method: 'POST', body: '{}' });
        toast('Volunteer assignment marked completed.');
        await refreshDashboard();
      } catch (err) {
        toast(err.message);
      }
    });
  });

  el('ai-match-insight-btn')?.addEventListener('click', async () => {
    state.matchAiLoading = true;
    renderCurrentView();
    try {
      const res = await api('/api/ai/match-strategy', { method: 'POST', body: '{}' });
      state.matchAiAnswer = res.answer;
      state.matchPlan = res.plan || null;
      state.matchAiSource = res.source || '';
      await refreshDashboard(); // refresh the match cards below with the same plan
      toast(`Matched ${res.plan?.totals?.matched_units ?? 0} units across ${(res.plan?.matches || []).length} proposed allocations. Review and approve below.`);
    } catch (err) {
      toast(err.message);
    } finally {
      state.matchAiLoading = false;
      renderCurrentView();
    }
  });

  const verifyChainBtn = el('btn-verify-audit-chain');
  if (verifyChainBtn) {
    verifyChainBtn.addEventListener('click', async () => {
      const box = el('audit-chain-status');
      verifyChainBtn.disabled = true;
      try {
        const res = await api('/api/audit/verify', { method: 'POST', body: JSON.stringify({}) });
        if (box) {
          box.hidden = false;
          box.className = res.valid ? 'form-alert is-success' : 'form-alert';
          box.textContent = res.message || (res.valid ? 'Audit chain verified intact.' : 'Audit chain tampering detected!');
        }
        toast(res.valid ? 'Audit chain verified intact.' : 'Tampering detected in audit log!');
      } catch (err) {
        if (box) {
          box.hidden = false;
          box.className = 'form-alert';
          box.textContent = err.message || 'Unable to verify audit chain.';
        }
      } finally {
        verifyChainBtn.disabled = false;
      }
    });
  }

  container.querySelectorAll('[data-audit-export]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const fmt = btn.dataset.auditExport;
      const ext = fmt === 'excel' ? 'xlsx' : fmt;
      downloadExportFile(`/api/audit/export?format=${encodeURIComponent(fmt)}`, {
        filename: `sisonke-audit-report.${ext}`,
      });
    });
  });

  const aiForm = el('ai-query-form');
  if (aiForm) {
    aiForm.querySelectorAll('[data-ai-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        aiForm.elements.question.value = btn.dataset.aiPreset;
      });
    });
    aiForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      state.aiLoading = true;
      state.aiError = '';
      renderCurrentView();
      try {
        const res = await api('/api/ai/assistant', {
          method: 'POST',
          body: JSON.stringify({ question: e.target.elements.question.value }),
        });
        state.aiAnswer = res.answer;
      } catch (err) {
        state.aiError = err.message;
      } finally {
        state.aiLoading = false;
        renderCurrentView();
      }
    });
  }
}

// Modals
function openModal(title, html, onSubmit) {
  el('modal-title').textContent = title;
  el('modal-body').innerHTML = html;
  el('action-modal').hidden = false;
  const form = el('modal-body').querySelector('form');
  if (form && onSubmit) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;
      try {
        await onSubmit(Object.fromEntries(new FormData(form)));
        el('action-modal').hidden = true;
        await refreshDashboard();
      } catch (err) {
        toast(err.message);
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }
}

function openRegisterCommunityModal() {
  openModal(
    'Add Ward, Township, Village or Community (Any Case)',
    `<form class="stack-sm">
      <input type="hidden" name="lat" value="">
      <input type="hidden" name="lng" value="">
      <input type="hidden" name="google_place_id" value="">
      <input type="hidden" name="formatted_address" value="">
      <input type="hidden" name="location_confirmed" value="0">
      <input type="hidden" name="location_granularity" value="">
      <input type="hidden" name="gemini_verified" value="0">
      <input type="hidden" name="gemini_verification_note" value="">
      <div class="form-grid">
        <label>Country (Select or Type Manually)
          <select name="country" id="modal-comm-country">${window.SisonkeAfrica ? window.SisonkeAfrica.buildCountryOptionsHtml('South Africa', false, true) : '<option>South Africa</option><option>Kenya</option><option>Nigeria</option><option>Zimbabwe</option><option value="__other__">Other / Type Country Manually...</option>'}</select>
        </label>
        <label>Province / Region *<input name="province" required placeholder="e.g. Mpumalanga (any case)"></label>
      </div>
      <div id="modal-comm-country-manual-wrap" hidden>
        <label>Manual Country Name (Any Case) *<input name="country_manual" id="modal-comm-country-manual" placeholder="Type any country name"></label>
      </div>
      <div class="form-grid">
        <label>District / Municipality (Optional)<input name="district" placeholder="e.g. Ehlanzeni"></label>
        <label>Settlement Type<select name="settlement_type"><option value="village">Village</option><option value="township">Township</option><option value="ward">Ward</option><option value="suburb">Suburb</option><option value="settlement">Settlement</option></select></label>
      </div>
      <div class="form-grid">
        <label>Ward (Manual)<input name="ward_name" placeholder="e.g. Ward 4"></label>
        <label>Township (Manual)<input name="township_name" placeholder="e.g. Matsulu"></label>
      </div>
      <div class="form-grid">
        <label>Village (Manual)<input name="village_name" placeholder="e.g. KaNyamazane"></label>
        <label>Primary Community / Settlement Name<input name="name" placeholder="Auto-filled if blank, or type any name"></label>
      </div>
      <div id="modal-comm-gmaps-mount"></div>
      <div class="form-grid">
        <label>Population Estimate<input type="number" name="population_estimate" min="0" value="2500"></label>
        <label>Household Estimate<input type="number" name="household_estimate" min="0" value="600"></label>
      </div>
      <div class="form-grid">
        <label>Food Need (Households)<input type="number" name="food_need_households" min="0" value="80"></label>
        <label>Clothing Need (Households)<input type="number" name="clothing_need_households" min="0" value="30"></label>
      </div>
      <label>Available Facilities<input name="facilities_summary" placeholder="e.g. 1 Primary School, 1 Community Hall"></label>
      <button type="submit" class="btn-gold">Save Ward / Township / Village</button>
    </form>`,
    async (data) => {
      if (data.country === '__other__') {
        data.country = String(data.country_manual || '').trim();
      }
      delete data.country_manual;
      if (!String(data.name || '').trim()) {
        data.name = String(data.village_name || data.township_name || data.ward_name || '').trim();
      }
      data.location_confirmed = data.location_confirmed === '1' || data.location_confirmed === 'true';
      data.gemini_verified = data.gemini_verified === '1' || data.gemini_verified === 'true';
      const created = await api('/api/communities', { method: 'POST', body: JSON.stringify(data) });
      if (created?.community) {
        state.selectedCommunityId = created.community.id;
      }
      toast(data.location_confirmed || data.gemini_verified ? 'Ward / Township / Village confirmed and saved.' : 'Ward / Township / Village saved and placed on the map.');
    }
  );
  const sel = document.getElementById('modal-comm-country');
  const wrap = document.getElementById('modal-comm-country-manual-wrap');
  sel?.addEventListener('change', () => {
    if (wrap) wrap.hidden = sel.value !== '__other__';
  });

  const modalForm = el('modal-body')?.querySelector('form');
  const commMount = document.getElementById('modal-comm-gmaps-mount');
  if (modalForm && commMount && window.SisonkeGoogleMaps?.mountLocationConfirmWidget) {
    window.SisonkeGoogleMaps.mountLocationConfirmWidget({
      mount: commMount,
      autoShowMapIfConfirmed: false,
      getInputs: () => ({
        country: modalForm.querySelector('[name="country"]'),
        countryManual: modalForm.querySelector('[name="country_manual"]'),
        province: modalForm.querySelector('[name="province"]'),
        district: modalForm.querySelector('[name="district"]'),
        ward: modalForm.querySelector('[name="ward_name"]'),
        township: modalForm.querySelector('[name="township_name"]'),
        village: modalForm.querySelector('[name="village_name"]'),
        settlement: modalForm.querySelector('[name="name"]'),
        lat: modalForm.querySelector('[name="lat"]'),
        lng: modalForm.querySelector('[name="lng"]'),
        placeId: modalForm.querySelector('[name="google_place_id"]'),
        formattedAddress: modalForm.querySelector('[name="formatted_address"]'),
        confirmed: modalForm.querySelector('[name="location_confirmed"]'),
        granularity: modalForm.querySelector('[name="location_granularity"]'),
        geminiVerified: modalForm.querySelector('[name="gemini_verified"]'),
        geminiNote: modalForm.querySelector('[name="gemini_verification_note"]'),
      }),
    });
  }
}

function openAssistanceRequestModal() {
  if (state.user?.role === 'platform_admin') return; // admins review requests, they never submit them
  const comms = state.data?.communities || [];
  const draft = window.SisonkeDrafts?.loadDraft?.('assistance_request');
  const dData = draft?.data || {};
  const subId = draft?.client_submission_id || window.SisonkeDrafts?.makeSubmissionId?.('REQ') || '';
  openModal(
    'Submit Community Assistance Request',
    `<form id="assistance-request-modal-form" class="stack-sm">
      <input type="hidden" name="client_submission_id" value="${esc(subId)}">
      ${draft ? `<div class="meta-line" style="color:var(--teal-deep)">Restored unsent draft from device (ID numbers &amp; passwords never saved).</div>` : ''}
      <label>Community
        <select name="community_id" required>
          ${comms.map((c) => `<option value="${c.id}" ${String(dData.community_id) === String(c.id) ? 'selected' : ''}>${esc(c.name)} (${esc(c.province)})</option>`).join('')}
        </select>
      </label>
      <div class="form-grid">
        <label>Resource Category
          <select name="category">
            <option value="food" ${dData.category === 'food' ? 'selected' : ''}>Food Parcels &amp; Groceries</option>
            <option value="clothing" ${dData.category === 'clothing' ? 'selected' : ''}>Clothes &amp; Shoes</option>
            <option value="school_supplies" ${dData.category === 'school_supplies' ? 'selected' : ''}>School Uniforms &amp; Stationery</option>
            <option value="hygiene" ${dData.category === 'hygiene' ? 'selected' : ''}>Hygiene Products</option>
            <option value="household" ${dData.category === 'household' ? 'selected' : ''}>Household Essentials</option>
            <option value="water" ${dData.category === 'water' ? 'selected' : ''}>Clean Water &amp; Borehole Support</option>
          </select>
        </label>
        <label>Households Affected<input type="number" name="households_affected" min="1" value="${esc(dData.households_affected || 25)}" required></label>
      </div>
      <label>Request Details<textarea name="details" rows="3" minlength="8" required placeholder="Describe the household needs and urgency...">${esc(dData.details || '')}</textarea></label>
      <label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="urgent" value="1" ${dData.urgent ? 'checked' : ''} style="width:auto"> Mark as urgent verified need</label>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="submit" class="btn-gold">Submit Assistance Request</button>
        <button type="button" id="save-offline-draft-btn" class="btn-subtle">Save Offline Draft</button>
      </div>
    </form>`,
    async (data) => {
      if (navigator.onLine === false) {
        window.SisonkeDrafts?.queueSubmission?.({
          endpoint: '/api/requests',
          method: 'POST',
          payload: data,
          label: `Assistance Request (${data.category || 'food'})`,
        });
        window.SisonkeDrafts?.clearDraft?.('assistance_request');
        toast('Offline: Saved with "Not sent yet" status. Press Send when back online.');
        return;
      }
      try {
        const res = await api('/api/requests', { method: 'POST', body: JSON.stringify(data) });
        window.SisonkeDrafts?.clearDraft?.('assistance_request');
        toast(`Assistance request logged (${res.request?.reference_number || 'submitted'}).`);
      } catch (err) {
        if (err.status === 409 && err.payload?.existing_reference) {
          toast(`Duplicate open request (${err.payload.existing_reference}) — please update your existing request instead.`);
          throw err;
        }
        if (!navigator.onLine) {
          window.SisonkeDrafts?.queueSubmission?.({
            endpoint: '/api/requests',
            method: 'POST',
            payload: data,
            label: `Assistance Request (${data.category || 'food'})`,
          });
          toast('Connection dropped — saved as "Not sent yet" draft.');
          return;
        }
        throw err;
      }
    }
  );
  const mForm = document.getElementById('assistance-request-modal-form');
  if (mForm && window.SisonkeDrafts) {
    mForm.addEventListener('input', () => {
      window.SisonkeDrafts.saveDraft('assistance_request', Object.fromEntries(new FormData(mForm)));
    });
    document.getElementById('save-offline-draft-btn')?.addEventListener('click', () => {
      const data = Object.fromEntries(new FormData(mForm));
      window.SisonkeDrafts.queueSubmission({
        endpoint: '/api/requests',
        method: 'POST',
        payload: data,
        label: `Assistance Request (${data.category || 'food'})`,
      });
      window.SisonkeDrafts.clearDraft('assistance_request');
      el('action-modal').hidden = true;
      toast('Saved as "Not sent yet" offline draft.');
    });
  }
}

function openRegisterDonationModal() {
  openModal(
    'Register Resource Donation',
    `<form class="stack-sm">
      <label>Resource Category
        <select name="category">
          <option value="food">Food Parcels &amp; Groceries</option>
          <option value="clothing">Clothes &amp; Shoes</option>
          <option value="school_supplies">School Uniforms &amp; Stationery</option>
          <option value="hygiene">Hygiene Products</option>
          <option value="household">Household Essentials</option>
          <option value="water">Clean Water &amp; Borehole Support</option>
        </select>
      </label>
      <label>Item Description<input name="item_name" required placeholder="e.g. 50 Family Food Parcels (Maize &amp; Beans)"></label>
      <label>Quantity (units/parcels)<input type="number" name="quantity" min="1" value="50" required></label>
      <label>Logistics / Notes<textarea name="notes" rows="2" placeholder="Pickup location or expiry notes"></textarea></label>
      <button type="submit" class="btn-gold">Register Donation</button>
    </form>`,
    async (data) => {
      await api('/api/donations', { method: 'POST', body: JSON.stringify(data) });
      toast('Donation registered with reference number.');
    }
  );
}

function openPublishOpportunityModal() {
  openModal(
    'Publish Empowerment Opportunity',
    `<form class="stack-sm">
      <label>Opportunity Title<input name="title" required placeholder="e.g. Digital Literacy Bootcamp"></label>
      <div class="form-grid">
        <label>Category
          <select name="category">
            <option value="learnership">Learnership</option>
            <option value="internship">Internship</option>
            <option value="bursary">Bursary / Scholarship</option>
            <option value="digital_skills">Digital Skills</option>
            <option value="entrepreneurship">Entrepreneurship</option>
          </select>
        </label>
        <label>Country<input name="country_name" value="South Africa" required></label>
      </div>
      <label>Organisation<input name="organisation_name" required placeholder="Organisation name"></label>
      <label>Eligibility<input name="eligibility" required placeholder="Who can apply?"></label>
      <label>Closing Date<input type="date" name="closing_date" required></label>
      <button type="submit" class="btn-gold">Publish Opportunity</button>
    </form>`,
    async (data) => {
      await api('/api/opportunities', { method: 'POST', body: JSON.stringify(data) });
      toast('Opportunity published to hub.');
    }
  );
}

function openRegisterSkillsModal() {
  openModal(
    'Register Volunteer Skills',
    `<form class="stack-sm">
      <label>Skills Offered<input name="skills" required placeholder="e.g. Tutoring, Code 10 Driver, Web Development"></label>
      <label>Availability<input name="availability" required placeholder="e.g. Saturdays 08:00–13:00"></label>
      <label>Preferred Region<input name="preferred_region" value="Mpumalanga, South Africa"></label>
      <button type="submit" class="btn-gold">Save Volunteer Profile</button>
    </form>`,
    async (data) => {
      await api('/api/volunteers/skills', { method: 'POST', body: JSON.stringify(data) });
      toast('Volunteer skills added to marketplace.');
    }
  );
}

function openPostAssignmentModal() {
  const comms = state.data?.communities || [];
  openModal(
    'Post Volunteer Community Assignment',
    `<form class="stack-sm">
      <label>Community
        <select name="community_id" required>
          ${comms.map((c) => `<option value="${c.id}">${esc(c.name)} (${esc(c.province)})</option>`).join('')}
        </select>
      </label>
      <label>Assignment Title<input name="title" required placeholder="e.g. Pack &amp; deliver 40 winter clothing kits"></label>
      <label>Required Skill<input name="required_skill" required placeholder="e.g. Logistics Coordinator / Driver"></label>
      <button type="submit" class="btn-gold">Publish Assignment</button>
    </form>`,
    async (data) => {
      await api('/api/volunteers/assignments', { method: 'POST', body: JSON.stringify(data) });
      toast('Volunteer assignment posted.');
    }
  );
}

function switchView(view) {
  const allowed = state.allowedViews || ['overview', 'profile'];
  if (!allowed.includes(view)) {
    toast(
      state.user?.verification_status !== 'verified' && state.user?.role !== 'platform_admin'
        ? 'Your account has not been approved yet. Complete verification to unlock role pages.'
        : 'Access denied: this page is restricted to another role.'
    );
    return;
  }
  state.view = view;
  // Each workspace page starts at its heading, even when the previous page was long.
  window.scrollTo(0, 0);
  if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
  const pageScroller = document.querySelector('.workspace-main, .main-content, #workspace-main');
  if (pageScroller) pageScroller.scrollTop = 0;
  document.querySelectorAll('#sidebar-nav .nav-item, #ws-mobile-drawer .nav-item').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.view === view);
  });
  renderCurrentView();
}

function initPanAfricanGeoControls() {
  const africa = window.SisonkeAfrica;
  const regCountry = el('reg-country-select');
  const regCountryManual = el('reg-country-manual');
  const regCountryManualWrap = el('reg-country-manual-wrap');
  const filterCountry = el('filter-country');
  if (africa) {
    if (regCountry) {
      const initialRegCountry = regCountry.dataset.draftCountry || regCountry.value || 'South Africa';
      regCountry.innerHTML = africa.buildCountryOptionsHtml(initialRegCountry, false, true);
      if (regCountryManualWrap) regCountryManualWrap.hidden = regCountry.value !== '__other__';
    }
    if (filterCountry) filterCountry.innerHTML = africa.buildCountryOptionsHtml('', true, false);
  }

  let settlementsCache = [];
  async function loadSettlementsCache() {
    try {
      const r = await fetch('/api/geo/settlements', { credentials: 'same-origin' });
      const j = await r.json().catch(() => null);
      if (j?.ok && Array.isArray(j.settlements)) {
        settlementsCache = j.settlements;
        refreshSettlementDatalist();
        updateSettlementMatchPreview();
      }
    } catch {}
  }
  initPanAfricanGeoControls.refreshSettlements = loadSettlementsCache;

  function activeCountryName() {
    if (!regCountry) return 'South Africa';
    if (regCountry.value === '__other__') {
      return (regCountryManual?.value || '').trim() || 'South Africa';
    }
    return regCountry.value || 'South Africa';
  }

  function refreshCountryMeta(resetLanguage = true) {
    if (!africa || !regCountry) return;
    if (regCountryManualWrap) regCountryManualWrap.hidden = regCountry.value !== '__other__';
    const cName = activeCountryName();
    const cMeta = africa.getCountry(cName);
    const badge = el('reg-country-region-badge');
    const offEl = el('reg-country-official-langs');
    const wideEl = el('reg-country-widely-langs');
    const regList = el('region-suggestions');
    const langList = el('country-lang-suggestions');
    const prefLangInput = el('reg-preferred-language');

    if (badge) badge.textContent = cMeta.region;
    if (offEl) offEl.textContent = cMeta.official.join(', ');
    if (wideEl) wideEl.textContent = cMeta.widely.length ? cMeta.widely.join(', ') : 'Same as official national languages';
    const allLangs = [...cMeta.official, ...cMeta.widely];
    if (langList) {
      langList.innerHTML = allLangs.map((l) => `<option value="${esc(l)}"></option>`).join('');
    }
    if (resetLanguage && prefLangInput && allLangs.length) {
      prefLangInput.value = cMeta.official[0];
    }
    refreshSettlementDatalist();
    updateSettlementMatchPreview();
  }

  // Place entry is manual only: no suggestions, no search, no "existing community" hints.
  function refreshSettlementDatalist() {}
  function updateSettlementMatchPreview() {
    const badge = el('reg-settlement-match-badge');
    if (badge) badge.hidden = true;
  }

  regCountry?.addEventListener('change', () => refreshCountryMeta(true));
  regCountryManual?.addEventListener('input', () => refreshCountryMeta(false));
  el('reg-settlement-name')?.addEventListener('input', updateSettlementMatchPreview);

  el('reg-settlement-pills')?.addEventListener('click', (e) => {
    const pill = e.target.closest('[data-settle-type]');
    if (!pill) return;
    const val = pill.dataset.settleType;
    if (el('reg-settlement-type')) el('reg-settlement-type').value = val;
    document.querySelectorAll('#reg-settlement-pills [data-settle-type]').forEach((b) => {
      b.classList.toggle('is-active', b === pill);
    });
    updateSettlementMatchPreview();
  });

  el('open-africa-explorer-btn')?.addEventListener('click', () => {
    africa?.openExplorer?.((pickedName) => {
      if (regCountry) {
        regCountry.value = pickedName;
        refreshCountryMeta(true);
      }
    });
  });

  // Optional GPS: only used if the person allows the browser permission prompt.
  let gpsAsked = false;
  function requestRegistrationGps(fromButton) {
    const statusEl = el('reg-gps-status');
    const say = (msg) => {
      if (!statusEl) return;
      statusEl.hidden = false;
      statusEl.textContent = msg;
    };
    if (!navigator.geolocation) {
      if (fromButton) say('Location is not available on this device. Please type your area above.');
      return;
    }
    if (!fromButton && gpsAsked) return;
    gpsAsked = true;
    const start = () => {
      say('Waiting for your permission to share your location...');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = Number(pos.coords.latitude).toFixed(5);
          const lng = Number(pos.coords.longitude).toFixed(5);
          if (el('reg-settlement-lat')) el('reg-settlement-lat').value = lat;
          if (el('reg-settlement-lng')) el('reg-settlement-lng').value = lng;
          say(`Location saved (${lat}, ${lng}). You still type your area name yourself.`);
        },
        () => say('Location not shared. That is fine. Just type your area above.'),
        // Reuse a recent device fix and avoid blocking page interaction for a high-accuracy GPS lock.
        { enableHighAccuracy: false, timeout: 5000, maximumAge: 300000 }
      );
    };
    if (navigator.permissions?.query && !fromButton) {
      navigator.permissions.query({ name: 'geolocation' }).then((r) => {
        if (r.state === 'denied') return; // respect an earlier "block"
        start();
      }).catch(start);
    } else {
      start();
    }
  }
  window.SisonkeRequestGps = requestRegistrationGps;
  el('reg-use-gps-btn')?.addEventListener('click', () => requestRegistrationGps(true));

  // Ask once on app use; the browser's remembered deny setting is respected above.
  requestRegistrationGps(false);

  refreshCountryMeta();
  loadSettlementsCache();
}

document.addEventListener('DOMContentLoaded', () => {
  window.addEventListener('gmp-quota-exceeded', () => {
    const banner = el('gmp-quota-banner');
    if (banner) banner.hidden = false;
  });

  mountFooters();
  initHeadlineRotator();
  initPanAfricanGeoControls();
  initAuthEvents();

  el('ws-mobile-menu-btn')?.addEventListener('click', () => {
    toggleMobileDrawer('ws-mobile-drawer', 'ws-mobile-menu-btn');
  });

  el('sidebar-role-select')?.addEventListener('change', (e) => {
    switchAccountRole(e.target.value);
  });

  document.querySelectorAll('#sidebar-nav .nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  el('filter-search').addEventListener('input', (e) => {
    state.filters.search = e.target.value;
    state.pages.overview_communities = 1;
    state.pages.communities = 1;
    renderGoogleMapMarkers();
    renderCurrentView();
  });
  el('filter-country').addEventListener('change', (e) => {
    state.filters.country = e.target.value;
    state.pages.overview_communities = 1;
    state.pages.communities = 1;
    renderGoogleMapMarkers();
    renderCurrentView();
  });
  el('filter-status').addEventListener('change', (e) => {
    state.filters.status = e.target.value;
    state.filters.quick = 'all';
    state.pages.overview_communities = 1;
    state.pages.communities = 1;
    document.querySelectorAll('.seg-tab').forEach((t) => t.classList.toggle('is-active', t.dataset.quickFilter === 'all'));
    renderGoogleMapMarkers();
    renderCurrentView();
  });

  document.querySelectorAll('.seg-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.filters.quick = btn.dataset.quickFilter;
      state.pages.overview_communities = 1;
      state.pages.communities = 1;
      document.querySelectorAll('.seg-tab').forEach((t) => t.classList.toggle('is-active', t === btn));
      renderGoogleMapMarkers();
      renderCurrentView();
    });
  });

  el('modal-close').addEventListener('click', () => {
    el('action-modal').hidden = true;
  });
  el('action-modal').addEventListener('click', (e) => {
    if (e.target === el('action-modal')) el('action-modal').hidden = true;
  });

  window.SisonkeCore = {
    PER_PAGE,
    state,
    api,
    esc,
    toast,
    paginateList,
    renderPaginationBar,
    bindPagination,
    downloadExportFile,
    openModal,
    closeModal: () => { el('action-modal').hidden = true; },
    switchView,
    refreshDashboard,
    updateUserChrome,
    filteredCommunities,
    statusPillHtml,
    updateMapSelectedCard,
    renderGoogleWorkspaceMap,
    renderGoogleMapMarkers,
    focusGoogleMapPoint,
  };

  // Show the sign-in screen straight away; any leftover session is closed in the background.
  showAuthGate();
  bootstrapApp({ fresh: true })
    .then(() => {
      window.SisonkeEnhancements?.onAuthStateChanged?.();
    })
    .catch((err) => {
      showAuthGate();
      el('auth-error').textContent = err.message;
      el('auth-error').hidden = false;
    });
});
