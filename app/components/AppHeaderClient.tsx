"use client";

import "./app-sidebar.css";
import {
  Bell,
  BookOpen,
  ChevronRight,
  CircleUserRound,
  FileText,
  HandCoins,
  LayoutGrid,
  List,
  LogOut,
  PiggyBank,
  Plus,
  Target,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/app/actions/auth";
import { DismissibleDetails } from "@/app/components/DismissibleDetails";
import { formatRupiah, type BudgetStatus } from "@/lib/budget";

const navGroups = [
  {
    title: "Money",
    items: [
      { label: "Dashboard", href: "/", icon: LayoutGrid },
      { label: "Transactions", href: "/transactions", icon: List, exact: true },
      { label: "Debt", href: "/transactions/debt", icon: HandCoins },
      { label: "Budget", href: "/budget", icon: Target },
      { label: "Wealth", href: "/wealth", icon: PiggyBank },
      { label: "Report", href: "/report", icon: FileText },
    ],
  },
  {
    title: "General",
    items: [
      { label: "Accounts", href: "/accounts", icon: CircleUserRound },
      { label: "Tutorial", href: "/tutorial", icon: BookOpen },
    ],
  },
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

  const renderNotifications = (popoverPosition: "sidebar" | "mobile") => (
    <DismissibleDetails className={`notification-menu${popoverPosition === "sidebar" ? " sidebar-notification" : ""}`}>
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
  );

  const renderProfileMenu = (variant: "sidebar" | "mobile") => (
    <DismissibleDetails className={`profile-menu${variant === "sidebar" ? " sidebar-profile-menu" : ""}`}>
      {variant === "sidebar" ? (
        <summary className="sidebar-user-trigger" aria-label="Profile">
          <span className="sidebar-user-avatar">{name.charAt(0).toUpperCase()}</span>
          <div className="sidebar-user-meta">
            <strong>{name}</strong>
            <small>{email ?? "Signed in"}</small>
          </div>
        </summary>
      ) : (
        <summary aria-label="Profile">
          <CircleUserRound />
        </summary>
      )}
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
  );

  return (
    <>
      <aside className="app-sidebar" aria-label="Main sidebar">
        <div className="sidebar-head">
          <Link className="brand" href="/">
            <Image src="/normiuz.png" alt="" width={30} height={30} priority unoptimized /> Normiuz
          </Link>
          {renderNotifications("sidebar")}
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {navGroups.map((group) => (
            <div className="sidebar-group" key={group.title}>
              <span className="sidebar-group-title">{group.title}</span>
              <div className="sidebar-links">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const exact = "exact" in item && item.exact;
                  const isActive =
                    item.href === "/"
                      ? pathname === "/"
                      : exact
                        ? pathname === item.href
                        : pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`sidebar-link${isActive ? " active" : ""}`}
                    >
                      <Icon />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <Link className="sidebar-add-btn" href="/transactions?new=1">
            <Plus />
            <span>Add transaction</span>
          </Link>
          {renderProfileMenu("sidebar")}
        </div>
      </aside>

      <header className="mobile-topbar">
        <Link className="brand" href="/">
          <Image src="/normiuz.png" alt="" width={28} height={28} priority unoptimized /> Normiuz
        </Link>
        <div className="actions">
          {renderNotifications("mobile")}
          {renderProfileMenu("mobile")}
        </div>
      </header>
    </>
  );
}
