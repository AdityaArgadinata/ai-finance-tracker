"use client";

import {
  BookOpen,
  CircleUserRound,
  FileText,
  HandCoins,
  LayoutGrid,
  List,
  PiggyBank,
  Target,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { label: "Dashboard", href: "/", icon: LayoutGrid, exact: true },
  { label: "Transactions", href: "/transactions", icon: List, exact: true },
  { label: "Debt", href: "/transactions/debt", icon: HandCoins, exact: false },
  { label: "Budget", href: "/budget", icon: Target, exact: false },
  { label: "Wealth", href: "/wealth", icon: PiggyBank, exact: false },
  { label: "Report", href: "/report", icon: FileText, exact: false },
  { label: "Accounts", href: "/accounts", icon: CircleUserRound, exact: false },
  { label: "Tutorial", href: "/tutorial", icon: BookOpen, exact: false },
] as const;

export function MobileDock() {
  const pathname = usePathname();
  if (!pathname || pathname === "/login" || pathname.startsWith("/auth/")) {
    return null;
  }

  return (
    <nav className="mobile-dock" aria-label="Mobile navigation">
      {links.map(({ label, href, icon: Icon, exact }) => {
        const isActive = exact
          ? pathname === href
          : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            aria-label={label}
            className={isActive ? "active" : ""}
            href={href}
            key={href}
          >
            <Icon />
          </Link>
        );
      })}
    </nav>
  );
}
