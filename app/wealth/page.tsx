import "./wealth.css";
import { WealthManager } from "@/app/components/WealthManager";
import { getWealthData } from "@/lib/supabase";
import { computeWealthSummary } from "@/lib/wealth";

export default async function WealthPage() {
  const { accounts, history, missingTable } = await getWealthData();
  const summary = computeWealthSummary(accounts, history);

  return (
    <main className="shell">
      <WealthManager
        accounts={accounts}
        history={history}
        summary={summary}
        missingTable={missingTable}
      />
    </main>
  );
}
