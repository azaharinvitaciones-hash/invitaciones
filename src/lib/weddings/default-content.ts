import type { LocalizedContent } from "@/invitation/types";

/**
 * Contenido inicial de una invitación nueva. El equipo lo reemplaza en el editor;
 * en las demos se usa tal cual para mostrar cómo se vería con los nombres de la pareja.
 */
export function defaultContent(opts: {
  eventType: "boda" | "quince";
  title: string;
  dressCode?: string;
  isDemo?: boolean;
}): LocalizedContent {
  const boda = opts.eventType === "boda";
  return {
    hero: {
      kicker: boda ? "Nos casamos" : "Mis 15 años",
      title: opts.title,
      subtitle: opts.isDemo
        ? "Así se vería tu invitación: con tus nombres, tu fecha y tu historia."
        : boda
          ? "Y queremos que estés con nosotros"
          : "Y quiero que estés conmigo",
    },
    ...(opts.isDemo
      ? {
          story: {
            title: boda ? "Nuestra historia" : "Mi historia",
            body: "Aquí va su historia: cómo se conocieron, la propuesta, lo que quieran compartir. La escribimos juntos en la reunión de diseño.",
          },
          gifts: {
            title: "Mesa de regalos",
            body: "Aquí van los enlaces a su mesa de regalos o sus datos para transferencia.",
          },
          faq: [
            { q: "¿Puedo llevar acompañante?", a: "Tu invitación indica cuántos lugares reservamos para ti." },
            { q: "¿Hasta cuándo puedo confirmar?", a: "Hasta la fecha indicada arriba. Después te pedimos escribirnos." },
          ],
        }
      : {}),
    dress_code: { title: "Código de vestimenta", body: opts.dressCode || "Formal" },
    menu_options: ["Carne", "Pescado", "Vegetariano", "Infantil"],
    music: { path: "/demo/musica-demo.wav", title: "Pista de demostración" },
  };
}
