import "./debt.css";
import { DebtManager } from "@/app/components/DebtManager";
import { computeDebtSummary } from "@/lib/debt";
import { getDebts } from "@/lib/supabase";

export default async function DebtPage() {
  const { debts, missingTable } = await getDebts();
  const summary = computeDebtSummary(debts);

  return (
    <main className="shell">
      <DebtManager summary={summary} missingTable={missingTable} />
    </main>
  );
}
