/**
 * Sisonke Community Network — Service Requests, Comment Threads & Community Help Offers
 *
 * Used by the Communities & Needs page and the Assistance Queue.
 *  - requestFormHtml():  inline "Request services" form for community members
 *  - threadHtml(req):    comments from Admin / donors / volunteers under a request
 *  - offersHtml(req):    community help offers (with Admin approve / decline)
 *  - offerButtonHtml():  "Offer to Help" button for members & volunteers
 *  - bind(container):    wires up every control rendered by the functions above
 */
(function () {
  'use strict';

  const core = () => window.SisonkeCore || {};
  const esc = (s) =>
    core().esc
      ? core().esc(s)
      : String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const openThreads = new Set();
  const OPEN_FOR_HELP = ['approved_open_for_support', 'partially_pledged', 'fully_pledged', 'volunteer_assigned', 'in_transit'];

  const CATEGORIES = [
    ['food', 'Food parcels & groceries'],
    ['clothing', 'Clothes, shoes & blankets'],
    ['school_supplies', 'School uniforms & stationery'],
    ['hygiene', 'Hygiene products'],
    ['household', 'Household essentials'],
    ['water', 'Clean water & borehole support'],
  ];

  function role() {
    return core().state?.user?.role || '';
  }
  function isVerified() {
    const u = core().state?.user || {};
    return u.verification_status === 'verified' || u.role === 'platform_admin';
  }
  function canRequest() {
    return role() === 'community_member';
  }
  function canOffer() {
    return ['community_member', 'volunteer'].includes(role()) && isVerified();
  }
  function allComments() {
    return core().state?.data?.comments || [];
  }
  function allOffers() {
    return core().state?.data?.help_offers || [];
  }
  function findRequest(id) {
    return (core().state?.data?.requests || []).find((r) => Number(r.id) === Number(id));
  }

  function fmtDate(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso || '').slice(0, 10);
    return d.toLocaleString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  /* ------------------------------------------------------------------ */
  /* Comment thread                                                      */
  /* ------------------------------------------------------------------ */
  function canComment(req) {
    const r = role();
    if (r === 'platform_admin') return true;
    if (req.is_mine) return true;
    return ['donor', 'volunteer'].includes(r) && !['pending_admin_review', 'rejected', 'withdrawn'].includes(req.status);
  }

  function commentItemHtml(c) {
    return `
      <li class="cs-comment cs-role-${esc(c.author_role)}${c.is_mine ? ' is-mine' : ''}">
        <div class="cs-comment-head">
          <span class="cs-author">${esc(c.author_label)}</span>
          <time class="cs-time" datetime="${esc(c.created_at)}">${esc(fmtDate(c.created_at))}</time>
        </div>
        <div class="cs-comment-body">${esc(c.body)}</div>
      </li>`;
  }

  function threadHtml(req) {
    if (!req || !canComment(req)) {
      // A requester who cannot comment yet still sees nothing; keep markup empty.
      return '';
    }
    const list = allComments().filter((c) => Number(c.target_id) === Number(req.id));
    const isOpen = openThreads.has(Number(req.id));
    const hint = req.is_mine
      ? 'Admins and donors can leave updates here. You can reply.'
      : role() === 'platform_admin'
        ? 'Visible to the requester, donors and volunteers.'
        : 'Visible to the requester, Admin and other donors. Do not share phone numbers, e-mails or ID numbers — they are removed automatically.';
    return `
      <details class="cs-thread" data-thread="${req.id}" ${isOpen ? 'open' : ''}>
        <summary>
          <span>Updates &amp; comments</span>
          <span class="cs-count${list.length ? ' has-items' : ''}">${list.length}</span>
        </summary>
        <ul class="cs-comment-list">
          ${list.length ? list.map(commentItemHtml).join('') : '<li class="cs-empty">No comments yet.</li>'}
        </ul>
        <form class="cs-comment-form" data-comment-form="${req.id}">
          <textarea name="body" rows="2" maxlength="1000" required minlength="2" placeholder="Write a comment…" aria-label="Write a comment"></textarea>
          <div class="cs-comment-actions">
            <span class="cs-hint">${esc(hint)}</span>
            <button type="submit" class="btn-teal">Post comment</button>
          </div>
        </form>
      </details>`;
  }

  /* ------------------------------------------------------------------ */
  /* Help offers                                                         */
  /* ------------------------------------------------------------------ */
  function offerStatusPill(status) {
    const map = {
      pending_admin: ['Pending Admin approval', 'is-pending'],
      approved: ['Approved', 'is-accepted'],
      rejected: ['Declined', 'is-rejected'],
      withdrawn: ['Withdrawn', 'is-rejected'],
    };
    const [label, cls] = map[status] || [status, ''];
    return `<span class="badge-status ${cls}">${esc(label)}</span>`;
  }

  function offerButtonHtml(req) {
    if (!canOffer() || req.is_mine) return '';
    if (!OPEN_FOR_HELP.includes(req.status)) return '';
    const mine = allOffers().find(
      (o) => Number(o.request_id) === Number(req.id) && o.is_mine && ['pending_admin', 'approved'].includes(o.status)
    );
    if (mine) return '';
    return `<button type="button" class="btn-teal" data-offer-help="${req.id}">Offer to Help</button>`;
  }

  function offersHtml(req) {
    const list = allOffers().filter((o) => Number(o.request_id) === Number(req.id));
    if (!list.length) return '';
    const isAdmin = role() === 'platform_admin';
    return `
      <div class="cs-offers">
        <div class="cs-offers-title">Community help offers (${list.length})</div>
        ${list
          .map(
            (o) => `
          <div class="cs-offer">
            <div class="cs-offer-main">
              <strong>${esc(o.description)}</strong> <span class="tabular">× ${esc(o.quantity)}</span>
              <div class="meta-line" style="margin:2px 0 0">
                ${esc(o.offerer_name)}${o.is_mine ? ' (you)' : ''} · ${esc(o.delivery_method)} · ${esc(fmtDate(o.created_at))}
              </div>
              ${o.note ? `<div class="meta-line" style="margin:2px 0 0">“${esc(o.note)}”</div>` : ''}
              ${o.admin_reason ? `<div class="meta-line" style="margin:2px 0 0;color:var(--red)">Admin: ${esc(o.admin_reason)}</div>` : ''}
            </div>
            <div class="cs-offer-side">
              ${offerStatusPill(o.status)}
              ${isAdmin && o.status === 'pending_admin' ? `
                <button type="button" class="btn-gold" data-offer-decide="${o.id}" data-decision="approve">Approve</button>
                <button type="button" class="btn-subtle" data-offer-decide="${o.id}" data-decision="reject">Decline</button>` : ''}
              ${o.is_mine && ['pending_admin', 'approved'].includes(o.status) ? `
                <button type="button" class="btn-subtle" data-offer-withdraw="${o.id}">Withdraw</button>` : ''}
            </div>
          </div>`
          )
          .join('')}
      </div>`;
  }

  /* ------------------------------------------------------------------ */
  /* Service request form (Communities & Needs page)                     */
  /* ------------------------------------------------------------------ */
  function myCommunityId(comms) {
    const u = core().state?.user || {};
    const ward = String(u.ward_name || u.ward || '').toLowerCase();
    const settle = String(u.settlement_name || u.township_name || '').toLowerCase();
    const hit = comms.find((c) => {
      const name = String(c.name || '').toLowerCase();
      return (ward && name.includes(ward)) || (settle && name.includes(settle));
    });
    return hit ? hit.id : comms[0]?.id;
  }

  function requestFormHtml() {
    if (!canRequest()) return '';
    if (!isVerified()) {
      return `
        <div class="card cs-request-card">
          <h3 class="card-title" style="margin:0 0 4px">Request services</h3>
          <p class="meta-line" style="margin:0">Your account must be verified by an Administrator before you can request services. Open your profile to check your verification status.</p>
        </div>`;
    }
    const comms = core().state?.data?.communities || [];
    if (!comms.length) return '';
    const preferred = myCommunityId(comms);
    return `
      <div class="card cs-request-card" id="cs-request-card">
        <div class="card-header">
          <div>
            <h3 class="card-title" style="margin:0">Request services for your community</h3>
            <div class="meta-line">Fill in the form. An Administrator reviews every request before donors or volunteers can help. Requests are always free.</div>
          </div>
        </div>
        <form id="cs-request-form" class="stack-sm" novalidate>
          <div class="form-grid">
            <label>Community / ward *
              <select name="community_id" required>
                ${comms.map((c) => `<option value="${c.id}" ${Number(c.id) === Number(preferred) ? 'selected' : ''}>${esc(c.name)} (${esc(c.province)})</option>`).join('')}
              </select>
            </label>
            <label>Service needed *
              <select name="category" required>
                ${CATEGORIES.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}
              </select>
            </label>
          </div>
          <div class="form-grid">
            <label>Who is this for? *
              <select name="on_behalf_of">
                <option value="my household">My household</option>
                <option value="another individual">Another individual</option>
                <option value="an organisation">An organisation (school, crèche, NGO, church…)</option>
              </select>
            </label>
            <label>Person or organisation name <span class="cs-opt">(optional — no phone or ID numbers)</span>
              <input name="beneficiary_name" maxlength="120" placeholder="e.g. Ikageng Primary School">
            </label>
          </div>
          <div class="form-grid">
            <label>Short title *
              <input name="title" required maxlength="120" placeholder="e.g. Food parcels for pensioners">
            </label>
            <label>Urgency
              <select name="urgency">
                <option value="moderate">Moderate</option>
                <option value="high" selected>High</option>
                <option value="critical">Critical</option>
              </select>
            </label>
          </div>
          <div class="form-grid">
            <label>Quantity needed *
              <input type="number" name="quantity_requested" min="1" max="10000" value="10" required>
            </label>
            <label>People / households affected *
              <input type="number" name="households_affected" min="1" max="100000" value="10" required>
            </label>
          </div>
          <label>Describe what is needed and why *
            <textarea name="details" rows="3" minlength="8" maxlength="2000" required placeholder="Who needs help, what is missing, and any timing (e.g. before schools reopen)."></textarea>
          </label>
          <label class="consent-row">
            <input type="checkbox" name="truthful" required>
            <span>I confirm this information is true. I understand services are free and I will never be asked to pay.</span>
          </label>
          <div class="cs-form-actions">
            <button type="submit" class="btn-gold">Submit request for Admin review</button>
            <span id="cs-request-msg" class="cs-form-msg" role="status" aria-live="polite"></span>
          </div>
        </form>
      </div>`;
  }

  /** Requests the signed-in member already made in one community, shown on that community card. */
  function communityRequestsHtml(community) {
    const mine = (core().state?.data?.requests || []).filter(
      (r) => Number(r.community_id) === Number(community.id) && (r.is_mine || role() !== 'community_member')
    );
    if (!mine.length) return '';
    const shown = role() === 'community_member' ? mine : mine.filter((r) => r.status !== 'pending_admin_review' || role() === 'platform_admin');
    if (!shown.length) return '';
    const statusHtml = core().statusPillHtml || ((s) => `<span class="badge-status">${esc(String(s).replace(/_/g, ' '))}</span>`);
    return `
      <div class="cs-community-requests">
        <div class="cs-offers-title">${role() === 'community_member' ? 'Your requests here' : 'Requests in this community'} (${shown.length})</div>
        ${shown
          .map(
            (r) => `
          <div class="cs-req-row">
            <div class="cs-req-head">
              <div>
                <strong>${esc(r.title || r.category_label)}</strong>
                <span class="meta-line" style="display:inline;margin-left:6px">${esc(r.reference_number)} · ${esc(r.category_label)} · ${esc(r.quantity_requested)} requested</span>
              </div>
              ${statusHtml(r.status)}
            </div>
            ${r.rejection_reason ? `<div class="meta-line" style="color:var(--red)"><strong>Admin reason:</strong> ${esc(r.rejection_reason)}</div>` : ''}
            ${offersHtml(r)}
            ${threadHtml(r)}
          </div>`
          )
          .join('')}
      </div>`;
  }

  function communityRequestButtonHtml(community) {
    if (!canRequest() || !isVerified()) return '';
    return `<button type="button" class="btn-gold" data-request-in="${community.id}">Request services</button>`;
  }

  /* ------------------------------------------------------------------ */
  /* Modals & events                                                     */
  /* ------------------------------------------------------------------ */
  function openOfferModal(reqId) {
    const req = findRequest(reqId);
    if (!req) return;
    core().openModal(
      `Offer to help — ${req.community_name}`,
      `<form class="stack-sm">
        <div class="meta-line" style="margin:0">
          Request <strong>${esc(req.reference_number)}</strong> · ${esc(req.category_label)} · ${esc(req.quantity_requested)} needed.
          Your offer goes to an Administrator first. No personal details are shared with the requester.
        </div>
        <label>What can you offer? *
          <input name="description" required minlength="5" maxlength="400" placeholder="e.g. 20 food parcels, or 2 hours of delivery help">
        </label>
        <div class="form-grid">
          <label>Quantity
            <input type="number" name="quantity" min="1" max="10000" value="1" required>
          </label>
          <label>How will you deliver?
            <select name="delivery_method">
              <option>Drop-off at authorised collection point</option>
              <option>Request a verified volunteer pickup</option>
              <option>Hands-on help in the community</option>
              <option>Other (explain in the note)</option>
            </select>
          </label>
        </div>
        <label>Note <span class="cs-opt">(optional — no phone numbers or e-mail)</span>
          <textarea name="note" rows="2" maxlength="500"></textarea>
        </label>
        <button type="submit" class="btn-gold">Send offer for Admin approval</button>
      </form>`,
      async (data) => {
        await core().api(`/api/requests/${reqId}/offer-help`, { method: 'POST', body: JSON.stringify(data) });
        core().toast('Offer sent. An Administrator will review it. Thank you for helping!', 'success');
      }
    );
  }

  function openDecisionModal(offerId, decision) {
    const approve = decision === 'approve';
    core().openModal(
      approve ? 'Approve community help offer' : 'Decline community help offer',
      `<form class="stack-sm">
        <label>${approve ? 'Note to the offerer (optional)' : 'Reason (required, min 10 characters)'}
          <textarea name="reason" rows="3" ${approve ? '' : 'required minlength="10"'} maxlength="500"></textarea>
        </label>
        <button type="submit" class="${approve ? 'btn-gold' : 'btn-subtle'}">${approve ? 'Approve offer' : 'Decline offer'}</button>
      </form>`,
      async (data) => {
        await core().api(`/api/help-offers/${offerId}/decide`, {
          method: 'POST',
          body: JSON.stringify({ decision, reason: data.reason || '' }),
        });
        core().toast(approve ? 'Offer approved. The requester was notified.' : 'Offer declined.', approve ? 'success' : undefined);
      }
    );
  }

  function rerenderThread(detailsEl, reqId) {
    const req = findRequest(reqId);
    if (!req) return;
    const tmp = document.createElement('div');
    tmp.innerHTML = threadHtml(req);
    const fresh = tmp.firstElementChild;
    if (!fresh) return;
    detailsEl.replaceWith(fresh);
    bindThread(fresh);
  }

  function bindThread(root) {
    const scope = root.matches?.('[data-thread]') ? [root] : Array.from(root.querySelectorAll('[data-thread]'));
    scope.forEach((d) => {
      const reqId = Number(d.dataset.thread);
      d.addEventListener('toggle', () => {
        if (d.open) openThreads.add(reqId);
        else openThreads.delete(reqId);
      });
      d.querySelector('[data-comment-form]')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const btn = form.querySelector('button[type="submit"]');
        const body = form.elements.body.value.trim();
        if (body.length < 2) return;
        btn.disabled = true;
        try {
          const res = await core().api('/api/comments', { method: 'POST', body: JSON.stringify({ target_type: 'request', target_id: reqId, body }) });
          const data = core().state.data;
          data.comments = [...(data.comments || []), res.comment];
          openThreads.add(reqId);
          if (res.redacted) core().toast('Comment posted. Phone numbers, e-mails and ID numbers were hidden.');
          rerenderThread(d, reqId);
        } catch (err) {
          core().toast(err.message);
          btn.disabled = false;
        }
      });
    });
  }

  async function submitRequestForm(form) {
    const msg = document.getElementById('cs-request-msg');
    const setMsg = (t, ok) => {
      if (!msg) return;
      msg.textContent = t;
      msg.className = `cs-form-msg ${ok ? 'is-ok' : 'is-err'}`;
    };
    if (!form.reportValidity()) {
      setMsg('Please complete the highlighted fields.', false);
      return;
    }
    const fd = Object.fromEntries(new FormData(form));
    const comm = (core().state?.data?.communities || []).find((c) => String(c.id) === String(fd.community_id));
    const beneficiary = fd.beneficiary_name ? ` (${fd.beneficiary_name})` : '';
    const payload = {
      community_id: Number(fd.community_id),
      category: fd.category,
      title: fd.title,
      urgency: fd.urgency,
      urgent: fd.urgency === 'critical',
      quantity_requested: Number(fd.quantity_requested),
      households_affected: Number(fd.households_affected),
      beneficiary_group: fd.on_behalf_of === 'an organisation' ? 'organisations' : 'families',
      details: `${fd.details}\n\nOn behalf of: ${fd.on_behalf_of}${beneficiary}`,
      ward_name: comm?.ward_name || comm?.name || '',
      province: comm?.province,
      country: comm?.country,
    };
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    setMsg('Sending…', true);
    try {
      if (navigator.onLine === false && window.SisonkeDrafts?.queueSubmission) {
        window.SisonkeDrafts.queueSubmission({ endpoint: '/api/requests', method: 'POST', payload, label: `Service request (${payload.category})` });
        setMsg('You are offline. Saved as “Not sent yet” — send it when you are back online.', true);
        return;
      }
      const res = await core().api('/api/requests', { method: 'POST', body: JSON.stringify(payload) });
      core().toast(`Request ${res.request?.reference_number || ''} submitted for Admin review.`, 'success');
      form.reset();
      await core().refreshDashboard();
    } catch (err) {
      setMsg(err.message, false);
    } finally {
      btn.disabled = false;
    }
  }

  function bind(container) {
    if (!container) return;
    bindThread(container);

    container.querySelectorAll('[data-offer-help]').forEach((b) => {
      b.addEventListener('click', () => openOfferModal(Number(b.dataset.offerHelp)));
    });
    container.querySelectorAll('[data-offer-decide]').forEach((b) => {
      b.addEventListener('click', () => openDecisionModal(Number(b.dataset.offerDecide), b.dataset.decision));
    });
    container.querySelectorAll('[data-offer-withdraw]').forEach((b) => {
      b.addEventListener('click', async () => {
        b.disabled = true;
        try {
          await core().api(`/api/help-offers/${b.dataset.offerWithdraw}/withdraw`, { method: 'POST', body: '{}' });
          core().toast('Offer withdrawn.');
          await core().refreshDashboard();
        } catch (err) {
          core().toast(err.message);
          b.disabled = false;
        }
      });
    });

    const form = container.querySelector('#cs-request-form');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        submitRequestForm(form);
      });
    }
    container.querySelectorAll('[data-request-in]').forEach((b) => {
      b.addEventListener('click', () => {
        const card = document.getElementById('cs-request-card');
        const sel = card?.querySelector('select[name="community_id"]');
        if (sel) sel.value = b.dataset.requestIn;
        card?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        card?.querySelector('input[name="title"]')?.focus({ preventScroll: true });
      });
    });
  }

  window.SisonkeSupport = {
    requestFormHtml,
    communityRequestsHtml,
    communityRequestButtonHtml,
    threadHtml,
    offersHtml,
    offerButtonHtml,
    bind,
  };
})();
