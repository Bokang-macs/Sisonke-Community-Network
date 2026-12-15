/**
 * Sisonke Community Network
 * Opportunity Preferences, Approved Opportunity Feed & Donor/Volunteer Hub,
 * Cached Post Translation, Real-Time Notification Centre & Admin Management.
 */
(function () {
  function core() {
    return window.SisonkeCore || {};
  }

  // Posts the signed-in person has applied to during this session (the server also reports `applied`).
  const appliedLocal = new Set();
  let repaintFeed = null;

  function hasApplied(p) {
    return Boolean(p && (p.applied || appliedLocal.has(Number(p.id))));
  }

  function appliedStatusLabel(status) {
    const s = String(status || 'open');
    if (s === 'accepted') return 'Accepted';
    if (s === 'declined') return 'Not selected';
    return 'Awaiting review';
  }

  function esc(v) {
    return String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  const CATEGORY_LIST = [
    ['permanent_jobs', 'Employment & Permanent Jobs'],
    ['part_time_jobs', 'Part-Time Jobs'],
    ['internships', 'Internships'],
    ['learnerships', 'Learnerships'],
    ['bursaries_scholarships', 'Bursaries & Scholarships'],
    ['educational_assistance', 'Educational Assistance'],
    ['food_assistance', 'Food Assistance'],
    ['clothing_shoes', 'Clothing & Shoes'],
    ['school_uniforms', 'School Uniforms'],
    ['books_learning_materials', 'Books & Learning Materials'],
    ['volunteer_opportunities', 'Volunteer Opportunities'],
    ['skills_development_training', 'Skills Development & Training'],
    ['household_assistance', 'Household Assistance'],
    ['community_events', 'Community Events & Drives'],
    ['other_community_support', 'Other Community Support'],
  ];

  const EDU_LEVELS = [
    ['none', 'No Formal Minimum / Any'],
    ['primary', 'Primary School'],
    ['secondary', 'Secondary / High School'],
    ['matric_grade12', 'Grade 12 / Matric'],
    ['tvet_certificate', 'TVET / Technical Certificate'],
    ['diploma', 'Diploma / Higher Certificate'],
    ['bachelors_degree', "Bachelor's Degree"],
    ['postgraduate', 'Postgraduate / Honours / Masters'],
  ];

  let activeOppTab = 'feed';
  let activeNotifFilter = 'all';
  let activeNotifCategory = 'all';
  let activeAdminTab = 'moderation';

  // -------------------------------------------------------------------------
  // 1. OPPORTUNITY PREFERENCES EDITOR (Embedded in Profile & Settings)
  // -------------------------------------------------------------------------
  async function renderOpportunityPreferencesSection(mountEl) {
    if (!mountEl) return;
    mountEl.innerHTML = `<div class="card"><p class="meta-line" style="margin:0">Loading Opportunity Preferences…</p></div>`;
    try {
      const res = await core().api('/api/opportunity-preferences');
      const pref = res.preferences || {};
      const ch = res.notification_channels || {};
      const selectedCats = new Set(pref.preferred_categories || []);
      const jobTypes = new Set(pref.preferred_job_types || []);

      mountEl.innerHTML = `
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Smart Opportunity Preferences &amp; Matching Profile</h2>
              <div class="meta-line">
                Select what opportunities and support you are looking for. When administrators approve matching posts, you receive real-time alerts automatically.
              </div>
            </div>
            <span class="status-badge-pill ${pref.matching_enabled !== false ? 'verified' : 'pending_verification'}">
              ${pref.computed_age != null ? `Age ${pref.computed_age} (from DOB)` : 'Set DOB for age eligibility'}
            </span>
          </div>

          <form id="opp-preferences-form" class="stack-sm">
            <label class="toggle-switch-row">
              <span><strong>Enable Automatic Smart Opportunity Matching</strong> (Receive alerts when approved posts fit my profile)</span>
              <input type="checkbox" name="matching_enabled" ${pref.matching_enabled !== false ? 'checked' : ''}>
            </label>

            <div>
              <strong style="font-size:0.88rem">1. What opportunities or community support are you looking for? (Select all that apply)</strong>
              <div class="opp-pref-grid">
                ${CATEGORY_LIST.map(([slug, label]) => `
                  <label class="opp-pref-check ${selectedCats.has(slug) ? 'is-checked' : ''}">
                    <input type="checkbox" name="pref_category" value="${slug}" ${selectedCats.has(slug) ? 'checked' : ''}>
                    <span>${esc(label)}</span>
                  </label>
                `).join('')}
              </div>
            </div>

            <div class="form-grid">
              <label>Highest Education Level
                <select name="education_level">
                  ${EDU_LEVELS.map(([val, lbl]) => `<option value="${val}" ${pref.education_level === val ? 'selected' : ''}>${esc(lbl)}</option>`).join('')}
                </select>
              </label>
              <label>Grade / Year of Study
                <input name="grade_or_year" value="${esc(pref.grade_or_year || '')}" placeholder="e.g. Grade 12 or Year 2">
              </label>
            </div>

            <div class="form-grid">
              <label>Qualification / Certificate
                <input name="qualification" value="${esc(pref.qualification || '')}" placeholder="e.g. National Senior Certificate, Diploma in IT">
              </label>
              <label>Field of Study / Interest
                <input name="field_of_study" value="${esc(pref.field_of_study || '')}" placeholder="e.g. Information Technology, Nursing, Civil Engineering">
              </label>
            </div>

            <div class="form-grid">
              <label>Skills (comma-separated)
                <input name="skills" value="${esc((pref.skills || []).join(', '))}" placeholder="e.g. IT, Customer Service, Code 10 Driver, Excel">
              </label>
              <label>Work Experience (Years)
                <input type="number" name="work_experience_years" min="0" max="60" value="${Number(pref.work_experience_years || 0)}">
              </label>
            </div>

            <div class="form-grid">
              <label>Employment Status
                <select name="employment_status">
                  ${[
                    ['looking_for_employment', 'Unemployed & Looking for Work'],
                    ['unemployed', 'Unemployed'],
                    ['student', 'Student / Learner'],
                    ['part_time', 'Part-Time / Casual'],
                    ['employed', 'Employed'],
                    ['self_employed', 'Self-Employed'],
                  ].map(([v, l]) => `<option value="${v}" ${pref.employment_status === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}
                </select>
              </label>
              <label>Work Experience Summary
                <input name="work_experience_summary" value="${esc(pref.work_experience_summary || '')}" placeholder="Brief summary of past work or volunteering">
              </label>
            </div>

            <div>
              <span style="font-size:0.84rem;font-weight:600">Preferred Job / Opportunity Modes</span>
              <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:6px">
                ${[
                  ['permanent', 'Permanent'],
                  ['part_time', 'Part-Time'],
                  ['internship', 'Internship'],
                  ['learnership', 'Learnership'],
                  ['on_site', 'On-Site'],
                  ['remote', 'Remote'],
                ].map(([jt, lbl]) => `
                  <label class="consent-row" style="font-size:0.82rem">
                    <input type="checkbox" name="pref_job_type" value="${jt}" ${jobTypes.has(jt) ? 'checked' : ''}>
                    <span>${esc(lbl)}</span>
                  </label>
                `).join('')}
              </div>
            </div>

            <div class="form-grid">
              <label>Preferred Country
                <input name="preferred_country" value="${esc(pref.preferred_country || 'South Africa')}">
              </label>
              <label>Preferred Province / Region
                <input name="preferred_province" value="${esc(pref.preferred_province || '')}" placeholder="e.g. Mpumalanga">
              </label>
            </div>
            <div class="form-grid">
              <label>Preferred District / Municipality
                <input name="preferred_district" value="${esc(pref.preferred_district || '')}" placeholder="e.g. Ehlanzeni District">
              </label>
              <label>Preferred Community / Ward
                <input name="preferred_community" value="${esc(pref.preferred_community || '')}" placeholder="e.g. Matsulu Ward 4">
              </label>
            </div>

            <div class="form-grid">
              <label>Clothing Size (for Clothing Drives)
                <input name="clothing_size" value="${esc(pref.clothing_size || '')}" placeholder="e.g. M, L, 34, Age 12-13">
              </label>
              <label>Shoe Size (e.g. School Shoes Size 5)
                <input name="shoe_size" value="${esc(pref.shoe_size || '')}" placeholder="e.g. 5, 7, UK 6">
              </label>
            </div>

            <div class="form-grid">
              <label>School Uniform Size (Optional)
                <input name="uniform_size" value="${esc(pref.uniform_size || '')}" placeholder="e.g. 30, M, Age 14">
              </label>
              <label>Other Assistance Requirements
                <input name="other_assistance_notes" value="${esc(pref.other_assistance_notes || '')}" placeholder="e.g. Matric textbooks, wheelchair access, family food support">
              </label>
            </div>

            <div style="padding:10px;border-radius:10px;background:rgba(43,71,67,0.04);border:1px solid var(--border)">
              <strong style="font-size:0.84rem">Notification Channels &amp; Category Alerts</strong>
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:6px;margin-top:6px">
                <label class="consent-row"><input type="checkbox" name="ch_in_app" ${ch.in_app_notifications !== false ? 'checked' : ''}><span>In-App Alerts</span></label>
                <label class="consent-row"><input type="checkbox" name="ch_email" ${ch.email_notifications !== false ? 'checked' : ''}><span>Email Alerts (Verified)</span></label>
                <label class="consent-row"><input type="checkbox" name="ch_push" ${ch.push_notifications ? 'checked' : ''}><span>Browser Push Alerts</span></label>
                <label class="consent-row"><input type="checkbox" name="cat_jobs" ${ch.notify_jobs !== false ? 'checked' : ''}><span>Job Alerts</span></label>
                <label class="consent-row"><input type="checkbox" name="cat_education" ${ch.notify_education !== false ? 'checked' : ''}><span>Education &amp; Learnerships</span></label>
                <label class="consent-row"><input type="checkbox" name="cat_clothing" ${ch.notify_clothing !== false ? 'checked' : ''}><span>Clothing &amp; Uniforms</span></label>
                <label class="consent-row"><input type="checkbox" name="cat_food" ${ch.notify_food !== false ? 'checked' : ''}><span>Food Assistance</span></label>
              </div>
            </div>

            <div class="action-row-inline">
              <button type="submit" class="btn-gold">Save Opportunity Preferences</button>
              <span class="meta-line">Matching scores are relevance indicators only, never guarantees of eligibility.</span>
            </div>
          </form>
        </div>
      `;

      const form = mountEl.querySelector('#opp-preferences-form');
      form?.querySelectorAll('input[name="pref_category"]').forEach((cb) => {
        cb.addEventListener('change', () => {
          cb.closest('.opp-pref-check')?.classList.toggle('is-checked', cb.checked);
        });
      });

      form?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const payload = {
          matching_enabled: Boolean(form.querySelector('[name="matching_enabled"]')?.checked),
          preferred_categories: Array.from(form.querySelectorAll('input[name="pref_category"]:checked')).map((el) => el.value),
          education_level: fd.get('education_level'),
          grade_or_year: fd.get('grade_or_year'),
          qualification: fd.get('qualification'),
          field_of_study: fd.get('field_of_study'),
          skills: fd.get('skills'),
          work_experience_years: Number(fd.get('work_experience_years') || 0),
          work_experience_summary: fd.get('work_experience_summary'),
          employment_status: fd.get('employment_status'),
          preferred_job_types: Array.from(form.querySelectorAll('input[name="pref_job_type"]:checked')).map((el) => el.value),
          preferred_country: fd.get('preferred_country'),
          preferred_province: fd.get('preferred_province'),
          preferred_district: fd.get('preferred_district'),
          preferred_community: fd.get('preferred_community'),
          clothing_size: fd.get('clothing_size'),
          shoe_size: fd.get('shoe_size'),
          uniform_size: fd.get('uniform_size'),
          other_assistance_notes: fd.get('other_assistance_notes'),
          notification_channels: {
            in_app_notifications: Boolean(form.querySelector('[name="ch_in_app"]')?.checked),
            email_notifications: Boolean(form.querySelector('[name="ch_email"]')?.checked),
            push_notifications: Boolean(form.querySelector('[name="ch_push"]')?.checked),
            notify_jobs: Boolean(form.querySelector('[name="cat_jobs"]')?.checked),
            notify_education: Boolean(form.querySelector('[name="cat_education"]')?.checked),
            notify_clothing: Boolean(form.querySelector('[name="cat_clothing"]')?.checked),
            notify_food: Boolean(form.querySelector('[name="cat_food"]')?.checked),
          },
        };
        try {
          await core().api('/api/opportunity-preferences', {
            method: 'PUT',
            body: JSON.stringify(payload),
          });
          core().toast('Opportunity preferences saved! Smart matching updated.');
        } catch (err) {
          core().toast(err.message);
        }
      });
    } catch (err) {
      mountEl.innerHTML = `<div class="card"><p class="meta-line" style="color:var(--red);margin:0">${esc(err.message)}</p></div>`;
    }
  }

  // -------------------------------------------------------------------------
  // 2. NOTIFICATION CENTRE VIEW + CHANNEL PREFS + BROWSER PUSH
  // -------------------------------------------------------------------------
  async function syncBellBadge() {
    try {
      const data = await core().api('/api/notifications');
      const badge = document.getElementById('notif-badge');
      if (badge) {
        badge.textContent = String(data.unread || 0);
        badge.hidden = !(data.unread > 0);
      }
      window.SisonkeEnhancements?.refreshNotifications?.();
    } catch { /* ignore */ }
  }

  async function renderNotificationCentreView(container) {
    container.innerHTML = `<div class="card"><p style="margin:0">Loading Notification Centre…</p></div>`;
    try {
      const data = await core().api(
        `/api/notifications/centre?filter=${encodeURIComponent(activeNotifFilter)}&category=${encodeURIComponent(activeNotifCategory)}`
      );
      const list = data.notifications || [];
      const ch = data.channel_preferences || {};
      const pushPerm = typeof window.Notification !== 'undefined' ? window.Notification.permission : 'unsupported';

      container.innerHTML = `
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Notification Centre (${data.unread || 0} Unread)</h2>
              <div class="meta-line">Real-time opportunity match alerts, verification updates, and channel preferences</div>
            </div>
            <div class="action-row-inline">
              <button type="button" id="nc-mark-all-btn" class="btn-gold">Mark All Read</button>
              <button type="button" id="nc-jump-prefs-btn" class="btn-subtle" data-jump-view="profile">Edit Opportunity Preferences</button>
            </div>
          </div>

          <div class="opp-subtabs">
            <button type="button" class="opp-subtab-btn ${activeNotifFilter === 'all' ? 'is-active' : ''}" data-nf-filter="all">All Notifications</button>
            <button type="button" class="opp-subtab-btn ${activeNotifFilter === 'unread' ? 'is-active' : ''}" data-nf-filter="unread">Unread Only (${data.unread || 0})</button>
          </div>
          <div class="opp-subtabs">
            ${[
              ['all', 'All Categories'],
              ['jobs', 'Jobs'],
              ['education', 'Education & Learnerships'],
              ['clothing', 'Clothing & Shoes'],
              ['food', 'Food Assistance'],
              ['volunteer', 'Volunteer'],
              ['other', 'Other'],
            ].map(([cat, lbl]) => `
              <button type="button" class="opp-subtab-btn ${activeNotifCategory === cat ? 'is-active' : ''}" data-nf-cat="${cat}">${esc(lbl)}</button>
            `).join('')}
          </div>
        </div>

        <div class="card" id="nc-list-card"></div>

        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Manage Notification Channels &amp; Category Alerts</h3>
              <div class="meta-line">Disable specific channels or categories anytime. Changes take effect immediately.</div>
            </div>
            <button type="button" id="nc-enable-push-btn" class="btn-subtle">
              ${pushPerm === 'granted' ? 'Browser Push Permitted ✓' : pushPerm === 'denied' ? 'Browser Push Blocked in Browser' : 'Enable Browser Push Permission'}
            </button>
          </div>
          <form id="nc-prefs-form" class="stack-sm">
            <div class="form-grid">
              <label class="toggle-switch-row"><span>In-App Real-Time Notifications</span><input type="checkbox" name="in_app_notifications" ${ch.in_app_notifications !== false ? 'checked' : ''}></label>
              <label class="toggle-switch-row"><span>Email Notifications (Verified Email)</span><input type="checkbox" name="email_notifications" ${ch.email_notifications !== false ? 'checked' : ''}></label>
              <label class="toggle-switch-row"><span>Browser Push Notifications</span><input type="checkbox" name="push_notifications" ${ch.push_notifications ? 'checked' : ''}></label>
              <label class="toggle-switch-row"><span>Future SMS / WhatsApp Opt-In Consent</span><input type="checkbox" name="sms_notifications" ${ch.sms_notifications ? 'checked' : ''}></label>
              <label class="toggle-switch-row"><span>Jobs &amp; Internships Alerts</span><input type="checkbox" name="notify_jobs" ${ch.notify_jobs !== false ? 'checked' : ''}></label>
              <label class="toggle-switch-row"><span>Education, Bursaries &amp; Learnerships</span><input type="checkbox" name="notify_education" ${ch.notify_education !== false ? 'checked' : ''}></label>
              <label class="toggle-switch-row"><span>Clothing, Shoes &amp; Uniforms</span><input type="checkbox" name="notify_clothing" ${ch.notify_clothing !== false ? 'checked' : ''}></label>
              <label class="toggle-switch-row"><span>Food Assistance Alerts</span><input type="checkbox" name="notify_food" ${ch.notify_food !== false ? 'checked' : ''}></label>
              <label class="toggle-switch-row"><span>Volunteer Opportunities Alerts</span><input type="checkbox" name="notify_volunteer" ${ch.notify_volunteer !== false ? 'checked' : ''}></label>
              <label class="toggle-switch-row"><span>Other Community Support Alerts</span><input type="checkbox" name="notify_other" ${ch.notify_other !== false ? 'checked' : ''}></label>
            </div>
            <button type="submit" class="btn-teal">Save Notification Preferences</button>
          </form>
        </div>
      `;

      const paintNotifList = () => {
        const listCard = container.querySelector('#nc-list-card');
        if (!listCard) return;
        const pg = core().paginateList(list, 'notif_centre', 15);
        listCard.innerHTML = pg.total === 0
          ? `<p class="meta-line" style="margin:0">No notifications in this filter. Update your Opportunity Preferences to receive tailored alerts when new opportunities are approved.</p>`
          : pg.slice.map((n) => `
              <article class="notif-centre-item ${n.is_read ? '' : 'is-unread'}">
                <div style="flex:1;min-width:220px">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px">
                    <strong>${esc(n.title || 'Notification')}</strong>
                    <span class="opp-meta-tag">${esc((n.category_group || 'other').toUpperCase())}</span>
                    ${n.match_score ? `<span class="match-pill ${esc(n.match_tier || 'good')}">${esc(n.match_tier === 'strong' ? 'Strong match' : n.match_tier === 'good' ? 'Good match' : 'Possible match')} · ${n.match_score}%</span>` : ''}
                    ${!n.is_read ? `<span class="badge-mine">Unread</span>` : ''}
                  </div>
                  <div style="font-size:0.86rem;margin-bottom:4px">${esc(n.message || '')}</div>
                  <small class="meta-line tabular">${esc(n.created_at || '')}</small>
                </div>
                <div class="notif-centre-actions">
                  ${n.related_post_id ? `<button type="button" class="btn-teal" data-open-post="${n.related_post_id}" data-mark-read-id="${n.id}">Open Opportunity</button>` : n.link_view ? `<button type="button" class="btn-subtle" data-jump-view="${esc(n.link_view)}" data-mark-read-id="${n.id}">Open</button>` : ''}
                  ${!n.is_read ? `<button type="button" class="btn-subtle" data-nc-read="${n.id}">Mark Read</button>` : ''}
                  <button type="button" class="btn-subtle" data-nc-archive="${n.id}" title="Archive">Archive</button>
                  <button type="button" class="btn-subtle" data-nc-delete="${n.id}" style="color:var(--red)" title="Delete">Delete</button>
                </div>
              </article>
            `).join('') + core().renderPaginationBar(pg, 'notif_centre');

        core().bindPagination(listCard, paintNotifList);
        listCard.querySelectorAll('[data-nc-read]').forEach((b) => {
          b.addEventListener('click', async () => {
            await core().api(`/api/notifications/${b.dataset.ncRead}/read`, { method: 'POST', body: '{}' });
            await syncBellBadge();
            renderNotificationCentreView(container);
          });
        });
        listCard.querySelectorAll('[data-nc-archive]').forEach((b) => {
          b.addEventListener('click', async () => {
            await core().api(`/api/notifications/${b.dataset.ncArchive}/archive`, { method: 'POST', body: '{}' });
            await syncBellBadge();
            core().toast('Notification archived.');
            renderNotificationCentreView(container);
          });
        });
        listCard.querySelectorAll('[data-nc-delete]').forEach((b) => {
          b.addEventListener('click', async () => {
            await core().api(`/api/notifications/${b.dataset.ncDelete}`, { method: 'DELETE', body: '{}' });
            await syncBellBadge();
            core().toast('Notification deleted.');
            renderNotificationCentreView(container);
          });
        });
        listCard.querySelectorAll('[data-open-post]').forEach((b) => {
          b.addEventListener('click', async () => {
            const nid = b.dataset.markReadId;
            if (nid) {
              await core().api(`/api/notifications/${nid}/read`, { method: 'POST', body: '{}' }).catch(() => {});
              await syncBellBadge();
            }
            openOpportunityPostModal(Number(b.dataset.openPost));
          });
        });
        listCard.querySelectorAll('[data-jump-view]').forEach((b) => {
          b.addEventListener('click', async () => {
            const nid = b.dataset.markReadId;
            if (nid) {
              await core().api(`/api/notifications/${nid}/read`, { method: 'POST', body: '{}' }).catch(() => {});
              await syncBellBadge();
            }
            core().switchView(b.dataset.jumpView);
          });
        });
      };
      paintNotifList();

      container.querySelectorAll('[data-nf-filter]').forEach((b) => {
        b.addEventListener('click', () => {
          activeNotifFilter = b.dataset.nfFilter;
          if (core().state?.pages) core().state.pages.notif_centre = 1;
          renderNotificationCentreView(container);
        });
      });
      container.querySelectorAll('[data-nf-cat]').forEach((b) => {
        b.addEventListener('click', () => {
          activeNotifCategory = b.dataset.nfCat;
          if (core().state?.pages) core().state.pages.notif_centre = 1;
          renderNotificationCentreView(container);
        });
      });
      container.querySelector('#nc-mark-all-btn')?.addEventListener('click', async () => {
        await core().api('/api/notifications/read-all', { method: 'POST', body: '{}' });
        await syncBellBadge();
        core().toast('All notifications marked as read.');
        renderNotificationCentreView(container);
      });
      container.querySelector('#nc-jump-prefs-btn')?.addEventListener('click', () => {
        core().switchView('profile');
      });
      container.querySelector('#nc-enable-push-btn')?.addEventListener('click', async () => {
        if (typeof window.Notification === 'undefined') {
          core().toast('Browser push notifications are not supported in this browser.');
          return;
        }
        const perm = await window.Notification.requestPermission();
        if (perm === 'granted') {
          await core().api('/api/notifications/preferences', {
            method: 'PATCH',
            body: JSON.stringify({ push_notifications: true }),
          });
          core().toast('Browser push notifications enabled.');
        } else {
          core().toast(`Browser notification permission: ${perm}`);
        }
        renderNotificationCentreView(container);
      });
      container.querySelector('#nc-prefs-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.target;
        const payload = {};
        form.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
          payload[cb.name] = cb.checked;
        });
        await core().api('/api/notifications/preferences', {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        core().toast('Notification channel & category preferences saved.');
      });
    } catch (err) {
      container.innerHTML = `<div class="card"><p style="color:var(--red);margin:0">${esc(err.message)}</p></div>`;
    }
  }

  // -------------------------------------------------------------------------
  // 3. OPPORTUNITY POST DETAIL MODAL (WITH TRANSLATION, APPLY, SAVE, REPORT)
  // -------------------------------------------------------------------------
  async function openOpportunityPostModal(postId) {
    try {
      const res = await core().api(`/api/opportunity-posts/${postId}`);
      const p = res.post;
      if (!p) return;
      const myLang = core().state?.user?.preferred_language || 'en';
      const sizes = [...(p.shoe_sizes || []).map((s) => `Shoe ${s}`), ...(p.clothing_sizes || []).map((s) => `Clothing ${s}`)];

      core().openModal(
        `${p.reference_code} · ${p.title}`,
        `<div class="stack-sm">
          <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">
            <span class="opp-meta-tag">${esc(p.category_label)}</span>
            <span class="opp-meta-tag">${esc(p.organisation_name)}</span>
            ${p.my_match ? `<span class="match-pill ${esc(p.my_match.tier)}">${esc(p.my_match.tier.toUpperCase())} MATCH · ${p.my_match.score}%</span>` : ''}
            <span class="opp-meta-tag">Slots: ${p.filled_slots}/${p.quantity_slots}</span>
            ${p.closing_date ? `<span class="opp-meta-tag">Closes ${esc(p.closing_date)}</span>` : ''}
          </div>
          <p id="post-modal-summary" style="margin:0;font-weight:600">${esc(p.summary)}</p>
          <p id="post-modal-desc" style="margin:0;font-size:0.88rem;line-height:1.55">${esc(p.description)}</p>
          ${p.mandatory_requirements ? `<div style="font-size:0.84rem"><strong>Requirements:</strong> <span id="post-modal-reqs">${esc(p.mandatory_requirements)}</span></div>` : ''}
          <div class="meta-line">
            Location: <strong>${esc([p.community_name, p.district_name, p.province_name, p.country_name].filter(Boolean).join(', '))}</strong>
            ${sizes.length ? ` · Sizes: <strong>${esc(sizes.join(', '))}</strong>` : ''}
            ${p.published_contact_info ? ` · Contact: <strong>${esc(p.published_contact_info)}</strong>` : ''}
          </div>
          ${p.my_match?.reasons?.length ? `
            <div style="font-size:0.8rem;padding:8px;border-radius:8px;background:rgba(43,71,67,0.06)">
              <strong>Why this matched your profile:</strong> ${esc(p.my_match.reasons.join(' · '))}
              <div class="opp-disclaimer">${esc(p.my_match.disclaimer)}</div>
            </div>
          ` : ''}

          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding-top:4px">
            <button type="button" id="post-ai-match-btn" class="btn-teal">Run Two-Layer AI Match Breakdown</button>
            <select id="post-translate-lang" style="width:auto">
              <option value="zu" ${myLang === 'zu' ? 'selected' : ''}>isiZulu</option>
              <option value="xh" ${myLang === 'xh' ? 'selected' : ''}>isiXhosa</option>
              <option value="st" ${myLang === 'st' ? 'selected' : ''}>Sesotho</option>
              <option value="tn" ${myLang === 'tn' ? 'selected' : ''}>Setswana</option>
              <option value="nso" ${myLang === 'nso' ? 'selected' : ''}>Sepedi</option>
              <option value="ts" ${myLang === 'ts' ? 'selected' : ''}>Xitsonga</option>
              <option value="ve" ${myLang === 've' ? 'selected' : ''}>Tshivenda</option>
              <option value="ss" ${myLang === 'ss' ? 'selected' : ''}>siSwati</option>
              <option value="af" ${myLang === 'af' ? 'selected' : ''}>Afrikaans</option>
              <option value="sw" ${myLang === 'sw' ? 'selected' : ''}>Kiswahili</option>
              <option value="fr" ${myLang === 'fr' ? 'selected' : ''}>Français</option>
              <option value="pt" ${myLang === 'pt' ? 'selected' : ''}>Português</option>
              <option value="ar" ${myLang === 'ar' ? 'selected' : ''}>العربية</option>
              <option value="en" ${myLang === 'en' ? 'selected' : ''}>English</option>
            </select>
            <button type="button" id="post-translate-btn" class="btn-subtle">Translate Post</button>
            <button type="button" id="post-orig-btn" class="btn-subtle" hidden>View Original</button>
            <button type="button" id="post-save-btn" class="btn-subtle">${p.is_saved ? 'Saved ★' : 'Save Post ☆'}</button>
            <button type="button" id="post-report-toggle-btn" class="btn-subtle" style="color:var(--red)">Report Post</button>
          </div>
          <div id="post-ai-match-box" class="opp-translate-box" hidden></div>
          <div id="post-translation-box" class="opp-translate-box" hidden></div>

          <div id="post-applications-box" class="stack-sm"></div>
          ${['community_member', 'volunteer'].includes(core().state.user?.role) ? `
          <form id="post-enquiry-form" class="stack-sm" style="margin-top:6px;padding-top:8px;border-top:1px solid var(--border)">
            ${hasApplied(p) ? `
              <div class="applied-banner" id="post-applied-banner" role="status">
                <strong>✓ Applied</strong>
                <span>${p.my_enquiry?.created_at ? `You applied on ${esc(String(p.my_enquiry.created_at).slice(0, 10))}. ` : 'Your application was sent. '}Status: <b>${esc(appliedStatusLabel(p.my_enquiry?.status))}</b>. Applying is always free.</span>
              </div>` : `
              <div class="form-grid">
                <label>Response Type
                  <select name="enquiry_type">
                    <option value="application">Apply / Express Interest</option>
                    <option value="enquiry">Ask Question / Enquire</option>
                  </select>
                </label>
                <label>Message to Provider *<input name="message" required minlength="5" placeholder="Introduce your suitability or enquiry (no ID numbers)"></label>
              </div>
              <button type="submit" class="btn-gold">Submit Application / Enquiry</button>
            `}
          </form>

          ` : ''}

          <form id="post-report-form" class="stack-sm" hidden style="padding-top:8px;border-top:1px solid var(--border)">
            <label>Report Reason
              <select name="reason">
                <option value="asked_for_fee">Asked for Application Fee (Zero-Fee Violation)</option>
                <option value="scam_suspicious">Suspicious / Potential Scam</option>
                <option value="irrelevant_spam">Irrelevant / Misleading Content</option>
                <option value="expired_closed">Already Expired / Closed</option>
                <option value="inappropriate_minor_risk">Safety / Minor Safeguarding Risk</option>
              </select>
            </label>
            <label>Details *<input name="details" required minlength="5" placeholder="Explain what is wrong with this listing..."></label>
            <button type="submit" class="btn-subtle" style="color:var(--red)">Submit Report to Admin</button>
          </form>
        </div>`
      );

      const modalBody = document.getElementById('modal-body');
      modalBody?.querySelector('#post-ai-match-btn')?.addEventListener('click', async () => {
        const box = modalBody.querySelector('#post-ai-match-box');
        if (!box) return;
        box.hidden = false;
        box.innerHTML = `<div class="meta-line">Running Layer 1 eligibility check + Layer 2 Gemini semantic evaluation…</div>`;
        try {
          const m = await core().api(`/api/ai/opportunities/${p.id}/semantic-match`, {
            method: 'POST',
            body: JSON.stringify({}),
          });
          const ma = m.match_analysis || {};
          box.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
              <strong>Two-Layer Match Score: ${ma.combined_score || 0}% (${esc((ma.tier || 'possible').replace(/_/g, ' '))})</strong>
              <span class="opp-meta-tag">Layer 1 Mandatory Rules: ${ma.mandatory_eligibility_passed ? 'Passed' : 'Failed / Unmet'}</span>
            </div>
            ${(ma.reasons || []).length ? `<div style="margin-top:6px;font-size:0.84rem"><strong>Reasons:</strong> ${esc(ma.reasons.join(' · '))}</div>` : ''}
            ${(ma.conditions_satisfied || []).length ? `<div style="margin-top:4px;font-size:0.82rem;color:var(--green)"><strong>Satisfied:</strong> ${esc(ma.conditions_satisfied.join(', '))}</div>` : ''}
            ${(ma.missing_requirements || []).length ? `<div style="margin-top:4px;font-size:0.82rem;color:var(--red)"><strong>Missing:</strong> ${esc(ma.missing_requirements.join(', '))}</div>` : ''}
            ${(ma.potential_concerns || []).length ? `<div style="margin-top:4px;font-size:0.82rem"><strong>Concerns:</strong> ${esc(ma.potential_concerns.join(' · '))}</div>` : ''}
            ${ma.recommended_next_action ? `<div style="margin-top:4px;font-size:0.84rem"><strong>Next Step:</strong> ${esc(ma.recommended_next_action)}</div>` : ''}
            <div class="opp-disclaimer" style="margin-top:4px">${esc(ma.disclaimer || '')}</div>
          `;
        } catch (err) {
          box.innerHTML = `<div style="color:var(--red);font-size:0.84rem">${esc(err.message)}</div>`;
        }
      });
      modalBody?.querySelector('#post-translate-btn')?.addEventListener('click', async () => {
        const lang = modalBody.querySelector('#post-translate-lang')?.value || 'zu';
        const box = modalBody.querySelector('#post-translation-box');
        const origBtn = modalBody.querySelector('#post-orig-btn');
        try {
          const tr = await core().api(`/api/opportunity-posts/${p.id}/translate`, {
            method: 'POST',
            body: JSON.stringify({ target_language: lang }),
          });
          const t = tr.translation;
          if (box) {
            box.hidden = false;
            box.innerHTML = `
              <div class="meta-line">Translated to ${esc(t.language_label || lang)} (${esc(tr.provider)}${tr.cached ? ' · cached' : ''}) — deadlines, sizes &amp; contacts preserved:</div>
              <strong>${esc(t.translated_title)}</strong>
              <p style="margin:4px 0;font-size:0.86rem">${esc(t.translated_description)}</p>
              ${t.translated_requirements ? `<div class="meta-line">Requirements: ${esc(t.translated_requirements)}</div>` : ''}
              ${tr.verification_notice ? `<div class="opp-disclaimer" style="margin-top:4px">${esc(tr.verification_notice)}</div>` : ''}
            `;
          }
          if (origBtn) origBtn.hidden = false;
        } catch (err) {
          core().toast(err.message);
        }
      });
      modalBody?.querySelector('#post-orig-btn')?.addEventListener('click', () => {
        const box = modalBody.querySelector('#post-translation-box');
        if (box) box.hidden = true;
      });
      modalBody?.querySelector('#post-save-btn')?.addEventListener('click', async (e) => {
        const r = await core().api(`/api/opportunity-posts/${p.id}/save`, { method: 'POST', body: '{}' });
        e.target.textContent = r.saved ? 'Saved ★' : 'Save Post ☆';
        core().toast(r.saved ? 'Post saved.' : 'Removed from saved posts.');
      });
      const showApplications = async () => {
        const box = modalBody?.querySelector('#post-applications-box');
        if (!box || core().state.user?.role === 'community_member') return;
        try {
          const { applications } = await core().api(`/api/opportunity-posts/${p.id}/applications`);
          box.innerHTML = `<strong>Applications (${applications.length})</strong>` + applications.map((x) => `
            <div class="meta-line">${esc(x.label)} · ${esc(x.enquiry_type)} · ${esc(x.status)}: ${esc(x.message)}
              ${x.status === 'open' ? `<button type="button" class="btn-teal" data-app="${x.id}" data-status="accepted">Accept</button>
              <button type="button" class="btn-subtle" data-app="${x.id}" data-status="declined">Decline</button>` : ''}</div>`).join('');
          box.querySelectorAll('[data-app]').forEach((btn) => btn.addEventListener('click', async () => {
            btn.disabled = true;
            await core().api(`/api/opportunity-posts/${p.id}/applications/${btn.dataset.app}`, { method: 'POST', body: JSON.stringify({ status: btn.dataset.status }) });
            await showApplications();
          }));
        } catch {
          box.innerHTML = ''; // not the poster of this opportunity
        }
      };
      showApplications();

      modalBody?.querySelector('#post-report-toggle-btn')?.addEventListener('click', () => {
        const rf = modalBody.querySelector('#post-report-form');
        if (rf) rf.hidden = !rf.hidden;
      });
      modalBody?.querySelector('#post-enquiry-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.target;
        const payload = Object.fromEntries(new FormData(form));
        const showApplied = (msg) => {
          appliedLocal.add(Number(p.id));
          const banner = document.createElement('div');
          banner.className = 'applied-banner';
          banner.setAttribute('role', 'status');
          banner.innerHTML = `<strong>✓ Applied</strong><span>${esc(msg)}</span>`;
          form.replaceWith(banner);
          core().toast(msg, 'success');
          repaintFeed?.();
        };
        try {
          const res = await core().api(`/api/opportunity-posts/${p.id}/enquire`, {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          if (res.applied || payload.enquiry_type === 'application') {
            showApplied('Applied! Your application was sent and your contact details remain protected.');
          } else {
            core().toast('Question sent! Your contact details remain protected.', 'success');
            core().closeModal?.();
          }
        } catch (err) {
          if (err.status === 409 && (err.payload?.alreadyApplied || /already applied/i.test(err.message))) {
            showApplied('You have already applied for this opportunity.');
          } else {
            core().toast(err.message);
          }
        }
      });
      modalBody?.querySelector('#post-report-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await core().api(`/api/opportunity-posts/${p.id}/report`, {
            method: 'POST',
            body: JSON.stringify(Object.fromEntries(new FormData(e.target))),
          });
          core().toast('Report submitted to Administrator moderation desk.');
          core().closeModal?.();
        } catch (err) {
          core().toast(err.message);
        }
      });
    } catch (err) {
      core().toast(err.message);
    }
  }

  // -------------------------------------------------------------------------
  // 4. OPPORTUNITY HUB VIEW (MEMBER FEED + DONOR/VOLUNTEER HUB + DIRECTORY)
  // -------------------------------------------------------------------------
  async function renderOpportunityHubView(container) {
    const user = core().state?.user || {};
    const canPublish = ['donor', 'volunteer', 'platform_admin'].includes(user.role) && !user.is_minor && (user.verification_status === 'verified' || user.role === 'platform_admin');

    container.innerHTML = `<div class="card"><p style="margin:0">Loading Community Opportunities Hub…</p></div>`;
    try {
      const feedRes = await core().api('/api/opportunity-posts?scope=feed&sort=recommended');
      const posts = feedRes.posts || [];
      let myStats = null;
      let myPosts = [];
      if (canPublish) {
        const [stRes, mpRes] = await Promise.all([
          core().api('/api/opportunities/my-stats').catch(() => null),
          core().api('/api/opportunity-posts?scope=mine').catch(() => ({ posts: [] })),
        ]);
        myStats = stRes;
        myPosts = mpRes.posts || [];
      }

      container.innerHTML = `
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Smart Opportunities &amp; Community Support Hub</h2>
              <div class="meta-line">Admin-approved jobs, learnerships, bursaries, school uniforms/shoes, food drives &amp; volunteer roles</div>
            </div>
            <div class="action-row-inline">
              <button type="button" class="btn-subtle" data-jump-view="notifications">Open Notification Centre</button>
              ${canPublish ? `<button type="button" id="opp-open-create-btn" class="btn-gold">+ Post Opportunity</button>` : ''}
            </div>
          </div>

          <div class="opp-subtabs">
            <button type="button" class="opp-subtab-btn ${activeOppTab === 'feed' ? 'is-active' : ''}" data-opp-tab="feed">Approved Opportunity Feed (${posts.length})</button>
            <button type="button" class="opp-subtab-btn ${activeOppTab === 'preferences' ? 'is-active' : ''}" data-opp-tab="preferences">My Matching Preferences</button>
            ${canPublish ? `<button type="button" class="opp-subtab-btn ${activeOppTab === 'publisher' ? 'is-active' : ''}" data-opp-tab="publisher">Donor / Volunteer Post Hub &amp; Stats (${myPosts.length})</button>` : ''}
            <button type="button" class="opp-subtab-btn ${activeOppTab === 'directory' ? 'is-active' : ''}" data-opp-tab="directory">Community Directory</button>
          </div>
        </div>

        <div id="opp-tab-body"></div>
      `;

      container.querySelectorAll('[data-jump-view]').forEach((b) => {
        b.addEventListener('click', () => core().switchView(b.dataset.jumpView));
      });
      container.querySelectorAll('[data-opp-tab]').forEach((b) => {
        b.addEventListener('click', () => {
          activeOppTab = b.dataset.oppTab;
          renderOpportunityHubView(container);
        });
      });
      container.querySelector('#opp-open-create-btn')?.addEventListener('click', () => openCreateOpportunityPostModal(container));

      const body = container.querySelector('#opp-tab-body');
      if (activeOppTab === 'preferences') {
        await renderOpportunityPreferencesSection(body);
        return;
      }

      if (activeOppTab === 'publisher' && canPublish) {
        const tot = myStats?.totals || {};
        const paintMyPosts = () => {
          const pg = core().paginateList(myPosts, 'opp_my_posts', 15);
          body.innerHTML = `
            <div class="card">
              <div class="card-header">
                <div>
                  <h3 class="card-title">Donator &amp; Volunteer Impact Feedback</h3>
                  <div class="meta-line">${esc(myStats?.privacy_note || 'Aggregated counts only — zero private member PII disclosed.')}</div>
                </div>
                <button type="button" id="hub-new-post-btn" class="btn-gold">+ Submit New Post</button>
              </div>
              <div class="kpi-strip">
                <div class="kpi-card"><span class="kpi-value tabular">${tot.total_posts || 0}</span><span class="kpi-label">Posts Submitted</span></div>
                <div class="kpi-card"><span class="kpi-value tabular">${tot.matched_members_count || 0}</span><span class="kpi-label">Eligible Members Matched</span></div>
                <div class="kpi-card"><span class="kpi-value tabular">${tot.notifications_sent || 0}</span><span class="kpi-label">Notifications Sent</span></div>
                <div class="kpi-card"><span class="kpi-value tabular">${(tot.enquiries_received || 0) + (tot.applications_received || 0)}</span><span class="kpi-label">Enquiries &amp; Applications</span></div>
                <div class="kpi-card"><span class="kpi-value tabular">${tot.opportunities_filled || 0}</span><span class="kpi-label">Opportunities Filled</span></div>
              </div>
            </div>
            ${pg.total === 0 ? `<div class="card"><p class="meta-line" style="margin:0">You have not submitted any opportunity posts yet.</p></div>` : pg.slice.map((p) => `
              <article class="opp-post-card">
                <div class="opp-post-top">
                  <div>
                    <strong>${esc(p.reference_code)} — ${esc(p.title)}</strong>
                    <div class="meta-line">${esc(p.category_label)} · ${esc(p.country_name)} ${p.province_name ? `· ${esc(p.province_name)}` : ''}</div>
                  </div>
                  <span class="status-badge-pill ${esc(p.moderation_status)}">${esc(p.moderation_status.replace(/_/g, ' '))}</span>
                </div>
                ${p.moderation_reason ? `<div class="meta-line" style="margin-top:4px">Moderator note: ${esc(p.moderation_reason)}</div>` : ''}
                <div class="opp-tags-row">
                  <span class="opp-meta-tag">Matched: ${p.matched_members_count || 0}</span>
                  <span class="opp-meta-tag">Alerts Sent: ${p.notifications_sent || 0}</span>
                  <span class="opp-meta-tag">Responses: ${p.enquiries_received || 0}</span>
                  <span class="opp-meta-tag">Filled: ${p.filled_slots}/${p.quantity_slots}</span>
                </div>
                <div class="action-row-inline">
                  ${p.moderation_status === 'draft' ? `<button type="button" class="btn-teal" data-submit-draft="${p.id}">Submit for Admin Review</button>` : ''}
                  ${p.moderation_status === 'approved' ? `<button type="button" class="btn-subtle" data-view-post="${p.id}">Preview Live Post</button>` : ''}
                </div>
              </article>
            `).join('') + core().renderPaginationBar(pg, 'opp_my_posts')}
          `;
          core().bindPagination(body, paintMyPosts);
          body.querySelector('#hub-new-post-btn')?.addEventListener('click', () => openCreateOpportunityPostModal(container));
          body.querySelectorAll('[data-submit-draft]').forEach((b) => {
            b.addEventListener('click', async () => {
              await core().api(`/api/opportunity-posts/${b.dataset.submitDraft}`, {
                method: 'PATCH',
                body: JSON.stringify({ submit_for_review: true }),
              });
              core().toast('Draft submitted for Administrator approval.');
              renderOpportunityHubView(container);
            });
          });
          body.querySelectorAll('[data-view-post]').forEach((b) => {
            b.addEventListener('click', () => openOpportunityPostModal(Number(b.dataset.viewPost)));
          });
        };
        paintMyPosts();
        return;
      }

      if (activeOppTab === 'directory') {
        const dir = await core().api('/api/directory/members');
        const members = dir.members || [];
        const paintDirectory = () => {
          const pg = core().paginateList(members, 'opp_directory', 15);
          body.innerHTML = `
            <div class="card">
              <h3 class="card-title">Controlled Verified Member Directory (${members.length})</h3>
              <p class="meta-line">Publicly opted-in adult community contributors only. Phone numbers, emails, IDs, addresses, and minors are strictly hidden.</p>
              ${pg.slice.map((m) => `
                <div class="row-card" style="box-shadow:none;border:1px solid var(--border)">
                  <div class="row-card-main">
                    <strong>${esc(m.display_name)}</strong> <span class="opp-meta-tag">${esc(m.system_uid)}</span>
                    <div class="meta-line">${esc(m.province_name || '')}, ${esc(m.country_name || '')}</div>
                    ${m.bio ? `<div style="font-size:0.84rem;margin-top:4px">${esc(m.bio)}</div>` : ''}
                  </div>
                  <span class="status-badge-pill verified">Verified</span>
                </div>
              `).join('') || '<p class="meta-line">No opted-in public profiles matching criteria.</p>'}
              ${core().renderPaginationBar(pg, 'opp_directory')}
            </div>
          `;
          core().bindPagination(body, paintDirectory);
        };
        paintDirectory();
        return;
      }

      // Default: Approved Opportunity Feed
      let currentPosts = posts;
      body.innerHTML = `
        <div class="card">
          <div class="form-grid">
            <label>Search Approved Posts<input type="search" id="feed-search-q" placeholder="Search job, IT learnership, school shoes size 5, Matsulu…"></label>
            <label>Filter Category Group
              <select id="feed-group-sel">
                <option value="all">All Categories</option>
                <option value="jobs">Jobs &amp; Internships</option>
                <option value="education">Education, Bursaries &amp; Learnerships</option>
                <option value="clothing">Clothing, Shoes &amp; Uniforms</option>
                <option value="food">Food Assistance</option>
                <option value="volunteer">Volunteer Roles</option>
                <option value="other">Other Community Support</option>
              </select>
            </label>
          </div>
          <div class="action-row-inline" style="margin-top:8px">
            <button type="button" id="feed-ai-search-btn" class="btn-teal">AI Smart Search</button>
            <span class="meta-line">Use natural language (e.g. "Show IT internships in Mpumalanga" or "Find school shoes size 5 near Matsulu")</span>
          </div>
          <div id="feed-ai-results" style="margin-top:8px" hidden></div>
        </div>
        <div id="opp-feed-list"></div>
      `;

      const paintFeedList = () => {
        const listEl = body.querySelector('#opp-feed-list');
        if (!listEl) return;
        const pg = core().paginateList(currentPosts, 'opp_feed', 15);
        listEl.innerHTML = renderFeedCardsHtml(pg.slice) + core().renderPaginationBar(pg, 'opp_feed');
        bindFeedCards(listEl);
        core().bindPagination(listEl, paintFeedList);
      };
      repaintFeed = paintFeedList;
      paintFeedList();

      const filterFeed = async () => {
        if (core().state?.pages) core().state.pages.opp_feed = 1;
        const q = body.querySelector('#feed-search-q')?.value || '';
        const grp = body.querySelector('#feed-group-sel')?.value || 'all';
        const res = await core().api(`/api/opportunity-posts?scope=feed&sort=recommended&q=${encodeURIComponent(q)}&group=${encodeURIComponent(grp)}`);
        currentPosts = res.posts || [];
        paintFeedList();
      };

      body.querySelector('#feed-search-q')?.addEventListener('input', filterFeed);
      body.querySelector('#feed-group-sel')?.addEventListener('change', filterFeed);
      body.querySelector('#feed-ai-search-btn')?.addEventListener('click', async () => {
        const q = body.querySelector('#feed-search-q')?.value?.trim() || 'Show approved opportunities relevant to my community';
        const aiBox = body.querySelector('#feed-ai-results');
        if (!aiBox) return;
        aiBox.hidden = false;
        aiBox.innerHTML = `<div class="meta-line">Interpreting natural-language search with Gemini…</div>`;
        try {
          const res = await core().api('/api/ai/search', {
            method: 'POST',
            body: JSON.stringify({ query: q }),
          });
          const opps = res.results?.opportunities || [];
          aiBox.innerHTML = `
            <div class="ai-panel-subtle">
              <div style="font-size:0.85rem"><strong>AI Search Intent:</strong> ${esc(res.interpreted_query?.intent_summary || '')} (${opps.length} matching approved post${opps.length === 1 ? '' : 's'})</div>
            </div>
          `;
          if (opps.length) {
            if (core().state?.pages) core().state.pages.opp_feed = 1;
            currentPosts = opps;
            paintFeedList();
          }
        } catch (err) {
          aiBox.innerHTML = `<div style="color:var(--red);font-size:0.84rem">${esc(err.message)}</div>`;
        }
      });
    } catch (err) {
      container.innerHTML = `<div class="card"><p style="color:var(--red);margin:0">${esc(err.message)}</p></div>`;
    }
  }

  function renderFeedCardsHtml(posts) {
    if (!posts.length) {
      return `<div class="card"><p class="meta-line" style="margin:0">No approved active opportunities match the current filter.</p></div>`;
    }
    return posts
      .map((p) => {
        const sizes = [...(p.shoe_sizes || []).map((s) => `Shoe ${s}`), ...(p.clothing_sizes || []).map((s) => `Clothing ${s}`)];
        return `
          <article class="opp-post-card">
            <div class="opp-post-top">
              <div>
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                  <strong style="font-size:1.02rem">${esc(p.title)}</strong>
                  ${hasApplied(p) ? `<span class="applied-pill" role="status">✓ Applied</span>` : ''}
                  ${p.my_match ? `<span class="match-pill ${esc(p.my_match.tier)}">${esc(p.my_match.tier === 'strong' ? 'Strong match' : p.my_match.tier === 'good' ? 'Good match' : 'Possible match')} · ${p.my_match.score}%</span>` : ''}
                </div>
                <div class="meta-line">
                  <span>${esc(p.category_label)}</span> · <span>${esc(p.organisation_name)}</span> · <span>${esc([p.community_name, p.province_name, p.country_name].filter(Boolean).join(', '))}</span>
                </div>
              </div>
              <button type="button" class="${hasApplied(p) ? 'btn-applied' : 'btn-gold'}" data-open-opp="${p.id}">${['community_member', 'volunteer'].includes(core().state.user?.role) ? (hasApplied(p) ? '✓ Applied · View' : 'View &amp; Apply') : 'View'}</button>
            </div>
            <p style="margin:8px 0 4px;font-size:0.88rem">${esc(p.summary)}</p>
            <div class="opp-tags-row">
              ${sizes.length ? `<span class="opp-meta-tag">Sizes: ${esc(sizes.join(', '))}</span>` : ''}
              ${p.required_field_of_study ? `<span class="opp-meta-tag">Field: ${esc(p.required_field_of_study)}</span>` : ''}
              ${p.closing_date ? `<span class="opp-meta-tag">Closes: ${esc(p.closing_date)}</span>` : ''}
              <span class="opp-meta-tag">Slots: ${p.filled_slots}/${p.quantity_slots}</span>
            </div>
            ${p.my_match ? `<div class="opp-disclaimer">${esc(p.my_match.disclaimer)}</div>` : ''}
          </article>
        `;
      })
      .join('');
  }

  function bindFeedCards(scopeEl) {
    scopeEl.querySelectorAll('[data-open-opp]').forEach((b) => {
      b.addEventListener('click', () => openOpportunityPostModal(Number(b.dataset.openOpp)));
    });
  }

  function openCreateOpportunityPostModal(parentContainer) {
    core().openModal(
      'Submit Opportunity or Donation Post (Admin Moderation)',
      `<div class="ai-panel-subtle" style="margin-bottom:10px">
        <strong>Improve with AI (Gemini Assistant)</strong>
        <p class="meta-line" style="margin:4px 0 6px">Enter a simple note (e.g. "We have 20 school uniforms available for boys in grades 8 to 12 in Mbombela") and Gemini will structure the post and check for missing details without inventing facts.</p>
        <textarea id="ai-opp-rough-input" rows="2" placeholder="Describe what you are offering, who qualifies, where and how many slots..."></textarea>
        <div class="action-row-inline" style="margin-top:6px">
          <button type="button" id="ai-opp-assist-btn" class="btn-teal">Improve with AI</button>
          <button type="button" id="ai-opp-apply-btn" class="btn-gold" hidden>Apply AI Suggestions to Form</button>
        </div>
        <div id="ai-opp-assist-output" style="margin-top:6px"></div>
      </div>
      <form id="create-opp-post-form" class="stack-sm">
        <label>Post Title *<input name="title" required minlength="4" placeholder="e.g. Junior IT Support Learnership or School Shoes Size 5"></label>
        <div class="form-grid">
          <label>Category *
            <select name="category">
              ${CATEGORY_LIST.map(([s, l]) => `<option value="${s}">${esc(l)}</option>`).join('')}
            </select>
          </label>
          <label>Organisation / Provider *<input name="organisation_name" required placeholder="e.g. Ubuntu Care Foundation"></label>
        </div>
        <label>Summary *<input name="summary" required placeholder="Short 1-sentence summary shown in notifications"></label>
        <label>Full Description *<textarea name="description" rows="3" required minlength="10" placeholder="Describe the offer, benefits, pickup or application process..."></textarea></label>
        <label>Mandatory Requirements<input name="mandatory_requirements" placeholder="e.g. Grade 12 + IT interest, or School Shoe Size 5"></label>
        <div class="form-grid">
          <label>Required Education Level
            <select name="required_education_level">
              ${EDU_LEVELS.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}
            </select>
          </label>
          <label>Required Field of Study<input name="required_field_of_study" placeholder="e.g. Information Technology"></label>
        </div>
        <div class="form-grid">
          <label>Required Skills (comma-separated)<input name="required_skills" placeholder="e.g. IT, Networking, Software"></label>
          <label>Min Experience (Years)<input type="number" name="min_experience_years" min="0" value="0"></label>
        </div>
        <div class="form-grid">
          <label>Shoe Sizes (comma-separated)<input name="shoe_sizes" placeholder="e.g. 5, 6"></label>
          <label>Clothing Sizes (comma-separated)<input name="clothing_sizes" placeholder="e.g. M, L, Age 12"></label>
        </div>
        <div class="form-grid">
          <label>Min Age (Optional)<input type="number" name="min_age" min="0" placeholder="18"></label>
          <label>Max Age (Optional)<input type="number" name="max_age" max="120" placeholder="35"></label>
        </div>
        <div class="form-grid">
          <label>Location Scope
            <select name="location_scope">
              <option value="province">Province / Region</option>
              <option value="community">Specific Community / Ward</option>
              <option value="district">District / Municipality</option>
              <option value="country">Countrywide</option>
              <option value="remote">Remote / Online</option>
              <option value="pan_african">Pan-African</option>
            </select>
          </label>
          <label>Country<input name="country_name" value="South Africa" required></label>
        </div>
        <div class="form-grid">
          <label>Province / Region<input name="province_name" placeholder="e.g. Mpumalanga"></label>
          <label>Community / Ward<input name="community_name" placeholder="e.g. Matsulu Ward 4"></label>
        </div>
        <div class="form-grid">
          <label>Published Contact Info<input name="published_contact_info" placeholder="e.g. skills@ubuntu.demo"></label>
          <label>Closing Date<input type="date" name="closing_date"></label>
        </div>
        <div class="form-grid">
          <label>Quantity / Slots<input type="number" name="quantity_slots" min="1" value="10"></label>
          <label class="consent-row" style="margin-top:20px"><input type="checkbox" name="save_as_draft"><span>Save as Draft first</span></label>
        </div>
        <button type="submit" class="btn-gold">Submit Post</button>
      </form>`,
      async (data) => {
        const formEl = document.getElementById('create-opp-post-form');
        data.save_as_draft = Boolean(formEl?.querySelector('[name="save_as_draft"]')?.checked);
        await core().api('/api/opportunity-posts', {
          method: 'POST',
          body: JSON.stringify(data),
        });
        core().toast(data.save_as_draft ? 'Draft saved in your hub.' : 'Submitted for Administrator approval!');
        renderOpportunityHubView(parentContainer);
      }
    );

    const modalBody = document.getElementById('modal-body');
    const assistBtn = modalBody?.querySelector('#ai-opp-assist-btn');
    const applyBtn = modalBody?.querySelector('#ai-opp-apply-btn');
    const outEl = modalBody?.querySelector('#ai-opp-assist-output');
    let latestSuggestion = null;

    assistBtn?.addEventListener('click', async () => {
      const formEl = modalBody.querySelector('#create-opp-post-form');
      const rough = modalBody.querySelector('#ai-opp-rough-input')?.value?.trim() || formEl?.elements?.description?.value?.trim() || formEl?.elements?.title?.value?.trim();
      if (!rough || rough.length < 6) {
        core().toast('Enter a short description of the opportunity first.');
        return;
      }
      outEl.innerHTML = `<div class="meta-line">Drafting structured opportunity fields &amp; checking missing info with Gemini…</div>`;
      try {
        const res = await core().api('/api/ai/opportunities/assist', {
          method: 'POST',
          body: JSON.stringify({
            description_input: rough,
            existing_draft: formEl ? Object.fromEntries(new FormData(formEl)) : {},
          }),
        });
        latestSuggestion = res.suggestion || null;
        if (applyBtn) applyBtn.hidden = !latestSuggestion;
        const missing = latestSuggestion?.missing_information_warnings || [];
        const recs = latestSuggestion?.improvement_recommendations || [];
        outEl.innerHTML = `
          <div style="font-size:0.83rem;line-height:1.45">
            <div><strong>Suggested Title:</strong> ${esc(latestSuggestion?.title || '')}</div>
            <div><strong>Category:</strong> ${esc(latestSuggestion?.category || '')}${latestSuggestion?.target_audience ? ` · <strong>Target Audience:</strong> ${esc(latestSuggestion.target_audience)}` : ''}</div>
            ${missing.length ? `<div class="opp-flag-banner" style="margin-top:6px">Missing Information to Confirm: ${esc(missing.join(' · '))}</div>` : ''}
            ${recs.length ? `<div style="margin-top:4px"><strong>Recommendations:</strong> ${esc(recs.join(' · '))}</div>` : ''}
            <div class="opp-disclaimer" style="margin-top:4px">Human review required: verify all fields before submitting for Admin approval.</div>
          </div>
        `;
      } catch (err) {
        outEl.innerHTML = `<div style="color:var(--red);font-size:0.83rem">${esc(err.message)}</div>`;
      }
    });

    applyBtn?.addEventListener('click', () => {
      const formEl = modalBody?.querySelector('#create-opp-post-form');
      if (!formEl || !latestSuggestion) return;
      const setVal = (name, val) => {
        if (val !== undefined && val !== null && String(val).trim() !== '' && formEl.elements[name]) {
          formEl.elements[name].value = Array.isArray(val) ? val.join(', ') : String(val);
        }
      };
      setVal('title', latestSuggestion.title);
      setVal('category', latestSuggestion.category);
      setVal('summary', latestSuggestion.summary);
      setVal('description', latestSuggestion.description);
      setVal('mandatory_requirements', latestSuggestion.mandatory_requirements);
      setVal('required_education_level', latestSuggestion.required_education_level);
      setVal('required_field_of_study', latestSuggestion.required_field_of_study);
      setVal('required_skills', latestSuggestion.required_skills);
      setVal('shoe_sizes', latestSuggestion.shoe_sizes);
      setVal('clothing_sizes', latestSuggestion.clothing_sizes);
      setVal('country_name', latestSuggestion.country_name);
      setVal('province_name', latestSuggestion.province_name);
      setVal('community_name', latestSuggestion.community_name);
      if (latestSuggestion.quantity_slots) setVal('quantity_slots', latestSuggestion.quantity_slots);
      if (latestSuggestion.closing_date) setVal('closing_date', latestSuggestion.closing_date);
      core().toast('AI suggestions applied to form. Review carefully before submitting.');
    });
  }

  // -------------------------------------------------------------------------
  // 5. ADMIN NOTIFICATION MANAGEMENT & POST MODERATION CONSOLE
  // -------------------------------------------------------------------------
  async function renderNotificationAdminView(container) {
    if (core().state?.user?.role !== 'platform_admin') {
      container.innerHTML = `<div class="card"><p class="form-alert">Administrator privileges required.</p></div>`;
      return;
    }
    container.innerHTML = `<div class="card"><p style="margin:0">Loading Admin Notification &amp; Moderation Console…</p></div>`;
    try {
      const data = await core().api('/api/admin/notifications/overview');
      const st = data.delivery_stats || {};
      const pending = data.pending_posts || [];
      const perPost = data.per_post_summary || [];
      const logs = data.recent_delivery_logs || [];
      const errors = data.service_errors || [];
      const templates = data.templates || [];
      const reports = data.post_reports || [];

      container.innerHTML = `
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Admin Opportunity Moderation &amp; Notification Management</h2>
              <div class="meta-line">Approve posts to trigger automated matching, monitor deliveries, prevent duplicates &amp; inspect errors</div>
            </div>
            <button type="button" id="admin-retry-deliv-btn" class="btn-gold">Retry Failed Deliveries (${st.retrying_or_failed || 0})</button>
          </div>
          <div class="kpi-strip">
            <div class="kpi-card"><span class="kpi-value tabular">${pending.length}</span><span class="kpi-label">Pending Post Approvals</span></div>
            <div class="kpi-card"><span class="kpi-value tabular">${st.delivered_or_sent || 0}</span><span class="kpi-label">Successful Deliveries</span></div>
            <div class="kpi-card"><span class="kpi-value tabular" style="color:${(st.retrying_or_failed || 0) > 0 ? 'var(--red)' : 'var(--green)'}">${st.retrying_or_failed || 0}</span><span class="kpi-label">Failed / Retrying</span></div>
            <div class="kpi-card"><span class="kpi-value tabular">${(data.duplicate_anomalies || []).length}</span><span class="kpi-label">Duplicate Alerts Detected</span></div>
            <div class="kpi-card"><span class="kpi-value tabular">${reports.filter((r) => r.status === 'open').length}</span><span class="kpi-label">Open Post Reports</span></div>
          </div>
          <div class="opp-subtabs">
            <button type="button" class="opp-subtab-btn ${activeAdminTab === 'moderation' ? 'is-active' : ''}" data-adm-tab="moderation">Post Moderation Queue (${pending.length})</button>
            <button type="button" class="opp-subtab-btn ${activeAdminTab === 'activity' ? 'is-active' : ''}" data-adm-tab="activity">Notification Activity &amp; Match Counts</button>
            <button type="button" class="opp-subtab-btn ${activeAdminTab === 'logs' ? 'is-active' : ''}" data-adm-tab="logs">Delivery Logs &amp; Errors (${errors.length})</button>
            <button type="button" class="opp-subtab-btn ${activeAdminTab === 'templates' ? 'is-active' : ''}" data-adm-tab="templates">Notification Templates (${templates.length})</button>
          </div>
        </div>
        <div id="admin-notif-tab-body"></div>
      `;

      container.querySelectorAll('[data-adm-tab]').forEach((b) => {
        b.addEventListener('click', () => {
          activeAdminTab = b.dataset.admTab;
          renderNotificationAdminView(container);
        });
      });

      container.querySelector('#admin-retry-deliv-btn')?.addEventListener('click', async () => {
        const r = await core().api('/api/admin/notifications/retry-failed', { method: 'POST', body: '{}' });
        core().toast(`Retried ${r.retried} delivery item(s).`);
        renderNotificationAdminView(container);
      });

      const body = container.querySelector('#admin-notif-tab-body');
      const paintModeration = () => {
        const pg = core().paginateList(pending, 'nadmin_pending', 15);
        body.innerHTML = `
          <div class="card">
            <h3 class="card-title">Pending Posts Awaiting Approval (${pending.length})</h3>
            ${pg.total === 0 ? `<p class="meta-line">No posts currently waiting for review.</p>` : pg.slice.map((p) => `
              <article class="opp-post-card">
                <div class="opp-post-top">
                  <div>
                    <strong>${esc(p.reference_code)} — ${esc(p.title)}</strong>
                    <div class="meta-line">${esc(p.category_label)} · ${esc(p.organisation_name)} · ${esc(p.country_name)} ${p.province_name ? `· ${esc(p.province_name)}` : ''}</div>
                  </div>
                  <span class="status-badge-pill pending_verification">${esc(p.moderation_status)}</span>
                </div>
                <p style="margin:6px 0;font-size:0.86rem">${esc(p.description)}</p>
                ${(p.suspicious_flags || []).length ? `<div class="opp-flag-banner">⚠ Risk Flags: ${esc(p.suspicious_flags.join('; '))}</div>` : ''}
                <div id="mod-ai-result-${p.id}" style="margin-top:6px" hidden></div>
                <div class="action-row-inline" style="margin-top:8px">
                  <button type="button" class="btn-teal" data-mod-ai-scan="${p.id}">Run AI Pre-Check &amp; Safety Scan</button>
                  <button type="button" class="btn-gold" data-mod-approve="${p.id}">Approve &amp; Run Smart Matching</button>
                  <button type="button" class="btn-subtle" data-mod-reject="${p.id}" style="color:var(--red)">Reject</button>
                </div>
              </article>
            `).join('') + core().renderPaginationBar(pg, 'nadmin_pending')}
          </div>
        `;
        core().bindPagination(body, paintModeration);

        body.querySelectorAll('[data-mod-ai-scan]').forEach((b) => {
          b.addEventListener('click', async () => {
            const pid = b.dataset.modAiScan;
            const out = body.querySelector(`#mod-ai-result-${pid}`);
            if (!out) return;
            out.hidden = false;
            out.innerHTML = `<div class="meta-line">Running Gemini pre-moderation + URL safety scan…</div>`;
            try {
              const res = await core().api('/api/ai/moderation/analyze', {
                method: 'POST',
                body: JSON.stringify({ post_id: Number(pid) }),
              });
              const a = res.analysis || {};
              const riskColor = a.risk_classification === 'high_risk' || a.risk_classification === 'suspicious' ? 'var(--red)' : 'var(--ink)';
              out.innerHTML = `
                <div class="ai-panel-subtle" style="font-size:0.83rem">
                  <div>
                    <strong>AI Outcome:</strong> ${esc((a.outcome || '').replace(/_/g, ' '))}
                    · <strong style="color:${riskColor}">Risk: ${esc((a.risk_classification || '').replace(/_/g, ' '))} (${a.risk_score ?? 0}/100)</strong>
                    · <span>Suggested Admin Action: ${esc(a.recommended_human_action || '')}</span>
                  </div>
                  ${a.summary ? `<div style="margin-top:4px">${esc(a.summary)}</div>` : ''}
                  ${(a.missing_fields || []).length ? `<div style="margin-top:4px"><strong>Missing Fields:</strong> ${esc(a.missing_fields.join(' · '))}</div>` : ''}
                  ${(a.contradictions || []).length ? `<div style="margin-top:4px;color:var(--red)"><strong>Contradictions:</strong> ${esc(a.contradictions.join(' · '))}</div>` : ''}
                  ${(a.safety_flags || []).length ? `<div style="margin-top:4px;color:var(--red)"><strong>Safety Flags:</strong> ${esc(a.safety_flags.join(' · '))}</div>` : ''}
                </div>
              `;
            } catch (err) {
              out.innerHTML = `<div style="color:var(--red);font-size:0.83rem">${esc(err.message)}</div>`;
            }
          });
        });

        body.querySelectorAll('[data-mod-approve]').forEach((b) => {
          b.addEventListener('click', async () => {
            const res = await core().api(`/api/opportunity-posts/${b.dataset.modApprove}/moderate`, {
              method: 'POST',
              body: JSON.stringify({ decision: 'approved', await_matching: true }),
            });
            core().toast(`Approved! Matched ${res.matching_job?.matched_count || 0} member(s), queued ${res.matching_job?.notifications_created || 0} notification(s).`);
            renderNotificationAdminView(container);
          });
        });

        body.querySelectorAll('[data-mod-reject]').forEach((b) => {
          b.addEventListener('click', () => {
            core().openModal(
              'Reject Opportunity Post',
              `<form class="stack-sm">
                <label>Mandatory Rejection Reason *<textarea name="reason" rows="3" required minlength="4" placeholder="Explain why this post cannot be approved..."></textarea></label>
                <button type="submit" class="btn-gold">Confirm Rejection</button>
              </form>`,
              async (formData) => {
                await core().api(`/api/opportunity-posts/${b.dataset.modReject}/moderate`, {
                  method: 'POST',
                  body: JSON.stringify({ decision: 'rejected', reason: formData.reason }),
                });
                core().toast('Post rejected and author notified.');
                renderNotificationAdminView(container);
              }
            );
          });
        });
      };

      const paintActivity = () => {
        const pg = core().paginateList(perPost, 'nadmin_activity', 15);
        body.innerHTML = `
          <div class="card">
            <h3 class="card-title">Notification Activity &amp; Matched Members per Post</h3>
            <div class="table-scroll">
              <table class="data-table">
                <thead><tr><th>Ref</th><th>Post Title</th><th>Category</th><th>Status</th><th>Matched Members</th><th>Alerts Created</th><th>Delivered</th><th>Failed</th></tr></thead>
                <tbody>
                  ${pg.slice.map((r) => `
                    <tr>
                      <td class="tabular">${esc(r.reference_code)}</td>
                      <td><strong>${esc(r.title)}</strong></td>
                      <td>${esc(r.category_label)}</td>
                      <td>${esc(r.moderation_status)}</td>
                      <td class="tabular"><strong>${r.matched_members}</strong></td>
                      <td class="tabular">${r.notifications_created}</td>
                      <td class="tabular">${r.delivered_count}</td>
                      <td class="tabular" style="color:${r.failed_count ? 'var(--red)' : 'inherit'}">${r.failed_count}</td>
                    </tr>
                  `).join('') || '<tr><td colspan="8">No activity recorded yet.</td></tr>'}
                </tbody>
              </table>
            </div>
            ${core().renderPaginationBar(pg, 'nadmin_activity')}
          </div>
        `;
        core().bindPagination(body, paintActivity);
      };

      const paintLogs = () => {
        const pg = core().paginateList(logs, 'nadmin_logs', 15);
        body.innerHTML = `
          <div class="card">
            <h3 class="card-title">Recent Delivery Logs &amp; Service Errors</h3>
            <p class="meta-line">Member emails and phone numbers are masked as user references for POPIA privacy.</p>
            <div class="table-scroll">
              <table class="data-table">
                <thead><tr><th>Log #</th><th>Recipient</th><th>Post #</th><th>Channel</th><th>Status</th><th>Attempts</th><th>Provider / Detail</th><th>Timestamp</th></tr></thead>
                <tbody>
                  ${pg.slice.map((l) => `
                    <tr>
                      <td class="tabular">${l.id}</td>
                      <td>${esc(l.user_ref)}</td>
                      <td class="tabular">#${l.post_id || '-'}</td>
                      <td>${esc(l.channel)}</td>
                      <td><span class="status-badge-pill ${l.status === 'delivered' || l.status === 'sent' ? 'verified' : 'pending_verification'}">${esc(l.status)}</span></td>
                      <td class="tabular">${l.attempt_count}</td>
                      <td>${esc(l.provider)}${l.error_detail ? ` · ${esc(l.error_detail)}` : ''}</td>
                      <td class="tabular">${esc(l.created_at)}</td>
                    </tr>
                  `).join('') || '<tr><td colspan="8">No delivery logs recorded yet.</td></tr>'}
                </tbody>
              </table>
            </div>
            ${core().renderPaginationBar(pg, 'nadmin_logs')}
          </div>
        `;
        core().bindPagination(body, paintLogs);
      };

      const paintTemplates = () => {
        const pg = core().paginateList(templates, 'nadmin_templates', 15);
        body.innerHTML = `
          <div class="card">
            <h3 class="card-title">Automated Notification Templates</h3>
            <p class="meta-line">Administrators can refine automated match templates. Unsolicited promotional broadcasts remain disabled.</p>
            ${pg.slice.map((t) => `
              <form class="opp-post-card admin-tpl-form" data-tpl-id="${t.id}">
                <div class="opp-post-top">
                  <strong>${esc(t.label)} (${esc(t.template_key)})</strong>
                  <label class="consent-row"><input type="checkbox" name="is_active" ${t.is_active ? 'checked' : ''}><span>Active</span></label>
                </div>
                <label style="margin-top:6px">Subject Template<input name="subject_template" value="${esc(t.subject_template)}"></label>
                <label style="margin-top:6px">Message Template<textarea name="body_template" rows="2">${esc(t.body_template)}</textarea></label>
                <button type="submit" class="btn-teal" style="margin-top:8px">Save Template</button>
              </form>
            `).join('')}
            ${core().renderPaginationBar(pg, 'nadmin_templates')}
          </div>
        `;
        core().bindPagination(body, paintTemplates);
        body.querySelectorAll('.admin-tpl-form').forEach((f) => {
          f.addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(f);
            await core().api(`/api/admin/notifications/templates/${f.dataset.tplId}`, {
              method: 'PATCH',
              body: JSON.stringify({
                subject_template: fd.get('subject_template'),
                body_template: fd.get('body_template'),
                is_active: Boolean(f.querySelector('[name="is_active"]')?.checked),
              }),
            });
            core().toast('Notification template updated.');
          });
        });
      };

      if (activeAdminTab === 'moderation') {
        paintModeration();
      } else if (activeAdminTab === 'activity') {
        paintActivity();
      } else if (activeAdminTab === 'logs') {
        paintLogs();
      } else {
        paintTemplates();
      }
    } catch (err) {
      container.innerHTML = `<div class="card"><p style="color:var(--red);margin:0">${esc(err.message)}</p></div>`;
    }
  }

  window.SisonkeOpportunityHub = {
    renderOpportunityPreferencesSection,
    renderNotificationCentreView,
    renderOpportunityHubView,
    renderNotificationAdminView,
    openOpportunityPostModal,
    syncBellBadge,
  };
})();
