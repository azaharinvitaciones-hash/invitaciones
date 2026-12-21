/**
 * WhatsApp de ventas: ÚNICO lugar donde se define. Solo dígitos y con indicativo de país (57 = Colombia);
 * sin el indicativo, wa.me abre un número que no existe.
 */
export const SALES_NUMBER = "573044926927";

export function salesLink(text: string): string {
  return `https://wa.me/${SALES_NUMBER}?text=${encodeURIComponent(text)}`;
}
