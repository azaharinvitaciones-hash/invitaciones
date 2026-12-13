import Link from "next/link";
import { getMessages } from "@/i18n";
import { Filete } from "@/components/shared/brand";

export default function NotFound() {
  const t = getMessages().common;
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <Filete className="w-32 text-[0.9rem]" />
      <h1 className="font-heading text-3xl">{t.notFoundTitle}</h1>
      <p className="text-muted-foreground">{t.notFoundBody}</p>
      <Link href="/inicio" className="inline-flex min-h-11 items-center underline decoration-gold underline-offset-4 hover:decoration-2">
        {t.goHome}
      </Link>
    </main>
  );
}
