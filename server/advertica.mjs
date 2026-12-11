import { readFileSync } from 'node:fs';

const bannerTag =
  '<ins style="width: 728px;height:90px" data-width="728" data-height="90" class="nbf723f5b3e" data-domain="//data527.click" data-affquery="/8723667a248063be5c06/bf723f5b3e/?placementName=default"><script src="//data527.click/js/responsive.js" async></script></ins>';

const loadMonitor = `<script>
(() => {
  const report = status => parent.postMessage({type:'onlyfachos:advertica',status}, location.origin);
  let loaded = false;
  const done = () => { loaded = true; report('loaded'); };
  const fit = () => {
    const slot = document.getElementById('advertica-slot');
    const creative = [...slot.children].find(el => el.tagName === 'IFRAME' || el.hasAttribute('data-id'));
    if (!creative) return;
    const width = parseFloat(creative.getAttribute('width')) || creative.offsetWidth;
    const height = parseFloat(creative.getAttribute('height')) || creative.offsetHeight;
    if (!width || !height) return;
    const scale = Math.min(1, slot.clientWidth / width, 90 / height);
    creative.style.border = '0';
    creative.style.position = 'absolute';
    creative.style.left = ((slot.clientWidth - width * scale) / 2) + 'px';
    creative.style.top = ((90 - height * scale) / 2) + 'px';
    creative.style.transformOrigin = '0 0';
    creative.style.transform = 'scale(' + scale + ')';
  };
  const observe = () => {
    fit();
    document.querySelectorAll('iframe').forEach(frame => {
      if (frame.dataset.observed) return;
      frame.dataset.observed = 'true';
      frame.addEventListener('load', done, {once:true});
      frame.addEventListener('error', () => report('failed'), {once:true});
    });
    [...document.images].forEach(img => {
      if (img.complete && img.naturalWidth > 0) done();
      else if (!img.dataset.observed) {
        img.dataset.observed = 'true';
        img.addEventListener('load', done, {once:true});
      }
    });
  };
  document.querySelectorAll('script[src]').forEach(script => script.addEventListener('error', () => report('failed'), {once:true}));
  const observer = new MutationObserver(observe);
  observer.observe(document.body, {childList:true,subtree:true,attributes:true,attributeFilter:['width','height']});
  window.addEventListener('resize', fit);
  observe();
  setTimeout(() => { if (!loaded) report('failed'); observer.disconnect(); }, 20000);
})();
</script>`;

export function mountAdvertica(app, { tagFile = process.env.ADVERTICA_TAG_FILE } = {}) {
  // The operator stores the provider's generated banner tag on the server.
  const tag = tagFile ? readFileSync(tagFile, 'utf8').trim() : bannerTag;
  app.get('/api/pwa/ads', (_req, res) => res.json({ enabled: !!tag, provider: 'advertica' }));
  app.get('/ios/advertica', (_req, res) => {
    res.set({
      'Cache-Control': 'no-store',
      'X-Frame-Options': 'SAMEORIGIN',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy':
        "default-src 'none'; script-src https: 'unsafe-inline'; img-src https: data:; style-src 'unsafe-inline' https:; connect-src https:; frame-src https:; frame-ancestors 'self'; base-uri 'none'; form-action 'none'; worker-src 'none'",
    });
    if (!tag) return res.status(204).end();
    res
      .type('html')
      .send(
        '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;text-align:center;overflow:hidden}#advertica-slot{position:relative;width:100%;height:90px}</style></head><body><div id="advertica-slot">' +
          tag +
          '</div>' +
          loadMonitor +
          '</body></html>',
      );
  });
}
