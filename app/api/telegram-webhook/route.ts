import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { formatRupiah, parseNaturalTransaction } from "@/lib/natural-transaction";
import { dailySpendingMessage, jakartaDayRange, jakartaWeekRange, weeklySpendingMessage } from "@/lib/telegram-daily-report";
import {
  computeMonthlyBudgetSummary,
  jakartaMonthRange,
  telegramBudgetCommandMessage,
  telegramBudgetFeedback,
} from "@/lib/budget";

// ── Types ────────────────────────────────────────────
interface TelegramMessage {
  message_id: number;
  chat: { id: number };
  text?: string;
}

interface TelegramUpdate {
  message?: TelegramMessage;
}

// ── Clients ──────────────────────────────────────────
const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!,
);
let telegramCommandsRegistered = false;

async function registerTelegramCommands() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (telegramCommandsRegistered || !token) return;
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/setMyCommands`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ commands: [
        { command: "start", description: "Petunjuk penggunaan bot" },
        { command: "hariini", description: "Ringkasan pengeluaran hari ini" },
        { command: "mingguini", description: "Ringkasan pengeluaran minggu ini" },
        { command: "budget", description: "Status budget bulan ini" },
      ] }),
    });
    telegramCommandsRegistered = response.ok && (await response.json()).ok === true;
  } catch (error) {
    console.error("Failed to register Telegram commands:", error);
  }
}

const FORMAT_ERROR = [
  "❌ Format transaksi tidak dikenali.",
  "",
  "Tulis nama item dan nominalnya. Contoh:",
  "• beli makan 26k",
  "• bensin motor 50k",
  "• gaji bulanan 5000k",
  "",
  "Gunakan angka untuk nominal, misalnya 26k atau 26000.",
  "Ketik /hariini atau /mingguini untuk melihat ringkasan pengeluaran.",
].join("\n");

// ── Helpers ──────────────────────────────────────────
function replyTelegram(chatId: number, text: string) {
  return NextResponse.json({ method: "sendMessage", chat_id: chatId, text });
}

// ── Route ────────────────────────────────────────────
export async function POST(req: NextRequest) {
  let chatId: number | undefined;
  try {
    const update: TelegramUpdate = await req.json();
    const msg = update.message;

    // Abaikan non-text
    if (!msg?.text) {
      return NextResponse.json({ ok: true }, { status: 200 });
    }

    chatId = msg.chat.id;
    await registerTelegramCommands();

    if (/^\/(?:start|help)(?:@\w+)?$/i.test(msg.text.trim())) {
      return replyTelegram(chatId, "Kirim transaksi seperti ‘beli kopi 20k’ untuk mencatatnya.\n/hariini — ringkasan hari ini\n/mingguini — ringkasan minggu ini\n/budget — status budget bulan ini");
    }

    const linkCode = msg.text.trim().match(/^\/link\s+([a-f0-9]{8})$/i)?.[1].toUpperCase();
    if (linkCode) {
      const { data: pending } = await supabase.from("telegram_link_codes").select("user_id, expires_at").eq("code", linkCode).maybeSingle();
      if (!pending || new Date(pending.expires_at) <= new Date()) {
        return replyTelegram(chatId, "❌ This link code is invalid or expired. Generate a new code from your Account page.");
      }

      const { error: linkError } = await supabase.from("telegram_accounts").upsert({ user_id: pending.user_id, chat_id: chatId, linked_at: new Date().toISOString() }, { onConflict: "user_id" });
      if (linkError) {
        return replyTelegram(chatId, "❌ This Telegram account is already linked to another user.");
      }

      await supabase.from("telegram_link_codes").delete().eq("user_id", pending.user_id);
      return replyTelegram(chatId, "✅ Telegram connected to Expanse. You can now record transactions with natural language.");
    }

    const { data: telegramAccount } = await supabase.from("telegram_accounts").select("user_id").eq("chat_id", chatId).maybeSingle();
    if (!telegramAccount) {
      return replyTelegram(chatId, "🔗 Hubungkan akun Telegram dari halaman Expanse → Account sebelum mencatat transaksi.");
    }

    if (/^(?:\/hariini(?:@\w+)?|\/today(?:@\w+)?|hari ini|rekap hari ini)$/i.test(msg.text.trim())) {
      const { date, start, end } = jakartaDayRange();
      const { data: expenses, error } = await supabase.from("transactions").select("kategori, nominal")
        .eq("user_id", telegramAccount.user_id).eq("jenis", "pengeluaran")
        .gte("created_at", start).lt("created_at", end);
      if (error) return replyTelegram(chatId, "❌ Gagal mengambil ringkasan pengeluaran hari ini.");
      return replyTelegram(chatId, dailySpendingMessage(date, expenses ?? []));
    }

    if (/^(?:\/mingguini(?:@\w+)?|\/weekly(?:@\w+)?|minggu ini|rekap minggu ini)$/i.test(msg.text.trim())) {
      const { weekStart, start, end } = jakartaWeekRange();
      const { data: expenses, error } = await supabase.from("transactions").select("kategori, nominal")
        .eq("user_id", telegramAccount.user_id).eq("jenis", "pengeluaran")
        .gte("created_at", start).lte("created_at", end);
      if (error) return replyTelegram(chatId, "❌ Gagal mengambil ringkasan pengeluaran minggu ini.");
      return replyTelegram(chatId, weeklySpendingMessage(weekStart, expenses ?? []));
    }

    if (/^(?:\/budget(?:@\w+)?|budget|cek budget)$/i.test(msg.text.trim())) {
      const monthRange = jakartaMonthRange();
      const [budgetsResult, expensesResult] = await Promise.all([
        supabase
          .from("user_budgets")
          .select("kategori, amount, alert_threshold")
          .eq("user_id", telegramAccount.user_id),
        supabase
          .from("transactions")
          .select("kategori, nominal, jenis, created_at")
          .eq("user_id", telegramAccount.user_id)
          .eq("jenis", "pengeluaran")
          .gte("created_at", monthRange.startIso)
          .lt("created_at", monthRange.endIso),
      ]);
      if (expensesResult.error) {
        return replyTelegram(chatId, "❌ Gagal mengambil ringkasan budget bulan ini.");
      }
      if (budgetsResult.error) {
        console.error("Budget query error:", budgetsResult.error);
      }
      const summary = computeMonthlyBudgetSummary(
        budgetsResult.error ? [] : (budgetsResult.data ?? []),
        expensesResult.data ?? [],
      );
      return replyTelegram(chatId, telegramBudgetCommandMessage(summary));
    }

    const [{ data: savedApiKey }, { data: aiSettings }] = await Promise.all([
      supabase.rpc("get_groq_api_key", { p_user_id: telegramAccount.user_id }),
      supabase.from("user_ai_settings").select("model, endpoint, provider").eq("user_id", telegramAccount.user_id).maybeSingle(),
    ]);

    const apiKey = savedApiKey || process.env.AI_API_KEY || process.env.NINEROUTER_API_KEY;
    const model = aiSettings?.model || process.env.AI_MODEL || process.env.NINEROUTER_MODEL;
    const endpoint = (aiSettings?.endpoint || process.env.AI_BASE_URL || process.env.NINEROUTER_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
    const provider = aiSettings?.provider || "custom";

    if (!apiKey || !model) {
      return replyTelegram(chatId, "❌ Layanan AI belum terhubung.\n\nBuka Expanse → Account, simpan API Key dan model AI pilihan Anda, lalu coba lagi.");
    }

    const parseResult = await parseNaturalTransaction({
      text: msg.text,
      endpoint,
      apiKey,
      model,
      provider,
    });

    if (!parseResult.ok) {
      return replyTelegram(
        chatId,
        parseResult.reason === "ai_empty" ? "❌ Gagal memproses pesan transaksi." : FORMAT_ERROR,
      );
    }

    const parsed = parseResult.transaction;

    // 3. Insert to Supabase
    const { error: dbError } = await supabase.from("transactions").insert({
      chat_id: chatId,
      user_id: telegramAccount.user_id,
      jenis: parsed.jenis,
      kategori: parsed.kategori,
      item: parsed.item,
      nominal: parsed.nominal,
    });

    if (dbError) {
      console.error("Supabase insert error:", dbError);
      return replyTelegram(chatId, "❌ Gagal menyimpan ke database.");
    }

    // 4. Reply success (+ optional budget status/alert)
    const replyLines = [
      "✅ Berhasil dicatat!",
      `🔹 Jenis: ${parsed.jenis === "pemasukan" ? "PEMASUKAN" : "PENGELUARAN"}`,
      `🔹 Kategori: ${parsed.kategori}`,
      `🔹 Item: ${parsed.item}`,
      `🔹 Nominal: Rp ${formatRupiah(parsed.nominal)}`,
    ];

    if (parsed.jenis === "pengeluaran") {
      try {
        const monthRange = jakartaMonthRange();
        const [budgetsResult, expensesResult] = await Promise.all([
          supabase
            .from("user_budgets")
            .select("kategori, amount, alert_threshold")
            .eq("user_id", telegramAccount.user_id),
          supabase
            .from("transactions")
            .select("kategori, nominal, jenis, created_at")
            .eq("user_id", telegramAccount.user_id)
            .eq("jenis", "pengeluaran")
            .gte("created_at", monthRange.startIso)
            .lt("created_at", monthRange.endIso),
        ]);
        if (!budgetsResult.error && (budgetsResult.data?.length ?? 0) > 0 && !expensesResult.error) {
          const summary = computeMonthlyBudgetSummary(budgetsResult.data ?? [], expensesResult.data ?? []);
          const feedback = telegramBudgetFeedback(summary, parsed.kategori);
          if (feedback) replyLines.push("", feedback);
        }
      } catch (budgetErr) {
        console.error("Budget feedback error:", budgetErr);
      }
    }

    return replyTelegram(chatId, replyLines.join("\n"));
  } catch (err: unknown) {
    console.error("Webhook error:", err);
    if (chatId !== undefined) {
      const msg = err instanceof Error ? err.message : "";
      const errorDetail = msg ? ` (${msg.slice(0, 100)})` : "";
      return replyTelegram(
        chatId,
        `❌ Layanan AI mengalami kendala${errorDetail}.\nPeriksa kembali konfigurasi endpoint, API key, atau kuota model Anda di halaman Expanse → Account.`
      );
    }
  }

  return NextResponse.json({ ok: true }, { status: 200 });
}
