/**
 * Testimonios REALES de parejas (con su permiso). La sección no se muestra mientras esté vacío:
 * no publicamos testimonios inventados.
 *
 * Ejemplo de formato:
 *   { names: "Laura y Andrés", city: "Medellín", country: "CO", text: "…" }
 */
export type Testimonial = { names: string; city: string; country: string; text: string };

export const testimonials: Testimonial[] = [];

/** Bandera a partir del código de país (CO → 🇨🇴). */
export const flag = (cc: string) => String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 127397 + c.charCodeAt(0)));
