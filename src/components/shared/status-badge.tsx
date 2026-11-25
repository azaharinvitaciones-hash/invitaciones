import { Badge } from "@/components/ui/badge";
import { getMessages } from "@/i18n";
import { cn } from "@/lib/utils";

type WeddingStatus = keyof ReturnType<typeof getMessages>["weddingStatus"];
type RsvpStatus = keyof ReturnType<typeof getMessages>["rsvpStatus"];

const weddingTone: Record<WeddingStatus, string> = {
  demo: "bg-secondary text-secondary-foreground",
  pagada: "bg-accent text-accent-foreground",
  en_diseno: "bg-warning/15 text-foreground",
  en_revision: "bg-warning/25 text-foreground",
  aprobada: "bg-success/15 text-foreground",
  enviada: "bg-success/25 text-foreground",
  evento_pasado: "bg-muted text-muted-foreground",
  archivada: "bg-muted text-muted-foreground",
};

const rsvpTone: Record<RsvpStatus, string> = {
  pendiente: "bg-warning/20 text-foreground",
  confirmado: "bg-success/20 text-foreground",
  rechazado: "bg-destructive/10 text-foreground",
};

/** Estado con color + texto (nunca solo color, por accesibilidad). */
export function WeddingStatusBadge({ status }: { status: WeddingStatus }) {
  const t = getMessages();
  return <Badge className={cn("border-0 font-normal", weddingTone[status])}>{t.weddingStatus[status]}</Badge>;
}

export function RsvpStatusBadge({ status }: { status: RsvpStatus }) {
  const t = getMessages();
  return <Badge className={cn("border-0 font-normal", rsvpTone[status])}>{t.rsvpStatus[status]}</Badge>;
}
