(() => {
  const id = 'G-4M30EQZ005';
  if (!/^G-[A-Z0-9]+$/.test(id) || location.origin !== 'https://deskcal.app') return;

  const pages = ['/', '/privacy.html', '/terms.html',
    '/google-calendar-windows-desktop.html', '/google-tasks-desktop-calendar.html'];
  const store = 'https://apps.microsoft.com/detail/9NPF56DQ78XB';

  // Resolve only complete, unambiguous launch links. Never copy the input query.
  function launchCampaign() {
    const params = new URLSearchParams(location.search);
    const one = key => params.getAll(key).length === 1 ? params.get(key) : null;
    const platform = ['youtube', 'x', 'tiktok', 'reddit'].find(x => x === one('utm_source'));
    const labels = new Map([
      ['profile', 'profile'], ['remotion_ad', 'remotion'], ['setup_guide', 'setup'],
      ['organic_reply', 'reply'], ['original_ad', 'original']
    ]);
    const content = one('utm_content');
    if (!platform || !labels.has(content) || one('utm_medium') !== 'social' ||
        one('utm_campaign') !== 'deskcal_launch') return null;
    return {
      query: new URLSearchParams({ utm_source: platform, utm_medium: 'social',
        utm_campaign: 'deskcal_launch', utm_content: content }).toString(),
      storeUrl: store + '?cid=web_' + platform + '_' + labels.get(content)
    };
  }

  const campaign = launchCampaign();
  const key = 'deskcal.analytics.v1';
  const settings = document.getElementById('analytics-settings');
  const panel = document.createElement('section');
  panel.id = 'analytics-choice';
  panel.setAttribute('aria-label', 'Optional website analytics');
  panel.innerHTML = `
    Allow Google Analytics cookies to measure page views, referrals and Microsoft Store clicks?
    You can change this in the footer. <a href="/privacy.html#website">Privacy policy</a><br>
    <button type="button">Accept</button><button type="button">Decline</button>`;
  document.body.append(panel);
  // Carry only public labels between site pages without storing a visitor record.
  if (campaign) {
    for (const link of document.querySelectorAll('a[href]')) {
      const raw = link.getAttribute('href');
      if (raw.startsWith('#') || link.origin !== location.origin ||
          !pages.includes(link.pathname) || link.search) continue;
      link.search = campaign.query;
    }
  }
  const [accept, decline] = panel.querySelectorAll('button');
  settings.hidden = false;
  settings.onclick = () => {
    panel.hidden = false;
    accept.focus();
  };

  function preference() {
    try { return localStorage.getItem(key); } catch { return null; }
  }

  let active = false;
  function choose(value) {
    try { localStorage.setItem(key, value); } catch {
      panel.textContent = 'Preferences unavailable. Analytics is off.';
      stop();
      return;
    }
    panel.hidden = true;
    if (document.activeElement === accept || document.activeElement === decline) settings.focus({ preventScroll: true });
    sync();
  }
  accept.onclick = () => choose('yes');
  decline.onclick = () => choose('no');

  function stop() {
    window['ga-disable-' + id] = true;
    for (const name of ['_ga', '_ga_' + id.slice(2)]) {
      document.cookie = name + '=; Max-Age=0; Path=/; Secure';
      document.cookie = name + '=; Max-Age=0; Path=/; Domain=deskcal.app; Secure';
    }
    if (active) location.reload();
  }

  function sync() {
    const choice = preference();
    panel.hidden = choice === 'yes' || choice === 'no';
    if (choice !== 'yes') return stop();
    if (active) return;
    active = true;
    window['ga-disable-' + id] = false;
    // The Google tag can restore query parameters even with page_location set.
    const query = campaign ? '?' + campaign.query : '';
    const anchor = document.getElementById(location.hash.slice(1)) ? location.hash : '';
    if (location.search || location.hash !== anchor) {
      history.replaceState(history.state, '', location.pathname + query + anchor);
    }
    const destination = campaign ? campaign.storeUrl : store;
    for (const link of document.querySelectorAll('a[href]')) {
      if (link.href === store) link.href = destination;
    }
    window.dataLayer = [];
    function tag() { window.dataLayer.push(arguments); }
    tag('consent', 'default', {
      analytics_storage: 'granted', ad_storage: 'denied',
      ad_user_data: 'denied', ad_personalization: 'denied'
    });
    tag('js', new Date());

    // Only send known public sources. Never forward arbitrary URLs or campaign values.
    const sources = ['google.com', 'bing.com', 'duckduckgo.com', 'reddit.com',
      'youtube.com', 'github.com', 'facebook.com', 'linkedin.com', 'x.com', 't.co'];
    const host = document.referrer ? new URL(document.referrer).hostname : '';
    const source = sources.find(domain => host === domain || host.endsWith('.' + domain));
    const path = pages.includes(location.pathname) ? location.pathname : '/';
    tag('config', id, {
      page_location: location.origin + path + query,
      page_referrer: source ? 'https://' + source + '/' : '',
      allow_google_signals: false, allow_ad_personalization_signals: false,
      cookie_expires: 90 * 86400, cookie_update: false
    });
    const script = document.createElement('script');
    script.referrerPolicy = 'no-referrer';
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.append(script);

    function track(event) {
      if (!event.isTrusted || event.defaultPrevented || preference() !== 'yes') return;
      if (event.button !== (event.type === 'click' ? 0 : 1)) return;
      const link = event.target.closest('a');
      if (link?.href !== destination) return;
      const placement = link.closest('nav') ? 'navigation' :
        link.closest('.bottom-cta') ? 'bottom' : 'hero';
      tag('event', 'microsoft_store_click', { placement });
    }
    window.addEventListener('click', track);
    window.addEventListener('auxclick', track);
  }

  window.addEventListener('storage', sync);
  window.addEventListener('pageshow', sync);
  sync();
})();
