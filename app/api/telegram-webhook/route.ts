import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { normalizeTelegramTransaction, type TelegramParsedTransaction } from "@/lib/telegram-transaction";
import { callAiCompletion, extractJsonFromText } from "@/lib/ai-provider";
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

const SYSTEM_PROMPT = `Anda adalah asisten keuangan yang mengekstrak transaksi dari pesan obrolan pengguna ke format JSON:
{
  "jenis": "pemasukan" | "pengeluaran",
  "kategori": string,
  "item": string,
  "nominal": number
}

ATURAN EKSTRAKSI ITEM:
- Item HARUS menjadi nama produk/layanan spesifik (misalnya: "nasi padang", "bensin", "kopi", "pulsa")
- JANGAN gunakan kata kerja (beli, makan, ambil, bayar, kirim, terima, dll)
- JANGAN gunakan preposisi (ke, dari, di, untuk, dengan, dll)
- Jika ada "beli nasi padang 15k", ekstrak item="nasi padang" BUKAN "makan"
- Jika ada "minum kopi 5k", ekstrak item="kopi" BUKAN "minum"
- Jika ada "bensin motor 50k", ekstrak item="bensin motor" atau "bensin"

ATURAN PARSIAL NOMINAL:
1. Nilai nominal harus berupa angka murni tanpa titik/koma/spasi (misalnya 15000, bukan 15.000)
2. Jika ada "k" atau "K" di akhir (25k, 150K), kalikan dengan 1000
3. Contoh: "15k" → 15000, "50K" → 50000, "150000" → 150000

ATURAN KATEGORI & JENIS:
- Kategori harus dipilih dari daftar standar berdasarkan contoh detail:
   - "Cafe": transaksi yang secara eksplisit menyebut cafe, kafe, coffee shop, atau nongkrong di cafe
   - "Date": transaksi yang secara eksplisit menyebut date atau kencan
   - "Makanan & Minuman": nasi, mie, kopi, teh, air, snack, kerupuk, coklat, permen, minuman bersoda
   - "Rokok": rokok, vape, pod, tembakau
   - "Transportasi": bensin, solar, tol, taxi, ojek, parkir, bus, kereta
   - "Belanja": pakaian, sepatu, tas, tissue, sabun, shampoo, deodorant, sikat gigi, pasta gigi, pembalut, popok, kosmetik, barang elektronik kecil, peralatan rumah tangga minimarket
   - "Skincare": skincare, lotion wajah, sunscreen, serum, moisturizer
   - "Laundry": laundry, londri, cuci baju, cuci sepatu, dry clean, setrika
   - "Tagihan & Utilitas": listrik, internet, pulsa, air, sewa rumah, cicilan, kartu kredit
   - "Hiburan": bioskop, game, spotify, tiket pesawat, hotel, liburan
   - "Kesehatan": obat, vitamin, rumah sakit, dokter, gym
   - "Pendidikan": buku, kursus, les, tuition
   - "Lain-lain": item lain yang tidak masuk kategori di atas
   - Pemasukan: "Gaji" (gaji, bonus, THR, libur cuti), "Investasi" (dividen, return), "Bisnis" (penjualan, freelance), "Lain-lain"
- Jenis dideuksi dari konteks (membeli/makan/bayar = pengeluaran, menerima/dapat/bonus = pemasukan)

CONTOH PARSING BELANJA:
- Input: "beli tissue 5k" → item="tissue", nominal=5000, kategori="Belanja"
- Input: "beli lotion 25k" → item="lotion", nominal=25000, kategori="Belanja"
- Input: "beli sabun mandi 8k" → item="sabun mandi", nominal=8000, kategori="Belanja"
- Input: "beli deodorant 15k" → item="deodorant", nominal=15000, kategori="Belanja"
- Input: "beli pasta gigi 12k" → item="pasta gigi", nominal=12000, kategori="Belanja"

CONTOH PARSING LAINNYA:
- Input: "cafe 20k" → item="Cafe", nominal=20000, jenis="pengeluaran", kategori="Cafe"
- Input: "ngopi cafe 35k" → item="ngopi", nominal=35000, jenis="pengeluaran", kategori="Cafe"
- Input: "laundry 25k" → item="laundry", nominal=25000, jenis="pengeluaran", kategori="Laundry"
- Input: "date makan 100k" → item="makan", nominal=100000, jenis="pengeluaran", kategori="Date"
- Input: "beli nasi padang 15k" → item="nasi padang", nominal=15000, jenis="pengeluaran", kategori="Makanan & Minuman"
- Input: "beli kopi 8k" → item="kopi", nominal=8000, jenis="pengeluaran", kategori="Makanan & Minuman"
- Input: "gaji bulanan 5000k" → item="gaji bulanan", nominal=5000000, jenis="pemasukan", kategori="Gaji"`;

// ── Helpers ──────────────────────────────────────────
function formatRupiah(n: number): string {
  return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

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

    if (!/\d/.test(msg.text)) {
      return replyTelegram(chatId, FORMAT_ERROR);
    }

    // 1. Call AI completion via unified provider abstraction
    const rawContent = await callAiCompletion({
      endpoint,
      apiKey,
      model,
      provider,
      systemPrompt: SYSTEM_PROMPT,
      userPrompt: msg.text,
    });

    if (!rawContent) {
      return replyTelegram(chatId, "❌ Gagal memproses pesan transaksi.");
    }

    const jsonParsed = extractJsonFromText(rawContent) as TelegramParsedTransaction;
    const parsed = normalizeTelegramTransaction(msg.text, jsonParsed);

    if (/\b(?:cafe|kafe|coffee shop)\b/i.test(msg.text)) parsed.kategori = "Cafe";
    else if (/\b(?:date|kencan)\b/i.test(msg.text)) parsed.kategori = "Date";
    else if (/\b(?:laundry|londri|cuci baju|cuci sepatu|dry clean)\b/i.test(msg.text)) parsed.kategori = "Laundry";

    // 2. Validate required fields
    if ((parsed.jenis !== "pemasukan" && parsed.jenis !== "pengeluaran") || !parsed.kategori?.trim() || !parsed.item?.trim() || !Number.isFinite(parsed.nominal) || parsed.nominal <= 0) {
      return replyTelegram(chatId, FORMAT_ERROR);
    }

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
  } catch (err: any) {
    console.error("Webhook error:", err);
    if (chatId !== undefined) {
      const errorDetail = err?.message ? ` (${err.message.slice(0, 100)})` : "";
      return replyTelegram(
        chatId,
        `❌ Layanan AI mengalami kendala${errorDetail}.\nPeriksa kembali konfigurasi endpoint, API key, atau kuota model Anda di halaman Expanse → Account.`
      );
    }
  }

  return NextResponse.json({ ok: true }, { status: 200 });
}
