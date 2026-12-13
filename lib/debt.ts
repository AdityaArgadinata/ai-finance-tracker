export type DebtDirection = "payable" | "receivable";
export type DebtStatus = "open" | "paid";

export interface DebtRecord {
  id: number;
  user_id: string;
  direction: DebtDirection;
  person: string;
  amount: number;
  paid_amount: number;
  note: string;
  due_date: string | null;
  status: DebtStatus;
  settled_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DebtItemView extends DebtRecord {
  remaining: number;
  progressPercent: number;
  isOverdue: boolean;
  daysUntilDue: number | null;
}

export interface DebtSummary {
  items: DebtItemView[];
  totalPayableOpen: number;
  totalReceivableOpen: number;
  netPosition: number;
  payableOpenCount: number;
  receivableOpenCount: number;
  openCount: number;
  paidCount: number;
  overdueCount: number;
}

const JAKARTA_DATE_FMT = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function jakartaTodayDate(now = new Date()): string {
  return JAKARTA_DATE_FMT.format(now);
}

function diffCalendarDays(fromDate: string, toDate: string): number {
  const from = new Date(`${fromDate}T00:00:00Z`).getTime();
  const to = new Date(`${toDate}T00:00:00Z`).getTime();
  return Math.round((to - from) / 86_400_000);
}

export function computeDebtSummary(debts: DebtRecord[], now = new Date()): DebtSummary {
  const today = jakartaTodayDate(now);
  let totalPayableOpen = 0;
  let totalReceivableOpen = 0;
  let payableOpenCount = 0;
  let receivableOpenCount = 0;
  let paidCount = 0;
  let overdueCount = 0;

  const items: DebtItemView[] = debts.map((debt) => {
    const paidAmount = Math.min(Math.max(0, Number(debt.paid_amount) || 0), debt.amount);
    const isPaid = debt.status === "paid" || paidAmount >= debt.amount;
    const remaining = isPaid ? 0 : Math.max(debt.amount - paidAmount, 0);
    const progressPercent = debt.amount > 0 ? Math.min(100, Math.round((paidAmount / debt.amount) * 100)) : 0;
    const daysUntilDue = debt.due_date ? diffCalendarDays(today, debt.due_date) : null;
    const isOverdue = !isPaid && daysUntilDue !== null && daysUntilDue < 0;

    if (isPaid) {
      paidCount += 1;
    } else {
      if (debt.direction === "payable") {
        totalPayableOpen += remaining;
        payableOpenCount += 1;
      } else {
        totalReceivableOpen += remaining;
        receivableOpenCount += 1;
      }
      if (isOverdue) overdueCount += 1;
    }

    return {
      ...debt,
      paid_amount: paidAmount,
      status: isPaid ? "paid" : "open",
      remaining,
      progressPercent,
      isOverdue,
      daysUntilDue,
    };
  });

  // Sort: open first (overdue first, then nearest due date, then newest), paid last
  items.sort((a, b) => {
    if (a.status !== b.status) return a.status === "open" ? -1 : 1;
    if (a.status === "open") {
      if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
      if (a.due_date && b.due_date && a.due_date !== b.due_date) {
        return a.due_date.localeCompare(b.due_date);
      }
      if (a.due_date && !b.due_date) return -1;
      if (!a.due_date && b.due_date) return 1;
    }
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  return {
    items,
    totalPayableOpen,
    totalReceivableOpen,
    netPosition: totalReceivableOpen - totalPayableOpen,
    payableOpenCount,
    receivableOpenCount,
    openCount: payableOpenCount + receivableOpenCount,
    paidCount,
    overdueCount,
  };
}
