import "../wealth.css";
import { WealthHistoryView } from "@/app/components/WealthHistoryView";
import { getWealthHistory } from "@/lib/supabase";

export default async function WealthHistoryPage() {
  const { history, missingTable } = await getWealthHistory();

  return (
    <main className="shell">
      <WealthHistoryView history={history} missingTable={missingTable} />
    </main>
  );
}
