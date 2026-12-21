import { getMessages } from "@/i18n";
import { sendMode, whatsappConfig } from "@/lib/whatsapp/config";

export function ProviderBanner() {
  const t = getMessages().admin.whatsapp;
  const mode = sendMode();
  const tone = { live: "bg-success/15", simulated: "bg-warning/20", misconfigured: "bg-destructive/15" }[mode];
  return (
    <p className={`rounded-lg px-4 py-2 text-sm ${tone}`} role="status">
      {mode === "live" ? t.providerMeta(whatsappConfig().dailyLimit) : mode === "simulated" ? t.providerMock : t.providerMisconfigured}
    </p>
  );
}
