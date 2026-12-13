/**
 * Sisonke Community Network
 * Administrator Identity, Household, Institutions, Duplicate Alerts & Regional Management Console.
 */
(function () {
  let activeAdminTab = 'overview';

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

  async function render(container, queryObj = {}) {
    container.innerHTML = `<div class="card"><p style="margin:0">Loading Pan-African Identity &amp; Verification Console...</p></div>`;
    const params = new URLSearchParams();
    if (queryObj.q) params.set('q', queryObj.q);
    if (queryObj.country) params.set('country', queryObj.country);
    if (queryObj.age_group) params.set('age_group', queryObj.age_group);
    if (queryObj.is_student) params.set('is_student', queryObj.is_student);
    if (queryObj.verification_status) params.set('verification_status', queryObj.verification_status);

    try {
      const data = await core().api(`/api/admin/identity/overview?${params.toString()}`);
      paint(container, data, queryObj);
    } catch (err) {
      container.innerHTML = `<div class="card"><p style="color:var(--red);margin:0">${esc(err.message)}</p></div>`;
    }
  }

  function paint(container, data, queryObj) {
    const m = data.metrics || {};
    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Administrator Identity, Household &amp; Regional Verification Hub</h2>
            <div class="meta-line">Live system-wide calculated metrics across all 54 African countries, institutions, households, and duplicate checks.</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            ${[
              ['overview', 'Overview & Directory'],
              ['institutions', `Institutions (${(data.institutions || []).filter((i) => i.verification_status !== 'verified').length} pending)`],
              ['claims', 'Student & Staff Claims'],
              ['children', 'Children & Guardians'],
              ['duplicates', `Duplicate Alerts (${m.duplicate_alerts_open || 0})`],
              ['regions', 'Regional Locations'],
            ].map(([id, label]) => `<button type="button" class="settings-tab-btn ${activeAdminTab === id ? 'is-active' : ''}" data-atab="${id}" style="width:auto">${esc(label)}</button>`).join('')}
          </div>
        </div>

        <div class="kpi-strip">
          <div class="kpi-card"><span class="kpi-value tabular">${m.total_users || 0}</span><span class="kpi-label">Registered Users</span></div>
          <div class="kpi-card"><span class="kpi-value tabular">${m.minors || 0}</span><span class="kpi-label">Minors (&lt;18)</span></div>
          <div class="kpi-card"><span class="kpi-value tabular">${m.guardians || 0}</span><span class="kpi-label">Active Guardians</span></div>
          <div class="kpi-card"><span class="kpi-value tabular">${m.households || 0}</span><span class="kpi-label">Households</span></div>
          <div class="kpi-card"><span class="kpi-value tabular">${m.students || 0}</span><span class="kpi-label">Students (${m.secondary_learners || 0} Sec / ${m.tertiary_students || 0} Tert)</span></div>
          <div class="kpi-card"><span class="kpi-value tabular">${m.school_employees || 0}</span><span class="kpi-label">School Employees</span></div>
          <div class="kpi-card"><span class="kpi-value tabular">${m.unemployed_seeking || 0}</span><span class="kpi-label">Unemployed / Seeking</span></div>
          <div class="kpi-card"><span class="kpi-value tabular" style="color:${m.duplicate_alerts_open > 0 ? 'var(--red)' : 'var(--green)'}">${m.duplicate_alerts_open || 0}</span><span class="kpi-label">Open Duplicate Alerts</span></div>
        </div>
      </div>

      <div id="admin-identity-body">
        ${renderTabBody(data, queryObj)}
      </div>
    `;

    container.querySelectorAll('[data-atab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeAdminTab = btn.dataset.atab;
        paint(container, data, queryObj);
      });
    });

    if (activeAdminTab === 'overview') {
      drawRegionChart(container.querySelector('#admin-region-d3'), data.region_breakdown || []);
    }
    bindAdminActions(container, data, queryObj);
  }

  function renderTabBody(data, queryObj) {
    if (activeAdminTab === 'overview') {
      const inds = data.individuals || [];
      const pg = core().paginateList(inds, 'id_individuals', 15);
      return `
        <div class="card">
          <h3 class="card-title">Users per African Region &amp; Country Breakdown</h3>
          <div id="admin-region-d3" style="width:100%;min-height:170px;margin-top:8px"></div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px">
            ${(data.country_breakdown || []).map((c) => `<span class="status-badge-pill verified">${esc(c.country)}: ${c.count}</span>`).join('')}
          </div>
        </div>

        <div class="card">
          <div class="card-header"><h3 class="card-title">Search Individuals, Students, School Staff &amp; Locations (${inds.length})</h3></div>
          <form id="admin-ind-filter-form" class="form-grid" style="margin-bottom:12px">
            <input name="q" value="${esc(queryObj.q || '')}" placeholder="Search name, SNK-USR, institution, ward...">
            <input name="country" value="${esc(queryObj.country || '')}" placeholder="Filter by Country (e.g. Kenya)">
            <select name="age_group">
              <option value="">All Ages</option>
              <option value="minor" ${queryObj.age_group === 'minor' ? 'selected' : ''}>Minors (&lt;18)</option>
              <option value="adult" ${queryObj.age_group === 'adult' ? 'selected' : ''}>Adults (18+)</option>
            </select>
            <select name="is_student">
              <option value="">All Statuses</option>
              <option value="yes" ${queryObj.is_student === 'yes' ? 'selected' : ''}>Students / Learners</option>
            </select>
            <button type="submit" class="btn-teal">Apply Filter</button>
          </form>

          ${pg.slice.map((u) => `
            <article class="row-card" style="margin-bottom:8px">
              <div class="row-card-main">
                <strong>${esc(u.full_name)}</strong> <span class="meta-line">(${esc(u.system_uid)} · ${esc(u.role_slug)}${u.is_minor ? ' · MINOR RESTRICTED' : ''})</span>
                <div class="meta-line">${esc(u.settlement_name || '')}, ${esc(u.province_name || '')}, ${esc(u.country_name)} ${u.id_masked ? `· Ref ${esc(u.id_masked)}` : ''}</div>
                ${u.education ? `<div class="meta-line">Student: <strong>${esc(u.education.institution_name)}</strong> (${esc(u.education.education_category)} · ${esc(u.education.verification_status)})</div>` : ''}
                ${u.employment?.works_at_school ? `<div class="meta-line">School Staff: <strong>${esc(u.employment.education_role_type)}</strong> at ${esc(u.employment.institution_name || u.employment.employer_name)}</div>` : ''}
              </div>
              <div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end">
                <span class="status-badge-pill ${esc(u.verification_status)}">${esc(u.verification_status)}</span>
                ${u.verification_status !== 'verified' ? `
                  <div style="display:flex;gap:4px">
                    <button type="button" class="btn-teal" data-verify-target="user" data-verify-id="${u.id}" data-verify-status="verified">Verify</button>
                    <button type="button" class="btn-subtle" data-reject-target="user" data-reject-id="${u.id}">Reject</button>
                  </div>
                ` : ''}
              </div>
            </article>
          `).join('')}
          ${core().renderPaginationBar(pg, 'id_individuals')}
        </div>
      `;
    }
    if (activeAdminTab === 'institutions') {
      const list = data.institutions || [];
      const pg = core().paginateList(list, 'id_institutions', 15);
      return `
        <div class="card">
          <h3 class="card-title">African Educational Institutions Directory (${list.length})</h3>
          ${pg.slice.map((i) => `
            <article class="row-card" style="margin-bottom:8px">
              <div class="row-card-main">
                <strong>${esc(i.institution_name)}</strong> <span class="meta-line">(${esc(i.institution_type)} · ${esc(i.subtype)})</span>
                <div class="meta-line">${esc(i.district_or_city || '')}, ${esc(i.province_or_region || '')}, ${esc(i.country_name)}</div>
                ${i.verification_note ? `<div class="meta-line">Note: ${esc(i.verification_note)}</div>` : ''}
              </div>
              <div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end">
                <span class="status-badge-pill ${esc(i.verification_status)}">${esc(i.verification_status)}</span>
                ${i.verification_status !== 'verified' ? `
                  <div style="display:flex;gap:4px">
                    <button type="button" class="btn-teal" data-verify-target="institution" data-verify-id="${i.id}" data-verify-status="verified">Approve Institution</button>
                    <button type="button" class="btn-subtle" data-reject-target="institution" data-reject-id="${i.id}">Reject</button>
                  </div>
                ` : ''}
              </div>
            </article>
          `).join('')}
          ${core().renderPaginationBar(pg, 'id_institutions')}
        </div>
      `;
    }
    if (activeAdminTab === 'claims') {
      const edList = data.education_claims || [];
      const empList = data.employment_claims || [];
      const edPg = core().paginateList(edList, 'id_edu_claims', 15);
      const empPg = core().paginateList(empList, 'id_emp_claims', 15);
      return `
        <div class="card">
          <h3 class="card-title">Student Enrollment Verifications (${edList.length})</h3>
          ${edPg.slice.map((e) => `
            <article class="row-card" style="margin-bottom:8px">
              <div class="row-card-main">
                <strong>${esc(e.user_name)}</strong> (${esc(e.system_uid)}) — <strong>${esc(e.institution_name)}</strong>
                <div class="meta-line">Category: ${esc(e.education_category)} (${esc(e.institution_subtype)}) · Method: ${esc(e.verification_method)} ${e.student_number ? `· Student # ${esc(e.student_number)}` : ''}</div>
              </div>
              <div style="display:flex;gap:6px;align-items:center">
                <span class="status-badge-pill ${esc(e.verification_status)}">${esc(e.verification_status)}</span>
                ${e.verification_status !== 'verified' ? `
                  <button type="button" class="btn-teal" data-verify-target="education" data-verify-id="${e.id}" data-verify-status="verified">Verify</button>
                  <button type="button" class="btn-subtle" data-reject-target="education" data-reject-id="${e.id}">Reject</button>
                ` : ''}
              </div>
            </article>
          `).join('') || '<p class="meta-line">No student claims yet.</p>'}
          ${core().renderPaginationBar(edPg, 'id_edu_claims')}
        </div>

        <div class="card">
          <h3 class="card-title">School &amp; Institution Staff Verifications (${empList.length})</h3>
          ${empPg.slice.map((e) => `
            <article class="row-card" style="margin-bottom:8px">
              <div class="row-card-main">
                <strong>${esc(e.user_name)}</strong> (${esc(e.system_uid)}) — <strong>${esc(e.education_role_type)}</strong>
                <div class="meta-line">Institution: ${esc(e.institution_name || e.employer_name)} · Relationship: ${esc(e.education_relationship_type)}</div>
              </div>
              <div style="display:flex;gap:6px;align-items:center">
                <span class="status-badge-pill ${esc(e.verification_status)}">${esc(e.verification_status)}</span>
                ${e.verification_status !== 'verified' ? `
                  <button type="button" class="btn-teal" data-verify-target="employment" data-verify-id="${e.id}" data-verify-status="verified">Verify Staff</button>
                  <button type="button" class="btn-subtle" data-reject-target="employment" data-reject-id="${e.id}">Reject</button>
                ` : ''}
              </div>
            </article>
          `).join('') || '<p class="meta-line">No school staff claims yet.</p>'}
          ${core().renderPaginationBar(empPg, 'id_emp_claims')}
        </div>
      `;
    }
    if (activeAdminTab === 'children') {
      const ch = data.child_verifications || [];
      const pg = core().paginateList(ch, 'id_children', 15);
      return `
        <div class="card">
          <h3 class="card-title">Dependants &amp; Guardian-Attested Child Review (${ch.length})</h3>
          ${pg.slice.map((c) => `
            <article class="row-card" style="margin-bottom:8px">
              <div class="row-card-main">
                <strong>${esc(c.full_name)}</strong> (${esc(c.child_system_uid)} · Age ${c.age ?? '?'})
                <div class="meta-line">School: ${esc(c.school_name || 'Not listed')} · Method: <strong>${esc(c.verification_method)}</strong> · ID: ${esc(c.national_id_masked)}</div>
              </div>
              <div style="display:flex;gap:6px;align-items:center">
                <span class="status-badge-pill ${esc(c.verification_status)}">${esc(c.verification_status)}</span>
                ${c.verification_status !== 'verified' ? `
                  <button type="button" class="btn-teal" data-verify-target="child" data-verify-id="${c.id}" data-verify-status="verified">Verify</button>
                  <button type="button" class="btn-subtle" data-reject-target="child" data-reject-id="${c.id}">Require Info</button>
                ` : ''}
              </div>
            </article>
          `).join('') || '<p class="meta-line">No child dependants registered yet.</p>'}
          ${core().renderPaginationBar(pg, 'id_children')}
        </div>
      `;
    }
    if (activeAdminTab === 'duplicates') {
      const dups = data.duplicate_alerts || [];
      const pg = core().paginateList(dups, 'id_dups', 15);
      return `
        <div class="card">
          <h3 class="card-title">Duplicate Identity &amp; Child Alerts (${dups.length})</h3>
          ${pg.slice.map((d) => `
            <article class="row-card" style="margin-bottom:8px">
              <div class="row-card-main">
                <strong>${esc(d.alert_ref)}</strong> · ${esc(d.alert_type)} <span class="status-badge-pill ${d.status === 'open' ? 'rejected' : 'verified'}">${esc(d.status)}</span>
                <div class="meta-line">${esc(d.summary)} · Key: <code>${esc(d.match_key)}</code></div>
              </div>
              ${d.status === 'open' ? `
                <div style="display:flex;gap:4px">
                  <button type="button" class="btn-teal" data-dup-id="${d.id}" data-dup-status="resolved_distinct_people">Distinct People</button>
                  <button type="button" class="btn-gold" data-dup-id="${d.id}" data-dup-status="resolved_confirmed_duplicate">Confirm Duplicate</button>
                </div>
              ` : `<span class="meta-line">Resolved by ${esc(d.resolved_by)}</span>`}
            </article>
          `).join('') || '<p class="meta-line">No duplicate alerts recorded.</p>'}
          ${core().renderPaginationBar(pg, 'id_dups')}
        </div>
      `;
    }
    return `
      <div class="card">
        <h3 class="card-title">Configurable African Country Regions &amp; Districts</h3>
        <form id="admin-add-region-form" class="form-grid" style="margin-bottom:12px">
          <input name="country_name" placeholder="Country (e.g. Kenya, South Africa)" required>
          <input name="region_name" placeholder="Province / County / State" required>
          <input name="district_name" placeholder="District / Sub-County (Optional)">
          <button type="submit" class="btn-teal">Add Region</button>
        </form>
        ${(data.custom_regions || []).map((r) => `<div class="meta-line">${esc(r.country_name)} · <strong>${esc(r.region_name)}</strong>${r.district_name ? ` -> ${esc(r.district_name)}` : ''} (Added by ${esc(r.added_by)})</div>`).join('') || '<p class="meta-line">All 54 default national hierarchies are loaded; add custom local regions/wards above.</p>'}
      </div>
    `;
  }

  function drawRegionChart(el, rows) {
    if (!el || !window.d3 || !rows.length) return;
    el.innerHTML = '';
    const w = Math.max(320, el.clientWidth || 520);
    const h = Math.max(150, rows.length * 32 + 24);
    const svg = window.d3.select(el).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${w} ${h}`);
    const maxVal = Math.max(1, ...rows.map((r) => r.count));
    const x = window.d3.scaleLinear().domain([0, maxVal]).range([0, w - 210]);
    rows.forEach((r, i) => {
      const y = 12 + i * 32;
      svg.append('text').attr('x', 4).attr('y', y + 16).attr('fill', 'currentColor').attr('font-size', 12).text(r.region);
      svg.append('rect').attr('x', 150).attr('y', y + 3).attr('width', Math.max(6, x(r.count))).attr('height', 18).attr('rx', 5).attr('fill', '#14968c');
      svg.append('text').attr('x', 158 + Math.max(6, x(r.count))).attr('y', y + 16).attr('fill', 'currentColor').attr('font-size', 12).attr('font-weight', 700).text(r.count);
    });
  }

  function bindAdminActions(container, data, queryObj) {
    core().bindPagination(container, () => paint(container, data, queryObj));
    container.querySelector('#admin-ind-filter-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (core().state?.pages) core().state.pages.id_individuals = 1;
      render(container, Object.fromEntries(new FormData(e.target)));
    });

    container.querySelectorAll('[data-verify-target]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await core().api('/api/admin/identity/verify-record', {
            method: 'POST',
            body: JSON.stringify({
              target_type: btn.dataset.verifyTarget,
              target_id: Number(btn.dataset.verifyId),
              status: btn.dataset.verifyStatus,
              reason: 'Approved by Administrator',
            }),
          });
          core().toast('Verification approved.');
          render(container, queryObj);
        } catch (err) { core().toast(err.message); }
      });
    });

    container.querySelectorAll('[data-reject-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        core().openModal(
          'Rejection / Additional Info Reason',
          `<form class="stack-sm">
            <label>Reason (required, visible in audit trail)
              <textarea name="reason" rows="3" required minlength="4" placeholder="Explain what evidence is missing or invalid..."></textarea>
            </label>
            <select name="status">
              <option value="rejected">Rejected</option>
              <option value="requires_additional_info">Requires Additional Information</option>
            </select>
            <button type="submit" class="btn-gold">Submit Decision</button>
          </form>`,
          async (fd) => {
            await core().api('/api/admin/identity/verify-record', {
              method: 'POST',
              body: JSON.stringify({
                target_type: btn.dataset.rejectTarget,
                target_id: Number(btn.dataset.rejectId),
                status: fd.status,
                reason: fd.reason,
              }),
            });
            core().toast('Decision recorded.');
            render(container, queryObj);
          }
        );
      });
    });

    container.querySelectorAll('[data-dup-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await core().api(`/api/admin/identity/duplicates/${btn.dataset.dupId}/resolve`, {
            method: 'POST',
            body: JSON.stringify({ status: btn.dataset.dupStatus, note: 'Reviewed in Admin Console' }),
          });
          core().toast('Duplicate alert resolved.');
          render(container, queryObj);
        } catch (err) { core().toast(err.message); }
      });
    });

    container.querySelector('#admin-add-region-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await core().api('/api/admin/geo/regions', {
          method: 'POST',
          body: JSON.stringify(Object.fromEntries(new FormData(e.target))),
        });
        core().toast('Regional administrative unit added.');
        render(container, queryObj);
      } catch (err) { core().toast(err.message); }
    });
  }

  window.SisonkeAdminIdentity = { render };
})();
