/**
 * Cloudflare Worker: pegar TODO este archivo en el editor del Worker
 * (reemplaza el script anterior).
 *
 * Variables en Cloudflare (Settings → Variables):
 * - RECAPTCHA_SECRET  (Secret)  → clave SECRETA de Google
 * - RECAPTCHA_SITE_KEY (Text)   → clave de SITIO (pública) de Google
 *
 * Rutas:
 * - GET  /embed  → página HTML del checkbox (origen HTTPS válido para reCAPTCHA)
 * - POST /       → validación siteverify (igual que antes)
 */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    if (url.pathname === '/embed' || url.pathname === '/embed/') {
      const siteKey = env.RECAPTCHA_SITE_KEY || '';
      if (!siteKey) {
        return new Response('Missing RECAPTCHA_SITE_KEY on worker', {
          status: 500,
          headers: { 'Content-Type': 'text/plain; charset=utf-8', ...cors },
        });
      }
      const html = `<!DOCTYPE html>
<html><head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<script src="https://www.google.com/recaptcha/api.js" async defer></script>
<style>
  html,body{margin:0;height:100%;background:#fff;display:flex;align-items:center;justify-content:center;}
</style>
</head><body>
<div class="g-recaptcha" data-sitekey="${siteKey}"
  data-callback="onCaptchaOk" data-expired-callback="onCaptchaExpired" data-error-callback="onCaptchaError"></div>
<script>
function post(type, token) {
  var payload = JSON.stringify({ type: type, token: token || '' });
  if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
    window.ReactNativeWebView.postMessage(payload);
  } else if (window.parent && window.parent !== window) {
    window.parent.postMessage(payload, '*');
  }
}
function onCaptchaOk(token) { post('ok', token); }
function onCaptchaExpired() { post('expired', ''); }
function onCaptchaError() { post('error', ''); }
</script>
</body></html>`;
      return new Response(html, {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8', ...cors },
      });
    }

    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ success: false, error: 'Method not allowed' }), {
        status: 405,
        headers: { 'Content-Type': 'application/json', ...cors },
      });
    }

    const secret = env.RECAPTCHA_SECRET;
    if (!secret) {
      return new Response(JSON.stringify({ success: false, error: 'Server misconfigured' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json', ...cors },
      });
    }

    let token = '';
    try {
      const body = await request.json();
      token = typeof body.token === 'string' ? body.token : '';
    } catch {
      token = '';
    }

    if (!token) {
      return new Response(JSON.stringify({ success: false, error: 'Missing token' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...cors },
      });
    }

    const form = new URLSearchParams();
    form.set('secret', secret);
    form.set('response', token);

    const googleRes = await fetch('https://www.google.com/recaptcha/api/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });

    const data = await googleRes.json();

    return new Response(
      JSON.stringify({
        success: Boolean(data.success),
        'error-codes': data['error-codes'] || [],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json', ...cors } }
    );
  },
};
