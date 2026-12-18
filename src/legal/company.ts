import { SALES_NUMBER, salesLink } from "@/landing/whatsapp";

/**
 * Datos del responsable que aparecen en el aviso de privacidad y en los términos.
 *
 * COMPLETAR ANTES DE LANZAR: los campos en null no se muestran en las páginas. La identificación
 * del responsable (nombre legal, documento y domicilio) y un correo de contacto son obligatorios
 * en la mayoría de leyes de protección de datos de la región (p. ej. Ley 1581 en Colombia).
 */
export const company = {
  /** Marca comercial. */
  brand: "Azahar",
  /** Nombre legal de la persona o empresa que presta el servicio. Ej.: "Azahar S.A.S." o "Nombre Apellido". */
  legalName: null as string | null,
  /** Documento de identificación tributaria. Ej.: "NIT 900.000.000-0". */
  taxId: null as string | null,
  /** Domicilio (ciudad y país). Ej.: "Bogotá, Colombia". */
  address: null as string | null,
  /** Correo para solicitudes de privacidad y soporte. Ej.: "hola@azahar.com". */
  email: null as string | null,
  /** País cuyas leyes rigen los términos. Ej.: "Colombia". Si es null, se omite la cláusula. */
  governingLaw: null as string | null,
  /** Fecha de la última actualización de estos textos. */
  lastUpdated: "15 de diciembre de 2026",
};

/** ¿Hay WhatsApp de contacto configurado (NEXT_PUBLIC_SALES_WHATSAPP)? */
export const hasWhatsApp = SALES_NUMBER.length > 0;

export const contactWhatsApp = () => salesLink(`Hola, tengo una consulta sobre mis datos personales en ${company.brand}.`);
