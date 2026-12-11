"use client";

import { Bell, ChevronRight, CircleUserRound, LogOut } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/app/actions/auth";
import { DismissibleDetails } from "@/app/components/DismissibleDetails";
import { formatRupiah, type BudgetStatus } from "@/lib/budget";

const links = [
  ["Dashboard", "/"],
  ["Transactions", "/transactions"],
  ["Budget", "/budget"],
  ["Analytics", "/analytics"],
  ["Report", "/report"],
  ["Accounts", "/accounts"],
  ["Tutorial", "/tutorial"],
] as const;

export type HeaderAlert = {
  kategori: string;
  label: string;
  spent: number;
  limit: number;
  percent: number;
  status: BudgetStatus;
  isOverall: boolean;
};

type AppHeaderClientProps = {
  name: string;
  email?: string;
  monthLabel: string;
  fromDate: string;
  toDate: string;
  hasBudgets: boolean;
  alerts: HeaderAlert[];
};

export function AppHeaderClient({
  name,
  email,
  monthLabel,
  fromDate,
  toDate,
  hasBudgets,
  alerts,
}: AppHeaderClientProps) {
  const pathname = usePathname();
  if (!pathname || pathname === "/login" || pathname.startsWith("/auth/")) {
    return null;
  }

  const hasExceeded = alerts.some((item) => item.status === "exceeded");

  return (
    <header className="topbar">
      <Link className="brand" href="/">
        <Image src="/normiuz.png" alt="" width={30} height={30} priority unoptimized /> Normiuz
      </Link>
      <nav className="nav" aria-label="Main navigation">
        {links.map(([label, href]) => {
          const isActive = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link className={isActive ? "active" : ""} href={href} key={href}>
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="actions">
        <DismissibleDetails className="notification-menu">
          <summary aria-label={alerts.length ? `Notifications (${alerts.length} budget alerts)` : "Notifications"}>
            <Bell />
            {alerts.length > 0 && (
              <span className={`notification-badge${hasExceeded ? " exceeded" : ""}`} aria-hidden="true" />
            )}
          </summary>
          <div className="profile-popover notification-popover">
            <div className="notification-head">
              <div>
                <span>Budget Alerts</span>
                <strong>{monthLabel}</strong>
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
                        query: { category: item.kategori, from: fromDate, to: toDate },
                      };
                  return (
                    <Link className="notification-item" href={href} key={item.kategori}>
                      <div>
                        <b>{item.label}</b>
                        <small>
                          Rp {formatRupiah(item.spent)} / Rp {formatRupiah(item.limit)}
                        </small>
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
                <small>
                  {hasBudgets
                    ? "No categories have reached your alert threshold."
                    : "Set monthly limits to get spending alerts here."}
                </small>
              </div>
            )}
            <Link className="notification-manage" href="/budget">
              Manage budgets <ChevronRight />
            </Link>
          </div>
        </DismissibleDetails>
        <DismissibleDetails className="profile-menu">
          <summary aria-label="Profile">
            <CircleUserRound />
          </summary>
          <div className="profile-popover">
            <div className="profile-identity">
              <span>{name.charAt(0).toUpperCase()}</span>
              <div>
                <small>Signed in as</small>
                <strong>{name}</strong>
                <p>{email}</p>
              </div>
            </div>
            <Link href="/accounts">
              View account <ChevronRight />
            </Link>
            <form action={logout}>
              <button type="submit">
                <LogOut /> Log out
              </button>
            </form>
          </div>
        </DismissibleDetails>
      </div>
    </header>
  );
}
