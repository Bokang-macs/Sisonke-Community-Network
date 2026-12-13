/**
 * Sisonke Community Network
 * Multi-Step Guided Registration Wizard (5 Steps)
 * Handles African 54-country administrative schemas, DOB -> auto-age & minor protection,
 * life statuses, separate education & school employment, institution picker,
 * parent/guardian + multi-child repeater, draft saving, and contextual assistant.
 */
(function () {
  const DRAFT_KEY = 'sisonke_reg_draft_v1';
  const STEP_META = [
    { step: 1, title: '1. Identity', assistant: 'We collect your name, date of birth, and contact info to assign your unique Sisonke ID (SNK-USR), prevent duplicate accounts, and protect anyone under 18.' },
    { step: 2, title: '2. Location & Status', assistant: 'Different African nations use provinces, counties, states, or regions. Your current life status helps us connect you with relevant educational, youth, employment, or community resources.' },
    { step: 3, title: '3. School & Work', assistant: 'Student records and school employment (teachers, principals, support staff) are kept strictly separate so educational aid and staff directories stay accurate.' },
    { step: 4, title: '4. Family & Guardian', assistant: 'Adults may optionally add children under 18 (even without a national ID via guardian attestation) and household needs. Users under 18 must link a consenting parent or legal guardian.' },
    { step: 5, title: '5. Role & Verify', assistant: 'National ID numbers are hashed with one-way cryptographic protection on the server and never shown publicly. Verification helps stop scams before aid or donations move.' },
  ];

  const LIFE_STATUS_CHOICES = [
    ['primary_learner', 'Primary school learner'],
    ['secondary_learner', 'Secondary / High school learner'],
    ['college_student', 'College student'],
    ['tvet_student', 'TVET / Technical student'],
    ['university_student', 'University student'],
    ['employed', 'Employed'],
    ['self_employed', 'Self-employed'],
    ['unemployed', 'Unemployed'],
    ['looking_for_employment', 'Looking for employment'],
    ['not_studying_or_working', 'Not studying & not working'],
    ['both_studying_and_working', 'Both studying & working'],
    ['other', 'Other'],
  ];

  let currentStep = 1;
  let selectedStatuses = new Set();
  let childrenList = [];
  let isMinorUser = false;
  let computedAge = null;
  let countrySchema = null;

  function el(id) {
    return document.getElementById(id);
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function calcAge(dobStr) {
    if (!dobStr || !/^\d{4}-\d{2}-\d{2}$/.test(dobStr)) return null;
    const [y, m, d] = dobStr.split('-').map(Number);
    const now = new Date();
    let age = now.getUTCFullYear() - y;
    if (now.getUTCMonth() < m - 1 || (now.getUTCMonth() === m - 1 && now.getUTCDate() < d)) age -= 1;
    return age >= 0 && age <= 120 ? age : null;
  }

  function setStep(stepNum) {
    currentStep = Math.max(1, Math.min(5, Number(stepNum) || 1));
    document.querySelectorAll('#register-form .reg-step-pane').forEach((pane) => {
      pane.hidden = Number(pane.dataset.step) !== currentStep;
    });
    document.querySelectorAll('.reg-step-pill').forEach((pill) => {
      const s = Number(pill.dataset.stepBtn);
      pill.classList.toggle('is-active', s === currentStep);
      pill.classList.toggle('is-done', s < currentStep);
    });
    const fill = el('reg-progress-fill');
    if (fill) fill.style.width = `${(currentStep / 5) * 100}%`;

    const prevBtn = el('reg-prev-btn');
    const nextBtn = el('reg-next-btn');
    const submitBtn = el('reg-submit-btn');
    if (prevBtn) prevBtn.hidden = currentStep === 1;
    if (nextBtn) nextBtn.hidden = currentStep === 5;
    if (submitBtn) submitBtn.hidden = currentStep !== 5;

    if (currentStep === 5) {
      const areaInput = document.querySelector('#register-form input[name="physical_area"]');
      if (areaInput && !areaInput.value.trim()) {
        const settle = el('reg-settlement-name')?.value.trim();
        const prov = el('reg-province-input')?.value.trim();
        if (settle || prov) {
          areaInput.value = [settle, prov].filter(Boolean).join(', ');
        }
      }
      const idNum = el('reg-national-id-input')?.value.replace(/\s+/g, '').toUpperCase() || '';
      const last4 = el('reg-id-last4');
      if (last4 && !last4.value.trim() && idNum.length >= 4) {
        last4.value = idNum.slice(-4);
      }
    }

    const assistantText = el('reg-assistant-text');
    const meta = STEP_META.find((m) => m.step === currentStep);
    if (assistantText && meta) assistantText.textContent = meta.assistant;
  }

  const PLACE_TYPE_META = {
    village: { label: 'Village Name', placeholder: 'e.g. KaNyamazane' },
    township: { label: 'Township Name', placeholder: 'e.g. Soshanguve / Matsulu / Soweto' },
    ward: { label: 'Ward Name / Number', placeholder: 'e.g. Ward 4 or Ward 12' },
    suburb: { label: 'Suburb Name', placeholder: 'e.g. Sunnyside / Sandton' },
    settlement: { label: 'Settlement Name', placeholder: 'e.g. Enter your settlement name' },
  };

  function syncSelectedPlaceField() {
    const sType = el('reg-settlement-type')?.value || 'village';
    const meta = PLACE_TYPE_META[sType] || PLACE_TYPE_META.village;
    const lbl = el('reg-place-type-label');
    const inp = el('reg-settlement-name');
    if (lbl) lbl.textContent = meta.label;
    if (inp) inp.placeholder = meta.placeholder;

    const val = String(inp?.value || '').trim();
    if (el('reg-village-input')) el('reg-village-input').value = sType === 'village' ? val : '';
    if (el('reg-township-input')) el('reg-township-input').value = sType === 'township' ? val : '';
    if (el('reg-ward-input')) el('reg-ward-input').value = sType === 'ward' ? val : '';
  }

  function updatePasswordMatchUi() {
    const pwd = el('reg-password-input')?.value || '';
    const confirm = el('reg-password-confirm')?.value || '';
    const status = el('pwd-match-status');
    if (!status) return;
    if (!pwd && !confirm) {
      status.textContent = 'Must match password above';
      status.style.color = '';
      return;
    }
    if (!confirm) {
      status.textContent = 'Re-enter your password to confirm';
      status.style.color = '';
      return;
    }
    if (pwd === confirm) {
      status.textContent = '✓ Passwords match';
      status.style.color = 'var(--green, #269049)';
    } else {
      status.textContent = '✗ Passwords do not match';
      status.style.color = 'var(--red, #dc3e42)';
    }
  }

  function validateStep(stepNum) {
    const errEl = el('auth-error');
    const showErr = (msg) => {
      if (errEl) {
        errEl.textContent = msg;
        errEl.hidden = false;
        errEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    };
    if (errEl) errEl.hidden = true;

    if (stepNum === 1) {
      const first = el('reg-first-name')?.value.trim();
      const sur = el('reg-surname')?.value.trim();
      const email = el('reg-email-input')?.value.trim();
      const pwd = el('reg-password-input')?.value || '';
      const confirmPwd = el('reg-password-confirm')?.value || '';
      const phone = el('reg-phone-input')?.value.replace(/\D/g, '') || '';
      const dob = el('reg-dob-input')?.value || '';
      if (!first || !sur) { showErr('Enter your first name and surname.'); return false; }
      if (!dob || calcAge(dob) === null) { showErr('Enter a valid date of birth.'); return false; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '')) { showErr('Enter a valid email address.'); return false; }
      if (pwd.length < 8) { showErr('Password must be at least 8 characters.'); return false; }
      if (pwd !== confirmPwd) { showErr('Passwords do not match. Enter the same password twice.'); return false; }
      if (phone.length < 9) { showErr('Enter a valid mobile number (at least 9 digits).'); return false; }
    } else if (stepNum === 2) {
      const selCountry = el('reg-country-select')?.value || '';
      const manCountry = el('reg-country-manual')?.value.trim() || '';
      if (selCountry === '__other__' && !manCountry) {
        showErr('Enter your country name.');
        return false;
      }
      syncSelectedPlaceField();
      const prov = el('reg-province-input')?.value.trim();
      const sType = el('reg-settlement-type')?.value || 'village';
      const settle = el('reg-settlement-name')?.value.trim() || '';
      if (!prov || !settle) {
        const typeLabel = (PLACE_TYPE_META[sType]?.label || 'Place Name');
        showErr(`Enter your province/region and your ${typeLabel}.`);
        return false;
      }
      if (selectedStatuses.size !== 1) {
        showErr('Select 1 Current Life Status option.');
        return false;
      }
      if (selectedStatuses.has('other')) {
        const otherExplain = el('reg-life-status-other-text')?.value.trim() || '';
        if (otherExplain.length < 3) {
          showErr('Please explain your Current Life Status in the "Other" box.');
          return false;
        }
      }
    } else if (stepNum === 4 && isMinorUser) {
      const gName = el('reg-minor-guardian-name')?.value.trim();
      const gPhone = el('reg-minor-guardian-contact')?.value.replace(/\D/g, '') || '';
      const gConsent = el('reg-minor-guardian-consent')?.checked;
      if (!gName || gPhone.length < 7 || !gConsent) {
        showErr('Minors under 18 require parent/legal guardian details, contact number, and consent.');
        return false;
      }
    }
    return true;
  }

  function updateDobUi() {
    const dob = el('reg-dob-input')?.value || '';
    computedAge = calcAge(dob);
    isMinorUser = computedAge !== null && computedAge < 18;
    const badge = el('reg-age-badge');
    if (badge) {
      if (computedAge === null) {
        badge.hidden = true;
      } else {
        badge.hidden = false;
        badge.className = `reg-age-badge ${isMinorUser ? 'is-minor' : 'is-adult'}`;
        badge.textContent = isMinorUser
          ? `Age ${computedAge} · Minor Account (Parent/Guardian link required)`
          : `Age ${computedAge} · Adult Account`;
      }
    }

    const minorPanel = el('reg-minor-guardian-panel');
    const adultPanel = el('reg-adult-guardian-panel');
    if (minorPanel) minorPanel.hidden = !isMinorUser;
    if (adultPanel) adultPanel.hidden = isMinorUser;

    // Restrict donor option for minors
    const roleSelect = el('reg-role-select');
    if (roleSelect) {
      const donorOpt = roleSelect.querySelector('option[value="donor"]');
      if (donorOpt) donorOpt.disabled = isMinorUser;
      if (isMinorUser && roleSelect.value === 'donor') {
        roleSelect.value = 'community_member';
        roleSelect.dispatchEvent(new Event('change'));
      }
    }
  }

  function syncConditionalEduWork() {
    const arr = Array.from(selectedStatuses);
    const studying = arr.some((s) => ['primary_learner', 'secondary_learner', 'college_student', 'tvet_student', 'university_student', 'both_studying_and_working'].includes(s));
    const working = arr.some((s) => ['employed', 'self_employed', 'both_studying_and_working'].includes(s));
    const otherWrap = el('reg-life-status-other-wrap');
    if (otherWrap) otherWrap.hidden = !selectedStatuses.has('other');
    const eduBox = el('reg-education-section');
    const empBox = el('reg-employment-section');
    const bothRow = el('reg-edu-emp-relation-row');
    if (eduBox) eduBox.hidden = !studying && !el('reg-force-show-edu')?.checked;
    if (empBox) empBox.hidden = !working && !el('reg-works-at-school')?.checked && !el('reg-force-show-emp')?.checked;
    if (bothRow) bothRow.hidden = !(studying && el('reg-works-at-school')?.checked);
  }

  async function refreshCountrySchema(countryName) {
    try {
      const res = await fetch(`/api/geo/country-schema?country=${encodeURIComponent(countryName || 'South Africa')}`);
      const data = await res.json();
      if (!data.ok || !data.country) return;
      countrySchema = data.country;

      const adminLabel = el('reg-admin-region-label');
      if (adminLabel) adminLabel.textContent = countrySchema.adminTerm || 'Province / Region';
      const subLabel = el('reg-subadmin-label');
      if (subLabel) subLabel.textContent = countrySchema.subAdminTerm || 'District / Municipality';

      const regList = el('region-suggestions');
      if (regList && Array.isArray(countrySchema.regions)) {
        regList.innerHTML = countrySchema.regions.map((r) => `<option value="${esc(r)}"></option>`).join('');
      }
      const idSelect = el('reg-id-type');
      if (idSelect && Array.isArray(countrySchema.idTypes)) {
        const cur = idSelect.value;
        idSelect.innerHTML = countrySchema.idTypes
          .map((t) => `<option value="${esc(t.value)}">${esc(t.label)}</option>`)
          .join('');
        if (countrySchema.idTypes.some((t) => t.value === cur)) idSelect.value = cur;
      }
    } catch {
      // keep fallback UI labels
    }
  }

  async function searchInstitutions(query, targetResultsId, onPick) {
    const box = el(targetResultsId);
    if (!box) return;
    const country = el('reg-country-select')?.value || '';
    try {
      const res = await fetch(`/api/institutions?country=${encodeURIComponent(country)}&q=${encodeURIComponent(query || '')}`);
      const data = await res.json();
      const rows = data.institutions || [];
      if (!rows.length) {
        box.innerHTML = `<div class="inst-picker-item"><span>No verified match for "${esc(query)}". Type the full name above to submit as unverified for review.</span></div>`;
        box.hidden = false;
        return;
      }
      box.innerHTML = rows
        .slice(0, 8)
        .map(
          (i) => `
        <button type="button" class="inst-picker-item" data-inst-id="${i.id}" data-inst-name="${esc(i.institution_name)}" data-inst-type="${esc(i.institution_type)}" data-inst-sub="${esc(i.subtype)}">
          <span><strong>${esc(i.institution_name)}</strong> (${esc(i.subtype)} · ${esc(i.province_or_region || i.country_name)})</span>
          <span class="status-badge-pill ${esc(i.verification_status)}">${esc(i.verification_status)}</span>
        </button>`
        )
        .join('');
      box.hidden = false;
      box.querySelectorAll('[data-inst-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          onPick({
            id: Number(btn.dataset.instId),
            name: btn.dataset.instName,
            type: btn.dataset.instType,
            subtype: btn.dataset.instSub,
          });
          box.hidden = true;
        });
      });
    } catch {
      box.hidden = true;
    }
  }

  function renderChildrenRepeater() {
    const listEl = el('reg-children-list');
    if (!listEl) return;
    if (!childrenList.length) {
      listEl.innerHTML = `<p class="meta-line" style="margin:6px 0">No children added yet. Click "+ Add Child / Dependant" below.</p>`;
      return;
    }
    listEl.innerHTML = childrenList
      .map((c, idx) => {
        const ageVal = calcAge(c.date_of_birth);
        return `
        <div class="child-repeater-card" data-child-idx="${idx}">
          <div class="child-repeater-head">
            <strong>Child #${idx + 1} ${ageVal !== null ? `(Age ${ageVal})` : ''}</strong>
            <button type="button" class="btn-subtle" data-remove-child="${idx}">Remove</button>
          </div>
          <div class="form-grid">
            <label>First Name *<input type="text" data-cfield="first_name" value="${esc(c.first_name)}" placeholder="First name" required></label>
            <label>Middle Name (Optional)<input type="text" data-cfield="middle_name" value="${esc(c.middle_name)}" placeholder="Optional"></label>
          </div>
          <div class="form-grid">
            <label>Surname *<input type="text" data-cfield="surname" value="${esc(c.surname)}" placeholder="Surname" required></label>
            <label>Date of Birth *<input type="date" data-cfield="date_of_birth" value="${esc(c.date_of_birth)}" required></label>
          </div>
          <div class="form-grid">
            <label>Gender
              <select data-cfield="gender">
                <option value="prefer_not_to_say" ${c.gender === 'prefer_not_to_say' ? 'selected' : ''}>Prefer not to say</option>
                <option value="female" ${c.gender === 'female' ? 'selected' : ''}>Female</option>
                <option value="male" ${c.gender === 'male' ? 'selected' : ''}>Male</option>
                <option value="non_binary" ${c.gender === 'non_binary' ? 'selected' : ''}>Non-binary / Other</option>
              </select>
            </label>
            <label>School / ECD Name<input type="text" data-cfield="school_name" value="${esc(c.school_name)}" placeholder="e.g. Matsulu Primary"></label>
          </div>
          <div class="form-grid">
            <label>Grade / Level<input type="text" data-cfield="grade_or_level" value="${esc(c.grade_or_level)}" placeholder="e.g. Grade 5"></label>
            <label>Relationship
              <select data-cfield="relationship_type">
                <option value="parent" ${c.relationship_type === 'parent' ? 'selected' : ''}>Parent</option>
                <option value="legal_guardian" ${c.relationship_type === 'legal_guardian' ? 'selected' : ''}>Legal Guardian</option>
                <option value="caregiver" ${c.relationship_type === 'caregiver' ? 'selected' : ''}>Caregiver</option>
              </select>
            </label>
          </div>
          <label class="consent-row" style="margin-top:6px">
            <input type="checkbox" data-cfield="no_id" ${c.no_id ? 'checked' : ''}>
            <span>Child currently has no national ID or birth certificate (use Guardian-Attested verification)</span>
          </label>
          ${!c.no_id ? `
            <label style="margin-top:6px">Child Birth Certificate / National ID (Optional)
              <input type="text" data-cfield="national_id_number" value="${esc(c.national_id_number)}" placeholder="Birth cert / ID number">
            </label>
          ` : `
            <label style="margin-top:6px">Guardian Attestation Note
              <input type="text" data-cfield="attestation_note" value="${esc(c.attestation_note)}" placeholder="Confirmed under my care; document pending">
            </label>
          `}
        </div>`;
      })
      .join('');

    listEl.querySelectorAll('[data-remove-child]').forEach((btn) => {
      btn.addEventListener('click', () => {
        childrenList.splice(Number(btn.dataset.removeChild), 1);
        renderChildrenRepeater();
      });
    });
    listEl.querySelectorAll('[data-cfield]').forEach((input) => {
      const card = input.closest('[data-child-idx]');
      const idx = Number(card?.dataset.childIdx);
      const field = input.dataset.cfield;
      const update = () => {
        if (!childrenList[idx]) return;
        childrenList[idx][field] = input.type === 'checkbox' ? input.checked : input.value;
        if (field === 'no_id' || field === 'date_of_birth') renderChildrenRepeater();
      };
      input.addEventListener('change', update);
      if (input.type !== 'checkbox' && input.type !== 'date') input.addEventListener('input', update);
    });
  }

  function saveDraft() {
    try {
      const payload = {
        step: currentStep,
        first_name: el('reg-first-name')?.value || '',
        middle_name: el('reg-middle-name')?.value || '',
        surname: el('reg-surname')?.value || '',
        date_of_birth: el('reg-dob-input')?.value || '',
        gender: el('reg-gender-select')?.value || 'prefer_not_to_say',
        nationality: el('reg-nationality-input')?.value || '',
        email: el('reg-email-input')?.value || '',
        phone: el('reg-phone-input')?.value || '',
        country_name: el('reg-country-select')?.value || 'South Africa',
        country_manual: el('reg-country-manual')?.value || '',
        province_name: el('reg-province-input')?.value || '',
        district_name: el('reg-district-input')?.value || '',
        settlement_type: el('reg-settlement-type')?.value || 'village',
        settlement_name: el('reg-settlement-name')?.value || '',
        latitude: el('reg-settlement-lat')?.value || '',
        longitude: el('reg-settlement-lng')?.value || '',
        google_place_id: el('reg-google-place-id')?.value || '',
        formatted_address: el('reg-formatted-address')?.value || '',
        location_confirmed: el('reg-location-confirmed')?.value || '0',
        location_granularity: el('reg-location-granularity')?.value || '',
        gemini_verified: el('reg-gemini-verified')?.value || '0',
        gemini_verification_note: el('reg-gemini-note')?.value || '',
        statuses: Array.from(selectedStatuses).slice(0, 1),
        life_status_other: el('reg-life-status-other-text')?.value || '',
      };
      localStorage.setItem(DRAFT_KEY, JSON.stringify(payload));
      const hint = el('reg-draft-status');
      if (hint) {
        hint.textContent = 'Draft saved locally (passwords & ID numbers excluded for security).';
        hint.hidden = false;
      }
    } catch {
      // ignore storage quota
    }
  }

  function restoreDraft() {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d.first_name && el('reg-first-name')) el('reg-first-name').value = d.first_name;
      if (d.middle_name && el('reg-middle-name')) el('reg-middle-name').value = d.middle_name;
      if (d.surname && el('reg-surname')) el('reg-surname').value = d.surname;
      if (d.date_of_birth && el('reg-dob-input')) el('reg-dob-input').value = d.date_of_birth;
      if (d.gender && el('reg-gender-select')) el('reg-gender-select').value = d.gender;
      if (d.nationality && el('reg-nationality-input')) el('reg-nationality-input').value = d.nationality;
      if (d.email && el('reg-email-input')) el('reg-email-input').value = d.email;
      if (d.phone && el('reg-phone-input')) el('reg-phone-input').value = d.phone;
      if (d.country_name && el('reg-country-select')) {
        el('reg-country-select').dataset.draftCountry = d.country_name;
        el('reg-country-select').value = d.country_name;
      }
      if (d.country_manual && el('reg-country-manual')) el('reg-country-manual').value = d.country_manual;
      if (d.province_name && el('reg-province-input')) el('reg-province-input').value = d.province_name;
      if (d.district_name && el('reg-district-input')) el('reg-district-input').value = d.district_name;
      if (d.settlement_type && el('reg-settlement-type')) {
        el('reg-settlement-type').value = d.settlement_type;
        document.querySelectorAll('#reg-settlement-pills [data-settle-type]').forEach((b) => {
          b.classList.toggle('is-active', b.dataset.settleType === d.settlement_type);
        });
      }
      const restoredPlace = d.settlement_name || d.village_name || d.township_name || d.ward_name || '';
      if (restoredPlace && el('reg-settlement-name')) el('reg-settlement-name').value = restoredPlace;
      syncSelectedPlaceField();
      if (d.latitude && el('reg-settlement-lat')) el('reg-settlement-lat').value = d.latitude;
      if (d.longitude && el('reg-settlement-lng')) el('reg-settlement-lng').value = d.longitude;
      if (d.google_place_id && el('reg-google-place-id')) el('reg-google-place-id').value = d.google_place_id;
      if (d.formatted_address && el('reg-formatted-address')) el('reg-formatted-address').value = d.formatted_address;
      if (d.location_confirmed && el('reg-location-confirmed')) el('reg-location-confirmed').value = d.location_confirmed;
      if (d.location_granularity && el('reg-location-granularity')) el('reg-location-granularity').value = d.location_granularity;
      if (d.gemini_verified && el('reg-gemini-verified')) el('reg-gemini-verified').value = d.gemini_verified;
      if (d.gemini_verification_note && el('reg-gemini-note')) el('reg-gemini-note').value = d.gemini_verification_note;
      if (Array.isArray(d.statuses) && d.statuses.length) {
        selectedStatuses = new Set([d.statuses[0]]);
      }
      if (d.life_status_other && el('reg-life-status-other-text')) {
        el('reg-life-status-other-text').value = d.life_status_other;
      }
      updateDobUi();
    } catch {
      // ignore corrupt draft
    }
  }

  function initWizard() {
    const form = el('register-form');
    if (!form) return;

    el('reg-password-input')?.addEventListener('input', updatePasswordMatchUi);
    el('reg-password-confirm')?.addEventListener('input', updatePasswordMatchUi);
    el('reg-settlement-name')?.addEventListener('input', syncSelectedPlaceField);
    el('reg-settlement-pills')?.addEventListener('click', (e) => {
      const pill = e.target.closest('[data-settle-type]');
      if (!pill) return;
      setTimeout(syncSelectedPlaceField, 0);
    });
    syncSelectedPlaceField();

    // Render life status chips (single selection)
    const lsGrid = el('reg-life-status-grid');
    if (lsGrid) {
      lsGrid.innerHTML = LIFE_STATUS_CHOICES.map(
        ([slug, label]) => `<button type="button" class="life-chip" role="radio" aria-checked="false" data-life-slug="${esc(slug)}">${esc(label)}</button>`
      ).join('');
      lsGrid.addEventListener('click', (e) => {
        const chip = e.target.closest('[data-life-slug]');
        if (!chip) return;
        const slug = chip.dataset.lifeSlug;
        selectedStatuses.clear();
        selectedStatuses.add(slug);
        lsGrid.querySelectorAll('[data-life-slug]').forEach((btn) => {
          const on = btn.dataset.lifeSlug === slug;
          btn.classList.toggle('is-selected', on);
          btn.setAttribute('aria-checked', on ? 'true' : 'false');
        });
        syncConditionalEduWork();
        if (slug === 'other') {
          el('reg-life-status-other-text')?.focus();
        }
      });
    }

    // Step buttons
    document.querySelectorAll('.reg-step-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = Number(btn.dataset.stepBtn);
        if (target < currentStep || validateStep(currentStep)) setStep(target);
      });
    });
    el('reg-next-btn')?.addEventListener('click', () => {
      if (validateStep(currentStep)) setStep(currentStep + 1);
    });
    el('reg-prev-btn')?.addEventListener('click', () => setStep(currentStep - 1));
    el('reg-save-draft-btn')?.addEventListener('click', saveDraft);

    el('reg-dob-input')?.addEventListener('change', updateDobUi);
    el('reg-dob-input')?.addEventListener('input', updateDobUi);

    el('reg-country-select')?.addEventListener('change', (e) => {
      refreshCountrySchema(e.target.value);
      if (el('reg-nationality-input') && !el('reg-nationality-input').value.trim()) {
        el('reg-nationality-input').value = e.target.value;
      }
    });

    el('reg-works-at-school')?.addEventListener('change', () => {
      const box = el('reg-school-employee-fields');
      if (box) box.hidden = !el('reg-works-at-school')?.checked;
      syncConditionalEduWork();
    });
    el('reg-force-show-edu')?.addEventListener('change', syncConditionalEduWork);
    el('reg-force-show-emp')?.addEventListener('change', syncConditionalEduWork);

    // Sync national ID number -> last4 preview
    el('reg-national-id-input')?.addEventListener('input', (e) => {
      const clean = String(e.target.value || '').replace(/\s+/g, '').toUpperCase();
      if (clean.length >= 4 && el('reg-id-last4')) {
        el('reg-id-last4').value = clean.slice(-4);
      }
    });

    // Institution search pickers
    el('reg-edu-inst-name')?.addEventListener('input', (e) => {
      if (el('reg-edu-inst-id')) el('reg-edu-inst-id').value = '';
      searchInstitutions(e.target.value, 'reg-edu-inst-results', (inst) => {
        el('reg-edu-inst-id').value = String(inst.id);
        el('reg-edu-inst-name').value = inst.name;
        if (el('reg-edu-category') && inst.type) el('reg-edu-category').value = inst.type;
      });
    });

    el('reg-emp-inst-name')?.addEventListener('input', (e) => {
      if (el('reg-emp-inst-id')) el('reg-emp-inst-id').value = '';
      searchInstitutions(e.target.value, 'reg-emp-inst-results', (inst) => {
        el('reg-emp-inst-id').value = String(inst.id);
        el('reg-emp-inst-name').value = inst.name;
      });
    });

    // Parent/guardian toggle & children repeater
    document.querySelectorAll('input[name="is_parent_or_guardian"]').forEach((r) => {
      r.addEventListener('change', () => {
        const isYes = document.querySelector('input[name="is_parent_or_guardian"]:checked')?.value === 'yes';
        const wrap = el('reg-children-repeater-wrap');
        if (wrap) wrap.hidden = !isYes;
        if (isYes && childrenList.length === 0) {
          childrenList.push({
            first_name: '', middle_name: '', surname: '', date_of_birth: '',
            gender: 'prefer_not_to_say', school_name: '', grade_or_level: '',
            relationship_type: 'parent', national_id_number: '', no_id: false, attestation_note: '',
          });
          renderChildrenRepeater();
        }
      });
    });
    el('reg-add-child-btn')?.addEventListener('click', () => {
      childrenList.push({
        first_name: '', middle_name: '', surname: '', date_of_birth: '',
        gender: 'prefer_not_to_say', school_name: '', grade_or_level: '',
        relationship_type: 'parent', national_id_number: '', no_id: false, attestation_note: '',
      });
      renderChildrenRepeater();
    });

    // Optional avatar preview
    el('reg-avatar-file')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.size > 150000) {
        if (el('reg-avatar-status')) el('reg-avatar-status').textContent = 'Image must be under 150 KB.';
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (el('reg-avatar-data')) el('reg-avatar-data').value = String(reader.result || '');
        if (el('reg-avatar-status')) el('reg-avatar-status').textContent = `Ready: ${file.name}`;
      };
      reader.readAsDataURL(file);
    });

    restoreDraft();
    // Refresh chip highlights after draft restore
    lsGrid?.querySelectorAll('[data-life-slug]').forEach((chip) => {
      const on = selectedStatuses.has(chip.dataset.lifeSlug);
      chip.classList.toggle('is-selected', on);
      chip.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    syncConditionalEduWork();
    refreshCountrySchema(el('reg-country-select')?.value || 'South Africa');
    if (window.SisonkeGoogleMaps?.mountLocationConfirmWidget) {
      window.SisonkeGoogleMaps.mountLocationConfirmWidget({
        mount: 'reg-gmaps-confirm-mount',
        autoShowMapIfConfirmed: false,
        getInputs: () => ({
          country: el('reg-country-select'),
          countryManual: el('reg-country-manual'),
          province: el('reg-province-input'),
          district: el('reg-district-input'),
          ward: el('reg-ward-input'),
          township: el('reg-township-input'),
          village: el('reg-village-input'),
          settlement: el('reg-settlement-name'),
          lat: el('reg-settlement-lat'),
          lng: el('reg-settlement-lng'),
          placeId: el('reg-google-place-id'),
          formattedAddress: el('reg-formatted-address'),
          confirmed: el('reg-location-confirmed'),
          granularity: el('reg-location-granularity'),
          geminiVerified: el('reg-gemini-verified'),
          geminiNote: el('reg-gemini-note'),
        }),
      });
    }
    setStep(1);
  }

  function buildPayload(form) {
    syncSelectedPlaceField();
    const fd = new FormData(form);
    const base = Object.fromEntries(fd);
    const first = String(el('reg-first-name')?.value || '').trim();
    const middle = String(el('reg-middle-name')?.value || '').trim();
    const surname = String(el('reg-surname')?.value || '').trim();
    base.first_name = first;
    base.middle_name = middle;
    base.surname = surname;
    base.full_name = [first, middle, surname].filter(Boolean).join(' ') || base.full_name || '';
    base.confirm_password = el('reg-password-confirm')?.value || '';
    base.date_of_birth = el('reg-dob-input')?.value || '';
    base.gender = el('reg-gender-select')?.value || 'prefer_not_to_say';
    if (base.country_name === '__other__') {
      base.country_name = String(el('reg-country-manual')?.value || '').trim() || 'South Africa';
    }
    base.nationality = el('reg-nationality-input')?.value || base.country_name;
    base.alt_phone = el('reg-alt-phone-input')?.value || '';
    base.avatar_url = el('reg-avatar-data')?.value || '';
    base.national_id_number = el('reg-national-id-input')?.value || '';
    base.id_last4 = el('reg-id-last4')?.value || (base.national_id_number ? base.national_id_number.slice(-4) : '');
    base.ward_name = String(el('reg-ward-input')?.value || '').trim();
    base.township_name = String(el('reg-township-input')?.value || '').trim();
    base.village_name = String(el('reg-village-input')?.value || '').trim();
    base.settlement_name = String(base.settlement_name || base.village_name || base.township_name || base.ward_name || '').trim();
    base.physical_area = base.physical_area || base.settlement_name || base.ward_name || base.township_name || base.village_name || base.province_name || '';
    base.community_or_ward = base.settlement_name || base.ward_name || base.township_name || base.village_name || base.community_or_ward || '';
    base.latitude = el('reg-settlement-lat')?.value || '';
    base.longitude = el('reg-settlement-lng')?.value || '';
    base.google_place_id = el('reg-google-place-id')?.value || '';
    base.formatted_address = el('reg-formatted-address')?.value || '';
    base.location_confirmed = el('reg-location-confirmed')?.value === '1';
    base.location_granularity = el('reg-location-granularity')?.value || '';
    base.gemini_verified = el('reg-gemini-verified')?.value === '1';
    base.gemini_verification_note = el('reg-gemini-note')?.value || '';
    base.popia_consent = true;
    base.anti_scam_pledge = true;
    base.life_statuses = Array.from(selectedStatuses).slice(0, 1);
    base.life_status_other = selectedStatuses.has('other')
      ? String(el('reg-life-status-other-text')?.value || '').trim()
      : '';

    const eduInstName = el('reg-edu-inst-name')?.value.trim();
    if (eduInstName || !el('reg-education-section')?.hidden) {
      base.education = {
        education_category: el('reg-edu-category')?.value || 'secondary',
        institution_subtype: el('reg-edu-subtype')?.value || 'Public',
        institution_id: el('reg-edu-inst-id')?.value || null,
        institution_name: eduInstName || '',
        grade_or_level: el('reg-edu-grade')?.value || '',
        field_of_study: el('reg-edu-field')?.value || '',
        student_number: el('reg-edu-student-num')?.value || '',
        institution_email: el('reg-edu-inst-email')?.value || '',
        enrollment_status: el('reg-edu-status')?.value || 'enrolled',
        verification_method: el('reg-edu-verif-method')?.value || 'student_id_number',
      };
    }

    const worksSchool = Boolean(el('reg-works-at-school')?.checked);
    const empName = el('reg-emp-name')?.value.trim();
    if (worksSchool || empName || selectedStatuses.has('employed') || selectedStatuses.has('self_employed')) {
      base.employment = {
        employment_status: el('reg-emp-status')?.value || 'employed',
        works_at_school: worksSchool,
        education_role_type: worksSchool ? (el('reg-edu-role-type')?.value || 'Teacher') : '',
        institution_id: worksSchool ? (el('reg-emp-inst-id')?.value || null) : null,
        institution_name: worksSchool ? (el('reg-emp-inst-name')?.value || '') : '',
        employer_name: empName || (worksSchool ? el('reg-emp-inst-name')?.value : '') || '',
        occupation: el('reg-emp-occupation')?.value || '',
      };
    }
    if (el('reg-edu-emp-rel')?.value) {
      base.education_role_type = el('reg-edu-emp-rel').value;
    }

    if (isMinorUser) {
      base.minor_guardian = {
        guardian_name: el('reg-minor-guardian-name')?.value.trim() || '',
        guardian_contact: el('reg-minor-guardian-contact')?.value.trim() || '',
        relationship_type: el('reg-minor-guardian-rel')?.value || 'parent',
        guardian_consent: Boolean(el('reg-minor-guardian-consent')?.checked),
      };
    } else {
      const isParent = document.querySelector('input[name="is_parent_or_guardian"]:checked')?.value === 'yes';
      base.is_parent_or_guardian = isParent;
      if (isParent) {
        base.children = childrenList.filter((c) => c.first_name && c.surname && c.date_of_birth);
      }
      base.household = {
        household_size: Number(el('reg-hh-size')?.value || 1),
        adults_count: Number(el('reg-hh-adults')?.value || 1),
        children_count: Number(el('reg-hh-children')?.value || childrenList.length || 0),
        unemployed_members: Number(el('reg-hh-unemployed')?.value || 0),
        students_in_household: Number(el('reg-hh-students')?.value || 0),
        needs_food_assistance: el('reg-hh-food-need')?.value || 'skip',
      };
    }

    return base;
  }

  function clearDraft() {
    try { localStorage.removeItem(DRAFT_KEY); } catch {}
  }

  document.addEventListener('DOMContentLoaded', initWizard);
  window.SisonkeRegWizard = { buildPayload, clearDraft, setStep, refreshCountrySchema };
})();
