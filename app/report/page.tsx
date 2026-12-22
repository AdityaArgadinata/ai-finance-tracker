import "./report.css";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { computeMonthlyBudgetSummary } from "@/lib/budget";
import { getBudgets, getTransactions, type Transaction } from "@/lib/supabase";

const currency = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const monthKey = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit" });
const monthLabel = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Jakarta", month: "long", year: "numeric" });

export default async function ReportPage() {
  const [transactions, budgets] = await Promise.all([getTransactions(), getBudgets()]);
  const months = new Map<string, { income: number; expense: number; count: number; rows: Transaction[] }>();
  for (const tx of transactions) {
    const key = monthKey.format(new Date(tx.created_at));
    const totals = months.get(key) ?? { income: 0, expense: 0, count: 0, rows: [] };
    totals[tx.jenis === "pemasukan" ? "income" : "expense"] += tx.nominal;
    totals.count += 1;
    totals.rows.push(tx);
    months.set(key, totals);
  }

  const sortedMonths = [...months].sort(([a], [b]) => b.localeCompare(a)).map(([month, totals]) => {
    const budgetSummary = computeMonthlyBudgetSummary(
      budgets,
      totals.rows,
      new Date(`${month}-01T00:00:00+07:00`),
    );
    return { month, totals, overall: budgetSummary.overall };
  });
  const showBudgetColumn = sortedMonths.some((entry) => entry.overall !== null);

  return (
    <main className="shell">
      <section className="page-heading"><div><span>Expanse</span><h1>Report</h1></div><p>Monthly financial summary</p></section>
      <article className="card comparison-card">
        <div className="comparison-heading"><div><span>Monthly report</span><h2>Income, expense and net balance</h2></div></div>
        {!months.size ? <p className="empty-transactions">No transactions yet.</p> : <>
          <div className="comparison-table-wrap">
            <table className="comparison-table">
              <thead>
                <tr>
                  <th scope="col">Month</th>
                  <th scope="col">Transactions</th>
                  <th scope="col">Income</th>
                  <th scope="col">Expense</th>
                  {showBudgetColumn && <th scope="col">Budget</th>}
                  <th scope="col">Net balance</th>
                </tr>
              </thead>
              <tbody>{sortedMonths.map(({ month, totals, overall }) => {
                const budgetClass = overall
                  ? overall.status === "ok"
                    ? "positive"
                    : overall.status === "warning"
                      ? "warning"
                      : "negative"
                  : "";
                return (
                  <tr className="report-row" key={month}>
                    <th scope="row">
                      <Link className="report-row-link" href={`/report/${month}`}>
                        {monthLabel.format(new Date(`${month}-01T00:00:00+07:00`))}
                      </Link>
                    </th>
                    <td>
                      <Link className="report-cell-link" href={`/report/${month}`} tabIndex={-1}>
                        {totals.count}
                      </Link>
                    </td>
                    <td className="positive">
                      <Link className="report-cell-link" href={`/report/${month}`} tabIndex={-1}>
                        {currency.format(totals.income)}
                      </Link>
                    </td>
                    <td className="negative">
                      <Link className="report-cell-link" href={`/report/${month}`} tabIndex={-1}>
                        {currency.format(totals.expense)}
                      </Link>
                    </td>
                    {showBudgetColumn && (
                      <td className={budgetClass}>
                        <Link className="report-cell-link" href={`/report/${month}`} tabIndex={-1}>
                          {overall ? (
                            <div className="report-budget-cell">
                              <strong>{overall.percent}%</strong>
                              <small>{currency.format(overall.spent)} / {currency.format(overall.limit)}</small>
                            </div>
                          ) : "—"}
                        </Link>
                      </td>
                    )}
                    <td className={totals.income >= totals.expense ? "positive" : "negative"}>
                      <Link className="report-cell-link" href={`/report/${month}`} tabIndex={-1}>
                        {currency.format(totals.income - totals.expense)}
                      </Link>
                    </td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>

          <div className="report-mobile-list">
            {sortedMonths.map(({ month, totals, overall }) => {
              const net = totals.income - totals.expense;
              const budgetClass = overall
                ? overall.status === "ok"
                  ? "positive"
                  : overall.status === "warning"
                    ? "warning"
                    : "negative"
                : "";
              return (
                <Link className="report-mobile-card" href={`/report/${month}`} key={month}>
                  <div className="report-mobile-top">
                    <div className="report-mobile-title">
                      <strong>{monthLabel.format(new Date(`${month}-01T00:00:00+07:00`))}</strong>
                      <small>{totals.count} {totals.count === 1 ? "transaction" : "transactions"}</small>
                    </div>
                    <div className="report-mobile-net">
                      <span className={net >= 0 ? "positive" : "negative"}>
                        {currency.format(net)}
                      </span>
                      <ChevronRight />
                    </div>
                  </div>

                  <div className="report-mobile-metrics">
                    <div className="report-mobile-metric">
                      <span>Income</span>
                      <b className="positive">{currency.format(totals.income)}</b>
                    </div>
                    <div className="report-mobile-metric">
                      <span>Expense</span>
                      <b className="negative">{currency.format(totals.expense)}</b>
                    </div>
                    {showBudgetColumn && (
                      <div className="report-mobile-metric report-mobile-metric-full">
                        <span>Budget</span>
                        {overall ? (
                          <b className={budgetClass}>
                            {overall.percent}% · {currency.format(overall.spent)} / {currency.format(overall.limit)}
                          </b>
                        ) : (
                          <b>—</b>
                        )}
                      </div>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </>}
      </article>
    </main>
  );
}
