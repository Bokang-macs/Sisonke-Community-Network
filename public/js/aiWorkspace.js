/**
 * Sisonke Community Network — Full Gemini AI Frontend Workspace
 * Integrates real AI workflows across Member, Donator, Volunteer & Administrator views:
 * - Role-aware AI Intelligence Hub (Personal, Donor, Volunteer, Admin Ops)
 * - Community Needs Prediction (Verified Facts vs AI Forecast)
 * - Natural-Language Admin Reports (Tables, Charts, CSV & Print-to-PDF)
 * - Fraud & URL Safety Scanner (local heuristics + configured reputation APIs)
 * - Multilingual 14-Language Translator & AI Usage Monitor
 */
(function () {
  'use strict';

  const core = () => window.SisonkeCore || {};
  const esc = (v) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  let activeAiTab = 'assistant';
  let lastForecast = null;
  let lastReport = null;

  const ROLE_PRESETS = {
    community_member: [
      'I completed Grade 12. What approved opportunities can I apply for?',
      'Are there any IT internships or learnerships available right now?',
      'I need school shoes or uniforms for my child. What is currently available?',
      'How do I improve my Opportunity Preferences for better matching?',
    ],
    donor: [
      'Which registered communities currently have the highest unmet food or clothing needs?',
      'What categories are most needed right now based on available platform data?',
      'Summarise how human coordinators distribute donations and prevent duplicates.',
    ],
    volunteer: [
      'Which open volunteer assignments or tutoring opportunities match weekend availability?',
      'What skills are currently most needed across communities?',
      'How do volunteer verification and assignment confirmations work?',
    ],
    platform_admin: [
      'Which communities have the highest demand for food assistance?',
      'How many members are looking for employment and which provinces have high unemployment?',
      'Which donors have not completed verification and are there suspicious posts awaiting review?',
      'Which communities have high needs but very few available donations, and what should we prioritise next month?',
    ],
  };

  async function renderAiIntelligenceHub(container) {
    const user = core().state?.user || {};
    const isAdmin = user.role === 'platform_admin';
    const role = user.role || 'community_member';
    const presets = ROLE_PRESETS[role] || ROLE_PRESETS.community_member;

    let statusData = { configured: false, model: 'gemini-3.8-flash', today_requests: 0, daily_cap: 1500, supported_languages: [] };
    try {
      statusData = await core().api('/api/ai/status');
    } catch {
      // Render shell honestly even if status endpoint fails
    }

    const tabs = [
      ['assistant', isAdmin ? 'Admin Intelligence Q&A' : 'Personal AI Assistant'],
      ['search', 'AI Smart Search'],
      ['translate', '14-Language Translator'],
      ...(isAdmin
        ? [
            ['forecast', 'Needs Prediction'],
            ['reports', 'NL Reports & Export'],
            ['safety', 'Fraud & URL Scanner'],
            ['usage', 'AI Usage & Quotas'],
          ]
        : []),
    ];

    if (!tabs.some(([id]) => id === activeAiTab)) activeAiTab = 'assistant';

    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Sisonke Gemini AI Intelligence Hub</h2>
            <div class="ai-meta-line">
              <span>Role: <strong>${esc(user.role_label || role)}</strong></span>
              <span aria-hidden="true">·</span>
              <span>Model: <strong class="tabular">${esc(statusData.model || 'gemini-3.8-flash')}</strong></span>
              <span aria-hidden="true">·</span>
              <span>Service: <strong>${statusData.geminiConfigured ? 'Gemini key configured' : 'Grounded mode · Gemini key missing'}</strong></span>
              <span aria-hidden="true">·</span>
              <span class="tabular">Today: ${statusData.today_requests || 0}/${statusData.daily_cap || 1500} calls</span>
            </div>
          </div>
        </div>
        <div class="opp-subtabs">
          ${tabs
            .map(
              ([id, label]) =>
                `<button type="button" class="opp-subtab-btn ${activeAiTab === id ? 'is-active' : ''}" data-ai-tab="${id}">${esc(label)}</button>`
            )
            .join('')}
        </div>
      </div>
      <div id="ai-hub-body"></div>
    `;

    container.querySelectorAll('[data-ai-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeAiTab = btn.dataset.aiTab;
        renderAiIntelligenceHub(container);
      });
    });

    const body = container.querySelector('#ai-hub-body');
    if (activeAiTab === 'search') return renderAiSearchTab(body);
    if (activeAiTab === 'translate') return renderAiTranslateTab(body, statusData.supported_languages || []);
    if (activeAiTab === 'forecast' && isAdmin) return renderAdminForecastTab(body);
    if (activeAiTab === 'reports' && isAdmin) return renderAdminReportsTab(body);
    if (activeAiTab === 'safety' && isAdmin) return renderAdminSafetyTab(body);
    if (activeAiTab === 'usage' && isAdmin) return renderAdminUsageTab(body);
    return renderRoleAssistantTab(body, user, presets);
  }

  async function renderRoleAssistantTab(body, user, presets) {
    const isAdmin = user.role === 'platform_admin';
    let intelSnap = null;
    if (isAdmin) {
      intelSnap = await core().api('/api/ai/admin/intelligence').catch(() => null);
    }

    const snapTotals = intelSnap?.snapshot?.totals || {};
    const prefDemand = intelSnap?.snapshot?.member_preference_demand || {};

    body.innerHTML = `
      ${
        isAdmin && intelSnap?.snapshot
          ? `
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Verified Database Snapshot (Live Figures)</h3>
              <div class="ai-meta-line">
                <span>Date Range: <strong class="tabular">${esc(intelSnap.snapshot.date_range.start)} to ${esc(intelSnap.snapshot.date_range.end)}</strong></span>
                <span aria-hidden="true">·</span>
                <span>Records Analysed: <strong class="tabular">${intelSnap.snapshot.records_used}</strong></span>
              </div>
            </div>
          </div>
          <div class="kpi-strip">
            <div class="kpi-card"><span class="kpi-value tabular">${snapTotals.total_food_need_households || 0}</span><span class="kpi-label">Food Need Households</span></div>
            <div class="kpi-card"><span class="kpi-value tabular">${prefDemand.seeking_employment || 0}</span><span class="kpi-label">Members Seeking Work</span></div>
            <div class="kpi-card"><span class="kpi-value tabular">${prefDemand.needing_school_uniforms || 0}</span><span class="kpi-label">Need School Uniforms</span></div>
            <div class="kpi-card"><span class="kpi-value tabular">${snapTotals.unverified_donors_count || 0}</span><span class="kpi-label">Unverified Donors</span></div>
            <div class="kpi-card"><span class="kpi-value tabular">${snapTotals.pending_opportunity_posts || 0}</span><span class="kpi-label">Pending Opp Posts</span></div>
          </div>
        </div>
      `
          : ''
      }
      <div class="card">
        <h3 class="card-title">${isAdmin ? 'Ask Administrator Community Intelligence' : 'Ask Your Sisonke AI Assistant'}</h3>
        <p class="meta-line">
          Grounded strictly in approved opportunities, verified support programmes, and non-PII platform figures. Never invents jobs, deadlines, or guarantees.
        </p>
        <form id="ai-hub-qa-form" class="stack-sm">
          <label>Your Question
            <textarea name="question" rows="3" required placeholder="Ask a clear question (never include 13-digit ID numbers or passwords)..."></textarea>
          </label>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="submit" class="btn-gold">Ask Sisonke AI</button>
            ${presets.map((p) => `<button type="button" class="btn-subtle" data-ai-preset="${esc(p)}">${esc(p.slice(0, 56))}${p.length > 56 ? '…' : ''}</button>`).join('')}
          </div>
        </form>
        <div id="ai-hub-qa-result"></div>
      </div>
    `;

    const form = body.querySelector('#ai-hub-qa-form');
    const resultEl = body.querySelector('#ai-hub-qa-result');

    form?.querySelectorAll('[data-ai-preset]').forEach((b) => {
      b.addEventListener('click', () => {
        form.elements.question.value = b.dataset.aiPreset;
      });
    });

    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const q = form.elements.question.value.trim();
      if (!q) return;
      const askButton = form.querySelector('[type="submit"]');
      askButton.disabled = true;
      resultEl.innerHTML = `<div class="ai-response-surface">Checking verified Sisonke data…</div>`;
      try {
        const res = await core().api('/api/ai/assistant', {
          method: 'POST',
          timeoutMs: 55000,
          body: JSON.stringify({ question: q, mode: isAdmin ? 'admin_ops' : 'qa' }),
        });
        resultEl.innerHTML = `
          <div class="ai-response-surface">${esc(res.answer)}</div>
          <div class="ai-notice-bar">${res.source === 'gemini' ? `Live Gemini · ${esc(res.model || statusData.model)}` : `Verified-data response · ${esc(res.ai_message || 'Live Gemini unavailable.')}`} · Grounded in approved Sisonke records · Do not share passwords or ID numbers.</div>
        `;
      } catch (err) {
        resultEl.innerHTML = `<div class="ai-warning-box">${esc(err.message)}</div>`;
      } finally {
        askButton.disabled = false;
      }
    });
  }

  function renderAiSearchTab(body) {
    body.innerHTML = `
      <div class="card">
        <h3 class="card-title">AI-Powered Natural-Language Search</h3>
        <p class="meta-line">Search using everyday language. Results strictly respect role permissions and protect private member profiles and minors.</p>
        <form id="ai-nl-search-form" class="stack-sm">
          <div class="action-row-inline">
            <input name="query" required placeholder="e.g. Show IT internships in Mpumalanga, or Find food donations around Matsulu" style="flex:1;min-width:260px">
            <button type="submit" class="btn-gold">Search with AI</button>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${[
              'Show IT internships in Mpumalanga',
              'Find clothes or school shoes in Matsulu',
              'Find food donations around this community',
              'Find volunteers with teaching experience',
            ]
              .map((q) => `<button type="button" class="btn-subtle" data-sq="${esc(q)}">${esc(q)}</button>`)
              .join('')}
          </div>
        </form>
        <div id="ai-nl-search-results"></div>
      </div>
    `;

    const form = body.querySelector('#ai-nl-search-form');
    const out = body.querySelector('#ai-nl-search-results');
    form?.querySelectorAll('[data-sq]').forEach((b) => {
      b.addEventListener('click', () => {
        form.elements.query.value = b.dataset.sq;
      });
    });

    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      out.innerHTML = `<div class="ai-response-surface">Interpreting query and filtering verified records…</div>`;
      try {
        const res = await core().api('/api/ai/search', {
          method: 'POST',
          body: JSON.stringify({ query: form.elements.query.value }),
        });
        const r = res.results || {};
        out.innerHTML = `
          <div class="ai-panel-subtle">
            <strong>Interpreted Intent:</strong> ${esc(res.interpreted_query?.intent_summary || '')}
            <div class="ai-meta-line">Category: ${esc(res.interpreted_query?.category_group || 'all')} · Keywords: ${esc((res.interpreted_query?.keywords || []).join(', '))}</div>
          </div>
          <h4>Approved Opportunities (${(r.opportunities || []).length})</h4>
          ${(r.opportunities || [])
            .map(
              (p) => `
            <article class="opp-post-card">
              <div class="opp-post-top">
                <div>
                  <strong>${esc(p.title)}</strong>
                  <div class="meta-line">${esc(p.category_label)} · ${esc(p.organisation_name)} · ${esc([p.community_name, p.province_name, p.country_name].filter(Boolean).join(', '))}</div>
                </div>
                <button type="button" class="btn-gold" data-open-search-post="${p.id}">Open</button>
              </div>
              <p style="margin:6px 0 0;font-size:0.86rem">${esc(p.summary)}</p>
            </article>
          `
            )
            .join('') || '<p class="meta-line">No approved opportunities matched this query.</p>'}
          ${(r.communities || []).length ? `<h4>Communities (${r.communities.length})</h4><ul>${r.communities.map((c) => `<li><strong>${esc(c.name)}</strong> · ${esc(c.province)}, ${esc(c.country)}</li>`).join('')}</ul>` : ''}
          ${(r.volunteer_assignments || []).length ? `<h4>Open Volunteer Tasks (${r.volunteer_assignments.length})</h4><ul>${r.volunteer_assignments.map((a) => `<li><strong>${esc(a.title)}</strong> · ${esc(a.community_name)} (Skill: ${esc(a.required_skill)})</li>`).join('')}</ul>` : ''}
          ${(r.admin_volunteers || []).length ? `<h4>Volunteer Roster (Admin Access Only · ${r.admin_volunteers.length})</h4><ul>${r.admin_volunteers.map((v) => `<li><strong>${esc(v.volunteer_ref)}</strong> · ${esc(v.display_name)} · Skills: ${esc(v.skills)} (${esc(v.preferred_region)})</li>`).join('')}</ul>` : ''}
          <div class="ai-notice-bar">${esc(res.privacy_note)}</div>
        `;
        out.querySelectorAll('[data-open-search-post]').forEach((b) => {
          b.addEventListener('click', () => window.SisonkeOpportunityHub?.openOpportunityPostModal?.(Number(b.dataset.openSearchPost)));
        });
      } catch (err) {
        out.innerHTML = `<div class="ai-warning-box">${esc(err.message)}</div>`;
      }
    });
  }

  function renderAiTranslateTab(body, languages) {
    const langs = languages.length
      ? languages
      : [
          { code: 'zu', label: 'isiZulu' },
          { code: 'xh', label: 'isiXhosa' },
          { code: 'st', label: 'Sesotho' },
          { code: 'tn', label: 'Setswana' },
          { code: 'nso', label: 'Sepedi' },
          { code: 'ts', label: 'Xitsonga' },
          { code: 've', label: 'Tshivenda' },
          { code: 'ss', label: 'siSwati' },
          { code: 'af', label: 'Afrikaans' },
          { code: 'fr', label: 'Français' },
          { code: 'pt', label: 'Português' },
          { code: 'ar', label: 'العربية' },
          { code: 'sw', label: 'Kiswahili' },
          { code: 'en', label: 'English' },
        ];

    body.innerHTML = `
      <div class="card">
        <h3 class="card-title">Multilingual Community Translator (14+ Languages)</h3>
        <p class="meta-line">Translate announcements, application guidance, notifications, or support instructions while preserving dates, quantities, URLs, and contact details verbatim.</p>
        <form id="ai-translate-form" class="stack-sm">
          <div class="form-grid">
            <label>Content Type
              <select name="entity_type">
                <option value="guidance">Application Guidance / Help Content</option>
                <option value="notification">Notification Message</option>
                <option value="announcement">Community Announcement</option>
              </select>
            </label>
            <label>Target Language
              <select name="target_language">
                ${langs.map((l) => `<option value="${esc(l.code)}" ${l.code === 'zu' ? 'selected' : ''}>${esc(l.label)}</option>`).join('')}
              </select>
            </label>
          </div>
          <label>Title (Optional)<input name="title" placeholder="e.g. Bursary Application Instructions"></label>
          <label>Text to Translate *<textarea name="description" rows="4" required placeholder="Paste announcement, guidance, or notification text. Dates (e.g. 2027-06-30), sizes, quantities, and links are preserved verbatim."></textarea></label>
          <button type="submit" class="btn-gold">Translate with Gemini AI</button>
        </form>
        <div id="ai-translate-output"></div>
      </div>
    `;

    const form = body.querySelector('#ai-translate-form');
    const out = body.querySelector('#ai-translate-output');
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      out.innerHTML = `<div class="ai-response-surface">Translating safely…</div>`;
      const fd = new FormData(form);
      try {
        const res = await core().api('/api/ai/translate', {
          method: 'POST',
          body: JSON.stringify(Object.fromEntries(fd)),
        });
        out.innerHTML = `
          <div class="ai-response-surface">
            <strong>${esc(res.translated?.title || res.language_label)}</strong>
            <p style="margin:6px 0 0">${esc(res.translated?.description || '')}</p>
          </div>
          <div class="ai-notice-bar">${esc(res.verification_notice || 'Verify critical details against the original text.')}</div>
        `;
      } catch (err) {
        out.innerHTML = `<div class="ai-warning-box">${esc(err.message)}</div>`;
      }
    });
  }

  function renderAdminForecastTab(body) {
    body.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">AI Community Needs Prediction &amp; Demand Forecasting</h3>
            <div class="meta-line">Distinguishes verified historical platform facts from AI-estimated demand trajectories, with explicit record coverage &amp; uncertainty.</div>
          </div>
        </div>
        <form id="ai-forecast-form" class="action-row-inline">
          <input name="region" value="All Registered Regions" placeholder="Region / Province (e.g. Mpumalanga)" style="min-width:240px">
          <button type="submit" class="btn-gold">Generate Needs Forecast</button>
        </form>
        <div id="ai-forecast-out">${lastForecast ? renderForecastHtml(lastForecast) : '<p class="meta-line" style="margin-top:10px">Run a forecast to compare current verified demand against AI-estimated pressure points.</p>'}</div>
      </div>
    `;

    body.querySelector('#ai-forecast-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const out = body.querySelector('#ai-forecast-out');
      out.innerHTML = `<div class="ai-response-surface">Evaluating historical platform records and forecasting demand…</div>`;
      try {
        const res = await core().api('/api/ai/admin/forecast', {
          method: 'POST',
          body: JSON.stringify({ region: e.target.elements.region.value }),
        });
        lastForecast = res.forecast;
        out.innerHTML = renderForecastHtml(lastForecast);
      } catch (err) {
        out.innerHTML = `<div class="ai-warning-box">${esc(err.message)}</div>`;
      }
    });
  }

  function renderForecastHtml(f) {
    const cov = f.data_coverage || {};
    const hist = f.historical_facts || {};
    const est = f.ai_estimated_forecast || {};
    return `
      <div class="ai-panel-subtle" style="margin-top:12px">
        <div class="ai-meta-line">
          <span>Data Range: <strong class="tabular">${esc(cov.date_range?.start)} to ${esc(cov.date_range?.end)}</strong></span>
          <span aria-hidden="true">·</span>
          <span>Records Used: <strong class="tabular">${cov.records_used || 0}</strong></span>
          <span aria-hidden="true">·</span>
          <span>Confidence: <strong>${esc(String(est.confidence_level || 'low').toUpperCase())}</strong></span>
        </div>
        <p style="margin:6px 0 0;font-size:0.84rem">${esc(cov.coverage_note || '')}</p>
      </div>
      <div class="ai-split-grid">
        <div class="ai-panel">
          <span class="ai-section-label">Verified Historical &amp; Current Facts</span>
          <p style="font-size:0.86rem;margin:4px 0">${esc(hist.summary || '')}</p>
          <strong>Demand Highlights</strong>
          <ul class="ai-list-clean">${(hist.current_demand_highlights || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
          <strong style="display:block;margin-top:8px">Unmet Resource Gaps</strong>
          <ul class="ai-list-clean">${(hist.unmet_need_gaps || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        </div>
        <div class="ai-panel">
          <span class="ai-section-label">${esc(est.label || 'AI-Estimated Future Demand')}</span>
          <div class="ai-warning-box" style="margin-bottom:8px">${esc(est.uncertainty_note || '')}</div>
          ${(est.estimated_future_demand || [])
            .map(
              (item) => `
            <div style="padding:8px 0;border-bottom:1px solid var(--border)">
              <strong>${esc(item.category)} — ${esc(item.area)}</strong> (${esc(item.estimated_direction)})
              <div class="meta-line">${esc(item.rationale)}</div>
            </div>
          `
            )
            .join('')}
          <strong style="display:block;margin-top:10px">Recommended Interventions</strong>
          <ul class="ai-list-clean">${(f.recommended_interventions || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        </div>
      </div>
    `;
  }

  function renderAdminReportsTab(body) {
    body.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">AI Natural-Language Reports &amp; Export</h3>
            <div class="meta-line">Generate operational reports grounded in database records, with CSV, Excel-readable .xls, and branded PDF export.</div>
          </div>
          <div class="action-row-inline no-print">
            <button type="button" data-ai-report-export="csv" class="btn-subtle" ${lastReport ? '' : 'disabled'}>Export CSV</button>
            <button type="button" data-ai-report-export="excel" class="btn-subtle" ${lastReport ? '' : 'disabled'}>Export Excel (.xls)</button>
            <button type="button" data-ai-report-export="pdf" class="btn-gold" ${lastReport ? '' : 'disabled'}>Export PDF (Watermarked)</button>
          </div>
        </div>
        <form id="ai-report-form" class="stack-sm no-print">
          <label>Describe the report you need
            <input name="prompt" required placeholder="e.g. Generate a monthly report of food and clothing assistance across provinces">
          </label>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="submit" class="btn-gold">Generate Report</button>
            ${[
              'Generate a monthly report of food and clothing assistance',
              'Compare employment opportunities with the number of members seeking employment',
              'Identify communities with high demand and low donor activity',
            ]
              .map((p) => `<button type="button" class="btn-subtle" data-rep-preset="${esc(p)}">${esc(p)}</button>`)
              .join('')}
          </div>
        </form>
        <div id="ai-report-out">${lastReport ? renderReportHtml(lastReport) : ''}</div>
      </div>
    `;

    const form = body.querySelector('#ai-report-form');
    const out = body.querySelector('#ai-report-out');
    form?.querySelectorAll('[data-rep-preset]').forEach((b) => {
      b.addEventListener('click', () => {
        form.elements.prompt.value = b.dataset.repPreset;
      });
    });

    const bindExportButtons = () => {
      body.querySelectorAll('[data-ai-report-export]').forEach((btn) => {
        btn.disabled = !lastReport;
        btn.onclick = () => {
          if (!lastReport) return;
          const fmt = btn.dataset.aiReportExport;
          const ext = fmt === 'excel' ? 'xlsx' : fmt;
          core().downloadExportFile('/api/reports/export', {
            method: 'POST',
            body: { report: lastReport, format: fmt },
            filename: `sisonke-ai-report.${ext}`,
          });
        };
      });
    };
    bindExportButtons();

    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      out.innerHTML = `<div class="ai-response-surface">Building structured report from verified records…</div>`;
      try {
        const res = await core().api('/api/ai/admin/report', {
          method: 'POST',
          body: JSON.stringify({ prompt: form.elements.prompt.value }),
        });
        lastReport = res.report;
        out.innerHTML = renderReportHtml(lastReport);
        bindExportButtons();
      } catch (err) {
        out.innerHTML = `<div class="ai-warning-box">${esc(err.message)}</div>`;
      }
    });
  }

  function renderReportHtml(r) {
    const series = r.chart_series || [];
    const maxVal = Math.max(1, ...series.map((s) => Number(s.value || 0)));
    const cols = r.table?.columns || [];
    const rows = r.table?.rows || [];
    return `
      <div class="ai-panel" style="margin-top:12px">
        <h4 style="margin:0 0 4px">${esc(r.report_title)}</h4>
        <div class="ai-meta-line">
          <span>Period: <strong>${esc(r.reporting_period)}</strong></span>
          <span aria-hidden="true">·</span>
          <span>Source: ${esc(r.data_source)}</span>
          <span aria-hidden="true">·</span>
          <span>Records Used: <strong class="tabular">${r.record_count}</strong></span>
        </div>
        <p style="margin:10px 0;font-size:0.88rem">${esc(r.written_summary)}</p>
        ${
          series.length
            ? `
          <div class="ai-chart-bars">
            ${series
              .map(
                (pt) => `
              <div class="ai-chart-row">
                <span>${esc(pt.label)}</span>
                <div class="ai-chart-track"><div class="ai-chart-fill" style="width:${Math.round((pt.value / maxVal) * 100)}%"></div></div>
                <strong class="tabular" style="text-align:right">${pt.value}</strong>
              </div>
            `
              )
              .join('')}
          </div>
        `
            : ''
        }
        ${
          cols.length
            ? `
          <div class="table-scroll" style="margin-top:10px">
            <table class="data-table">
              <thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead>
              <tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td class="tabular">${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody>
            </table>
          </div>
        `
            : ''
        }
        <div class="ai-split-grid">
          <div><strong>Observed Trends</strong><ul class="ai-list-clean">${(r.trends || []).map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>
          <div><strong>AI Recommendations</strong><ul class="ai-list-clean">${(r.recommendations || []).map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>
        </div>
        <div class="ai-notice-bar">${esc(r.ai_interpretation_label)}</div>
      </div>
    `;
  }

  function renderAdminSafetyTab(body) {
    body.innerHTML = `
      <div class="card">
        <h3 class="card-title">Fraud Detection &amp; Live URL Reputation</h3>
        <p class="meta-line">Combines local anti-scam signals with configured VirusTotal and OTX URL reputation checks. Only the public URL is sent to those providers; text stays on Sisonke. Results support human review and never disable accounts automatically.</p>
        <form id="ai-safety-scan-form" class="stack-sm">
          <div class="form-grid">
            <label>Target Type
              <select name="target_type">
                <option value="opportunity_post">Opportunity / Job Post</option>
                <option value="url">External Application Link (URL)</option>
                <option value="message">Message / Solicitation Text</option>
                <option value="volunteer_post">Volunteer Recruitment</option>
              </select>
            </label>
            <label>Public URL to Scan (Optional)<input name="url" placeholder="https://example.org/apply"></label>
          </div>
          <label>Text Content to Analyse (Never paste 13-digit ID numbers)
            <textarea name="text" rows="3" placeholder="Paste suspicious post wording, fee demand, or recruitment claim..."></textarea>
          </label>
          <button type="submit" class="btn-gold">Run Trust &amp; Safety Scan</button>
        </form>
        <div id="ai-safety-scan-out"></div>
      </div>
    `;

    const form = body.querySelector('#ai-safety-scan-form');
    const out = body.querySelector('#ai-safety-scan-out');
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      out.innerHTML = `<div class="ai-response-surface">Scanning content and public URL reputation…</div>`;
      try {
        const res = await core().api('/api/ai/safety/scan', {
          method: 'POST',
          body: JSON.stringify(Object.fromEntries(new FormData(form))),
        });
        const a = res.assessment;
        out.innerHTML = `
          <div class="${a.risk_classification === 'low_risk' ? 'ai-panel-subtle' : 'ai-risk-box'}">
            <div class="ai-meta-line">
              <span>Risk Classification: <strong>${esc(a.risk_classification.replace(/_/g, ' ').toUpperCase())}</strong></span>
              <span aria-hidden="true">·</span>
              <span>Risk Score: <strong class="tabular">${a.risk_score}/100</strong></span>
            </div>
            <p style="margin:8px 0 4px"><strong>Explanation:</strong> ${esc(a.explanation)}</p>
            ${(a.provider_results || []).length ? `<ul class="ai-list-clean">${a.provider_results.map((p) => `<li><strong>${esc(p.name)}</strong>: ${esc(p.status)} · ${esc(p.detail)}</li>`).join('')}</ul>` : '<p class="meta-line">No public URL was submitted, so external reputation providers were not queried.</p>'}
            ${(a.indicators || []).length ? `<ul class="ai-list-clean">${a.indicators.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}
            <p style="margin:8px 0 0"><strong>Recommended Admin Action:</strong> ${esc(a.recommended_action)}</p>
            <div class="ai-notice-bar">${esc(a.advisory_notice)}</div>
          </div>
        `;
      } catch (err) {
        out.innerHTML = `<div class="ai-warning-box">${esc(err.message)}</div>`;
      }
    });
  }

  async function renderAdminUsageTab(body) {
    body.innerHTML = `<div class="card"><p class="meta-line" style="margin:0">Loading AI usage &amp; quota telemetry…</p></div>`;
    try {
      const data = await core().api('/api/ai/admin/usage');
      const u = data.usage || {};
      const tot = u.totals || {};
      const paintUsage = () => {
        const pg = core().paginateList(u.recent_logs || [], 'ai_usage_logs', 15);
        body.innerHTML = `
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Gemini AI Usage, Cost Controls &amp; Retention</h3>
                <div class="ai-meta-line">
                  <span>Model: <strong class="tabular">${esc(u.active_model)}</strong></span>
                  <span aria-hidden="true">·</span>
                  <span>Retention Policy: <strong class="tabular">${u.retention_days || 30} days</strong> (non-PII logs only)</span>
                </div>
              </div>
              <button type="button" id="ai-prune-logs-btn" class="btn-subtle">Prune Expired Logs</button>
            </div>
            <div class="kpi-strip">
              <div class="kpi-card"><span class="kpi-value tabular">${u.today_requests || 0}/${u.daily_cap || 1500}</span><span class="kpi-label">Today / Daily Cap</span></div>
              <div class="kpi-card"><span class="kpi-value tabular">${tot.live_success || 0}</span><span class="kpi-label">Live Gemini Calls</span></div>
              <div class="kpi-card"><span class="kpi-value tabular">${tot.cache_hits || 0}</span><span class="kpi-label">Cache Hits (Saved Cost)</span></div>
              <div class="kpi-card"><span class="kpi-value tabular">${tot.total_tokens || 0}</span><span class="kpi-label">Tokens Consumed</span></div>
              <div class="kpi-card"><span class="kpi-value tabular">${tot.avg_latency_ms || 0} ms</span><span class="kpi-label">Avg Latency</span></div>
            </div>
            <div class="table-scroll">
              <table class="data-table">
                <thead><tr><th>Time</th><th>Feature</th><th>Role</th><th>Model</th><th>Status</th><th>Tokens</th><th>Latency</th></tr></thead>
                <tbody>
                  ${pg.slice
                    .map(
                      (l) => `
                    <tr>
                      <td class="tabular">${esc(l.created_at)}</td>
                      <td>${esc(l.feature_key)}</td>
                      <td>${esc(l.role_slug)}</td>
                      <td class="tabular">${esc(l.model_name)}</td>
                      <td>${esc(l.status)}</td>
                      <td class="tabular">${l.total_tokens || 0}</td>
                      <td class="tabular">${l.latency_ms || 0} ms</td>
                    </tr>
                  `
                    )
                    .join('') || '<tr><td colspan="7">No AI requests logged yet.</td></tr>'}
                </tbody>
              </table>
            </div>
            ${core().renderPaginationBar(pg, 'ai_usage_logs')}
          </div>
        `;
        core().bindPagination(body, paintUsage);
        body.querySelector('#ai-prune-logs-btn')?.addEventListener('click', async () => {
          const res = await core().api('/api/ai/admin/logs/prune', { method: 'DELETE' });
          core().toast(`Pruned ${res.pruned_count || 0} expired log(s).`);
          renderAdminUsageTab(body);
        });
      };
      paintUsage();
    } catch (err) {
      body.innerHTML = `<div class="card"><div class="ai-warning-box">${esc(err.message)}</div></div>`;
    }
  }

  // -------------------------------------------------------------------------
  // Volunteer Dashboard AI Skill & Assignment Guidance Panel
  // -------------------------------------------------------------------------
  function renderVolunteerAiPanel(mountEl) {
    if (!mountEl) return;
    const role = core().state?.user?.role;
    if (!['volunteer', 'platform_admin'].includes(role)) return;
    const isAdmin = role === 'platform_admin';

    mountEl.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">${isAdmin ? 'AI Volunteer Coverage &amp; Schedule Coordination' : 'AI Volunteer Activity &amp; Skills Assistant'}</h2>
            <div class="meta-line">Matches verified skills and availability with approved assignments and identifies regional volunteer shortages.</div>
          </div>
          <button type="button" id="vol-ai-run-btn" class="btn-gold">${isAdmin ? 'Analyse Coverage &amp; Shortages' : 'Recommend Roles with AI'}</button>
        </div>
        <div id="vol-ai-output"></div>
      </div>
    `;

    mountEl.querySelector('#vol-ai-run-btn')?.addEventListener('click', async () => {
      const out = mountEl.querySelector('#vol-ai-output');
      out.innerHTML = `<div class="ai-response-surface">Evaluating volunteer skills and open community projects…</div>`;
      try {
        const res = await core().api('/api/ai/volunteer/assist', {
          method: 'POST',
          body: JSON.stringify({}),
        });
        const g = res.guidance || {};
        out.innerHTML = `
          <div class="ai-panel-subtle">
            <p style="margin:0 0 8px;font-size:0.9rem">${esc(g.summary || '')}</p>
            <div class="ai-split-grid">
              <div>
                <strong>Recommended Roles / Matches</strong>
                <ul class="ai-list-clean">
                  ${(g.recommended_roles || []).map((r) => `<li><strong>${esc(r.title)}</strong> (${r.fit_score}% fit) — ${esc(r.match_reason)}</li>`).join('') || '<li>No open roles matched right now.</li>'}
                </ul>
              </div>
              <div>
                <strong>Coverage Shortages &amp; Guidance</strong>
                <ul class="ai-list-clean">
                  ${[...(g.coverage_gaps || []), ...(g.coordination_guidance || [])].map((x) => `<li>${esc(x)}</li>`).join('')}
                </ul>
              </div>
            </div>
          </div>
        `;
      } catch (err) {
        out.innerHTML = `<div class="ai-warning-box">${esc(err.message)}</div>`;
      }
    });
  }

  window.SisonkeAiWorkspace = {
    renderAiIntelligenceHub,
    renderVolunteerAiPanel,
  };
})();
