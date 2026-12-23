import { BadgeCheck } from "lucide-react";
import { redirect } from "next/navigation";
import { AccountAvatar } from "@/app/components/AccountAvatar";
import { createAuthClient, getCurrentUser } from "@/lib/supabase-auth";
import { TelegramIntegration } from "@/app/components/TelegramIntegration";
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
  const [{ data: telegram }, { data: linkCode }, { data: aiSettings }] = await Promise.all([
    supabase.from("telegram_accounts").select("chat_id, linked_at").maybeSingle(),
    supabase.from("telegram_link_codes").select("code, expires_at").maybeSingle(),
    supabase.from("user_ai_settings").select("key_hint, model, endpoint, provider, updated_at").maybeSingle(),
  ]);
  const activeCode = linkCode && new Date(linkCode.expires_at) > new Date() ? linkCode : null;

  return (
    <main className="shell">
      <section className="page-heading">
        <div>
          <span>Expanse</span>
          <h1>Account</h1>
        </div>
        <p>Your profile, integrations, and data settings</p>
      </section>

      <div className="account-sections">
        <section className="account-profile-strip">
          <div className="account-profile-left">
            <AccountAvatar key={avatar ?? "initial"} name={name} src={avatar} />
            <div className="account-profile-meta">
              <h2>{name}</h2>
              <p>{user.email}</p>
            </div>
          </div>
          <div className="account-profile-badges">
            <span className="account-meta-pill">{provider}</span>
            <span className={`account-meta-pill${user.email_confirmed_at ? " verified" : ""}`}>
              <BadgeCheck />
              {user.email_confirmed_at ? "Verified" : "Pending"}
            </span>
          </div>
        </section>

        <section className="account-section">
          <div className="account-section-head">
            <div>
              <h2>Account details</h2>
              <p>Login identity and activity</p>
            </div>
          </div>
          <dl className="account-detail-list">
            <div><dt>Email</dt><dd>{user.email}</dd></div>
            <div><dt>Sign-in method</dt><dd className="capitalize">{provider}</dd></div>
            <div><dt>Joined</dt><dd>{date.format(new Date(user.created_at))}</dd></div>
            <div><dt>Last sign-in</dt><dd>{user.last_sign_in_at ? date.format(new Date(user.last_sign_in_at)) : "—"}</dd></div>
          </dl>
        </section>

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
      </div>
    </main>
  );
}
