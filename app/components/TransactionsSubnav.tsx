import "./transactions-subnav.css";
import { HandCoins, ReceiptText } from "lucide-react";
import Link from "next/link";

export function TransactionsSubnav({ active }: { active: "transactions" | "debt" }) {
  return (
    <nav className="transactions-subnav" aria-label="Transactions sections">
      <Link className={active === "transactions" ? "active" : ""} href="/transactions">
        <ReceiptText /> Transactions
      </Link>
      <Link className={active === "debt" ? "active" : ""} href="/transactions/debt">
        <HandCoins /> Debt
      </Link>
    </nav>
  );
}
