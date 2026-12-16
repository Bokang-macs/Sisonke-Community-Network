/**
 * Sisonke Community Network
 * 10-Section Settings Dashboard (Sections A–J), Profile Completion Indicator,
 * and Household & Dependants Management Dashboard.
 */
(function () {
  let activeSettingsTab = 'account';
  let cachedSettingsData = null;

  function core() {
    return window.SisonkeCore || {};
  }

  function esc(v) {
    return String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function applyLiveAppearance(settings) {
    if (!settings) return;
    if (settings.theme) {
      const target = settings.theme === 'system'
        ? (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
        : settings.theme;
      document.documentElement.dataset.theme = target;
      try {
        if (settings.theme === 'system') localStorage.removeItem('sisonke_theme');
        else localStorage.setItem('sisonke_theme', target);
      } catch {}
    }
    if (settings.font_size) {
      document.documentElement.dataset.fontSize = settings.font_size;
    }
    document.documentElement.dataset.reducedMotion = settings.reduced_animations ? '1' : '0';
    if (settings.language && window.SisonkeI18n?.setLanguage) {
      window.SisonkeI18n.setLanguage(settings.language);
    }
  }

  function renderCompletionCard(completion, showJumpButtons = true) {
    if (!completion) return '';
    const pct = Number(completion.percentage || 0);
    const sections = completion.sections || {};
    return `
      <div class="completion-card">
        <div class="completion-top">
          <div>
            <strong>Profile Completion Indicator</strong>
            <div class="meta-line">${completion.completed_count || 0} of ${completion.total_sections || 6} core sections complete (optional fields never block 100%)</div>
          </div>
          <span class="status-badge-pill ${pct >= 100 ? 'verified' : 'pending_verification'}">${pct}% Complete</span>
        </div>
        <div class="completion-bar-track"><div class="completion-bar-fill" style="width:${pct}%"></div></div>
        <div class="completion-checklist">
          ${Object.entries(sections)
            .map(
              ([key, item]) => `
            <div class="completion-item ${item.completed ? 'is-done' : ''}">
              <span>${item.completed ? '✓' : '○'}</span>
              <span>${esc(item.label)}</span>
            </div>`
            )
            .join('')}
        </div>
        ${showJumpButtons ? `
          <div style="margin-top:10px;display:flex;flex-wrap:wrap;gap:8px">
            <button type="button" class="btn-subtle" data-jump-view="settings">Update in Settings</button>
            ${core().state?.user?.role !== 'platform_admin' ? `<button type="button" class="btn-subtle" data-jump-view="household">Open Household &amp; Dependants</button>` : ''}
          </div>
        ` : ''}
      </div>
    `;
  }

  const SETTINGS_SECTIONS = [
    ['account', 'A. Account'],
    ['identity', 'B. Identity & Verification'],
    ['household', 'C. Household & Family'],
    ['education', 'D. Education'],
    ['employment', 'E. Employment'],
    ['location', 'F. Location'],
    ['privacy', 'G. Privacy & Security'],
    ['notifications', 'H. Notifications'],
    ['opp_prefs', 'Opportunity Preferences'],
    ['appearance', 'I. Appearance & Accessibility'],
    ['support', 'J. Help & Support'],
  ];

  async function renderSettings(container) {
    container.innerHTML = `<div class="card"><p style="margin:0">Loading 10-section settings &amp; security console...</p></div>`;
    try {
      const data = await core().api('/api/settings/full');
      cachedSettingsData = data;
      // Opening Settings must not change what is on screen: show the current theme instead
      if (data.settings) {
        let saved = null;
        try { saved = localStorage.getItem('sisonke_theme'); } catch {}
        data.settings.theme = saved || 'system';
        applyLiveAppearance({ ...data.settings, theme: '' });
      }
      paintSettings(container, data);
    } catch (err) {
      container.innerHTML = `<div class="card"><p style="color:var(--red);margin:0">${esc(err.message)}</p></div>`;
    }
  }

  function paintSettings(container, data) {
    const u = data.user || {};
    const s = data.settings || {};
    const p = data.privacy || {};
    const n = data.notifications || {};
    const ed = (data.education && data.education[0]) || {};
    const emp = (data.employment && data.employment[0]) || {};
    const hh = data.household || {};

    const isAdmin = core().state?.user?.role === 'platform_admin';
    if (isAdmin && activeSettingsTab === 'household') activeSettingsTab = 'account';
    const visibleSections = isAdmin ? SETTINGS_SECTIONS.filter(([id]) => id !== 'household') : SETTINGS_SECTIONS;

    container.innerHTML = `
      ${renderCompletionCard(data.profile_completion, false)}
      <div class="settings-shell">
        <aside class="settings-nav" role="tablist" aria-label="Settings Sections">
          ${visibleSections.map(
            ([id, label]) => `
            <button type="button" class="settings-tab-btn ${activeSettingsTab === id ? 'is-active' : ''}" data-stab="${id}">${esc(label)}</button>
          `
          ).join('')}
        </aside>
        <div id="settings-panel-body" class="settings-panel">
          ${renderSettingsTabContent(activeSettingsTab, { u, s, p, n, ed, emp, hh, data })}
        </div>
      </div>
    `;

    container.querySelectorAll('[data-stab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeSettingsTab = btn.dataset.stab;
        paintSettings(container, cachedSettingsData);
      });
    });

    bindSettingsActions(container, { u, s, p, n, ed, emp, hh, data });
    if (activeSettingsTab === 'identity') {
      loadSafeUploads(container);
    }
    if (activeSettingsTab === 'privacy') {
      loadPopiaRequests(container);
    }
    if (activeSettingsTab === 'opp_prefs' && window.SisonkeOpportunityHub?.renderOpportunityPreferencesSection) {
      const mountEl = container.querySelector('#settings-opp-prefs-mount');
      if (mountEl) window.SisonkeOpportunityHub.renderOpportunityPreferencesSection(mountEl);
    }
    if (activeSettingsTab === 'location' && window.SisonkeGoogleMaps?.mountLocationConfirmWidget) {
      const locMount = container.querySelector('#settings-gmaps-confirm-mount');
      const form = container.querySelector('#settings-location-form');
      if (locMount && form) {
        window.SisonkeGoogleMaps.mountLocationConfirmWidget({
          mount: locMount,
          autoShowMapIfConfirmed: true,
          getInputs: () => ({
            country: form.querySelector('[name="country_name"]'),
            province: form.querySelector('[name="province_name"]'),
            district: form.querySelector('[name="district_name"]'),
            ward: form.querySelector('[name="ward_name"]'),
            township: form.querySelector('[name="township_name"]'),
            village: form.querySelector('[name="village_name"]'),
            settlement: form.querySelector('[name="settlement_name"]'),
            lat: form.querySelector('[name="latitude"]'),
            lng: form.querySelector('[name="longitude"]'),
            placeId: form.querySelector('[name="google_place_id"]'),
            formattedAddress: form.querySelector('[name="formatted_address"]'),
            confirmed: form.querySelector('[name="location_confirmed"]'),
            granularity: form.querySelector('[name="location_granularity"]'),
            geminiVerified: form.querySelector('[name="gemini_verified"]'),
            geminiNote: form.querySelector('[name="gemini_verification_note"]'),
          }),
        });
      }
    }
  }

  function renderSettingsTabContent(tab, { u, s, p, n, ed, emp, hh, data }) {
    if (tab === 'account') {
      return `
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">A. Account &amp; Personal Profile</h2>
            <span class="status-badge-pill verified">${esc(u.system_uid || 'SNK-USR')}</span>
          </div>
          <form id="settings-account-form" class="stack-sm">
            <div class="form-grid">
              <label>First Name<input name="first_name" value="${esc(u.first_name || '')}" required></label>
              <label>Middle Name (Optional)<input name="middle_name" value="${esc(u.middle_name || '')}"></label>
            </div>
            <div class="form-grid">
              <label>Surname<input name="surname" value="${esc(u.surname || '')}" required></label>
              <label>Display Name<input name="display_name" value="${esc(u.display_name || u.name || '')}"></label>
            </div>
            <div class="form-grid">
              <label>Mobile Number<input name="phone" value="${esc(u.phone || '')}" required></label>
              <label>Alternative Contact<input name="alt_phone" value="${esc(u.alt_phone || '')}"></label>
            </div>
            <div class="form-grid">
              <label>Date of Birth<input type="date" name="date_of_birth" value="${esc(u.date_of_birth || '')}"></label>
              <label>Gender
                <select name="gender">
                  <option value="prefer_not_to_say" ${u.gender === 'prefer_not_to_say' ? 'selected' : ''}>Prefer not to say</option>
                  <option value="female" ${u.gender === 'female' ? 'selected' : ''}>Female</option>
                  <option value="male" ${u.gender === 'male' ? 'selected' : ''}>Male</option>
                  <option value="non_binary" ${u.gender === 'non_binary' ? 'selected' : ''}>Non-binary / Other</option>
                </select>
              </label>
            </div>
            <label>Nationality<input name="nationality" value="${esc(u.nationality || u.country_name || '')}"></label>
            <label>About Me / Community Bio
              <textarea name="bio" rows="3" maxlength="1200" placeholder="Share your community focus, skills, or support story...">${esc(u.bio || '')}</textarea>
            </label>
            <button type="submit" class="btn-teal">Save Account Changes</button>
          </form>
        </div>
      `;
    }
    if (tab === 'identity') {
      const iv = data.identity_verification || {};
      return `
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">B. Identity &amp; Verification Status</h2>
            <span class="status-badge-pill ${esc(u.verification_status)}">${esc(u.verification_status)}</span>
          </div>
          <p class="meta-line">System ID: <strong>${esc(u.system_uid)}</strong> · Privilege Tier: <strong>${esc(u.account_privilege_tier || 'standard_adult')}</strong>${u.age !== null && u.age !== undefined ? ` · Age: <strong>${u.age}</strong>` : ''}</p>
          <div class="stack-sm" style="margin-top:10px">
            ${(data.identifiers || []).map((idRec) => `
              <div class="row-card">
                <div>
                  <strong>${esc(idRec.id_type)}</strong> · Masked Ref: <code class="tabular">${esc(idRec.id_masked)}</code>
                  <div class="meta-line">${esc(idRec.country_name)} · Submitted ${esc(idRec.created_at)}</div>
                </div>
                <span class="status-badge-pill ${esc(idRec.verification_status)}">${esc(idRec.verification_status)}</span>
              </div>
            `).join('') || '<p class="meta-line">No national ID document stored yet. You can update verification evidence in My Profile & Bio.</p>'}
            ${iv.reason ? `<p class="meta-line" style="color:var(--red)">Reviewer Note: ${esc(iv.reason)}</p>` : ''}
          </div>
          <hr style="margin:14px 0;opacity:0.2">
          <h3 class="card-title">Safe Private Document Upload (PDF, JPG, PNG · Max 5 MB)</h3>
          <p class="meta-line">Files are verified by actual content (magic bytes), stored privately outside public web folders under random names, and accessible only to you and authorised administrators.</p>
          <form id="safe-upload-form" class="stack-sm" style="margin-top:8px">
            <div class="form-grid">
              <label>Document Category
                <select name="category">
                  <option value="id_document">ID / Birth Certificate Proof</option>
                  <option value="proof_of_need">Proof of Need / Residence</option>
                  <option value="delivery_proof">Delivery Proof</option>
                  <option value="safety_evidence">Confidential Safety Evidence</option>
                </select>
              </label>
              <label>Choose File (PDF, JPG, PNG ≤ 5 MB)
                <input type="file" id="safe-upload-file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" required>
              </label>
            </div>
            <div><button type="submit" class="btn-teal">Upload Securely</button></div>
          </form>
          <div id="settings-uploads-list" style="margin-top:10px"></div>
        </div>
      `;
    }
    if (tab === 'household') {
      return `
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">C. Household &amp; Family Summary</h2>
            <button type="button" class="btn-gold" data-jump-view="household">Open Full Household &amp; Dependants Console</button>
          </div>
          ${u.is_minor ? `
            <p class="meta-line">Minor account protection active. Parent/guardian settings are managed by your linked guardian and verified administrators.</p>
          ` : hh && hh.household_uid ? `
            <p class="meta-line">Household ID: <strong>${esc(hh.household_uid)}</strong> · Children Linked: <strong>${(hh.children || []).length}</strong></p>
            <form id="settings-hh-form" class="stack-sm" style="margin-top:8px">
              <div class="form-grid">
                <label>Household Size<input type="number" name="household_size" min="1" value="${Number(hh.household_size || 1)}"></label>
                <label>Adults Count<input type="number" name="adults_count" min="1" value="${Number(hh.adults_count || 1)}"></label>
              </div>
              <div class="form-grid">
                <label>Unemployed Adults<input type="number" name="unemployed_members" min="0" value="${Number(hh.unemployed_members || 0)}"></label>
                <label>Students in Household<input type="number" name="students_in_household" min="0" value="${Number(hh.students_in_household || 0)}"></label>
              </div>
              <label>What support does your household need?
                <select name="support_needs">
                  ${['food','clothing','other','prefer_not_to_say'].map((value) => {
                    const legacy = hh.needs_food_assistance === true ? 'food' : hh.needs_food_assistance === false ? 'other' : 'prefer_not_to_say';
                    const selected = hh.support_needs || hh.supportNeeds || legacy;
                    const labels = { food: 'Food support', clothing: 'Clothing / clothes', other: 'Other support', prefer_not_to_say: 'Prefer not to say' };
                    return `<option value="${value}" ${selected === value ? 'selected' : ''}>${labels[value]}</option>`;
                  }).join('')}
                </select>
              </label>
              <button type="submit" class="btn-teal">Save Household Summary</button>
            </form>
          ` : `<p class="meta-line">No household profile yet. Use the Household & Dependants console to set up your household or add children.</p>`}
        </div>
      `;
    }
    if (tab === 'education') {
      return `
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">D. Education &amp; School Enrollment</h2>
            <span class="status-badge-pill ${esc(ed.verification_status || 'unverified')}">${esc(ed.verification_status || 'Not set')}</span>
          </div>
          <form id="settings-edu-form" class="stack-sm">
            <div class="form-grid">
              <label>Education Category
                <select name="education_category">
                  <option value="primary" ${ed.education_category === 'primary' ? 'selected' : ''}>Primary School</option>
                  <option value="secondary" ${ed.education_category === 'secondary' ? 'selected' : ''}>Secondary / High School</option>
                  <option value="tertiary" ${ed.education_category === 'tertiary' ? 'selected' : ''}>Tertiary (University / College / TVET)</option>
                </select>
              </label>
              <label>Institution Subtype
                <select name="institution_subtype">
                  ${['Public', 'Private', 'University', 'TVET', 'College', 'Other'].map((st) => `<option value="${st}" ${ed.institution_subtype === st ? 'selected' : ''}>${st}</option>`).join('')}
                </select>
              </label>
            </div>
            <label>School / College / University Name<input name="institution_name" value="${esc(ed.institution_name || '')}" placeholder="e.g. University of Mpumalanga"></label>
            <div class="form-grid">
              <label>Grade / Year / Level<input name="grade_or_level" value="${esc(ed.grade_or_level || '')}" placeholder="e.g. Grade 11 or Year 2"></label>
              <label>Field / Course<input name="field_of_study" value="${esc(ed.field_of_study || '')}" placeholder="e.g. Education, Engineering"></label>
            </div>
            <div class="form-grid">
              <label>Student Number<input name="student_number" value="${esc(ed.student_number || '')}"></label>
              <label>Institution Email<input type="email" name="institution_email" value="${esc(ed.institution_email || '')}"></label>
            </div>
            <button type="submit" class="btn-teal">Save Education Details (Submits for Verification)</button>
          </form>
        </div>
      `;
    }
    if (tab === 'employment') {
      return `
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">E. Work &amp; Educational Staff Roles</h2>
            <span class="status-badge-pill ${esc(emp.verification_status || 'unverified')}">${esc(emp.verification_status || 'Not set')}</span>
          </div>
          <form id="settings-emp-form" class="stack-sm">
            <div class="form-grid">
              <label>Employment Status
                <select name="employment_status">
                  <option value="employed" ${emp.employment_status === 'employed' ? 'selected' : ''}>Employed</option>
                  <option value="self_employed" ${emp.employment_status === 'self_employed' ? 'selected' : ''}>Self-Employed</option>
                  <option value="unemployed" ${emp.employment_status === 'unemployed' ? 'selected' : ''}>Unemployed / Looking</option>
                </select>
              </label>
              <label>Occupation / Title<input name="occupation" value="${esc(emp.occupation || '')}" placeholder="e.g. Teacher, Nurse, Driver"></label>
            </div>
            <label>Employer Name<input name="employer_name" value="${esc(emp.employer_name || '')}"></label>
            <label class="consent-row">
              <input type="checkbox" name="works_at_school" ${emp.works_at_school ? 'checked' : ''}>
              <span>I work at a school, college, or university</span>
            </label>
            <div class="form-grid">
              <label>Educational Staff Role
                <select name="education_role_type">
                  ${['Teacher', 'Lecturer', 'School administrator', 'Principal', 'Teaching assistant', 'Support staff', 'Security personnel', 'Cleaner', 'Other educational employee'].map((r) => `<option value="${r}" ${emp.education_role_type === r ? 'selected' : ''}>${r}</option>`).join('')}
                </select>
              </label>
              <label>School / University Where Employed<input name="institution_name" value="${esc(emp.institution_name || '')}"></label>
            </div>
            <button type="submit" class="btn-teal">Save Employment Details</button>
          </form>
        </div>
      `;
    }
    if (tab === 'location') {
      const latVal = u.gps_lat !== null && u.gps_lat !== undefined && u.gps_lat !== '' ? String(u.gps_lat) : '';
      const lngVal = u.gps_lng !== null && u.gps_lng !== undefined && u.gps_lng !== '' ? String(u.gps_lng) : '';
      return `
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">F. Country, Province &amp; Manual Ward / Township / Village</h2>
            <span class="status-badge-pill ${u.location_confirmed || u.gemini_verified ? 'verified' : 'pending_verification'}">
              ${u.location_confirmed && u.gemini_verified ? 'Maps + Gemini Verified' : u.location_confirmed ? 'Google Maps Confirmed' : u.gemini_verified ? 'Gemini Verified' : 'Unconfirmed Pin'}
            </span>
          </div>
          <form id="settings-location-form" class="stack-sm">
            <input type="hidden" name="latitude" value="${esc(latVal)}">
            <input type="hidden" name="longitude" value="${esc(lngVal)}">
            <input type="hidden" name="google_place_id" value="${esc(u.google_place_id || '')}">
            <input type="hidden" name="formatted_address" value="${esc(u.formatted_address || '')}">
            <input type="hidden" name="location_confirmed" value="${u.location_confirmed ? '1' : '0'}">
            <input type="hidden" name="location_granularity" value="${esc(u.location_granularity || '')}">
            <input type="hidden" name="gemini_verified" value="${u.gemini_verified ? '1' : '0'}">
            <input type="hidden" name="gemini_verification_note" value="${esc(u.gemini_verification_note || '')}">
            <div class="form-grid">
              <label>Country of Residence (Any Case)<input name="country_name" value="${esc(u.country_name || 'South Africa')}" required></label>
              <label>Province / County / Region<input name="province_name" value="${esc(u.province_name || '')}" required></label>
            </div>
            <div class="form-grid">
              <label>District / Municipality<input name="district_name" value="${esc(u.district_name || '')}"></label>
              <label>Ward (Manual)<input name="ward_name" value="${esc(u.ward_name || '')}" placeholder="e.g. Ward 4"></label>
            </div>
            <div class="form-grid">
              <label>Township (Manual)<input name="township_name" value="${esc(u.township_name || '')}" placeholder="e.g. Matsulu"></label>
              <label>Village (Manual)<input name="village_name" value="${esc(u.village_name || '')}" placeholder="e.g. KaNyamazane"></label>
            </div>
            <label>Primary Settlement / Community Name<input name="settlement_name" value="${esc(u.settlement_name || '')}" placeholder="e.g. Matsulu Ward 4"></label>
            <div id="settings-gmaps-confirm-mount"></div>
            <button type="submit" class="btn-teal">Save Location &amp; Confirmed Pin</button>
          </form>
        </div>
      `;
    }
    if (tab === 'privacy') {
      return `
        <div class="card">
          <div class="card-header"><h2 class="card-title">G. Privacy, Security &amp; Active Sessions</h2></div>
          <div class="stack-sm">
            ${[
              ['show_profile_to_community', 'Show public display name in community hub'],
              ['show_bio_publicly', 'Allow my bio & skills summary to be visible'],
              ['allow_donor_demographic_matching', 'Allow anonymous aggregate matching with donors'],
              ['hide_exact_address_from_public', 'Strictly hide exact home address from public maps'],
            ].map(([k, lbl]) => `
              <label class="toggle-switch-row">
                <span>${esc(lbl)}</span>
                <input type="checkbox" data-priv-key="${k}" ${p[k] ? 'checked' : ''}>
              </label>
            `).join('')}
            <button type="button" id="save-priv-btn" class="btn-teal">Save Privacy Settings</button>
          </div>
        </div>

        <div class="card">
          <h3 class="card-title">Change Password &amp; Two-Factor Authentication</h3>
          <form id="settings-pwd-form" class="stack-sm" style="margin-top:8px">
            <div class="form-grid">
              <label>Current Password<input type="password" name="current_password" required></label>
              <label>New Password (8+ chars)<input type="password" name="new_password" minlength="8" required></label>
            </div>
            <button type="submit" class="btn-gold">Update Password</button>
          </form>
          <label class="toggle-switch-row" style="margin-top:12px">
            <span>Enable Two-Factor Authentication (2FA)</span>
            <input type="checkbox" id="settings-2fa-toggle" ${s.two_factor_enabled ? 'checked' : ''}>
          </label>
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Active Devices &amp; Recent Account Activity</h3>
            <button type="button" id="logout-other-devices-btn" class="btn-subtle">Log Out Other Devices</button>
          </div>
          ${(data.sessions || []).map((sess) => `
            <div class="meta-line" style="margin-bottom:4px">
              ${sess.is_current ? '<strong>[Current Device]</strong> ' : ''}${esc(sess.device_label)} · ${esc(sess.ip_address)} · ${sess.active ? 'Active' : 'Signed out'} (${esc(sess.last_seen_at)})
            </div>
          `).join('')}
          <div style="margin-top:12px">
            <strong style="font-size:0.86rem">POPIA "My Data" Rights</strong>
            <div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap">
              <button type="button" class="btn-teal" data-settings-export="csv">Download My Data (CSV)</button>
              <button type="button" class="btn-subtle" data-settings-export="excel">Download Excel (.xls)</button>
              <button type="button" class="btn-subtle" data-settings-export="pdf">Download PDF (Watermarked)</button>
              <button type="button" id="request-correction-btn" class="btn-gold">Correct My Data</button>
              <button type="button" id="request-deletion-btn" class="btn-subtle" style="color:var(--red)">Delete My Data (Admin Review)</button>
            </div>
          </div>
          ${s.deletion_requested_at ? `<p class="meta-line" style="color:var(--red);margin-top:6px">Deletion review requested on ${esc(s.deletion_requested_at)}</p>` : ''}
          <div id="settings-popia-list" style="margin-top:8px"></div>
          <hr style="margin:12px 0;opacity:0.2">
          <strong style="font-size:0.85rem">Recent Account Activity Log</strong>
          <div id="settings-activity-wrap" style="margin-top:6px">
            ${(() => {
              const pg = core().paginateList(data.activity_logs || [], 'settings_activity', 15);
              if (!pg.total) return '<p class="meta-line">No recent activity logged yet.</p>';
              return pg.slice.map((a) => `<div class="meta-line">${esc(a.created_at)} · <strong>${esc(a.action)}</strong> — ${esc(a.summary)}</div>`).join('')
                + core().renderPaginationBar(pg, 'settings_activity');
            })()}
          </div>
        </div>
      `;
    }
    if (tab === 'opp_prefs') {
      return `<div id="settings-opp-prefs-mount"></div>`;
    }
    if (tab === 'notifications') {
      const items = [
        ['email_notifications', 'Email Notifications'],
        ['sms_notifications', 'SMS Alerts'],
        ['in_app_notifications', 'In-App Live Notifications'],
        ['verification_updates', 'Identity & Institution Verification Updates'],
        ['assistance_request_updates', 'Assistance Request Status Updates'],
        ['donation_matching_alerts', 'Donation & Resource Matching Alerts'],
        ['household_guardian_alerts', 'Household & Guardian Security Alerts'],
        ['school_institution_updates', 'School & Tertiary Institution Notices'],
        ['security_alerts', 'Login & Security Alerts'],
      ];
      return `
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">H. Notification Preferences</h2>
            <button type="button" class="btn-subtle" data-jump-view="notifications">Open Notification Centre</button>
          </div>
          <div class="stack-sm">
            ${items.map(([k, lbl]) => `
              <label class="toggle-switch-row">
                <span>${esc(lbl)}</span>
                <input type="checkbox" data-notif-key="${k}" ${n[k] ? 'checked' : ''}>
              </label>
            `).join('')}
            <button type="button" id="save-notif-btn" class="btn-teal">Save Notification Preferences</button>
          </div>
        </div>
      `;
    }
    if (tab === 'appearance') {
      return `
        <div class="card">
          <div class="card-header"><h2 class="card-title">I. Appearance, Language &amp; Accessibility</h2></div>
          <form id="settings-appearance-form" class="stack-sm">
            <div class="form-grid">
              <label>Theme Mode
                <select name="theme">
                  <option value="light" ${s.theme === 'light' ? 'selected' : ''}>Light Mode</option>
                  <option value="dark" ${s.theme === 'dark' ? 'selected' : ''}>Dark Mode</option>
                  <option value="system" ${s.theme === 'system' ? 'selected' : ''}>Match System Preference</option>
                </select>
              </label>
              <label>Font Size
                <select name="font_size">
                  <option value="small" ${s.font_size === 'small' ? 'selected' : ''}>Small (Compact)</option>
                  <option value="medium" ${s.font_size === 'medium' ? 'selected' : ''}>Medium (Standard)</option>
                  <option value="large" ${s.font_size === 'large' ? 'selected' : ''}>Large (High Readability)</option>
                </select>
              </label>
            </div>
            <label>Preferred Interface Language
              <select name="language">
                <option value="en" ${s.language === 'en' ? 'selected' : ''}>English</option>
                <option value="zu" ${s.language === 'zu' ? 'selected' : ''}>isiZulu</option>
                <option value="xh" ${s.language === 'xh' ? 'selected' : ''}>isiXhosa</option>
                <option value="af" ${s.language === 'af' ? 'selected' : ''}>Afrikaans</option>
                <option value="nso" ${s.language === 'nso' ? 'selected' : ''}>Sepedi</option>
                <option value="st" ${s.language === 'st' ? 'selected' : ''}>Sesotho</option>
                <option value="tn" ${s.language === 'tn' ? 'selected' : ''}>Setswana</option>
                <option value="ts" ${s.language === 'ts' ? 'selected' : ''}>Xitsonga</option>
                <option value="ss" ${s.language === 'ss' ? 'selected' : ''}>siSwati</option>
                <option value="ve" ${s.language === 've' ? 'selected' : ''}>Tshivenḓa</option>
                <option value="nr" ${s.language === 'nr' ? 'selected' : ''}>isiNdebele</option>
                <option value="sw" ${s.language === 'sw' ? 'selected' : ''}>Kiswahili</option>
                <option value="fr" ${s.language === 'fr' ? 'selected' : ''}>Français</option>
                <option value="ar" ${s.language === 'ar' ? 'selected' : ''}>العربية</option>
              </select>
            </label>
            <label class="toggle-switch-row">
              <span>Reduced Animations / Motion Accessibility</span>
              <input type="checkbox" name="reduced_animations" ${s.reduced_animations ? 'checked' : ''}>
            </label>
            <button type="submit" class="btn-teal">Apply &amp; Save Appearance</button>
          </form>
        </div>
      `;
    }
    return `
      <div class="card">
        <div class="card-header"><h2 class="card-title">J. Help, Support &amp; Safety Policies</h2></div>
        <p class="meta-line">Need assistance with verification, guardian transfers, duplicate alerts, or community protection?</p>
        <form id="settings-support-form" class="stack-sm" style="margin-top:8px">
          <label>Topic
            <select name="category">
              <option value="verification">Identity / School Verification</option>
              <option value="guardian">Parent / Guardian Link Support</option>
              <option value="safety">Report Abuse or Scam</option>
              <option value="general">General Technical Support</option>
            </select>
          </label>
          <label>Subject<input name="subject" required placeholder="Brief summary"></label>
          <label>Message<textarea name="message" rows="3" required placeholder="Describe how our team can assist..."></textarea></label>
          <button type="submit" class="btn-teal">Submit Support Request</button>
        </form>
        ${(data.support_tickets || []).length ? `
          <div style="margin-top:12px">
            <strong>Your Recent Support Tickets</strong>
            ${data.support_tickets.map((t) => `<div class="meta-line">#${t.id} · ${esc(t.subject)} (${esc(t.status)})</div>`).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }

  function bindSettingsActions(container, ctx) {
    container.querySelectorAll('[data-jump-view]').forEach((b) => {
      b.addEventListener('click', () => core().switchView(b.dataset.jumpView));
    });

    container.querySelector('#settings-account-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = Object.fromEntries(new FormData(e.target));
      try {
        const res = await core().api('/api/settings/account', { method: 'PATCH', body: JSON.stringify(payload) });
        core().state.user = res.user;
        core().updateUserChrome();
        cachedSettingsData.user = res.user;
        cachedSettingsData.profile_completion = res.profile_completion;
        core().toast('Account details saved.');
        paintSettings(container, cachedSettingsData);
      } catch (err) { core().toast(err.message); }
    });

    container.querySelector('#settings-location-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = Object.fromEntries(new FormData(e.target));
      payload.location_confirmed = payload.location_confirmed === '1' || payload.location_confirmed === 'true';
      payload.gemini_verified = payload.gemini_verified === '1' || payload.gemini_verified === 'true';
      try {
        const res = await core().api('/api/settings/account', { method: 'PATCH', body: JSON.stringify(payload) });
        core().state.user = res.user;
        core().updateUserChrome();
        cachedSettingsData.user = res.user;
        cachedSettingsData.profile_completion = res.profile_completion;
        await core().refreshDashboard?.();
        core().toast(payload.location_confirmed || payload.gemini_verified ? 'Confirmed location saved.' : 'Location updated.');
        paintSettings(container, cachedSettingsData);
      } catch (err) { core().toast(err.message); }
    });

    container.querySelector('#settings-hh-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target));
      try {
        const res = await core().api('/api/household', { method: 'PUT', body: JSON.stringify(fd) });
        cachedSettingsData.household = res.household;
        core().toast('Household summary updated.');
      } catch (err) { core().toast(err.message); }
    });

    container.querySelector('#settings-edu-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target));
      try {
        const res = await core().api('/api/settings/education', { method: 'PUT', body: JSON.stringify(fd) });
        cachedSettingsData.education = [res.education];
        cachedSettingsData.profile_completion = res.profile_completion;
        core().toast('Education details saved (Pending verification).');
        paintSettings(container, cachedSettingsData);
      } catch (err) { core().toast(err.message); }
    });

    container.querySelector('#settings-emp-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const payload = Object.fromEntries(fd);
      payload.works_at_school = Boolean(e.target.querySelector('[name="works_at_school"]')?.checked);
      try {
        const res = await core().api('/api/settings/employment', { method: 'PUT', body: JSON.stringify(payload) });
        cachedSettingsData.employment = [res.employment];
        cachedSettingsData.profile_completion = res.profile_completion;
        core().toast('Employment details saved.');
        paintSettings(container, cachedSettingsData);
      } catch (err) { core().toast(err.message); }
    });

    container.querySelector('#save-priv-btn')?.addEventListener('click', async () => {
      const privacy = {};
      container.querySelectorAll('[data-priv-key]').forEach((cb) => { privacy[cb.dataset.privKey] = cb.checked; });
      try {
        const res = await core().api('/api/settings/preferences', { method: 'PATCH', body: JSON.stringify({ privacy }) });
        cachedSettingsData.privacy = res.privacy;
        core().toast('Privacy preferences saved.');
      } catch (err) { core().toast(err.message); }
    });

    container.querySelector('#settings-pwd-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = Object.fromEntries(new FormData(e.target));
      try {
        await core().api('/api/settings/password', { method: 'POST', body: JSON.stringify(payload) });
        e.target.reset();
        core().toast('Password updated successfully.');
      } catch (err) { core().toast(err.message); }
    });

    container.querySelector('#settings-2fa-toggle')?.addEventListener('change', async (e) => {
      try {
        const res = await core().api('/api/settings/2fa', { method: 'POST', body: JSON.stringify({ enabled: e.target.checked }) });
        cachedSettingsData.settings = res.settings;
        core().toast(`Two-factor authentication ${res.settings.two_factor_enabled ? 'enabled' : 'disabled'}.`);
      } catch (err) { core().toast(err.message); }
    });

    container.querySelector('#logout-other-devices-btn')?.addEventListener('click', async () => {
      try {
        const res = await core().api('/api/settings/sessions/logout-others', { method: 'POST', body: '{}' });
        core().toast(`Signed out ${res.revoked_count} other session(s).`);
        renderSettings(container);
      } catch (err) { core().toast(err.message); }
    });

    container.querySelectorAll('[data-settings-export]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const fmt = btn.dataset.settingsExport;
        const ext = fmt === 'excel' ? 'xlsx' : fmt;
        core().downloadExportFile(`/api/settings/export?format=${encodeURIComponent(fmt)}`, {
          filename: `sisonke-my-data-${ctx.u.system_uid || 'export'}.${ext}`,
        });
      });
    });

    core().bindPagination(container.querySelector('#settings-activity-wrap'), () => {
      paintSettings(container, cachedSettingsData);
    });

    container.querySelector('#request-correction-btn')?.addEventListener('click', () => {
      core().openModal(
        'POPIA — Request Data Correction',
        `<form class="stack-sm">
          <p class="meta-line" style="margin:0">Tell us which personal record is inaccurate so an Administrator can review and correct it safely.</p>
          <label>Field / Record to Correct<input name="field" required placeholder="e.g. Display name, province, household size"></label>
          <label>Corrected Value<input name="proposed_value" required placeholder="Enter accurate details"></label>
          <label>Reason / Note<textarea name="reason" rows="2" placeholder="Optional explanation"></textarea></label>
          <button type="submit" class="btn-gold">Submit Correction Request</button>
        </form>`,
        async (formData) => {
          await core().api('/api/settings/correction-request', { method: 'POST', body: JSON.stringify(formData) });
          core().toast('Data correction request submitted for review.');
          loadPopiaRequests(container);
        }
      );
    });

    container.querySelector('#request-deletion-btn')?.addEventListener('click', async () => {
      try {
        const res = await core().api('/api/settings/delete-request', { method: 'POST', body: JSON.stringify({ reason: 'User requested POPIA account deletion/anonymisation' }) });
        cachedSettingsData.settings = res.settings;
        core().toast('POPIA deletion request queued for Admin review.');
        paintSettings(container, cachedSettingsData);
      } catch (err) { core().toast(err.message); }
    });

    container.querySelector('#safe-upload-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fileInput = container.querySelector('#safe-upload-file');
      const file = fileInput?.files?.[0];
      const submitBtn = e.target.querySelector('button[type="submit"]');
      if (!file) return core().toast('Select a PDF, JPG, or PNG file first.');
      if (file.size > 5 * 1024 * 1024) return core().toast('File exceeds the 5 MB limit.');
      if (submitBtn) submitBtn.disabled = true;
      try {
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Failed to read selected file.'));
          reader.readAsDataURL(file);
        });
        const category = e.target.elements.category?.value || 'proof_of_need';
        await core().api('/api/uploads/proof', {
          method: 'POST',
          body: JSON.stringify({ filename: file.name, category, content_base64: dataUrl }),
        });
        e.target.reset();
        core().toast('Document uploaded and stored privately.');
        loadSafeUploads(container);
      } catch (err) {
        core().toast(err.message);
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });

    container.querySelector('#save-notif-btn')?.addEventListener('click', async () => {
      const notifications = {};
      container.querySelectorAll('[data-notif-key]').forEach((cb) => { notifications[cb.dataset.notifKey] = cb.checked; });
      try {
        const res = await core().api('/api/settings/preferences', { method: 'PATCH', body: JSON.stringify({ notifications }) });
        cachedSettingsData.notifications = res.notifications;
        core().toast('Notification preferences saved.');
      } catch (err) { core().toast(err.message); }
    });

    container.querySelector('#settings-appearance-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const settings = {
        theme: fd.get('theme'),
        font_size: fd.get('font_size'),
        language: fd.get('language'),
        reduced_animations: Boolean(e.target.querySelector('[name="reduced_animations"]')?.checked),
      };
      try {
        const res = await core().api('/api/settings/preferences', { method: 'PATCH', body: JSON.stringify({ settings }) });
        cachedSettingsData.settings = res.settings;
        applyLiveAppearance(res.settings);
        core().toast('Appearance & accessibility preferences applied.');
      } catch (err) { core().toast(err.message); }
    });

    container.querySelector('#settings-support-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = Object.fromEntries(new FormData(e.target));
      try {
        await core().api('/api/support/ticket', { method: 'POST', body: JSON.stringify(payload) });
        core().toast('Support ticket submitted.');
        renderSettings(container);
      } catch (err) { core().toast(err.message); }
    });
  }

  async function loadSafeUploads(container) {
    const box = container.querySelector('#settings-uploads-list');
    if (!box) return;
    try {
      const res = await core().api('/api/uploads');
      const files = res.files || [];
      box.innerHTML = files.length
        ? files.map((f) => `
            <div class="row-card" style="margin-bottom:6px">
              <div>
                <strong>${esc(f.original_name)}</strong> <span class="meta-line">(${esc(f.category.replace(/_/g, ' '))} · ${Math.max(1, Math.round(f.size_bytes / 1024))} KB)</span>
                <div class="meta-line">Ref: <code>${esc(f.id)}</code> · Uploaded ${esc(String(f.created_at).slice(0, 10))}</div>
              </div>
              <a class="btn-subtle" href="/api/uploads/${esc(f.id)}" target="_blank" rel="noopener noreferrer">Open Private Copy</a>
            </div>
          `).join('')
        : '<p class="meta-line">No data yet — no private documents uploaded.</p>';
    } catch {
      box.innerHTML = '';
    }
  }

  async function loadPopiaRequests(container) {
    const box = container.querySelector('#settings-popia-list');
    if (!box) return;
    try {
      const res = await core().api('/api/settings/popia-requests');
      const list = res.requests || [];
      if (!list.length) {
        box.innerHTML = '<p class="meta-line" style="margin:6px 0 0">No data yet.</p>';
        return;
      }
      box.innerHTML = `
        <strong style="font-size:0.83rem">Your POPIA Data Requests</strong>
        ${list.map((r) => `
          <div class="meta-line" style="margin-top:4px">
            <strong>${esc(r.type.toUpperCase())}</strong> · Status: <strong>${esc(r.status)}</strong>
            ${r.field ? ` (${esc(r.field)} → "${esc(r.proposed_value)}")` : ''}
            ${r.admin_note ? ` — Admin note: ${esc(r.admin_note)}` : ''}
          </div>
        `).join('')}
      `;
    } catch {}
  }

  async function renderHouseholdView(container) {
    container.innerHTML = `<div class="card"><p style="margin:0">Loading Household &amp; Dependants Dashboard...</p></div>`;
    try {
      const res = await core().api('/api/household');
      const hh = res.household;
      if (res.is_minor) {
        container.innerHTML = `<div class="card"><h2 class="card-title">Minor Account Protection</h2><p class="meta-line">Under-18 accounts cannot manage dependants or modify guardian links directly.</p></div>`;
        return;
      }
      const children = hh?.children || [];
      const releaseRequests = Array.isArray(res.release_requests) ? res.release_requests : [];
      const pendingReleases = releaseRequests.filter((r) => r.status === 'pending');
      container.innerHTML = `
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Household &amp; Dependants Dashboard</h2>
              <div class="meta-line">${hh ? `Household ID: <strong>${esc(hh.household_uid)}</strong> · ${esc(hh.community_name || hh.province_or_region)}, ${esc(hh.country_name)}` : 'No data yet — set up your household & linked dependants'}</div>
            </div>
            <button type="button" id="hh-open-add-child-btn" class="btn-gold">+ Add Child / Dependant</button>
          </div>
          ${hh ? `
            <div class="kpi-strip">
              <div class="kpi-card"><span class="kpi-value tabular">${Number(hh.household_size || 1)}</span><span class="kpi-label">Household size</span></div>
              <div class="kpi-card"><span class="kpi-value tabular">${children.length}</span><span class="kpi-label">Registered dependants</span></div>
              <div class="kpi-card"><span class="kpi-value tabular">${Number(hh.students_in_household || 0)}</span><span class="kpi-label">Students in home</span></div>
              <div class="kpi-card"><span class="kpi-value tabular">${({ food: 'Food', clothing: 'Clothing', other: 'Other', prefer_not_to_say: 'Not shared' })[hh.support_needs || hh.supportNeeds] || (hh.needs_food_assistance === true ? 'Food' : hh.needs_food_assistance === false ? 'Other' : 'Not shared')}</span><span class="kpi-label">Household support need</span></div>
            </div>
          ` : '<p class="meta-line" style="margin:6px 0 0">No data yet.</p>'}
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Dependant Account Release Requests (${pendingReleases.length} pending)</h3>
              <div class="meta-line">When someone attempts to register an independent account using a child/dependant ID linked to your household, access is denied until you approve releasing them.</div>
            </div>
          </div>
          <div id="hh-release-requests-list">
            ${releaseRequests.length ? releaseRequests.map((rr) => `
              <article class="row-card" style="margin-bottom:10px">
                <div class="row-card-main">
                  <strong>${esc(rr.child_name || 'Linked Dependant')}</strong>
                  <span class="meta-line">(${esc(rr.reference_number || '')} · ID ${esc(rr.child_id_masked || '****')})</span>
                  <div class="meta-line">Requested: ${esc(String(rr.created_at || '').slice(0, 16).replace('T', ' '))}${rr.requester_label ? ` · Ref: ${esc(rr.requester_label)}` : ''}</div>
                  ${rr.decision_note ? `<div class="meta-line">${esc(rr.decision_note)}</div>` : ''}
                </div>
                <div class="action-row-inline">
                  ${rr.status === 'pending'
                    ? `<button type="button" class="btn-gold" data-release-respond="${rr.id}" data-decision="accept">Accept &amp; Release Dependant</button>
                       <button type="button" class="btn-subtle" data-release-respond="${rr.id}" data-decision="decline">Decline</button>`
                    : `<span class="status-badge-pill ${esc(rr.status === 'accepted' ? 'verified' : 'rejected')}">${esc(rr.status)}</span>`}
                </div>
              </article>
            `).join('') : '<p class="meta-line" style="margin:0">No data yet.</p>'}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Registered Children &amp; Guardian Links (${children.length})</h3>
          </div>
          <div id="hh-children-list"></div>
        </div>
      `;

      container.querySelectorAll('[data-release-respond]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const reqId = Number(btn.dataset.releaseRespond);
          const decision = btn.dataset.decision;
          btn.disabled = true;
          try {
            const out = await core().api(`/api/household/release-requests/${reqId}/respond`, {
              method: 'POST',
              body: JSON.stringify({ decision }),
            });
            core().toast(out.message || (decision === 'accept'
              ? 'Dependant released. They can now create their own independent account.'
              : 'Release request declined.'));
            await renderHouseholdView(container);
            core().refreshDashboard?.();
          } catch (err) {
            core().toast(err.message || 'Could not process release request.');
            btn.disabled = false;
          }
        });
      });

      const paintChildren = () => {
        const box = container.querySelector('#hh-children-list');
        if (!box) return;
        const pg = core().paginateList(children, 'hh_children', 15);
        box.innerHTML = pg.total ? pg.slice.map((c) => `
          <article class="row-card" style="margin-bottom:10px">
            <div class="row-card-main">
              <strong>${esc(c.full_name)}</strong> <span class="meta-line">(${esc(c.child_system_uid)} · Age ${c.age ?? '?'})</span>
              <div class="meta-line">School: <strong>${esc(c.school_name || 'Not enrolled')}</strong> · Grade/Level: ${esc(c.grade_or_level || 'N/A')}</div>
              <div class="meta-line">ID Verification: ${esc(c.national_id_masked)} · Method: <strong>${esc(c.verification_method)}</strong></div>
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end">
              <span class="status-badge-pill ${esc(c.verification_status)}">${esc(c.verification_status)}</span>
              <button type="button" class="btn-subtle" data-edit-child="${c.id}">Edit School</button>
              <button type="button" class="btn-subtle" data-add-guardian-for="${c.id}">Secondary Guardian</button>
            </div>
          </article>
        `).join('') + core().renderPaginationBar(pg, 'hh_children')
          : '<p class="meta-line" style="margin:0">No data yet — no children registered under this household.</p>';

        core().bindPagination(box, paintChildren);
        box.querySelectorAll('[data-edit-child]').forEach((b) => {
          b.addEventListener('click', () => {
            const child = children.find((x) => x.id === Number(b.dataset.editChild));
            if (!child) return;
            core().openModal(
              `Update School Info — ${child.full_name}`,
              `<form class="stack-sm">
                <label>School Name<input name="school_name" value="${esc(child.school_name || '')}"></label>
                <label>Grade / Level<input name="grade_or_level" value="${esc(child.grade_or_level || '')}"></label>
                <button type="submit" class="btn-teal">Save Child School Update</button>
              </form>`,
              async (formData) => {
                await core().api(`/api/household/children/${child.id}`, { method: 'PATCH', body: JSON.stringify(formData) });
                core().toast('Child school record updated.');
                renderHouseholdView(container);
              }
            );
          });
        });
        box.querySelectorAll('[data-add-guardian-for]').forEach((b) => {
          b.addEventListener('click', () => {
            const childId = Number(b.dataset.addGuardianFor);
            core().openModal(
              'Request Secondary Guardian Link',
              `<form class="stack-sm">
                <label>Guardian Full Name<input name="nominee_name" required placeholder="Full name"></label>
                <label>Guardian Account Email (Optional)<input type="email" name="nominee_email" placeholder="email@example.org"></label>
                <label>Relationship<select name="relationship_type"><option value="parent">Parent</option><option value="legal_guardian">Legal Guardian</option><option value="caregiver">Caregiver</option></select></label>
                <button type="submit" class="btn-teal">Submit Guardian Request</button>
              </form>`,
              async (formData) => {
                await core().api('/api/household/guardian-request', { method: 'POST', body: JSON.stringify({ ...formData, child_id: childId }) });
                core().toast('Secondary guardian link submitted for review.');
              }
            );
          });
        });
      };
      paintChildren();

      container.querySelector('#hh-open-add-child-btn')?.addEventListener('click', () => openAddChildModal(container));
    } catch (err) {
      container.innerHTML = `<div class="card"><p style="color:var(--red);margin:0">${esc(err.message)}</p></div>`;
    }
  }

  function openAddChildModal(container) {
    core().openModal(
      'Add Child / Dependant',
      `<form class="stack-sm">
        <div class="form-grid">
          <label>First Name *<input name="first_name" required></label>
          <label>Middle Name<input name="middle_name"></label>
        </div>
        <div class="form-grid">
          <label>Surname *<input name="surname" required></label>
          <label>Date of Birth *<input type="date" name="date_of_birth" required></label>
        </div>
        <div class="form-grid">
          <label>School / ECD Name<input name="school_name" placeholder="e.g. Matsulu Primary"></label>
          <label>Grade / Level<input name="grade_or_level" placeholder="e.g. Grade 4"></label>
        </div>
        <label>Child Birth Cert / ID Number (Leave blank to use Guardian-Attested verification)
          <input name="national_id_number" placeholder="Optional if child has no ID document yet">
        </label>
        <button type="submit" class="btn-gold">Register Dependant</button>
      </form>`,
      async (formData) => {
        await core().api('/api/household/children', { method: 'POST', body: JSON.stringify(formData) });
        core().toast('Dependant added to your household.');
        renderHouseholdView(container);
      }
    );
  }

  window.SisonkeSettings = {
    renderSettings,
    renderHouseholdView,
    renderCompletionCard,
    applyLiveAppearance,
  };
})();
