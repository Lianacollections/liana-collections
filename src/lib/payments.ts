import { DEMO, PAY_ONLINE } from './config';
import type { Order } from './types';

/**
 * How customers pay: M-Pesa Paybill straight into the shop's bank account.
 * Nothing confirms that automatically, so the customer types in their M-Pesa code
 * and Liana checks it against her bank statement before marking the order paid.
 *
 * Fill these in from the bank. While they are empty, customers are told the details come on WhatsApp.
 */
export const PAYBILL = {
  businessNumber: '542542', // I&M Bank's Paybill
  accountNumber: '', // Liana Collections' I&M account number, all 14 digits
  accountName: 'Liana Collections',
};

export const hasPaybill = (): boolean => PAYBILL.businessNumber.trim() !== '' && PAYBILL.accountNumber.trim() !== '';

/** The details to show a customer. Demo mode shows zeros so the screen can be tried; a live site never shows made-up numbers. */
export function paybillDetails(): typeof PAYBILL | null {
  if (hasPaybill()) return PAYBILL;
  return DEMO ? { businessNumber: '000000', accountNumber: '0000000000', accountName: 'Liana Collections (sample numbers, demo only)' } : null;
}

/** 07XX, 01XX, +2547XX and 2547XX all become 2547XXXXXXXX. Returns null if it is not a Kenyan mobile number. */
export function normalizePhone(input: string): string | null {
  const d = input.replace(/[^0-9]/g, '');
  let n = d;
  if (d.startsWith('0')) n = `254${d.slice(1)}`;
  else if (d.startsWith('7') || d.startsWith('1')) n = `254${d}`;
  return /^254[71]\d{8}$/.test(n) ? n : null;
}

/** M-Pesa confirmation codes are 10 letters and numbers, e.g. SGH7K2L9QX. */
export function normalizeMpesaCode(input: string): string | null {
  const c = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return /^[A-Z0-9]{10}$/.test(c) ? c : null;
}

/** Where an order stands, in words for both the customer and Liana. */
export function orderStage(o: Order): { label: string; tone: 'todo' | 'wait' | 'ok' | 'done' | 'bad' } {
  if (o.status === 'cancelled') return { label: 'Cancelled', tone: 'bad' };
  if (o.status === 'fulfilled') return { label: 'Completed', tone: 'done' };
  if (o.status === 'paid') return { label: 'Paid', tone: 'ok' };
  if (o.paymentRef) return { label: 'Payment to check', tone: 'todo' };
  if (o.channel === 'whatsapp') return { label: 'New on WhatsApp', tone: 'todo' };
  if (!PAY_ONLINE) return { label: 'New in a chat', tone: 'todo' };
  return { label: 'Not paid yet', tone: 'wait' };
}

export const STAGE_CLASS: Record<ReturnType<typeof orderStage>['tone'], string> = {
  todo: 'text-accent',
  wait: 'text-muted-2',
  ok: 'text-ok',
  done: 'text-muted-2',
  bad: 'text-bad-ink',
};
