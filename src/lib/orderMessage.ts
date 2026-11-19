import { SHOP } from './config';
import { ksh } from './format';
import type { Order } from './types';

/** The order written out as a WhatsApp message to the shop, so Liana gets everything in one go. */
export function orderMessage(order: Order): string {
  const lines = order.items.map((i) => `• ${i.name} x${i.qty}: ${ksh(i.qty * i.price)}${i.kit ? ` (${i.kit})` : ''}`);
  const quoted = order.fulfilment === 'pickup' || order.fee > 0;
  const delivery =
    order.fulfilment === 'pickup'
      ? 'Pickup from the shop (free)'
      : order.fee > 0
        ? `Delivery: ${ksh(order.fee)} (${order.feeLabel}${order.area ? `, ${order.area}` : ''})`
        : `Delivery${order.area ? ` to ${order.area}` : ''}: please tell me the fee`;
  return [
    `Hi ${SHOP.name}, I'd like to order (${order.number}):`,
    ...lines,
    delivery,
    `Total: ${ksh(order.total)}${quoted ? '' : ' + delivery'}`,
    `Name: ${order.customer.name}${order.customer.phone ? `, ${order.customer.phone}` : ''}`,
  ].join('\n');
}
