import { AppHeader } from "@/app/components/AppHeader";
import { TransactionsTable } from "@/app/components/TransactionsTable";
import { getTransactions } from "@/lib/supabase";

const DATE_PARAM = /^\d{4}-\d{2}-\d{2}$/;

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<{ category?: string; from?: string; to?: string }> }) {
  const { category = "", from = "", to = "" } = await searchParams;
  const startDate = DATE_PARAM.test(from) ? from : "";
  const endDate = DATE_PARAM.test(to) ? to : "";
  const transactions = await getTransactions();

  return (
    <main className="shell">
      <AppHeader active="transactions" />
      <TransactionsTable
        key={`${category}|${startDate}|${endDate}`}
        transactions={transactions}
        initialCategory={category}
        initialStartDate={startDate}
        initialEndDate={endDate}
      />
    </main>
  );
}
