import { Bell, BookOpen, ChartNoAxesCombined, ChevronRight, CircleUserRound, FileText, House, LogOut, ReceiptText, Target } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { logout } from "@/app/actions/auth";
import { createAuthClient } from "@/lib/supabase-auth";
import { DismissibleDetails } from "@/app/components/DismissibleDetails";
import { computeMonthlyBudgetSummary, formatRupiah, jakartaMonthRange } from "@/lib/budget";

const links = [
  ["Dashboard", "/", House],
  ["Transactions", "/transactions", ReceiptText],
  ["Budget", "/budget", Target],
  ["Analytics", "/analytics", ChartNoAxesCombined],
  ["Report", "/report", FileText],
  ["Accounts", "/accounts", CircleUserRound],
  ["Tutorial", "/tutorial", BookOpen],
] as const;

export async function AppHeader({ active }: { active: string }) {
  const supabase = await createAuthClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  const name = user?.user_metadata.full_name ?? user?.user_metadata.name ?? user?.email?.split("@")[0];
  if (error || !user || !name) redirect("/login");

  const monthRange = jakartaMonthRange();
  const [budgetsResult, expensesResult] = await Promise.all([
    supabase.from("user_budgets").select("kategori, amount, alert_threshold"),
    supabase
      .from("transactions")
      .select("kategori, nominal, jenis, created_at")
      .eq("jenis", "pengeluaran")
      .gte("created_at", monthRange.startIso)
      .lt("created_at", monthRange.endIso),
  ]);

  const budgetSummary = computeMonthlyBudgetSummary(
    budgetsResult.error ? [] : (budgetsResult.data ?? []),
    expensesResult.error ? [] : (expensesResult.data ?? []),
  );
  const alerts = budgetSummary.alerts;
  const hasExceeded = alerts.some((item) => item.status === "exceeded");
  const hasBudgets = Boolean(budgetSummary.overall || budgetSummary.categories.length > 0);

  return (
    <header className="topbar">
      <Link className="brand" href="/"><Image src="/normiuz.png" alt="" width={30} height={30} priority unoptimized /> Normiuz</Link>
      <nav className="nav" aria-label="Main navigation">
        {links.map(([label, href]) => <Link className={active === label.toLowerCase() ? "active" : ""} href={href} key={href}>{label}</Link>)}
      </nav>
      <div className="actions">
        <DismissibleDetails className="notification-menu">
          <summary aria-label={alerts.length ? `Notifications (${alerts.length} budget alerts)` : "Notifications"}>
            <Bell />
            {alerts.length > 0 && <span className={`notification-badge${hasExceeded ? " exceeded" : ""}`} aria-hidden="true" />}
          </summary>
          <div className="profile-popover notification-popover">
            <div className="notification-head">
              <div>
                <span>Budget Alerts</span>
                <strong>{budgetSummary.monthLabel}</strong>
              </div>
              {alerts.length > 0 && <em className={hasExceeded ? "exceeded" : ""}>{alerts.length}</em>}
            </div>
            {alerts.length > 0 ? (
              <div className="notification-list">
                {alerts.slice(0, 5).map((item) => {
                  const href = item.isOverall
                    ? "/budget"
                    : {
                        pathname: "/transactions",
                        query: { category: item.kategori, from: budgetSummary.fromDate, to: budgetSummary.toDate },
                      };
                  return (
                    <Link className="notification-item" href={href} key={item.kategori}>
                      <div>
                        <b>{item.label}</b>
                        <small>Rp {formatRupiah(item.spent)} / Rp {formatRupiah(item.limit)}</small>
                      </div>
                      <span className={`notification-pill ${item.status}`}>
                        {item.status === "exceeded" ? "Over" : "Near"} · {item.percent}%
                      </span>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="notification-empty">
                <Bell />
                <strong>{hasBudgets ? "All budgets on track" : "No budgets set"}</strong>
                <small>{hasBudgets ? "No categories have reached your alert threshold." : "Set monthly limits to get spending alerts here."}</small>
              </div>
            )}
            <Link className="notification-manage" href="/budget">Manage budgets <ChevronRight /></Link>
          </div>
        </DismissibleDetails>
        <DismissibleDetails className="profile-menu">
          <summary aria-label="Profile"><CircleUserRound /></summary>
          <div className="profile-popover">
            <div className="profile-identity">
              <span>{name.charAt(0).toUpperCase()}</span>
              <div><small>Signed in as</small><strong>{name}</strong><p>{user?.email}</p></div>
            </div>
            <Link href="/accounts">View account <ChevronRight /></Link>
            <form action={logout}><button type="submit"><LogOut /> Log out</button></form>
          </div>
        </DismissibleDetails>
      </div>
      <nav className="mobile-dock" aria-label="Mobile navigation">
        {links.map(([label, href, Icon]) => <Link aria-label={label} className={active === label.toLowerCase() ? "active" : ""} href={href} key={href}><Icon /></Link>)}
      </nav>
    </header>
  );
}
