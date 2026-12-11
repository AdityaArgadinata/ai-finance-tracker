import { jakartaMonthRange } from "@/lib/budget";
import { buildMonthlyReportWorkbook, type ReportExportTransaction } from "@/lib/report-export";
import { createAuthClient } from "@/lib/supabase-auth";

export async function GET(
  _request: Request,
  context: { params: Promise<{ month: string }> },
) {
  const { month } = await context.params;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return new Response("Invalid month", { status: 400 });
  }

  const supabase = await createAuthClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const range = jakartaMonthRange(new Date(`${month}-01T00:00:00+07:00`));
  const [txResult, budgetsResult] = await Promise.all([
    supabase
      .from("transactions")
      .select("created_at, item, kategori, jenis, nominal")
      .eq("user_id", user.id)
      .gte("created_at", range.startIso)
      .lt("created_at", range.endIso)
      .order("created_at", { ascending: false }),
    supabase
      .from("user_budgets")
      .select("kategori, amount, alert_threshold")
      .eq("user_id", user.id),
  ]);

  if (txResult.error) {
    return new Response(txResult.error.message, { status: 500 });
  }

  const bytes = await buildMonthlyReportWorkbook({
    month,
    transactions: (txResult.data ?? []) as ReportExportTransaction[],
    budgets: budgetsResult.error ? [] : (budgetsResult.data ?? []),
  });

  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="expanse-report-${month}.xlsx"`,
    },
  });
}
