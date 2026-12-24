"use client";

import "./app-sidebar.css";
import { useEffect, useState } from "react";
import {
  Bell,
  ChevronRight,
  CircleUserRound,
  Ellipsis,
  FileText,
  HandCoins,
  LayoutGrid,
  List,
  LogOut,
  Menu,
  PiggyBank,
  Plus,
  Target,
  X,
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
      { label: "Accounts", href: "/accounts", mascot: "/mascot/account.png" },
      { label: "Tutorial", href: "/tutorial", mascot: "/mascot/tutorial.png" },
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
  avatarUrl?: string;
  monthLabel: string;
  fromDate: string;
  toDate: string;
  hasBudgets: boolean;
  alerts: HeaderAlert[];
};

export function AppHeaderClient({
  name,
  email,
  avatarUrl,
  monthLabel,
  fromDate,
  toDate,
  hasBudgets,
  alerts,
}: AppHeaderClientProps) {
  const pathname = usePathname();
  const [mobileOpenPath, setMobileOpenPath] = useState<string | null>(null);
  const [moreOpenPath, setMoreOpenPath] = useState<string | null>(null);

  const mobileOpen = mobileOpenPath === pathname;
  const moreOpen = moreOpenPath === pathname;
  const [moreMounted, setMoreMounted] = useState(false);

  if (moreOpen && !moreMounted) {
    setMoreMounted(true);
  }

  useEffect(() => {
    if (moreOpen || !moreMounted) return;
    const timer = window.setTimeout(() => setMoreMounted(false), 220);
    return () => window.clearTimeout(timer);
  }, [moreOpen, moreMounted]);

  useEffect(() => {
    if (!mobileOpen && !moreOpen) return;
    document.documentElement.classList.add("modal-scroll-lock");
    document.body.classList.add("modal-scroll-lock");
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileOpenPath(null);
        setMoreOpenPath(null);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.documentElement.classList.remove("modal-scroll-lock");
      document.body.classList.remove("modal-scroll-lock");
    };
  }, [mobileOpen, moreOpen]);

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

  const initial = name.charAt(0).toUpperCase();

  const renderUserAvatar = (className: string) =>
    avatarUrl ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={avatarUrl} alt="" className={`${className} avatar-photo`} referrerPolicy="no-referrer" />
    ) : (
      <span className={className} aria-hidden="true">
        {initial}
      </span>
    );

  const renderProfileMenu = (variant: "sidebar" | "mobile") => (
    <DismissibleDetails className={`profile-menu${variant === "sidebar" ? " sidebar-profile-menu" : ""}`}>
      {variant === "sidebar" ? (
        <summary className="sidebar-user-trigger" aria-label="Profile">
          {renderUserAvatar("sidebar-user-avatar")}
          <div className="sidebar-user-meta">
            <strong>{name}</strong>
            <small>{email ?? "Signed in"}</small>
          </div>
        </summary>
      ) : (
        <summary aria-label="Profile">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt="" className="mobile-profile-avatar" referrerPolicy="no-referrer" />
          ) : (
            <CircleUserRound />
          )}
        </summary>
      )}
      <div className="profile-popover">
        <div className="profile-identity">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt="" className="profile-identity-photo" referrerPolicy="no-referrer" />
          ) : (
            <span>{initial}</span>
          )}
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
      {mobileOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setMobileOpenPath(null)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`app-sidebar${mobileOpen ? " mobile-open" : ""}`}
        aria-label="Main sidebar"
      >
        <div className="sidebar-head">
          <Link className="brand" href="/" onClick={() => setMobileOpenPath(null)}>
            <Image src="/mascot/main.png" alt="" width={30} height={30} priority unoptimized /> Normiuz
          </Link>
          {renderNotifications("sidebar")}
          <button
            type="button"
            className="sidebar-close-btn"
            aria-label="Close menu"
            onClick={() => setMobileOpenPath(null)}
          >
            <X />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {navGroups.map((group) => (
            <div className="sidebar-group" key={group.title}>
              <span className="sidebar-group-title">{group.title}</span>
              <div className="sidebar-links">
                {group.items.map((item) => {
                  const Icon = "icon" in item ? item.icon : null;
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
                      onClick={() => setMobileOpenPath(null)}
                    >
                      {"mascot" in item ? (
                        <Image src={item.mascot} alt="" width={20} height={20} unoptimized />
                      ) : (
                        Icon && <Icon />
                      )}
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <Link className="sidebar-add-btn" href="/transactions?new=1" onClick={() => setMobileOpenPath(null)}>
            <Plus />
            <span>Add transaction</span>
          </Link>
          {renderProfileMenu("sidebar")}
        </div>
      </aside>

      <header className="mobile-topbar">
        <div className="mobile-topbar-left">
          <button
            type="button"
            className="mobile-menu-btn"
            aria-label="Open menu"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpenPath(pathname)}
          >
            <Menu />
          </button>
          <Link className="brand" href="/">
            <Image src="/mascot/main.png" alt="" width={28} height={28} priority unoptimized /> Normiuz
          </Link>
        </div>
        <div className="actions">
          {!pathname.startsWith("/transactions") &&
            !pathname.startsWith("/budget") &&
            !pathname.startsWith("/wealth") && (
              <Link className="mobile-quick-add" href="/transactions?new=1" aria-label="Add transaction">
                <Plus />
              </Link>
            )}
          {renderNotifications("mobile")}
          {renderProfileMenu("mobile")}
        </div>
      </header>

      <nav className="ios-tabbar" aria-label="Mobile tab bar">
        <Link
          href="/"
          className={`ios-tab-item${pathname === "/" ? " active" : ""}`}
        >
          <LayoutGrid />
          <span>Home</span>
        </Link>
        <Link
          href="/transactions"
          className={`ios-tab-item${pathname === "/transactions" ? " active" : ""}`}
        >
          <List />
          <span>Activity</span>
        </Link>
        <Link
          href="/budget"
          className={`ios-tab-item${pathname === "/budget" || pathname.startsWith("/budget/") ? " active" : ""}`}
        >
          <Target />
          <span>Budget</span>
        </Link>
        <Link
          href="/wealth"
          className={`ios-tab-item${pathname === "/wealth" || pathname.startsWith("/wealth/") ? " active" : ""}`}
        >
          <PiggyBank />
          <span>Wealth</span>
        </Link>
        <button
          type="button"
          className={`ios-tab-item${
            moreOpen ||
            pathname.startsWith("/transactions/debt") ||
            pathname.startsWith("/report") ||
            pathname.startsWith("/accounts") ||
            pathname.startsWith("/tutorial")
              ? " active"
              : ""
          }`}
          aria-expanded={moreOpen}
          onClick={() => setMoreOpenPath((prev) => (prev === pathname ? null : pathname))}
        >
          <Ellipsis />
          <span>More</span>
        </button>
      </nav>

      {moreMounted && (
        <>
          <div
            className={`ios-more-backdrop${!moreOpen ? " closing" : ""}`}
            onClick={() => setMoreOpenPath(null)}
            aria-hidden="true"
          />
          <div
            className={`ios-more-sheet${!moreOpen ? " closing" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-label="More menu"
          >
            <div className="ios-more-grabber" aria-hidden="true" />
            <div className="ios-more-head">
              <strong>More</strong>
              <button
                type="button"
                className="ios-more-close"
                aria-label="Close"
                onClick={() => setMoreOpenPath(null)}
              >
                <X />
              </button>
            </div>
            <div className="ios-more-group">
              <Link
                href="/transactions/debt"
                className={`ios-more-row${pathname.startsWith("/transactions/debt") ? " active" : ""}`}
                onClick={() => setMoreOpenPath(null)}
              >
                <span className="ios-more-row-left">
                  <HandCoins />
                  <span>Debt</span>
                </span>
                <ChevronRight className="ios-more-chevron" />
              </Link>
              <Link
                href="/report"
                className={`ios-more-row${pathname.startsWith("/report") ? " active" : ""}`}
                onClick={() => setMoreOpenPath(null)}
              >
                <span className="ios-more-row-left">
                  <FileText />
                  <span>Report</span>
                </span>
                <ChevronRight className="ios-more-chevron" />
              </Link>
            </div>
            <div className="ios-more-group">
              <Link
                href="/accounts"
                className={`ios-more-row${pathname.startsWith("/accounts") ? " active" : ""}`}
                onClick={() => setMoreOpenPath(null)}
              >
                <span className="ios-more-row-left">
                  <Image src="/mascot/account.png" alt="" width={22} height={22} unoptimized />
                  <span>Accounts</span>
                </span>
                <ChevronRight className="ios-more-chevron" />
              </Link>
              <Link
                href="/tutorial"
                className={`ios-more-row${pathname.startsWith("/tutorial") ? " active" : ""}`}
                onClick={() => setMoreOpenPath(null)}
              >
                <span className="ios-more-row-left">
                  <Image src="/mascot/tutorial.png" alt="" width={22} height={22} unoptimized />
                  <span>Tutorial</span>
                </span>
                <ChevronRight className="ios-more-chevron" />
              </Link>
            </div>
          </div>
        </>
      )}
    </>
  );
}
