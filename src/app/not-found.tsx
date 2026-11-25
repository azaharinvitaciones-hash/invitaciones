import Link from "next/link";
import { getMessages } from "@/i18n";

export default function NotFound() {
  const t = getMessages().common;
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="h-px w-20 bg-gold" />
      <h1 className="font-heading text-3xl">{t.notFoundTitle}</h1>
      <p className="text-muted-foreground">{t.notFoundBody}</p>
      <Link href="/inicio" className="underline underline-offset-4">
        {t.goHome}
      </Link>
    </main>
  );
}
