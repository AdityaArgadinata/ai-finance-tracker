"use client";

import {
  BookOpen,
  ChartNoAxesCombined,
  CircleUserRound,
  FileText,
  House,
  ReceiptText,
  Target,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  ["Dashboard", "/", House],
  ["Transactions", "/transactions", ReceiptText],
  ["Budget", "/budget", Target],
  ["Analytics", "/analytics", ChartNoAxesCombined],
  ["Report", "/report", FileText],
  ["Accounts", "/accounts", CircleUserRound],
  ["Tutorial", "/tutorial", BookOpen],
] as const;

export function MobileDock() {
  const pathname = usePathname();
  if (!pathname || pathname === "/login" || pathname.startsWith("/auth/")) {
    return null;
  }

  return (
    <nav className="mobile-dock" aria-label="Mobile navigation">
      {links.map(([label, href, Icon]) => {
        const isActive = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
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
