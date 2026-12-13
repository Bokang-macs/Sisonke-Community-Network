(() => {
  const GUIDE = {
    community_member: ['Give truthful information', 'Keep your contact details up to date', 'Confirm when help arrives', 'Report scams or anyone asking for a fee', 'Appeal or complain if something is wrong'],
    donor: ['Deliver pledges on time', 'Give items that are safe and usable', 'Say early if plans change', 'Contact recipients only through an approved connection'],
    volunteer: ['Complete tasks on time or report that you cannot', 'Protect personal information', 'Never ask for payment or favours', 'Report safety concerns, especially about children'],
    platform_admin: ['Review every request, pledge and task fairly', 'Give a reason when rejecting', 'Protect personal information', 'Act quickly on safety reports'],
  };
  document.getElementById('role-guide-btn')?.addEventListener('click', async () => {
    const me = await fetch('/api/auth/me', { credentials: 'same-origin' }).then((r) => r.json()).catch(() => ({}));
    const items = GUIDE[me.user?.role] || GUIDE.community_member;
    const list = document.getElementById('role-guide-list');
    const dlg = document.getElementById('role-guide');
    if (list) list.innerHTML = items.map((t) => `<li>${t}</li>`).join('');
    if (dlg && typeof dlg.showModal === 'function') dlg.showModal();
  });
  document.getElementById('logout-btn')?.addEventListener('click', async () => {
    try {
      if (!('caches' in window)) return;
      for (const name of await caches.keys()) {
        const cache = await caches.open(name);
        for (const req of await cache.keys()) {
          if (req.url.includes('/api/')) await cache.delete(req);
        }
      }
    } catch {}
  });
})();
