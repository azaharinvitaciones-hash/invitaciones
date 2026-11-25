"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { getMessages } from "@/i18n";

/** Enlace de la demo + botón para enviarla por WhatsApp con el texto listo. */
export function DemoShare({ url, names, phone }: { url: string; names: string; phone?: string | null }) {
  const t = getMessages().admin.demos;
  const [copied, setCopied] = useState(false);
  const digits = (phone ?? "").replace(/\D/g, "");
  const wa = `https://wa.me/${digits}?text=${encodeURIComponent(t.whatsappText(names, url))}`;
  return (
    <div className="space-y-2">
      <code className="block truncate rounded-md bg-muted px-3 py-2 text-xs">{url}</code>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={async () => {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? "✓" : t.copy}
        </Button>
        <Button asChild size="sm">
          <a href={wa} target="_blank" rel="noopener noreferrer">
            {t.sendWhatsApp}
          </a>
        </Button>
        <Button asChild size="sm" variant="ghost">
          <a href={url} target="_blank" rel="noopener noreferrer">
            ↗
          </a>
        </Button>
      </div>
    </div>
  );
}
