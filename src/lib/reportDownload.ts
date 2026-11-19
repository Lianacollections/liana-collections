import { toast } from './toast';
import type { Expense, Order, Sale } from './types';

/** Makes and saves a month's PDF report. The report code (lib/monthReport.ts) loads only when she asks for one. */
export async function downloadReport(key: string, sales: Sale[], expenses: Expense[], orders: Order[]): Promise<void> {
  try {
    const { downloadMonthReport } = await import('./monthReport');
    const month = downloadMonthReport(key, sales, expenses, orders);
    toast(`${month} report downloaded`);
  } catch {
    toast('Couldn’t make the report. Try again.');
  }
}
