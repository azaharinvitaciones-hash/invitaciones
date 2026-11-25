import { getMessages } from "@/i18n";
import { providerName } from "@/lib/whatsapp/provider";

export function ProviderBanner() {
  const t = getMessages().admin.whatsapp;
  const mock = providerName() === "mock";
  return (
    <p className={`rounded-lg px-4 py-2 text-sm ${mock ? "bg-warning/20" : "bg-success/15"}`} role="status">
      {mock ? t.providerMock : t.providerMeta}
    </p>
  );
}
