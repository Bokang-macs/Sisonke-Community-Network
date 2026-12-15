/**
 * Sisonke Community Network — Offline Drafts & Idempotent Submission Queue
 * - Saves form drafts locally in localStorage, strictly excluding ID numbers & passwords.
 * - Tracks queued offline submissions with "Not sent yet" status & manual Send when back online.
 * - Generates unique client_submission_id so the server ignores duplicate retries.
 * - Clears all drafts & pending queues on logout.
 */
(function () {
  'use strict';

  const DRAFT_KEY = 'sisonke_offline_drafts_v1';
  const QUEUE_KEY = 'sisonke_offline_queue_v1';
  const SENSITIVE_FIELD_RE = /(password|passcode|pin|id_number|national_id|sa_id|passport|cvv|otp)/i;
  const SA_ID_RE = /\b\d{13}\b/g;

  function makeSubmissionId(prefix = 'SUB') {
    if (window.crypto?.randomUUID) {
      return `${prefix}-${window.crypto.randomUUID()}`;
    }
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function sanitizeDraftData(data) {
    const clean = {};
    for (const [k, v] of Object.entries(data || {})) {
      if (SENSITIVE_FIELD_RE.test(k)) continue;
      if (typeof v === 'string') {
        clean[k] = v.replace(SA_ID_RE, '[ID_REMOVED_FROM_DRAFT]');
      } else {
        clean[k] = v;
      }
    }
    return clean;
  }

  function readMap(storageKey, fallback) {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeMap(storageKey, val) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(val));
    } catch {
      // Ignore storage quota errors
    }
  }

  function saveDraft(formKey, data) {
    if (!formKey) return;
    const all = readMap(DRAFT_KEY, {});
    all[formKey] = {
      data: sanitizeDraftData(data),
      client_submission_id: all[formKey]?.client_submission_id || makeSubmissionId('DRF'),
      saved_at: new Date().toISOString(),
    };
    writeMap(DRAFT_KEY, all);
  }

  function loadDraft(formKey) {
    const all = readMap(DRAFT_KEY, {});
    return all[formKey] || null;
  }

  function clearDraft(formKey) {
    const all = readMap(DRAFT_KEY, {});
    delete all[formKey];
    writeMap(DRAFT_KEY, all);
  }

  function getQueue() {
    const q = readMap(QUEUE_KEY, []);
    return Array.isArray(q) ? q : [];
  }

  function queueSubmission({ endpoint, method = 'POST', payload, label }) {
    const queue = getQueue();
    const clientSubmissionId = payload?.client_submission_id || makeSubmissionId('OFF');
    const cleanPayload = { ...sanitizeDraftData(payload), client_submission_id: clientSubmissionId };
    const item = {
      id: clientSubmissionId,
      endpoint,
      method,
      payload: cleanPayload,
      label: String(label || 'Saved Draft').slice(0, 120),
      status: 'Not sent yet',
      created_at: new Date().toISOString(),
    };
    const filtered = queue.filter((x) => x.id !== item.id);
    filtered.unshift(item);
    writeMap(QUEUE_KEY, filtered.slice(0, 25));
    renderQueueBanner();
    return item;
  }

  function removeQueued(id) {
    const queue = getQueue().filter((x) => x.id !== id);
    writeMap(QUEUE_KEY, queue);
    renderQueueBanner();
  }

  async function sendQueued(id) {
    const core = window.SisonkeCore;
    if (!core?.api) return false;
    if (navigator.onLine === false) {
      core.toast?.('Still offline — your draft stays safely saved on this device.');
      return false;
    }
    const queue = getQueue();
    const item = queue.find((x) => x.id === id);
    if (!item) return false;
    try {
      await core.api(item.endpoint, {
        method: item.method || 'POST',
        body: JSON.stringify(item.payload),
      });
      removeQueued(id);
      core.toast?.(`Sent "${item.label}" successfully!`);
      await core.refreshDashboard?.();
      return true;
    } catch (err) {
      core.toast?.(err.message || 'Could not send saved draft yet.');
      return false;
    }
  }

  function renderQueueBanner() {
    const mount = document.getElementById('offline-draft-queue-bar');
    if (!mount) return;
    const queue = getQueue();
    if (!queue.length) {
      mount.hidden = true;
      mount.innerHTML = '';
      return;
    }
    const online = navigator.onLine !== false;
    mount.hidden = false;
    mount.innerHTML = `
      <div class="card" style="margin-bottom:12px;border-left:4px solid var(--gold)">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
          <div>
            <strong>Offline Drafts Waiting (${queue.length})</strong>
            <div class="meta-line">${online ? 'You are back online. Press Send to submit saved drafts safely.' : 'Connection offline — drafts are saved on your device (ID numbers &amp; passwords excluded).'}</div>
          </div>
        </div>
        <div style="margin-top:8px;display:grid;gap:6px">
          ${queue.map((item) => `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 8px;border:1px solid var(--border);border-radius:8px">
              <div>
                <strong>${window.SisonkeCore?.esc ? window.SisonkeCore.esc(item.label) : item.label}</strong>
                <span class="verif-pill is-pending" style="margin-left:6px">Not sent yet</span>
              </div>
              <div style="display:flex;gap:6px">
                <button type="button" class="btn-gold" data-send-draft="${item.id}" ${online ? '' : 'disabled'}>Send Now</button>
                <button type="button" class="btn-subtle" data-discard-draft="${item.id}">Discard</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    mount.querySelectorAll('[data-send-draft]').forEach((b) => {
      b.addEventListener('click', () => {
        b.disabled = true;
        sendQueued(b.dataset.sendDraft);
      });
    });
    mount.querySelectorAll('[data-discard-draft]').forEach((b) => {
      b.addEventListener('click', () => removeQueued(b.dataset.discardDraft));
    });
  }

  function clearAll() {
    try {
      localStorage.removeItem(DRAFT_KEY);
      localStorage.removeItem(QUEUE_KEY);
    } catch {
      // ignore
    }
    renderQueueBanner();
  }

  window.addEventListener('online', renderQueueBanner);
  window.addEventListener('offline', renderQueueBanner);
  document.addEventListener('DOMContentLoaded', renderQueueBanner);

  window.SisonkeDrafts = {
    makeSubmissionId,
    sanitizeDraftData,
    saveDraft,
    loadDraft,
    clearDraft,
    getQueue,
    queueSubmission,
    removeQueued,
    sendQueued,
    renderQueueBanner,
    clearAll,
  };
})();
