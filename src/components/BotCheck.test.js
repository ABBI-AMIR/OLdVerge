import { describe, expect, it } from 'vitest';
import { AUTO_RETRIES, botCheckMessage } from './BotCheck.jsx';

describe('bot check messages', () => {
  it('never asks the visitor to reload the page, which would clear the form', () => {
    for (const kind of ['failed', 'unavailable']) {
      for (const failures of [0, 1, AUTO_RETRIES + 1, 9]) {
        const text = botCheckMessage(kind, failures, '600010');
        expect(text).not.toMatch(/reload/i);
        expect(text).toMatch(/Try again/);
        expect(text).toMatch(/details stay filled in/);
      }
    }
  });

  it('adds browser and VPN advice only after the automatic retries are used up', () => {
    expect(botCheckMessage('failed', 1, null)).not.toMatch(/VPN|Instagram/);
    expect(botCheckMessage('failed', AUTO_RETRIES, null)).not.toMatch(/VPN/);
    expect(botCheckMessage('failed', AUTO_RETRIES + 1, null)).toMatch(/VPN or ad blocker.*Instagram, WhatsApp or Facebook browser/);
  });

  it('explains a script that could not load separately from a failed check', () => {
    expect(botCheckMessage('unavailable', 0, null)).toMatch(/could not load.*internet connection/);
  });

  it('shows a short, cleaned Cloudflare reference code', () => {
    expect(botCheckMessage('failed', 1, '600010')).toMatch(/\(Reference: 600010\)$/);
    expect(botCheckMessage('failed', 1, '<b>x</b>"onerror')).toMatch(/\(Reference: bxbonerror\)$/);
    expect(botCheckMessage('failed', 1, null)).not.toMatch(/Reference/);
  });
});
