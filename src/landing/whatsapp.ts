/**
 * Enlace a WhatsApp de ventas. Número en NEXT_PUBLIC_SALES_WHATSAPP (solo dígitos con código de país,
 * p. ej. 573001234567). Sin número, wa.me abre WhatsApp para elegir el contacto (aviso en desarrollo).
 */
export const SALES_NUMBER = (process.env.NEXT_PUBLIC_SALES_WHATSAPP ?? "").replace(/\D/g, "");

export function salesLink(text: string): string {
  return `https://wa.me/${SALES_NUMBER}?text=${encodeURIComponent(text)}`;
}
