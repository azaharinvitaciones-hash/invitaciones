import { getMessages } from "@/i18n";

export default function InvitationNotFound() {
  const t = getMessages().invitation.notFound;
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-5 bg-[#F7F2EA] px-6 text-center text-[#2E2A24]">
      <div className="h-px w-24 bg-[#B08D57]" />
      <h1 className="font-heading text-3xl">{t.title}</h1>
      <p className="max-w-sm text-[#655C50]">{t.body}</p>
    </main>
  );
}
