import { TransactionsTable } from "@/app/components/TransactionsTable";
import { getTransactions } from "@/lib/supabase";

const DATE_PARAM = /^\d{4}-\d{2}-\d{2}$/;

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; from?: string; to?: string; new?: string }>;
}) {
  const { category = "", from = "", to = "", new: openNew } = await searchParams;
  const startDate = DATE_PARAM.test(from) ? from : "";
  const endDate = DATE_PARAM.test(to) ? to : "";
  const initialOpenAdd = openNew === "1";
  const transactions = await getTransactions();

  return (
    <main className="shell">
      <TransactionsTable
        key={`${category}|${startDate}|${endDate}|${initialOpenAdd ? "1" : "0"}`}
        transactions={transactions}
        initialCategory={category}
        initialStartDate={startDate}
        initialEndDate={endDate}
        initialOpenAdd={initialOpenAdd}
      />
    </main>
  );
}
