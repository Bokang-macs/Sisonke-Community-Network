(function () {
  const URGENT = /danger|emergency|abus|traffick|kidnap|suicid|hurt|violen|rape|attack/i;
  const GUIDE = [
    [/lock|unlock|profile|complete/i, 'Open My Profile & Activity and finish Personal Identity and Location. That unlocks requests, donations, pledges and applications.'],
    [/verif/i, 'Some actions also need a verified account. Complete verification in My Profile & Activity, then wait for approval.'],
    [/request|food|help|assist/i, 'To ask for help: complete your profile, get verified, then submit an assistance request from your member workspace.'],
    [/donat|pledge/i, 'To give: complete your profile, then choose a campaign and make a pledge or donation.'],
    [/volunteer|job|opportunit|apply/i, 'Browse Opportunities, open one that fits you and apply. Your profile must have Personal Identity and Location.'],
    [/report|safety|scam|fraud/i, 'Use the safety report option. It is never locked.']
  ];
  const FALLBACK = 'I can guide you on your profile, verification, requests, donations, opportunities and safety reports.';
  let helperEl = null;

  async function answer(q) {
    if (URGENT.test(q)) {
      return 'If anyone is in immediate danger, call 10111 (police) or 112 from a mobile. GBV Command Centre: 0800 428 428. Human trafficking hotline: 0800 222 777.';
    }
    const local = (GUIDE.find(g => g[0].test(q)) || [null, FALLBACK])[1];
    try {
      const me = await (await fetch('/api/auth/me', { credentials: 'same-origin' })).json();
      if (!me.user) return local;
      const pageTitle = document.getElementById('top-view-title')?.textContent?.trim() || document.title;
      const pageText = (document.getElementById('view-container')?.innerText || '').replace(/\s+/g, ' ').slice(0, 5000);
      const res = await fetch('/api/ai/assistant', {
        method: 'POST', credentials: 'same-origin',
        signal: AbortSignal.timeout(55000),
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': me.csrfToken || '' },
        body: JSON.stringify({ mode: 'qa', question: q, page_context: { title: pageTitle, visible_text: pageText } })
      });
      const data = await res.json();
      if (data.ok && data.answer) return data.answer + (data.ai_message ? '\n\n' + data.ai_message : '');
      return local + (data.error ? '\n\n(AI unavailable: ' + data.error + ')' : '');
    } catch (e) {
      return local;
    }
  }

  function unmount() {
    if (helperEl) {
      helperEl.remove();
      helperEl = null;
    }
    const existing = document.getElementById('sisonke-ai-helper');
    if (existing) existing.remove();
  }

  function mountInsideWorkspace() {
    const ws = document.getElementById('workspace');
    if (!ws || ws.hidden) {
      unmount();
      return;
    }
    if (helperEl && ws.contains(helperEl)) return;
    unmount();

    const el = (tag, parent, props) => parent.appendChild(Object.assign(document.createElement(tag), props));
    const box = el('details', ws, { id: 'sisonke-ai-helper', className: 'ai-helper' });
    el('summary', box, { textContent: 'Ask Sisonke AI' });
    const log = el('div', box, { className: 'ai-helper-log', textContent: 'How can I help you use Sisonke?' });
    log.setAttribute('aria-live', 'polite');
    const row = el('div', box, { className: 'ai-helper-row' });
    const input = el('input', row, { maxLength: 800, placeholder: 'e.g. How do I request food?' });
    input.setAttribute('aria-label', 'Your question');
    const send = el('button', row, { type: 'button', textContent: 'Send' });
    const ask = async () => {
      const q = input.value.trim();
      if (!q || send.disabled) return;
      input.value = ''; send.disabled = true;
      el('p', log, { textContent: 'You: ' + q });
      const reply = el('p', log, { textContent: 'Thinking…' });
      reply.textContent = await answer(q);
      log.scrollTop = log.scrollHeight; send.disabled = false;
    };
    send.onclick = ask;
    input.onkeydown = e => { if (e.key === 'Enter') ask(); };
    helperEl = box;
  }

  window.SisonkeAiHelper = {
    mountInsideWorkspace,
    unmount,
  };

  document.addEventListener('DOMContentLoaded', () => {
    const ws = document.getElementById('workspace');
    if (ws && !ws.hidden) {
      mountInsideWorkspace();
    } else {
      unmount();
    }
  });
})();
