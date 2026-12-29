import { timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { formatRupiah, parseNaturalTransaction } from "@/lib/natural-transaction";

function getSupabaseAdmin() {
  return createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!,
  );
}

function isTokenValid(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  try {
    const expectedToken = process.env.QUICK_ADD_TOKEN?.trim();
    const userId = process.env.QUICK_ADD_USER_ID?.trim();

    if (!expectedToken || !userId) {
      return NextResponse.json(
        { ok: false, error: "Quick Add belum dikonfigurasi di server (set QUICK_ADD_TOKEN & QUICK_ADD_USER_ID)." },
        { status: 503 },
      );
    }

    const authHeader = req.headers.get("authorization") ?? "";
    const providedToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

    if (!providedToken || !isTokenValid(providedToken, expectedToken)) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized. Periksa API Token di Settings." },
        { status: 401 },
      );
    }

    const body = (await req.json().catch(() => null)) as { text?: unknown } | null;
    const text = typeof body?.text === "string" ? body.text.trim() : "";

    if (!text) {
      return NextResponse.json(
        { ok: false, error: "Teks transaksi tidak boleh kosong." },
        { status: 400 },
      );
    }

    const supabase = getSupabaseAdmin();
    const [{ data: savedApiKey }, { data: aiSettings }] = await Promise.all([
      supabase.rpc("get_groq_api_key", { p_user_id: userId }),
      supabase.from("user_ai_settings").select("model, endpoint, provider").eq("user_id", userId).maybeSingle(),
    ]);

    const apiKey = savedApiKey || process.env.AI_API_KEY || process.env.NINEROUTER_API_KEY;
    const model = aiSettings?.model || process.env.AI_MODEL || process.env.NINEROUTER_MODEL;
    const endpoint = (
      aiSettings?.endpoint ||
      process.env.AI_BASE_URL ||
      process.env.NINEROUTER_BASE_URL ||
      "https://api.openai.com/v1"
    ).replace(/\/$/, "");
    const provider = aiSettings?.provider || "custom";

    if (!apiKey || !model) {
      return NextResponse.json(
        { ok: false, error: "AI belum dikonfigurasi di halaman Account Normiuz." },
        { status: 422 },
      );
    }

    const result = await parseNaturalTransaction({
      text,
      endpoint,
      apiKey,
      model,
      provider,
    });

    if (!result.ok) {
      return NextResponse.json(
        {
          ok: false,
          error:
            result.reason === "ai_empty"
              ? "AI gagal memproses transaksi."
              : "Format transaksi tidak dikenali. Contoh: makan siang 25rb",
        },
        { status: 422 },
      );
    }

    const parsed = result.transaction;
    const { error: dbError } = await supabase.from("transactions").insert({
      user_id: userId,
      jenis: parsed.jenis,
      kategori: parsed.kategori,
      item: parsed.item,
      nominal: parsed.nominal,
    });

    if (dbError) {
      console.error("Quick-add Supabase insert error:", dbError);
      return NextResponse.json(
        { ok: false, error: "Gagal menyimpan transaksi ke database." },
        { status: 500 },
      );
    }

    const sign = parsed.jenis === "pemasukan" ? "+" : "-";
    return NextResponse.json(
      {
        ok: true,
        transaction: parsed,
        message: `${parsed.item} · ${sign}Rp ${formatRupiah(parsed.nominal)} (${parsed.kategori})`,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Quick-add route error:", error);
    return NextResponse.json(
      { ok: false, error: "Terjadi kesalahan pada server." },
      { status: 500 },
    );
  }
}
