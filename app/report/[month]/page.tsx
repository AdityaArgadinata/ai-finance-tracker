import "./report.css";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowDownRight, ArrowUpRight, ChevronLeft, ChevronRight, Download } from "lucide-react";
import { computeMonthlyBudgetSummary, type BudgetStatus } from "@/lib/budget";
import { getCategoryIcon } from "@/lib/category-icon";
import { getBudgets, getTransactions } from "@/lib/supabase";
import { translateCategory } from "@/lib/utils";

const PAGE_SIZE = 10;
const colors = ["#0EA5E9", "#B07A4F", "#6366F1", "#22C55E", "#F59E0B", "#F2555A", "#EC4899", "#14B8A6", "#8B5CF6", "#A1A1AA"];
const currency = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const monthKey = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit" });
const monthLabel = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Jakarta", month: "long", year: "numeric" });
const date = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

const BUDGET_STATUS_LABEL: Record<BudgetStatus, string> = {
  ok: "On track",
  warning: "Near limit",
  exceeded: "Over budget",
};

export default async function ReportDetailPage({ params, searchParams }: { params: Promise<{ month: string }>; searchParams: Promise<{ page?: string }> }) {
  const { month } = await params;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) notFound();
  const [allTransactions, budgets] = await Promise.all([getTransactions(), getBudgets()]);
  const transactions = allTransactions.filter((tx) => monthKey.format(new Date(tx.created_at)) === month);
  const budgetSummary = computeMonthlyBudgetSummary(
    budgets,
    transactions,
    new Date(`${month}-01T00:00:00+07:00`),
  );
  const hasBudgetSetup = Boolean(budgetSummary.overall || budgetSummary.categories.length > 0);
  const requestedPage = Number((await searchParams).page ?? 1);
  const totalPages = Math.max(1, Math.ceil(transactions.length / PAGE_SIZE));
  const page = Number.isSafeInteger(requestedPage) ? Math.min(totalPages, Math.max(1, requestedPage)) : 1;
  const start = (page - 1) * PAGE_SIZE;
  const rows = transactions.slice(start, start + PAGE_SIZE);
  const categories = new Map<string, { income: number; expense: number }>();
  let income = 0;
  let expense = 0;
  for (const tx of transactions) {
    const totals = categories.get(tx.kategori) ?? { income: 0, expense: 0 };
    if (tx.jenis === "pemasukan") { totals.income += tx.nominal; income += tx.nominal; }
    else { totals.expense += tx.nominal; expense += tx.nominal; }
    categories.set(tx.kategori, totals);
  }

  return (
    <main className="shell report-detail-page">
      <section className="page-heading">
        <div>
          <Link className="report-month" href="/report">← All reports</Link>
          <h1>{monthLabel.format(new Date(`${month}-01T00:00:00+07:00`))}</h1>
        </div>
        <div className="report-heading-actions">
          <a className="report-export-btn" href={`/api/report/${month}/export`} download>
            <Download /> Export Excel
          </a>
        </div>
      </section>
      <div className="report-detail">
        <section className="analytics-lifetime" aria-label="Monthly totals">
          <article className="card analytics-total net">
            <div>
              <span>Net balance</span>
              <small>{transactions.length} {transactions.length === 1 ? "transaction" : "transactions"} this month</small>
            </div>
            <strong className={income - expense >= 0 ? "positive" : "negative"}>
              {income - expense > 0 ? "+ " : ""}{currency.format(income - expense)}
            </strong>
          </article>
          <article className="card analytics-total income"><div><span>Income</span><small>Money in</small></div><ArrowUpRight /><strong>{currency.format(income)}</strong></article>
          <article className="card analytics-total expense"><div><span>Expense</span><small>Money out</small></div><ArrowDownRight /><strong>{currency.format(expense)}</strong></article>
        </section>
        <div className="report-split-grid">
        <article className="card comparison-card report-budget">
          <div className="comparison-heading">
            <div><span>Budget tracking</span><h2>Budget vs actual</h2></div>
            <Link className="report-budget-link" href="/budget">Manage budgets</Link>
          </div>
          {!hasBudgetSetup ? (
            <p className="empty-transactions">No budgets configured yet. <Link className="report-month" href="/budget">Set monthly budgets</Link></p>
          ) : (
            <div className="report-budget-body">
              {budgetSummary.overall && (
                <div className={`report-budget-overall ${budgetSummary.overall.status}`}>
                  <div className="report-budget-top">
                    <div>
                      <strong>Overall monthly budget</strong>
                      <em className="report-budget-mode">
                        {budgetSummary.overallMode === "auto"
                          ? `Auto · ${budgetSummary.categories.length} ${budgetSummary.categories.length === 1 ? "category" : "categories"}`
                          : "Custom limit"}
                      </em>
                    </div>
                    <span className={`report-budget-pill ${budgetSummary.overall.status}`}>
                      {BUDGET_STATUS_LABEL[budgetSummary.overall.status]} · {budgetSummary.overall.percent}%
                    </span>
                  </div>
                  <div className="report-budget-figures">
                    <b>{currency.format(budgetSummary.overall.spent)}</b>
                    <span>/ {currency.format(budgetSummary.overall.limit)}</span>
                    <small className={budgetSummary.overall.remaining < 0 ? "over" : ""}>
                      {budgetSummary.overall.remaining >= 0
                        ? `${currency.format(budgetSummary.overall.remaining)} left`
                        : `Over by ${currency.format(Math.abs(budgetSummary.overall.remaining))}`}
                    </small>
                  </div>
                  <div className="report-budget-track" aria-hidden="true">
                    <i
                      className={budgetSummary.overall.status}
                      style={{ width: `${Math.min(budgetSummary.overall.percent, 100)}%` }}
                    />
                  </div>
                </div>
              )}

              {budgetSummary.categories.length > 0 && (
                <>
                  <div className="report-budget-subhead">
                    <h3>By category</h3>
                  </div>
                  <div className="report-budget-list">
                    {budgetSummary.categories.map((item) => {
                      const Icon = getCategoryIcon(item.kategori);
                      return (
                        <Link
                          className="report-budget-row"
                          key={item.kategori}
                          href={{
                            pathname: "/transactions",
                            query: {
                              category: item.kategori,
                              from: budgetSummary.fromDate,
                              to: budgetSummary.toDate,
                            },
                          }}
                        >
                          <span className="report-budget-icon" aria-hidden="true">
                            <Icon />
                          </span>

                          <div className="report-budget-row-main">
                            <div className="report-budget-row-top">
                              <strong>{translateCategory(item.kategori)}</strong>
                              <span className={`report-budget-row-left${item.remaining < 0 ? " over" : ""}`}>
                                {item.remaining >= 0
                                  ? `${currency.format(item.remaining)} left`
                                  : `Over by ${currency.format(Math.abs(item.remaining))}`}
                              </span>
                            </div>

                            <div className="report-budget-track" aria-hidden="true">
                              <i
                                className={item.status}
                                style={{ width: `${Math.min(item.percent, 100)}%` }}
                              />
                            </div>

                            <div className="report-budget-row-bottom">
                              <span className={`report-budget-row-meta ${item.status}`}>
                                {currency.format(item.spent)} / {currency.format(item.limit)} · {BUDGET_STATUS_LABEL[item.status]} · {item.percent}%
                              </span>
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}
        </article>
        <article className="card comparison-card report-categories">
          <div className="comparison-heading"><div><span>Breakdown</span><h2>Categories</h2></div></div>
          {!categories.size && <p className="empty-transactions">No categories in this month.</p>}
          {(["expense", "income"] as const).map((type) => {
            const items = [...categories].filter(([, totals]) => totals[type] > 0).sort(([, a], [, b]) => b[type] - a[type]);
            const total = type === "expense" ? expense : income;
            return items.length > 0 && <section className={`report-category-group ${type}`} key={type} aria-label={`${type} categories`}>
              <h3>{type === "expense" ? "Expense" : "Income"}</h3>
              <ul className="report-category-list">{items.map(([category, totals], index) => {
                const Icon = getCategoryIcon(category);
                const color = colors[index % colors.length];
                return <li key={category}>
                  <span className="report-cat-icon" style={{ background: `${color}1f`, color }} aria-hidden="true"><Icon /></span>
                  <div><b>{translateCategory(category)}</b><small>{currency.format(totals[type])}</small></div>
                  <em>{Math.round(totals[type] / total * 100)}%</em>
                </li>;
              })}</ul>
            </section>;
          })}
        </article>
        </div>
        <article className="card comparison-card">
          <div className="comparison-heading"><div><span>{transactions.length} transactions</span><h2>Transactions</h2></div></div>
          {!transactions.length ? <p className="empty-transactions">No transactions in this month.</p> : <>
            <div className="comparison-table-wrap"><table className="comparison-table">
              <thead><tr><th scope="col">Description</th><th scope="col">Date (WIB)</th><th scope="col">Category</th><th scope="col">Type</th><th scope="col">Amount</th></tr></thead>
              <tbody>{rows.map((tx) => <tr key={tx.id}><th scope="row">{tx.item}</th><td>{date.format(new Date(tx.created_at))}</td><td>{translateCategory(tx.kategori)}</td><td className={tx.jenis === "pemasukan" ? "positive" : "negative"}>{tx.jenis === "pemasukan" ? "Income" : "Expense"}</td><td className={tx.jenis === "pemasukan" ? "positive" : "negative"}>{tx.jenis === "pemasukan" ? "+ " : "− "}{currency.format(tx.nominal)}</td></tr>)}</tbody>
            </table></div>
            <ul className="report-tx-mobile-list">
              {rows.map((tx) => {
                const isIncome = tx.jenis === "pemasukan";
                return (
                  <li className="report-tx-mobile-item" key={tx.id}>
                    <div className="report-tx-mobile-left">
                      <strong>{tx.item}</strong>
                      <small>{translateCategory(tx.kategori)} · {date.format(new Date(tx.created_at))}</small>
                    </div>
                    <div className={`report-tx-mobile-right ${isIncome ? "positive" : "negative"}`}>
                      <b>{isIncome ? "+ " : "− "}{currency.format(tx.nominal)}</b>
                      <span>{isIncome ? "Income" : "Expense"}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>}
          {transactions.length > 0 && <footer className="table-pagination report-pagination">
            <span>Showing <b>{start + 1}–{Math.min(start + PAGE_SIZE, transactions.length)}</b> of {transactions.length}</span>
            <nav className="pagination-controls" aria-label="Report transactions pagination">
              {page > 1 ? <Link href={`/report/${month}?page=${page - 1}`} scroll={false} aria-label="Previous page"><ChevronLeft /></Link> : <span className="disabled" aria-disabled="true" aria-label="Previous page"><ChevronLeft /></span>}
              <strong><small>Page</small>{page} <i>/</i> {totalPages}</strong>
              {page < totalPages ? <Link href={`/report/${month}?page=${page + 1}`} scroll={false} aria-label="Next page"><ChevronRight /></Link> : <span className="disabled" aria-disabled="true" aria-label="Next page"><ChevronRight /></span>}
            </nav>
          </footer>}
        </article>
      </div>
    </main>
  );
}
