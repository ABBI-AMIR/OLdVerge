import { watchBrandOptions } from './collections.js';
import { isBackend } from '../lib/config.js';
import { orderingOpen, useSite } from './site.js';

// An answer is a list of segments: plain strings or { to, text } links.
// Only statements the project can support. Answers never state delivery times, charges or return terms:
// in backend mode those live in the owner's published policy pages and the server quote at checkout,
// so the FAQ links to them instead of repeating (and drifting from) them.

const joinList = (items) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}` : items[0] || '');

const productGroup = (brandsAnswer) => ({
  id: 'products',
  title: 'Products & Sizing',
  items: [
    { id: 'sells', q: 'What does OLDVERGE sell?', a: ['Quarter zips and watches. Browse ', { to: '/shop/quarter-zips', text: 'Quarter Zips' }, ' or ', { to: '/shop/watches', text: 'Watches' }, '.'] },
    { id: 'colours', q: 'Which colours do the quarter zips come in?', a: ['Black, burgundy, navy and brown.'] },
    { id: 'sizing', q: 'Which sizes are available?', a: ['Quarter zips are listed in S, M, L and XL. Each quarter-zip product page includes a garment size chart beside the size options.'] },
    { id: 'brands', q: 'Which watch brands are listed?', a: brandsAnswer },
  ],
});

/** Live store answers. `site` is { open, paymentLabels }, read from the store settings loaded from Supabase. */
export function liveFaqGroups({ open, paymentLabels }) {
  const payments = paymentLabels.length
    ? [`${joinList(paymentLabels)}. Checkout shows the details for each option. No card details are collected.`]
    : ['The available payment options are shown at checkout. No card details are collected.'];
  return [
    // The live catalogue is paged from the server, so the browser never holds the full brand list: link instead.
    productGroup(['See every brand on the ', { to: '/shop/watches', text: 'Watches' }, ' page, where you can filter by brand.']),
    {
      id: 'orders',
      title: 'Orders & Payments',
      items: [
        open
          ? { id: 'order', q: 'How do I place an order?', a: ['Add items to your bag and go to checkout. You can check out as a guest or ', { to: '/account/login', text: 'sign in' }, '. Each order gets an order number, and a confirmation is sent to the email address you enter.'] }
          : { id: 'order', q: 'Can I place an order?', a: ['Not at the moment: the store is not taking orders right now. Your bag stays saved until ordering reopens.'] },
        { id: 'payment', q: 'Which payment methods are accepted?', a: payments },
        { id: 'prices', q: 'How are prices shown?', a: ['In Pakistani rupees (PKR). Checkout shows the delivery charge and the final total before you place the order.'] },
        { id: 'cart', q: 'What happens to the items in my bag?', a: ['They are kept in this browser. If you sign in, your bag is also saved to your account, so it is there on your other devices.'] },
      ],
    },
    {
      id: 'delivery',
      title: 'Shipping & Delivery',
      items: [
        { id: 'delivery-where', q: 'Where do you deliver?', a: ['To addresses in Pakistan. See ', { to: '/shipping', text: 'Shipping & delivery' }, ' for the details.'] },
        { id: 'delivery-cost', q: 'How much does delivery cost, and how long does it take?', a: ['The delivery options and charges for your province are shown at checkout before you order. Delivery times are on the ', { to: '/shipping', text: 'Shipping & delivery' }, ' page.'] },
        { id: 'tracking', q: 'How do I track an order?', a: ['Use the ', { to: '/pages/track-order', text: 'Track an order' }, ' page with the details from your order confirmation. If you ordered while signed in, the order is also listed under ', { to: '/account/orders', text: 'your orders' }, '.'] },
      ],
    },
    {
      id: 'returns',
      title: 'Returns & Exchanges',
      items: [
        { id: 'returns-policy', q: 'What is the returns policy?', a: ['The terms are on the ', { to: '/refund-policy', text: 'Returns & Refunds' }, ' page.'] },
        { id: 'returns-how', q: 'How do I request a return or an exchange?', a: ['Through the ', { to: '/pages/returns', text: 'Returns & exchanges' }, ' page, using your order number and email address.'] },
      ],
    },
    {
      id: 'help',
      title: 'Contact',
      items: [
        { id: 'contact', q: 'How can I ask something that is not answered here?', a: ['Use the form on the ', { to: '/contact', text: 'Contact' }, ' page, or the contact details shown there.'] },
      ],
    },
  ];
}

/** Demo mode answers: the sample storefront takes no orders and stores nothing. */
export function demoFaqGroups() {
  const brands = watchBrandOptions().filter((brand) => brand.count > 0).map((brand) => brand.name);
  return [
    productGroup([`${joinList(brands)}.`]),
    {
      id: 'orders',
      title: 'Orders & Payments',
      items: [
        { id: 'order', q: 'Can I place an order?', a: ['Not yet. This is a demo storefront: you can go through checkout, but no real order is created. Your cart stays in this browser.'] },
        { id: 'payment', q: 'Which payment methods are accepted?', a: ['None are set up yet. The demo checkout has a clearly labelled demo payment option, collects no card details and takes no payment.'] },
        { id: 'prices', q: 'Are the prices final?', a: ['No. Displayed prices are samples and may change before ordering opens.'] },
        { id: 'cart', q: 'What happens to the items in my bag?', a: ['They are kept in this browser only, so they are still there when you come back on the same device. Nothing is sent to OLDVERGE.'] },
      ],
    },
    {
      id: 'delivery',
      title: 'Shipping & Delivery',
      items: [
        { id: 'delivery-where', q: 'Where do you deliver?', a: ['Delivery areas have not been confirmed yet. The checkout accepts addresses in Pakistan only. See ', { to: '/pages/shipping', text: 'Shipping & delivery' }, '.'] },
        { id: 'delivery-cost', q: 'How much does delivery cost, and how long does it take?', a: ['The charges and times in the checkout are sample values, not final terms. The real ones will be published before the first order is accepted.'] },
        { id: 'tracking', q: 'How will I track an order?', a: ['Each order will have an order number that you can enter on the ', { to: '/pages/track-order', text: 'Track an order' }, ' page. For now that page shows a sample result only.'] },
      ],
    },
    {
      id: 'returns',
      title: 'Returns & Exchanges',
      items: [
        { id: 'returns-policy', q: 'What is the returns policy?', a: ['It has not been confirmed yet, because no orders are being taken. The terms will be published on the ', { to: '/refund-policy', text: 'Returns & Refunds' }, ' page before ordering opens.'] },
        { id: 'returns-how', q: 'How will I request a return or an exchange?', a: ['Through the ', { to: '/pages/returns', text: 'Returns & exchanges' }, ' page, using your order number and email address. The form there is a preview and sends nothing yet.'] },
      ],
    },
    {
      id: 'help',
      title: 'Contact',
      items: [
        { id: 'contact', q: 'How can I ask something that is not answered here?', a: ['Use the form on the ', { to: '/contact', text: 'Contact' }, ' page. Contact details such as an email address or phone number will be shown there once OLDVERGE publishes them.'] },
      ],
    },
  ];
}

/** Checkout offers only cash on delivery and the manual Allied Bank transfer (see LiveCheckoutPage). */
export const checkoutPaymentLabels = (methods) => methods.filter((method) => method.kind === 'cod' || method.code === 'allied_bank').map((method) => method.label);

export function faqGroups() {
  if (!isBackend) return demoFaqGroups();
  return liveFaqGroups({ open: orderingOpen(), paymentLabels: checkoutPaymentLabels(useSite.getState().paymentMethods) });
}
