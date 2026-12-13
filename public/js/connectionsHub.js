/**
 * Sisonke Community Network — Needs Search, Consent-Based Contact & Admin-Monitored Chat,
 * Fill-the-Basket Coverage, Wishlist Alerts, and Thank-You Notes.
 */
(function () {
  'use strict';

  const core = () => window.SisonkeCore || {};
  const esc = (s) => (core().esc ? core().esc(s) : String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));

  let activeChatConnId = null;

  async function renderNeedsSearchView(container) {
    const c = core();
    const u = c.state?.user || {};
    const role = u.role || 'community_member';
    const isMember = role === 'community_member';
    const isDonor = role === 'donor';
    const isAdmin = role === 'platform_admin';

    container.innerHTML = `
      <div class="card role-command-banner">
        <div class="card-header">
          <div>
            <h2 class="card-title">Community Needs Search &amp; Consent-Based Connections</h2>
            <div class="meta-line">
              <strong>Safeguarding Rule:</strong> Contact recipients only through an approved connection. Donor search never shows personal phone numbers, street addresses, IDs, or children's names.
            </div>
          </div>
          <span class="verif-pill is-verified">${esc(u.role_label || role)}</span>
        </div>
      </div>

      ${isMember ? `
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Post a Community Need Card</h3>
              <div class="meta-line">Reviewed by an Administrator before donors can see it. Share only what you need and your general area.</div>
            </div>
          </div>
          <form id="need-card-create-form" class="stack-sm">
            <div class="form-grid">
              <label>Display Alias / First Name Only
                <input name="alias" maxlength="40" value="${esc(u.first_name || 'Member')}" required>
              </label>
              <label>General Area / Ward (Never Exact Address)
                <input name="general_area" maxlength="120" value="${esc(u.settlement_name || u.province_name || 'Matsulu Ward 4')}" required>
              </label>
            </div>
            <div class="form-grid">
              <label>Category
                <select name="category">
                  <option value="food">Food &amp; Groceries</option>
                  <option value="clothing">Clothing &amp; Blankets</option>
                  <option value="school_supplies">School Uniforms &amp; Supplies</option>
                  <option value="hygiene">Hygiene &amp; Dignity</option>
                  <option value="household">Household Essentials</option>
                </select>
              </label>
              <label>Units / Parcels Needed
                <input type="number" name="quantity_needed" min="1" max="1000" value="10" required>
              </label>
              <label>Urgency
                <select name="urgency">
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </label>
            </div>
            <label>Items Needed (Zero PII — do not include phone or ID numbers)
              <textarea name="items_summary" rows="2" minlength="5" required placeholder="e.g. Maize meal, cooking oil, dry beans, and winter blankets"></textarea>
            </label>
            <label class="consent-row">
              <input type="checkbox" name="show_to_donors" checked>
              <span>Allow verified donors to find this need card after Admin approval (without showing my contact details)</span>
            </label>
            <div><button type="submit" class="btn-gold">Submit Need Card for Admin Approval</button></div>
          </form>
        </div>
      ` : ''}

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Approved Community Needs (Fill the Basket)</h3>
            <div class="meta-line">Multiple donors can contribute partial quantities until a need is 100% covered.</div>
          </div>
          ${isDonor ? `<button type="button" id="open-wishlist-btn" class="btn-teal">Manage Wishlist Alerts</button>` : ''}
        </div>
        <form id="needs-filter-form" class="form-grid" style="margin-bottom:12px">
          <label>Keyword<input type="search" id="nf-q" placeholder="Search blanket, maize, Matsulu..."></label>
          <label>Category
            <select id="nf-cat">
              <option value="all">All Categories</option>
              <option value="food">Food &amp; Groceries</option>
              <option value="clothing">Clothing &amp; Blankets</option>
              <option value="school_supplies">School Supplies</option>
              <option value="hygiene">Hygiene</option>
              <option value="household">Household</option>
            </select>
          </label>
          <label>General Area<input type="text" id="nf-area" placeholder="e.g. Matsulu, Mpumalanga"></label>
          <label>Urgency
            <select id="nf-urg">
              <option value="all">All Urgencies</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </label>
        </form>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px">
          <label style="display:inline-flex;align-items:center;gap:6px;margin:0;cursor:pointer">
            <input type="checkbox" id="nf-unhelped"> Not yet fully helped only
          </label>
          <button type="button" id="nf-search-btn" class="btn-teal">Search Needs</button>
        </div>
        <div id="needs-cards-list">Loading approved needs…</div>
      </div>

      ${isDonor ? `
        <div class="card">
          <div class="card-header"><h3 class="card-title">Organisations in Need</h3></div>
          <div id="org-needs-list">Loading organisations…</div>
        </div>
        <div class="card" id="donor-wishlist-card">
          <div class="card-header">
            <h3 class="card-title">My Wishlist Need Alerts</h3>
            <span class="meta-line">Get notified when matching approved needs are posted</span>
          </div>
          <div id="donor-wishlist-list">Loading alerts…</div>
        </div>
      ` : ''}

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">${isAdmin ? 'All Donor–Member Connections (Admin Oversight)' : 'My Connections &amp; Admin-Monitored Chat'}</h3>
            <div class="meta-line">Connections require Admin approval AND Member acceptance before chat or safe handoff details open.</div>
          </div>
        </div>
        <div id="connections-list">Loading connections…</div>
      </div>

      <div id="connection-chat-panel" class="card" hidden></div>
    `;

    const loadNeeds = async () => {
      const box = container.querySelector('#needs-cards-list');
      if (!box) return;
      const params = new URLSearchParams();
      const q = container.querySelector('#nf-q')?.value.trim();
      const cat = container.querySelector('#nf-cat')?.value;
      const area = container.querySelector('#nf-area')?.value.trim();
      const urg = container.querySelector('#nf-urg')?.value;
      const unhelped = container.querySelector('#nf-unhelped')?.checked;
      if (q) params.set('q', q);
      if (cat && cat !== 'all') params.set('category', cat);
      if (area) params.set('area', area);
      if (urg && urg !== 'all') params.set('urgency', urg);
      if (unhelped) params.set('not_yet_helped', '1');

      try {
        const res = await c.api(`/api/needs/search?${params.toString()}`);
        const list = res.needs || [];
        if (!list.length) {
          box.innerHTML = `<p class="meta-line" style="margin:0">No matching approved need cards found.</p>`;
          return;
        }
        box.innerHTML = list.map((n) => {
          const pct = Math.min(100, Math.round((Number(n.quantity_covered || 0) / Math.max(1, Number(n.quantity_needed || 1))) * 100));
          const notes = n.thank_you_notes || [];
          return `
            <article class="row-card" style="box-shadow:none;border:1px solid var(--border);margin-bottom:10px">
              <div class="row-card-main">
                <div class="meta-line">
                  <strong class="tabular">${esc(n.reference_number)}</strong>
                  <span>·</span>
                  <span>${esc(n.alias)}</span>
                  <span>·</span>
                  <span>${esc(n.general_area)}</span>
                  <span class="mini-tag urg-${esc(n.urgency)}">${esc(String(n.urgency).toUpperCase())}</span>
                  ${n.admin_status !== 'approved' ? `<span class="badge-status is-pending">${esc(n.admin_status.replace(/_/g, ' '))}</span>` : ''}
                </div>
                <strong>${esc(n.category.replace(/_/g, ' '))} — ${esc(n.items_summary)}</strong>
                <div class="progress-track" style="margin:8px 0 4px"><div class="progress-fill" style="width:${pct}%"></div></div>
                <div class="meta-line">
                  Fill the Basket: <strong class="tabular">${n.quantity_covered} / ${n.quantity_needed}</strong> covered (${pct}%) · <strong>${n.remaining_quantity}</strong> remaining open
                </div>
                ${n.rejection_reason ? `<div class="meta-line" style="color:var(--red)">Rejection reason: ${esc(n.rejection_reason)}</div>` : ''}
                ${notes.length ? `
                  <div style="margin-top:6px;padding:8px;border-radius:8px;background:var(--surface-soft,rgba(20,150,140,0.08));font-size:0.82rem">
                    <strong>Thank-You Notes:</strong>
                    ${notes.map((t) => `<div>"${esc(t.message)}" — <em>${esc(t.author)}</em></div>`).join('')}
                  </div>
                ` : ''}
              </div>
              <div class="row-card-actions">
                ${isDonor && n.admin_status === 'approved' && n.remaining_quantity > 0 ? `
                  <button type="button" class="btn-gold" data-offer-need="${n.id}" data-need-ref="${esc(n.reference_number)}" data-remaining="${n.remaining_quantity}">Offer Help</button>
                ` : ''}
                ${n.is_mine ? `
                  <button type="button" class="btn-teal" data-thank-need="${n.id}" data-need-ref="${esc(n.reference_number)}">Post Thank-You Note</button>
                ` : ''}
                ${isAdmin && n.admin_status === 'pending_admin' ? `
                  <button type="button" class="btn-gold" data-decide-need="${n.id}" data-decision="approve">Approve</button>
                  <button type="button" class="btn-subtle" data-decide-need="${n.id}" data-decision="reject">Reject</button>
                ` : ''}
              </div>
            </article>
          `;
        }).join('');

        box.querySelectorAll('[data-offer-need]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const needId = Number(btn.dataset.offerNeed);
            const remaining = Number(btn.dataset.remaining || 1);
            c.openModal(
              `Offer Help — ${btn.dataset.needRef}`,
              `<form class="stack-sm">
                <p class="meta-line" style="margin:0">Contact recipients only through an approved connection. Your offer enters Admin review, then the Member chooses how to connect safely.</p>
                <label>Units / Parcels You Can Cover (1 to ${remaining})
                  <input type="number" name="pledge_quantity" min="1" max="${remaining}" value="${Math.min(remaining, 2)}" required>
                </label>
                <label>Safe Offer Note (No phone/email needed yet)
                  <textarea name="offer_note" rows="2" required placeholder="e.g. Ready to drop off food parcels at Mbombela hub this weekend."></textarea>
                </label>
                <button type="submit" class="btn-gold">Send Help Offer</button>
              </form>`,
              async (data) => {
                await c.api('/api/connections/offer', {
                  method: 'POST',
                  body: JSON.stringify({ need_card_id: needId, ...data }),
                });
                c.toast('Offer submitted for Admin approval.');
                loadConnections();
              }
            );
          });
        });

        box.querySelectorAll('[data-thank-need]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const needId = Number(btn.dataset.thankNeed);
            c.openModal(
              `Send Thank-You Note — ${btn.dataset.needRef}`,
              `<form class="stack-sm">
                <label>Thank-You Message
                  <textarea name="message" rows="3" minlength="4" required placeholder="Share how this support helped your household..."></textarea>
                </label>
                <label class="consent-row">
                  <input type="checkbox" name="show_first_name" value="1">
                  <span>Show my first name (leave unchecked to stay anonymous)</span>
                </label>
                <button type="submit" class="btn-gold">Post Thank-You Note</button>
              </form>`,
              async (data) => {
                await c.api(`/api/needs/cards/${needId}/thank-you`, {
                  method: 'POST',
                  body: JSON.stringify({
                    message: data.message,
                    show_first_name: Boolean(data.show_first_name),
                  }),
                });
                c.toast('Thank-you note posted.');
                loadNeeds();
              }
            );
          });
        });

        box.querySelectorAll('[data-decide-need]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const id = btn.dataset.decideNeed;
            const decision = btn.dataset.decision;
            if (decision === 'approve') {
              await c.api(`/api/needs/cards/${id}/decide`, { method: 'POST', body: JSON.stringify({ decision: 'approve' }) });
              c.toast('Need card approved.');
              loadNeeds();
              return;
            }
            c.openModal(
              'Reject Need Card — Reason Required',
              `<form class="stack-sm"><label>Reason<textarea name="reason" rows="3" required minlength="5"></textarea></label><button type="submit" class="btn-gold">Confirm Reject</button></form>`,
              async (data) => {
                await c.api(`/api/needs/cards/${id}/decide`, { method: 'POST', body: JSON.stringify({ decision: 'reject', reason: data.reason }) });
                c.toast('Need card rejected.');
                loadNeeds();
              }
            );
          });
        });
      } catch (err) {
        box.innerHTML = `<p style="color:var(--red);margin:0">${esc(err.message)}</p>`;
      }
    };

    const loadWishlist = async () => {
      const box = container.querySelector('#donor-wishlist-list');
      if (!box) return;
      try {
        const res = await c.api('/api/needs/wishlist');
        const list = res.wishlist || [];
        box.innerHTML = list.length
          ? list.map((w) => `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--border)">
                <span>Category: <strong>${esc(w.category)}</strong> · Area: <strong>${esc(w.area || 'Any')}</strong>${w.keyword ? ` · Keyword: "${esc(w.keyword)}"` : ''}</span>
                <button type="button" class="btn-subtle" data-del-wish="${w.id}">Remove</button>
              </div>
            `).join('')
          : `<p class="meta-line" style="margin:0">No wishlist alerts configured yet.</p>`;
        box.querySelectorAll('[data-del-wish]').forEach((b) => {
          b.addEventListener('click', async () => {
            await c.api(`/api/needs/wishlist/${b.dataset.delWish}`, { method: 'DELETE', body: '{}' });
            loadWishlist();
          });
        });
      } catch {
        box.innerHTML = '';
      }
    };

    const openChatPanel = async (connId) => {
      activeChatConnId = connId;
      const panel = container.querySelector('#connection-chat-panel');
      if (!panel) return;
      panel.hidden = false;
      panel.innerHTML = `<p class="meta-line">Loading monitored chat…</p>`;
      try {
        const res = await c.api(`/api/connections/${connId}/messages`);
        const conn = res.connection;
        const msgs = res.messages || [];
        panel.innerHTML = `
          <div class="card-header">
            <div>
              <h3 class="card-title">Safe Chat — ${esc(conn.reference_number)} (${esc(conn.member_alias)} ↔ ${esc(conn.donor_alias)})</h3>
              <div class="meta-line" style="color:var(--teal-deep)"><strong>Oversight Notice:</strong> ${esc(res.oversight_notice)}</div>
            </div>
            <div class="action-row-inline">
              ${!isAdmin && !(conn.is_my_offer && conn.awaiting_receipt) ? `<button type="button" class="btn-subtle" data-block-conn="${conn.id}" data-other-alias="${esc(conn.is_my_need ? conn.donor_alias : conn.member_alias)}">Block</button>` : ''}
              <button type="button" class="btn-subtle" data-report-conn="${conn.id}" data-reported-uid="${conn.is_my_need ? conn.donor_user_id : conn.member_user_id}" data-reported-alias="${esc(conn.is_my_need ? conn.donor_alias : conn.member_alias)}">Report</button>
              <button type="button" class="btn-subtle" id="close-chat-panel-btn">Close Panel</button>
            </div>
          </div>
          <div style="max-height:260px;overflow-y:auto;display:grid;gap:8px;padding:8px 0">
            ${msgs.length ? msgs.map((m) => `
              <div style="padding:8px 10px;border-radius:10px;border:1px solid ${m.safety_flags?.length ? 'var(--red)' : 'var(--border)'}">
                <div style="display:flex;justify-content:space-between;font-size:0.78rem;color:var(--ink-muted)">
                  <strong>${esc(m.sender_alias)}</strong>
                  <span>${esc(String(m.created_at).slice(0, 16).replace('T', ' '))}</span>
                </div>
                <div style="margin-top:4px;font-size:0.9rem">${esc(m.message)}</div>
                ${m.safety_flags?.length ? `<div style="margin-top:4px;font-size:0.76rem;color:var(--red);font-weight:600">Flagged for Admin Review: ${esc(m.safety_flags.join('; '))}</div>` : ''}
              </div>
            `).join('') : '<p class="meta-line">No messages yet. Coordinate safe handoff details respectfully.</p>'}
          </div>
          ${conn.status === 'connected' && (conn.is_my_offer || conn.is_my_need) ? `
            <form id="conn-chat-form" style="display:flex;gap:8px;margin-top:8px">
              <input name="message" required maxlength="800" placeholder="Type a safe message (never ask for or pay fees)..." style="flex:1">
              <button type="submit" class="btn-gold">Send</button>
            </form>
          ` : `<p class="meta-line" style="margin-top:8px">Chat status: <strong>${esc(conn.status === 'awaiting_confirmation' ? 'Awaiting confirmation' : conn.status)}</strong>${conn.pause_reason ? ` — ${esc(conn.pause_reason)}` : ''}</p>`}
        `;
        panel.querySelector('#close-chat-panel-btn')?.addEventListener('click', () => {
          activeChatConnId = null;
          panel.hidden = true;
        });
        panel.querySelector('[data-block-conn]')?.addEventListener('click', (ev) => {
          const btn = ev.currentTarget;
          openBlockConnectionModal(btn.dataset.blockConn, btn.dataset.otherAlias);
        });
        panel.querySelector('[data-report-conn]')?.addEventListener('click', (ev) => {
          const btn = ev.currentTarget;
          openReportConnectionModal(btn.dataset.reportConn, btn.dataset.reportedUid, btn.dataset.reportedAlias);
        });
        panel.querySelector('#conn-chat-form')?.addEventListener('submit', async (ev) => {
          ev.preventDefault();
          const btn = ev.target.querySelector('button[type="submit"]');
          if (btn) btn.disabled = true;
          try {
            const msgText = ev.target.elements.message.value;
            const out = await c.api(`/api/connections/${connId}/messages`, {
              method: 'POST',
              body: JSON.stringify({ message: msgText }),
            });
            if (out.flagged_for_admin_review) {
              c.toast('Safety notice: message flagged for Administrator safeguarding review.');
            }
            openChatPanel(connId);
          } catch (err) {
            c.toast(err.message);
          } finally {
            if (btn) btn.disabled = false;
          }
        });
      } catch (err) {
        panel.innerHTML = `<p style="color:var(--red)">${esc(err.message)}</p>`;
      }
    };

    const openBlockConnectionModal = (connId, otherAlias) => {
      c.openModal(
        `Block ${otherAlias || 'Person'}?`,
        `<form class="stack-sm">
          <p class="meta-line" style="margin:0">Blocking closes this chat and prevents any new offers between the two of you. The other person will only see that the connection is closed, while Administrators can view the block record. Use <strong>Report</strong> separately if anything needs safeguarding investigation. A delivery awaiting confirmation stays open until the member answers or an Administrator ends it.</p>
          <button type="submit" class="btn-gold">Confirm Block &amp; Close Chat</button>
        </form>`,
        async () => {
          const out = await c.api(`/api/connections/${connId}/block`, {
            method: 'POST',
            body: JSON.stringify({ confirm: true }),
          });
          c.toast(out.connection?.awaiting_receipt
            ? 'Future offers blocked. Please still answer for this delivery.'
            : 'Connection closed and future offers blocked.');
          if (activeChatConnId === Number(connId)) {
            activeChatConnId = null;
            const panel = container.querySelector('#connection-chat-panel');
            if (panel) panel.hidden = true;
          }
          await Promise.all([loadNeeds(), loadConnections()]);
        }
      );
    };

    const openReportConnectionModal = (connId, reportedUid, reportedAlias) => {
      c.openModal(
        `Report Connection / Safety Concern (${reportedAlias || 'Account'})`,
        `<form class="stack-sm">
          <div class="emergency-banner" style="padding:10px;margin-bottom:4px">
            <strong>Emergency Helplines (SA):</strong> Police <strong>10111</strong> · Childline <strong>116</strong> · Trafficking <strong>0800 222 777</strong>
          </div>
          <p class="meta-line" style="margin:0">Reporting alerts Administrators immediately (a delivery awaiting confirmation stays open for the member’s answer) and keeps your identity confidential from the reported party.</p>
          <label>Category
            <select name="category" required>
              <option value="fee_solicitation">Asking for a Fee or Payment</option>
              <option value="harassment_threats">Harassment or Threats</option>
              <option value="child_safety">Child Safety / Exploitation Concern</option>
              <option value="suspicious_individual">Suspicious / Unsafe Behaviour</option>
              <option value="other_safety_concern">Other Safety Concern</option>
            </select>
          </label>
          <label>Describe What Happened (min 15 chars)
            <textarea name="description" rows="3" minlength="15" required placeholder="Share factual details..."></textarea>
          </label>
          <label class="consent-row">
            <input type="checkbox" name="immediate_danger" value="1">
            <span>Someone may be in immediate danger (auto-escalates to Urgent)</span>
          </label>
          <label class="consent-row">
            <input type="checkbox" name="delay_accused_notice" value="1">
            <span>Delay notifying the reported party while Admins investigate safely</span>
          </label>
          <label class="consent-row">
            <input type="checkbox" name="is_anonymous" value="1">
            <span>Submit anonymously</span>
          </label>
          <button type="submit" class="btn-gold">Submit Confidential Report &amp; Pause Connection</button>
        </form>`,
        async (data) => {
          const out = await c.api('/api/safety/reports', {
            method: 'POST',
            body: JSON.stringify({
              ...data,
              general_location: 'In-app Connection',
              connection_id: Number(connId),
              reported_user_id: Number(reportedUid) || null,
              reported_user_alias: reportedAlias || '',
              immediate_danger: Boolean(data.immediate_danger),
              delay_accused_notice: Boolean(data.delay_accused_notice),
              is_anonymous: Boolean(data.is_anonymous),
            }),
          });
          c.toast(`Report ${out.reference_number} logged and Administrators alerted.`);
          loadConnections();
          if (activeChatConnId === Number(connId)) openChatPanel(connId);
        }
      );
    };

    const loadConnections = async () => {
      const box = container.querySelector('#connections-list');
      if (!box) return;
      try {
        const res = await c.api('/api/connections');
        const list = res.connections || [];
        if (!list.length) {
          box.innerHTML = `<p class="meta-line" style="margin:0">No connections yet. Donors can click "Offer Help" on an approved need card above.</p>`;
          return;
        }
        box.innerHTML = list.map((conn) => {
          const otherUid = conn.is_my_need ? conn.donor_user_id : conn.member_user_id;
          const otherAlias = conn.is_my_need ? conn.donor_alias : conn.member_alias;
          const statusLabel =
            conn.status === 'awaiting_confirmation'
              ? 'Awaiting confirmation'
              : conn.status === 'expired'
                ? 'Expired'
                : conn.status.replace(/_/g, ' ');
          const statusCls =
            conn.status === 'connected' || conn.status === 'completed'
              ? 'is-accepted'
              : ['paused', 'closed', 'expired'].includes(conn.status)
                ? 'is-rejected'
                : 'is-pending';
          const deadlineText = conn.status === 'pending_member' && conn.accept_deadline_at
            ? `<div class="meta-line" style="color:var(--amber,#b45309)"><strong>Accept by:</strong> ${esc(String(conn.accept_deadline_at).slice(0, 16).replace('T', ' '))} (3-day limit)</div>`
            : '';
          const confirmDeadlineText = conn.status === 'awaiting_confirmation' && conn.confirmation_due_at
            ? `<div class="meta-line" style="color:var(--amber,#b45309)"><strong>Confirm receipt by:</strong> ${esc(String(conn.confirmation_due_at).slice(0, 16).replace('T', ' '))} (3-day window)</div>`
            : '';
          return `
            <article class="row-card" style="box-shadow:none;border:1px solid var(--border);margin-bottom:10px">
              <div class="row-card-main">
                <div class="meta-line">
                  <strong class="tabular">${esc(conn.reference_number)}</strong>
                  <span>·</span>
                  <span>Need ${esc(conn.need_reference)} (${conn.pledge_quantity} units)</span>
                  <span class="badge-status ${statusCls}">${esc(statusLabel)}</span>
                </div>
                <strong>${esc(conn.member_alias)} ↔ ${esc(conn.donor_alias)}</strong>
                <div class="meta-line">${esc(conn.offer_note)}</div>
                ${deadlineText}
                ${confirmDeadlineText}
                ${['connected', 'awaiting_confirmation'].includes(conn.status) ? `<div class="meta-line" style="color:var(--green)">Contact method: <strong>${esc(String(conn.contact_method).replace(/_/g, ' '))}</strong> · ${esc(conn.contact_details)}</div>` : ''}
                ${conn.pause_reason ? `<div class="meta-line" style="color:var(--red)">Note: ${esc(conn.pause_reason)}</div>` : ''}
              </div>
              <div class="row-card-actions">
                ${isAdmin && conn.status === 'pending_admin' ? `
                  <button type="button" class="btn-gold" data-conn-admin="${conn.id}" data-decision="approve">Approve</button>
                  <button type="button" class="btn-subtle" data-conn-admin="${conn.id}" data-decision="reject">Decline</button>
                ` : ''}
                ${conn.is_my_need && conn.status === 'pending_member' ? `
                  <button type="button" class="btn-gold" data-conn-member="${conn.id}" data-decision="accept">Accept &amp; Choose Contact</button>
                  <button type="button" class="btn-subtle" data-conn-member="${conn.id}" data-decision="decline">Decline</button>
                ` : ''}
                ${(conn.is_my_offer || isAdmin) && conn.status === 'connected' ? `
                  <button type="button" class="btn-gold" data-deliver-conn="${conn.id}" data-max-qty="${conn.pledge_quantity}">Mark Delivered</button>
                ` : ''}
                ${conn.is_my_need && conn.status === 'awaiting_confirmation' ? `
                  <button type="button" class="btn-gold" data-receipt-conn="${conn.id}" data-outcome="all" data-delivered="${conn.delivered_quantity || conn.pledge_quantity}">Received all</button>
                  <button type="button" class="btn-teal" data-receipt-conn="${conn.id}" data-outcome="some" data-delivered="${conn.delivered_quantity || conn.pledge_quantity}">Received some</button>
                  <button type="button" class="btn-subtle" data-receipt-conn="${conn.id}" data-outcome="nothing" data-delivered="${conn.delivered_quantity || conn.pledge_quantity}">Nothing arrived</button>
                ` : ''}
                ${isAdmin && (conn.awaiting_admin_followup || conn.receipt_outcome === 'nothing' || conn.status === 'awaiting_confirmation' || (conn.status === 'paused' && Number(conn.delivered_quantity || 0) > 0)) ? `
                  <button type="button" class="btn-gold" data-admin-resolve-conn="${conn.id}" data-outcome="delivery_confirmed" data-conn-ref="${esc(conn.reference_number)}">Delivery confirmed</button>
                  <button type="button" class="btn-subtle" data-admin-resolve-conn="${conn.id}" data-outcome="not_delivered" data-conn-ref="${esc(conn.reference_number)}">Not delivered</button>
                ` : ''}
                ${(conn.status === 'connected' || (isAdmin && ['pending_member', 'connected', 'awaiting_confirmation', 'paused'].includes(conn.status))) ? `
                  <button type="button" class="btn-teal" data-open-chat="${conn.id}">Open Safe Chat</button>
                ` : ''}
                ${['pending_admin', 'pending_member', 'connected', 'awaiting_confirmation', 'paused'].includes(conn.status) ? `
                  ${(!conn.awaiting_receipt || isAdmin) ? `<button type="button" class="btn-subtle" data-close-conn="${conn.id}">Close</button>` : ''}
                  ${(!isAdmin && !(conn.is_my_offer && conn.awaiting_receipt)) ? `<button type="button" class="btn-subtle" data-block-conn="${conn.id}" data-other-alias="${esc(otherAlias)}">Block</button>` : ''}
                  <button type="button" class="btn-subtle" data-report-conn="${conn.id}" data-reported-uid="${otherUid}" data-reported-alias="${esc(otherAlias)}">Report</button>
                ` : ''}
              </div>
            </article>
          `;
        }).join('');

        box.querySelectorAll('[data-conn-admin]').forEach((b) => {
          b.addEventListener('click', async () => {
            const id = b.dataset.connAdmin;
            const dec = b.dataset.decision;
            await c.api(`/api/connections/${id}/admin-decide`, { method: 'POST', body: JSON.stringify({ decision: dec }) });
            c.toast(`Connection ${dec === 'approve' ? 'approved for member consent (3-day deadline)' : 'declined'}.`);
            loadNeeds();
            loadConnections();
          });
        });

        box.querySelectorAll('[data-conn-member]').forEach((b) => {
          b.addEventListener('click', async () => {
            const id = b.dataset.connMember;
            const dec = b.dataset.decision;
            if (dec === 'decline') {
              await c.api(`/api/connections/${id}/member-decide`, { method: 'POST', body: JSON.stringify({ decision: 'decline' }) });
              c.toast('Connection declined. Need remains open for donors.');
              loadNeeds();
              loadConnections();
              return;
            }
            c.openModal(
              'Choose Safe Contact Method',
              `<form class="stack-sm">
                <p class="meta-line" style="margin:0">Your contact choice is shared only with this approved donor. In-app chat is monitored by Administrators.</p>
                <label>Preferred Safe Contact Method
                  <select name="contact_method">
                    <option value="in_app_chat">Admin-Monitored In-App Chat (Recommended)</option>
                    <option value="community_hub_handoff">Verified Community Hub Drop-Off Only</option>
                    <option value="phone_relay">Hub Phone Relay Coordination</option>
                  </select>
                </label>
                <label>Coordination Note (Optional, avoid street address)
                  <input name="contact_details" placeholder="e.g. Saturday 10:00 at Matsulu Community Hall">
                </label>
                <button type="submit" class="btn-gold">Accept &amp; Connect</button>
              </form>`,
              async (data) => {
                await c.api(`/api/connections/${id}/member-decide`, { method: 'POST', body: JSON.stringify({ decision: 'accept', ...data }) });
                c.toast('Connection active!');
                loadNeeds();
                loadConnections();
              }
            );
          });
        });

        box.querySelectorAll('[data-deliver-conn]').forEach((b) => {
          b.addEventListener('click', () => {
            const id = b.dataset.deliverConn;
            const maxQty = Math.max(1, Number(b.dataset.maxQty || 1));
            c.openModal(
              'Mark Help Delivered',
              `<form class="stack-sm">
                <p class="meta-line" style="margin:0">Enter how many units you delivered (up to <strong>${maxQty}</strong> pledged). Any remaining units will reopen once the member confirms receipt.</p>
                <label>Units Delivered (1 to ${maxQty})
                  <input type="number" name="delivered_quantity" min="1" max="${maxQty}" value="${maxQty}" required>
                </label>
                <button type="submit" class="btn-gold">Confirm Marked Delivered</button>
              </form>`,
              async (data) => {
                await c.api(`/api/connections/${id}/deliver`, {
                  method: 'POST',
                  body: JSON.stringify({ delivered_quantity: Number(data.delivered_quantity || maxQty) }),
                });
                c.toast('Marked delivered — status is now Awaiting confirmation.');
                loadConnections();
              }
            );
          });
        });

        box.querySelectorAll('[data-receipt-conn]').forEach((b) => {
          b.addEventListener('click', async () => {
            const id = b.dataset.receiptConn;
            const outcome = b.dataset.outcome;
            const delivered = Number(b.dataset.delivered || 1);
            if (outcome === 'all') {
              await c.api(`/api/connections/${id}/confirm-receipt`, {
                method: 'POST',
                body: JSON.stringify({ outcome: 'all' }),
              });
              c.toast('Thank you! All items confirmed received.');
              await Promise.all([loadNeeds(), loadConnections()]);
              return;
            }
            if (outcome === 'nothing') {
              c.openModal(
                'Confirm Nothing Arrived',
                `<form class="stack-sm">
                  <p class="meta-line" style="margin:0">This pauses the connection and alerts an Administrator immediately so they can follow up.</p>
                  <button type="submit" class="btn-gold">Send Alert to Admin</button>
                </form>`,
                async () => {
                  await c.api(`/api/connections/${id}/confirm-receipt`, {
                    method: 'POST',
                    body: JSON.stringify({ outcome: 'nothing' }),
                  });
                  c.toast('Admin alerted — connection paused for follow-up.');
                  await Promise.all([loadNeeds(), loadConnections()]);
                }
              );
              return;
            }
            c.openModal(
              'Received Some Items',
              `<form class="stack-sm">
                <p class="meta-line" style="margin:0">Donor marked <strong>${delivered}</strong> units delivered. Enter how many actually arrived — the remaining units will reopen on your need card.</p>
                <label>How Many Arrived? (1 to ${Math.max(1, delivered - 1)})
                  <input type="number" name="quantity_received" min="1" max="${Math.max(1, delivered - 1)}" value="${Math.max(1, Math.floor(delivered / 2))}" required>
                </label>
                <button type="submit" class="btn-gold">Confirm Partial Receipt</button>
              </form>`,
              async (data) => {
                await c.api(`/api/connections/${id}/confirm-receipt`, {
                  method: 'POST',
                  body: JSON.stringify({ outcome: 'some', quantity_received: Number(data.quantity_received) }),
                });
                c.toast('Partial receipt recorded; remaining need reopened.');
                await Promise.all([loadNeeds(), loadConnections()]);
              }
            );
          });
        });

        box.querySelectorAll('[data-open-chat]').forEach((b) => {
          b.addEventListener('click', () => openChatPanel(Number(b.dataset.openChat)));
        });

        box.querySelectorAll('[data-close-conn]').forEach((b) => {
          b.addEventListener('click', async () => {
            await c.api(`/api/connections/${b.dataset.closeConn}/close`, { method: 'POST', body: '{}' });
            c.toast('Connection closed.');
            await Promise.all([loadNeeds(), loadConnections()]);
          });
        });

        box.querySelectorAll('[data-admin-resolve-conn]').forEach((b) => {
          b.addEventListener('click', () => {
            const id = b.dataset.adminResolveConn;
            const outcome = b.dataset.outcome;
            const ref = b.dataset.connRef || `#${id}`;
            const label = outcome === 'delivery_confirmed' ? 'Delivery confirmed' : 'Not delivered';
            c.openModal(
              `${label} — ${ref}`,
              `<form class="stack-sm">
                <p class="meta-line" style="margin:0">${outcome === 'delivery_confirmed'
                  ? 'Completes this delivery based on Admin follow-up. Any undelivered remainder is released to the need card.'
                  : 'Closes this connection as not delivered and reopens the pledged quantity on the need card.'}</p>
                <label>Required Resolution Note (Sent to both donor and member, min 5 chars)
                  <textarea name="note" rows="3" minlength="5" required placeholder="Explain what was verified during follow-up..."></textarea>
                </label>
                <button type="submit" class="btn-gold">Save &amp; Notify Both Sides</button>
              </form>`,
              async (data) => {
                await c.api(`/api/connections/${id}/admin-resolve-receipt`, {
                  method: 'POST',
                  body: JSON.stringify({ outcome, note: data.note }),
                });
                c.toast(`Recorded "${label}" and notified both sides.`);
                await Promise.all([loadNeeds(), loadConnections()]);
              }
            );
          });
        });

        box.querySelectorAll('[data-block-conn]').forEach((b) => {
          b.addEventListener('click', () => openBlockConnectionModal(b.dataset.blockConn, b.dataset.otherAlias));
        });

        box.querySelectorAll('[data-report-conn]').forEach((b) => {
          b.addEventListener('click', () => openReportConnectionModal(b.dataset.reportConn, b.dataset.reportedUid, b.dataset.reportedAlias));
        });
      } catch (err) {
        box.innerHTML = `<p style="color:var(--red)">${esc(err.message)}</p>`;
      }
    };

    container.querySelector('#need-card-create-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = e.target.querySelector('button[type="submit"]');
      if (btn) btn.disabled = true;
      try {
        const fd = new FormData(e.target);
        const payload = Object.fromEntries(fd.entries());
        payload.show_to_donors = Boolean(e.target.querySelector('[name="show_to_donors"]')?.checked);
        const res = await c.api('/api/needs/cards', { method: 'POST', body: JSON.stringify(payload) });
        e.target.reset();
        c.toast(`Need card ${res.need_card.reference_number} submitted for Admin approval.`);
        loadNeeds();
      } catch (err) {
        c.toast(err.message);
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    container.querySelector('#open-wishlist-btn')?.addEventListener('click', () => {
      c.openModal(
        'Add Donor Wishlist Alert',
        `<form class="stack-sm">
          <label>Category
            <select name="category">
              <option value="all">All Categories</option>
              <option value="food">Food &amp; Groceries</option>
              <option value="clothing">Clothing &amp; Blankets</option>
              <option value="school_supplies">School Supplies</option>
              <option value="hygiene">Hygiene</option>
              <option value="household">Household</option>
            </select>
          </label>
          <label>General Area (Optional)<input name="area" placeholder="e.g. Matsulu, Mpumalanga"></label>
          <label>Keyword (Optional)<input name="keyword" placeholder="e.g. blankets, maize"></label>
          <button type="submit" class="btn-gold">Save Wishlist Alert</button>
        </form>`,
        async (data) => {
          await c.api('/api/needs/wishlist', { method: 'POST', body: JSON.stringify(data) });
          c.toast('Wishlist alert saved.');
          loadWishlist();
        }
      );
    });

    container.querySelector('#nf-search-btn')?.addEventListener('click', loadNeeds);
    container.querySelector('#nf-q')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        loadNeeds();
      }
    });
    ['#nf-cat', '#nf-urg', '#nf-unhelped'].forEach((sel) => {
      container.querySelector(sel)?.addEventListener('change', loadNeeds);
    });

    const loadOrgs = async () => {
      const box = container.querySelector('#org-needs-list');
      if (!box) return;
      try {
        const { locations = [] } = await c.api('/api/locations');
        box.innerHTML = locations.map((o, i) => `
          <article style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:8px 0;border-bottom:1px solid var(--border)">
            <div><strong>${esc(o.name)}</strong>
              <div class="meta-line">${esc([o.municipality, o.province].filter(Boolean).join(', '))} · Needs: ${esc((o.needs_categories || []).join(', '))}</div></div>
            <button type="button" class="btn-gold" data-org="${i}">Provide Resources</button>
          </article>`).join('') || '<p class="meta-line">No organisations listed yet.</p>';
        box.querySelectorAll('[data-org]').forEach((btn) => btn.addEventListener('click', () => {
          const org = locations[Number(btn.dataset.org)];
          c.openModal(`Provide Resources — ${esc(org.name)}`, `<form class="stack-sm">
              <label>Category<select name="category">${(org.needs_categories || ['food']).map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join('')}</select></label>
              <label>What can you give?<input name="item_name" required maxlength="160"></label>
              <label>Quantity<input name="quantity" type="number" min="1" value="1" required></label>
              <button type="submit" class="btn-gold">Send for Admin Approval</button>
            </form>`, async (data) => {
            await c.api('/api/donations', { method: 'POST', body: JSON.stringify({ ...data, notes: `For organisation: ${org.name}` }) });
            c.toast('Offer sent. An Administrator will review it.');
          });
        }));
      } catch (err) {
        box.innerHTML = `<p class="meta-line">${esc(err.message)}</p>`;
      }
    };

    await Promise.all([loadOrgs(), loadNeeds(), loadConnections(), isDonor ? loadWishlist() : Promise.resolve()]);
  }

  window.SisonkeConnectionsHub = {
    renderNeedsSearchView,
  };
})();
