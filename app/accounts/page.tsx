import { BadgeCheck, CalendarDays, Clock3, KeyRound, Mail } from "lucide-react";
import { redirect } from "next/navigation";
import { AccountAvatar } from "@/app/components/AccountAvatar";
import { getTransactions } from "@/lib/supabase";
import { createAuthClient, getCurrentUser } from "@/lib/supabase-auth";
import { TelegramIntegration } from "@/app/components/TelegramIntegration";
import { TotalBalanceSetting } from "@/app/components/TotalBalanceSetting";
import { ResetAllData } from "@/app/components/ResetAllData";

const date = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" });

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ ai?: string; reason?: string }> }) {
  const params = await searchParams;
  const aiStatus = params.ai;
  const aiReason = params.reason;
  const [supabase, user] = await Promise.all([createAuthClient(), getCurrentUser()]);

  if (!user) redirect("/login");

  const name = user.user_metadata.full_name ?? user.user_metadata.name ?? user.email?.split("@")[0] ?? "Expanse User";
  const avatar = [user.user_metadata.avatar_url, user.user_metadata.picture].find((value): value is string => typeof value === "string" && value.startsWith("https://"));
  const provider = String(user.app_metadata.provider ?? "google");
  const [{ data: telegram }, { data: linkCode }, { data: aiSettings }, transactions] = await Promise.all([
    supabase.from("telegram_accounts").select("chat_id, linked_at").maybeSingle(),
    supabase.from("telegram_link_codes").select("code, expires_at").maybeSingle(),
    supabase.from("user_ai_settings").select("key_hint, model, endpoint, provider, updated_at").maybeSingle(),
    getTransactions(),
  ]);
  const activeCode = linkCode && new Date(linkCode.expires_at) > new Date() ? linkCode : null;
  const rawBalance = transactions.reduce(
    (sum, tx) => sum + (tx.jenis === "pemasukan" ? tx.nominal : -tx.nominal),
    0,
  );
  const balanceOffset =
    typeof user.user_metadata.balance_offset === "number" &&
    Number.isFinite(user.user_metadata.balance_offset)
      ? Math.round(user.user_metadata.balance_offset)
      : 0;
  const currentBalance = rawBalance + balanceOffset;

  return (
    <main className="shell">
      <section className="page-heading"><div><span>Expanse</span><h1>Account</h1></div><p>Your profile and login details</p></section>

      <section className="account-grid">
        <article className="account-profile">
          <AccountAvatar key={avatar ?? "initial"} name={name} src={avatar} />
          <span className="account-provider"><i /> {provider} account</span>
          <h2>{name}</h2>
          <p>{user.email}</p>
          <div className="account-verified"><BadgeCheck /> {user.email_confirmed_at ? "Email verified" : "Verification pending"}</div>
        </article>

        <article className="account-details">
          <header><div><span>Profile</span><h2>Account details</h2></div><BadgeCheck /></header>
          <dl>
            <div><dt><Mail /> Email</dt><dd>{user.email}</dd></div>
            <div><dt><KeyRound /> Sign-in method</dt><dd>{provider}</dd></div>
            <div><dt><CalendarDays /> Joined</dt><dd>{date.format(new Date(user.created_at))}</dd></div>
            <div><dt><Clock3 /> Last sign-in</dt><dd>{user.last_sign_in_at ? date.format(new Date(user.last_sign_in_at)) : "—"}</dd></div>
          </dl>
        </article>

        <TotalBalanceSetting
          key={`${currentBalance}-${balanceOffset}`}
          currentBalance={currentBalance}
          balanceOffset={balanceOffset}
        />
        <TelegramIntegration
          telegram={telegram ? { chatId: telegram.chat_id, linkedAt: date.format(new Date(telegram.linked_at)) } : null}
          linkCode={activeCode ? { code: activeCode.code, expiresAt: date.format(new Date(activeCode.expires_at)) } : null}
          groq={aiSettings ? {
            keyHint: aiSettings.key_hint,
            model: aiSettings.model,
            endpoint: aiSettings.endpoint ?? "https://api.openai.com/v1",
            provider: aiSettings.provider ?? "custom",
            updatedAt: date.format(new Date(aiSettings.updated_at)),
          } : null}
          aiStatus={aiStatus}
          aiReason={aiReason}
        />
        <ResetAllData />
      </section>
    </main>
  );
}
