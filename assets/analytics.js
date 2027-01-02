(function () {
  'use strict';
  // Only count visits to the public website, never local previews.
  if (!['bragbag.app', 'www.bragbag.app'].includes(location.hostname)) return;

  var choiceKey = 'brag_website_analytics';
  var privacySignal = navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';
  var optedOut = false;
  var storageAvailable = true;
  try {
    optedOut = localStorage.getItem(choiceKey) === 'declined';
    // The old website integration stored PostHog identifiers on this origin.
    Object.keys(localStorage).forEach(function (key) {
      if (/^(ph_phc_[\w-]+_posthog|__ph_opt_in_out_phc_[\w-]+)$/.test(key)) {
        localStorage.removeItem(key);
      }
    });
    sessionStorage.removeItem('brag_website_source');
  } catch (_) {
    storageAvailable = false;
  }

  var settings = document.querySelector('[data-website-analytics-settings]');
  if (settings) {
    settings.hidden = false;
    var button = settings.querySelector('button');
    var status = settings.querySelector('[role="status"]');
    if (privacySignal || !storageAvailable) {
      button.hidden = true;
      status.textContent = 'Website analytics is disabled by your browser privacy settings.';
    } else {
      button.textContent = optedOut ? 'Enable website analytics' : 'Disable website analytics';
      status.textContent = optedOut ? 'Website analytics is disabled in this browser.' : 'Website analytics is enabled in this browser.';
      button.addEventListener('click', function () {
        try {
          if (optedOut) localStorage.removeItem(choiceKey);
          else localStorage.setItem(choiceKey, 'declined');
          location.reload();
        } catch (_) {
          status.textContent = 'Your browser could not save this choice.';
        }
      });
    }
  }
  if (privacySignal || optedOut || !storageAvailable) return;

  // Cloudflare's public site token identifies the website, not its visitors.
  var script = document.createElement('script');
  script.type = 'module';
  script.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  script.setAttribute('data-cf-beacon', JSON.stringify({ token: '0bfc2398a84f4d51aed033f556710daa' }));
  document.body.appendChild(script);
})();
