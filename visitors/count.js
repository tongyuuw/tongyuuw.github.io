// No identifier leaves the browser. Only the first visit adds a visitor.
(() => {
  if (location.hostname !== 'tongyuuw.github.io' || navigator.globalPrivacyControl ||
      navigator.doNotTrack === '1') return;
  const key = 'tongyu.home.visited.v1';
  const visit = async () => {
    if (document.visibilityState !== 'visible' || document.prerendering) return;
    document.removeEventListener('visibilitychange', visit);
    document.removeEventListener('prerenderingchange', visit);
    let storage;
    for (const name of ['localStorage', 'sessionStorage']) {
      try {
        const store = window[name];
        const seen = store.getItem(key) === '1';
        if (!seen) store.setItem(key, '0');
        storage = store;
        break;
      } catch { /* Storage can be disabled in private windows. */ }
    }
    let first = false;
    try {
      first = storage?.getItem(key) !== '1';
      // Mark before sending so a quick navigation or a second tab cannot double-count.
      if (first) storage?.setItem(key, '1');
      const response = await fetch('https://tongyuuw-visitors.pages.dev/visit', {
        method: 'POST', body: first ? '1' : '0', keepalive: true,
        credentials: 'omit', referrerPolicy: 'no-referrer'
      });
      if (!response.ok && first) storage?.removeItem(key);
    } catch {
      try { if (first) storage?.removeItem(key); } catch { /* Storage unavailable. */ }
    }
  };
  document.addEventListener('visibilitychange', visit);
  document.addEventListener('prerenderingchange', visit);
  visit();
})();
