import { useEffect, useRef, useState } from 'react';
import { isBackend } from '../lib/config.js';

let loading;
export function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!loading) loading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.onload = () => window.turnstile ? resolve(window.turnstile) : reject(new Error('bot_check_unavailable'));
    script.onerror = () => { script.remove(); loading = null; reject(new Error('bot_check_unavailable')); };
    document.head.appendChild(script);
  });
  return loading;
}

export const formBotToken = (form) => new FormData(form).get('cf-turnstile-response') || '';

// How many times a failed check is retried automatically before the visitor is asked to act.
export const AUTO_RETRIES = 2;
const RETRY_DELAY_MS = 2500;

/**
 * What to tell the visitor. `kind` is 'failed' (Cloudflare did not pass this browser) or
 * 'unavailable' (the Cloudflare script could not load). Never asks for a page reload, which
 * would throw away everything already typed into the form.
 */
export function botCheckMessage(kind, failures, code) {
  if (kind === 'unavailable') return 'The security check could not load. Check your internet connection, then tap Try again. Your details stay filled in.';
  const base = 'The security check did not pass. Tap Try again. Your details stay filled in.';
  const help = failures > AUTO_RETRIES
    ? ' Still not working? Turn off any VPN or ad blocker, or open oldverge.com in Chrome or Safari instead of the Instagram, WhatsApp or Facebook browser.'
    : '';
  const ref = code ? ` (Reference: ${String(code).replace(/[^\w-]/g, '').slice(0, 12)})` : '';
  return base + help + ref;
}

export default function BotCheck({active=true}) {
  const container = useRef(null);
  const widget = useRef({ api: null, id: undefined });
  const [problem, setProblem] = useState(null); // null | { kind, failures, code }
  const [attempt, setAttempt] = useState(0); // bumped to reload the script after it failed to load
  useEffect(() => {
    const key = import.meta.env.VITE_TURNSTILE_SITE_KEY;
    if (!active || !isBackend || !key) return undefined;
    let cancelled = false; let token; let failures = 0; let timer;
    const state = widget.current;
    const reset = (event) => { if (event.detail === token && state.id !== undefined) { token = null; state.api.reset(state.id); } };
    window.addEventListener('ov-bot-token-used', reset);
    loadTurnstile().then((service) => {
      if (cancelled) return;
      state.api = service;
      state.id = service.render(container.current, {
        sitekey: key,
        // We retry ourselves so the visitor always sees a clear message and a working button.
        retry: 'never',
        'refresh-expired': 'auto',
        callback: (value) => { token = value; failures = 0; setProblem(null); },
        'expired-callback': () => { token = null; },
        'error-callback': (code) => {
          token = null;
          failures += 1;
          setProblem({ kind: 'failed', failures, code });
          if (failures <= AUTO_RETRIES) {
            window.clearTimeout(timer);
            timer = window.setTimeout(() => { if (!cancelled && state.id !== undefined) state.api.reset(state.id); }, RETRY_DELAY_MS);
          }
          return true; // handled here: Cloudflare should not throw its own error
        },
      });
    }).catch(() => { if (!cancelled) setProblem({ kind: 'unavailable', failures: 0, code: null }); });
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener('ov-bot-token-used', reset);
      if (state.id !== undefined) state.api.remove(state.id);
      state.api = null; state.id = undefined;
    };
  }, [active, attempt]);

  const tryAgain = () => {
    const { api, id } = widget.current;
    if (api && id !== undefined) api.reset(id); // the message clears when the check passes
    else { setProblem(null); setAttempt((value) => value + 1); }
  };

  return <div className="ov-bot-check">
    <div ref={container} />
    {problem && <div className="ov-bot-check-problem" role="alert">
      <p>{botCheckMessage(problem.kind, problem.failures, problem.code)}</p>
      <button type="button" className="ov-bot-check-retry" onClick={tryAgain}>Try again</button>
    </div>}
  </div>;
}
