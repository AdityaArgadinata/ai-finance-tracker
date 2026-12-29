import { callAiCompletion, extractJsonFromText } from "./ai-provider";
import { normalizeTelegramTransaction, type TelegramParsedTransaction } from "./telegram-transaction";

export const NATURAL_TRANSACTION_SYSTEM_PROMPT = `Anda adalah asisten keuangan yang mengekstrak transaksi dari pesan obrolan pengguna ke format JSON:
{
  "jenis": "pemasukan" | "pengeluaran",
  "kategori": string,
  "item": string,
  "nominal": number
}

ATURAN EKSTRAKSI ITEM:
- Item HARUS menjadi nama produk/layanan/aktivitas spesifik (misalnya: "nasi padang", "makan siang", "makan malam", "bensin", "kopi", "pulsa")
- JANGAN awali dengan kata kerja umum yang berdiri sendiri jika ada nama benda spesifik (misal "beli nasi padang 15k" → item="nasi padang", "minum kopi 5k" → item="kopi")
- PENGECUALIAN PENTING: frasa majemuk seperti "makan siang", "makan malam", "makan pagi", "makan sore", "cuci motor", "cuci mobil", "potong rambut" HARUS dipertahankan utuh (JANGAN dipotong jadi "siang", "malam", "motor", dll)
- JANGAN gunakan preposisi berdiri sendiri (ke, dari, di, untuk, dengan, dll)
- Jika ada "beli nasi padang 15k", ekstrak item="nasi padang" BUKAN "makan"
- Jika ada "makan siang 25rb", ekstrak item="makan siang" BUKAN "siang"
- Jika ada "minum kopi 5k", ekstrak item="kopi" BUKAN "minum"
- Jika ada "bensin motor 50k", ekstrak item="bensin motor" atau "bensin"

ATURAN PARSIAL NOMINAL:
1. Nilai nominal harus berupa angka murni tanpa titik/koma/spasi (misalnya 15000, bukan 15.000)
2. Jika ada "k", "K", "rb", atau "ribu" di akhir (25k, 25rb, 150K), kalikan dengan 1000
3. Contoh: "15k" → 15000, "25rb" → 25000, "50K" → 50000, "150000" → 150000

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
- Input: "makan siang 25rb" → item="makan siang", nominal=25000, jenis="pengeluaran", kategori="Makanan & Minuman"
- Input: "makan malam 30k" → item="makan malam", nominal=30000, jenis="pengeluaran", kategori="Makanan & Minuman"
- Input: "beli kopi 8k" → item="kopi", nominal=8000, jenis="pengeluaran", kategori="Makanan & Minuman"
- Input: "gaji bulanan 5000k" → item="gaji bulanan", nominal=5000000, jenis="pemasukan", kategori="Gaji"`;

export function formatRupiah(n: number): string {
  return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export type ParseNaturalResult =
  | { ok: true; transaction: TelegramParsedTransaction }
  | { ok: false; reason: "invalid_format" | "ai_empty" };

export async function parseNaturalTransaction(params: {
  text: string;
  endpoint: string;
  apiKey: string;
  model: string;
  provider?: string;
}): Promise<ParseNaturalResult> {
  const { text, endpoint, apiKey, model, provider } = params;

  if (!/\d/.test(text)) {
    return { ok: false, reason: "invalid_format" };
  }

  const rawContent = await callAiCompletion({
    endpoint,
    apiKey,
    model,
    provider,
    systemPrompt: NATURAL_TRANSACTION_SYSTEM_PROMPT,
    userPrompt: text,
  });

  if (!rawContent) {
    return { ok: false, reason: "ai_empty" };
  }

  const jsonParsed = extractJsonFromText(rawContent) as TelegramParsedTransaction;
  const parsed = normalizeTelegramTransaction(text, jsonParsed);

  if (/\b(?:cafe|kafe|coffee shop)\b/i.test(text)) parsed.kategori = "Cafe";
  else if (/\b(?:date|kencan)\b/i.test(text)) parsed.kategori = "Date";
  else if (/\b(?:laundry|londri|cuci baju|cuci sepatu|dry clean)\b/i.test(text)) parsed.kategori = "Laundry";

  if (
    (parsed.jenis !== "pemasukan" && parsed.jenis !== "pengeluaran") ||
    !parsed.kategori?.trim() ||
    !parsed.item?.trim() ||
    !Number.isFinite(parsed.nominal) ||
    parsed.nominal <= 0
  ) {
    return { ok: false, reason: "invalid_format" };
  }

  return {
    ok: true,
    transaction: {
      jenis: parsed.jenis,
      kategori: parsed.kategori.trim(),
      item: parsed.item.trim(),
      nominal: parsed.nominal,
    },
  };
}
