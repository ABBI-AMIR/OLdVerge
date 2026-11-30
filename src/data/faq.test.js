import { describe, expect, it } from 'vitest';
import { checkoutPaymentLabels, demoFaqGroups, liveFaqGroups } from './faq.js';

const text = (groups) => groups.flatMap((group) => group.items.flatMap((item) => [item.q, ...item.a.map((s) => (typeof s === 'string' ? s : s.text))])).join(' ');
const answer = (groups, id) => groups.flatMap((group) => group.items).find((item) => item.id === id);

describe('live FAQ', () => {
  const open = liveFaqGroups({ open: true, paymentLabels: ['Cash on delivery', 'Allied Bank transfer'] });

  it('never tells live customers the store is a demo or that prices are samples', () => {
    for (const groups of [open, liveFaqGroups({ open: false, paymentLabels: [] })]) {
      expect(text(groups)).not.toMatch(/demo|sample|preview|not been confirmed|not final|sends nothing/i);
    }
  });

  it('describes ordering according to the ordering switch', () => {
    expect(answer(open, 'order').q).toBe('How do I place an order?');
    expect(answer(liveFaqGroups({ open: false, paymentLabels: [] }), 'order').a.join(' ')).toMatch(/not taking orders/);
  });

  it('lists the payment options checkout offers and links to the published policies', () => {
    expect(answer(open, 'payment').a[0]).toMatch(/^Cash on delivery and Allied Bank transfer\./);
    const links = open.flatMap((group) => group.items.flatMap((item) => item.a.filter((s) => typeof s !== 'string').map((s) => s.to)));
    expect(links).toEqual(expect.arrayContaining(['/shipping', '/refund-policy', '/pages/returns', '/pages/track-order', '/contact']));
  });

  it('keeps the same answer ids as the demo FAQ, so /faq#sizing and other anchors still work', () => {
    const ids = (groups) => groups.flatMap((group) => group.items.map((item) => item.id));
    expect(ids(open)).toEqual(ids(demoFaqGroups()));
  });
});

describe('checkoutPaymentLabels', () => {
  it('keeps only the methods checkout can take', () => {
    expect(checkoutPaymentLabels([
      { code: 'cod', kind: 'cod', label: 'Cash on delivery' },
      { code: 'allied_bank', kind: 'bank_transfer', label: 'Allied Bank transfer' },
      { code: 'card', kind: 'online', label: 'Card' },
    ])).toEqual(['Cash on delivery', 'Allied Bank transfer']);
  });
});
