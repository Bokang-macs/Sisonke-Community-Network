(function () {
  const NEED = ['personal', 'location'];
  let box;
  async function refresh() {
    try {
      const data = await (await rawFetch('/api/auth/me', { credentials: 'same-origin' })).json();
      render(data.user);
    } catch (e) { /* offline: the server still enforces the lock */ }
  }
  function render(user) {
    try { renderInner(user); } catch (e) { /* never block the app because of the notice */ }
  }
  function renderInner(user) {
    const ws = document.getElementById('workspace');
    const pc = user && user.profile_completion;
    if (box) { box.remove(); box = null; }
    if (!pc || !ws || ws.hidden || user.role === 'platform_admin' || pc.percentage === 100) return;
    const sections = (pc.sections && typeof pc.sections === 'object') ? pc.sections : {};
    const locked = NEED.some(k => sections[k] && !sections[k].completed);
    box = document.createElement('details');
    box.id = 'profile-lock-notice';
    box.open = locked && window.innerWidth > 640; // collapsed on phones so it covers little
    box.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:9999;width:min(320px,calc(100vw - 24px));padding:12px 14px;background:var(--surface,#fff);color:var(--ink,#14231c);border:2px solid ' + (locked ? '#b45309' : '#166534') + ';border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,0.22);font-size:14px';
    const add = (tag, text) => { const el = document.createElement(tag); el.textContent = text; box.appendChild(el); return el; };
    add('summary', 'Profile ' + pc.percentage + '% complete' + (locked ? ' (features locked)' : ''));
    const bar = add('progress', ''); bar.max = 100; bar.value = pc.percentage; bar.style.width = '100%';
    add('p', locked
      ? 'Requests, donations, pledges and applications unlock after Personal Identity and Location. Safety reporting always stays open.'
      : 'Features unlocked. Finish the rest for better matches.');
    Object.values(sections).forEach(s => add('div', (s.completed ? '✓ ' : '○ ') + (s.label || '')));
    add('p', 'Update these under My Profile & Activity.');
    ws.appendChild(box);
  }
  window.SisonkeProfileLock = { refresh, render };
  const rawFetch = window.fetch.bind(window);
  window.fetch = async function (input, init) {
    const res = await rawFetch(input, init);
    const method = ((init && init.method) || 'GET').toUpperCase();
    if (method !== 'GET') setTimeout(refresh, 300);
    return res;
  };
  document.addEventListener('DOMContentLoaded', refresh);
})();
