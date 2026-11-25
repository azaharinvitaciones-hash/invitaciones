import Link from "next/link";
import { getMessages } from "@/i18n";

export function BrandMark({ href = "/" }: { href?: string }) {
  const t = getMessages();
  return (
    <Link href={href} className="font-heading text-2xl font-medium tracking-wide text-foreground">
      {t.brand.name}
    </Link>
  );
}
