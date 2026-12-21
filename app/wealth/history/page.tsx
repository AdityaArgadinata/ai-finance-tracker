import "../wealth.css";
import { WealthHistoryView } from "@/app/components/WealthHistoryView";
import { getWealthData } from "@/lib/supabase";

export default async function WealthHistoryPage() {
  const { history, missingTable } = await getWealthData();

  return (
    <main className="shell">
      <WealthHistoryView history={history} missingTable={missingTable} />
    </main>
  );
}
