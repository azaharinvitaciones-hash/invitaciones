import type { Metadata } from "next";
import Link from "next/link";
import { loadLandingData } from "@/landing/data";
import { LegalPage, ContactBlock, type LegalSection } from "@/legal/legal-page";
import { company } from "@/legal/company";

export const metadata: Metadata = {
  title: "Términos del servicio",
  description: `Condiciones del servicio de invitaciones digitales de boda de ${company.brand}.`,
  robots: { index: true, follow: true },
};

const usd = (n: number) => `US$ ${new Intl.NumberFormat("es", { maximumFractionDigits: 2 }).format(n)}`;
const num = (v: unknown, fallback: number) => (typeof v === "number" ? v : fallback);

/** Términos del servicio. Paquetes y precios salen de la base (editables en /admin/planes); datos del responsable en src/legal/company.ts. */
export default async function TermsPage() {
  const { plans, addons, countries } = await loadLandingData();
  const b = company.brand;
  const months = [...new Set(plans.map((p) => num(p.features.online_months, 6)))].sort((x, y) => x - y);
  // Medios distintos a la tarjeta (la tarjeta se menciona aparte), en minúscula cuando es un nombre común.
  const methods = [...new Set(countries.flatMap((c) => c.payment_methods))]
    .filter((m) => !/tarjeta/i.test(m))
    .map((m) => (m === "Transferencia" ? "transferencia bancaria" : m));

  const sections: LegalSection[] = [
    {
      id: "aceptacion",
      title: "Quiénes somos y cuándo aplican estos términos",
      body: (
        <>
          <p>
            Estos términos regulan el servicio de invitaciones digitales de {b}
            {company.legalName ? <>, prestado por {company.legalName}</> : null}. Aplican desde que contratas un paquete y pagas. Al hacerlo, la
            pareja (o quien contrata en su nombre) acepta estos términos y el{" "}
            <Link href="/privacidad">aviso de privacidad</Link>.
          </p>
          <p>Los invitados no contratan nada: abrir y responder una invitación es gratis y no requiere cuenta.</p>
        </>
      ),
    },
    {
      id: "servicio",
      title: "El servicio",
      body: (
        <>
          <p>Según el paquete contratado, {b} se encarga de:</p>
          <ul>
            <li>Diseñar la invitación a partir de una de nuestras plantillas, con tus nombres, colores, fotos, historia y datos del evento.</li>
            <li>Publicarla con un enlace único para cada invitado o familia, con los lugares que le asignaste.</li>
            <li>Enviarla por WhatsApp y recordar la fecha límite a quienes no han respondido.</li>
            <li>Darte un panel para ver en tiempo real quién confirma, quién no puede ir y quién falta por responder.</li>
            <li>Entregarte la lista final para el salón en Excel y PDF.</li>
          </ul>
          <p>
            Algunas funciones (pases con QR, registro de entrada, menú y alergias, mesas, álbum de fotos, segundo idioma, respuestas a invitados por
            WhatsApp) dependen del paquete o de los complementos que contrates.
          </p>
        </>
      ),
    },
    {
      id: "demo",
      title: "Demo gratis",
      body: (
        <p>
          Antes de pagar puedes pedir una demo gratis con sus nombres y su fecha. La demo es solo una muestra: no compromete a ninguna de las dos
          partes, no se envía a invitados y vence sola después de un tiempo.
        </p>
      ),
    },
    {
      id: "paquetes",
      title: "Paquetes y complementos",
      body: (
        <>
          <p>Estos son los paquetes vigentes. Lo que incluye cada uno se detalla en nuestra página principal.</p>
          <div className="overflow-x-auto rounded-2xl border bg-card">
            <table className="w-full min-w-[28rem] text-left text-sm">
              <thead>
                <tr className="border-b text-foreground">
                  <th scope="col" className="px-4 py-3 font-medium">Paquete</th>
                  <th scope="col" className="px-4 py-3 font-medium">Precio</th>
                  <th scope="col" className="px-4 py-3 font-medium">Rondas de cambios</th>
                  <th scope="col" className="px-4 py-3 font-medium">Tiempo en línea</th>
                </tr>
              </thead>
              <tbody>
                {plans.map((p) => (
                  <tr key={p.code} className="border-b last:border-0">
                    <th scope="row" className="px-4 py-3 font-medium text-foreground">{p.name}</th>
                    <td className="px-4 py-3 tabular-nums">{usd(p.price_usd)}</td>
                    <td className="px-4 py-3 tabular-nums">{num(p.features.design_rounds, 1)}</td>
                    <td className="px-4 py-3 tabular-nums">{num(p.features.online_months, 6)} meses</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {addons.length > 0 && (
            <>
              <p>Complementos que puedes agregar a cualquier paquete:</p>
              <ul>
                {addons.map((a) => (
                  <li key={a.code}>
                    {a.name}: <span className="tabular-nums">{usd(a.price_usd)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p>
            Podemos cambiar precios y paquetes para nuevas contrataciones. El precio que pagaste no cambia y lo que incluye tu paquete se respeta
            hasta que termina.
          </p>
        </>
      ),
    },
    {
      id: "pago",
      title: "Precio y pago",
      body: (
        <>
          <p>
            El pago es <strong>único y en dólares estadounidenses</strong>, y se hace antes de empezar el diseño. No hay mensualidades ni cobros por
            invitado, por envío o por recordatorio.
          </p>
          <p>
            Puedes pagar con tarjeta desde cualquier país
            {methods.length > 0 ? <> y, según tu país, con otros medios como {methods.join(", ")}</> : null}.
            El equivalente en tu moneda que mostramos es aproximado: el banco o el medio de pago puede aplicar su propio tipo de cambio y comisiones.
          </p>
        </>
      ),
    },
    {
      id: "plazos",
      title: "Plazos de entrega",
      body: (
        <>
          <p>
            Entregamos la primera versión de la invitación en <strong>72 horas</strong> desde que recibimos el pago y todos los datos necesarios
            (fecha, lugares, fotos y lista de invitados). Con el complemento de entrega express, en 24 a 48 horas.
          </p>
          <p>
            Si falta información o llega por partes, el plazo empieza a contar cuando la tengamos completa. Te avisaremos por WhatsApp qué nos falta.
          </p>
        </>
      ),
    },
    {
      id: "cambios",
      title: "Cambios de diseño y de la lista",
      body: (
        <>
          <p>
            Cada paquete incluye un número de <strong>rondas de cambios de diseño</strong> (ver la tabla de paquetes). En una ronda nos mandas
            todos los ajustes juntos y los aplicamos de una vez. Las correcciones de errores nuestros no cuentan como ronda.
          </p>
          <p>
            Los cambios en la lista de invitados (agregar a alguien, cambiar sus lugares, corregir un teléfono) los pides desde tu panel y no
            consumen rondas de diseño.
          </p>
        </>
      ),
    },
    {
      id: "contenido",
      title: "Lo que nos entregas",
      body: (
        <>
          <p>La pareja es responsable de que la información que nos da sea correcta y de tener derecho a usar el contenido que nos comparte:</p>
          <ul>
            <li>Las fotos: que sean suyas o tengan permiso de quien las tomó y de quienes aparecen.</li>
            <li>La música: que tengan derecho a usarla o que elijan una de las opciones que les proponemos.</li>
            <li>Los datos del evento, las direcciones, la mesa de regalos y los datos bancarios que quieran mostrar a sus invitados.</li>
          </ul>
          <p>Antes de enviar la invitación te la mostramos para que la revises y la apruebes desde tu panel.</p>
        </>
      ),
    },
    {
      id: "invitados",
      title: "Datos de tus invitados",
      body: (
        <p>
          Al darnos la lista de invitados, la pareja declara que puede compartir esos datos con nosotros para enviarles la invitación y gestionar sus
          respuestas, y nos indica quiénes aceptaron recibir mensajes por WhatsApp: solo a ellos les escribimos. Los usamos solo para su evento, como explica el <Link href="/privacidad">aviso de privacidad</Link>, y puedes pedirnos que los
          eliminemos cuando quieras.
        </p>
      ),
    },
    {
      id: "whatsapp",
      title: "Envíos y recordatorios por WhatsApp",
      body: (
        <>
          <ul>
            <li>Enviamos desde una cuenta de WhatsApp Business, con mensajes aprobados por Meta y sujetos a sus políticas.</li>
            <li>
              Los recordatorios solo van a quienes no han respondido, en un horario razonable de la zona del invitado y una sola vez por cada
              recordatorio programado.
            </li>
            <li>Solo escribimos a los invitados que aceptaron recibir mensajes sobre la boda.</li>
            <li>Si un invitado responde BAJA, deja de recibir mensajes nuestros, para esa boda y para cualquier otra.</li>
            <li>Las respuestas por WhatsApp no cambian la confirmación de asistencia: cada invitado confirma en su invitación.</li>
            <li>
              La entrega depende de que el número sea correcto y de que el invitado use WhatsApp. No podemos garantizar que cada mensaje se entregue
              o se lea, pero en tu panel ves el estado de cada envío y puedes compartir el enlace por otro medio.
            </li>
          </ul>
        </>
      ),
    },
    {
      id: "panel",
      title: "Tu panel y tus accesos",
      body: (
        <p>
          Cada boda tiene un panel para la pareja. Se entra con un enlace que llega al correo registrado o con tu cuenta de Google, sin contraseña. Cuida el acceso a ese correo:
          quien lo tenga puede ver la información de tu boda. Si alguien deja de necesitar acceso, avísanos y lo retiramos.
        </p>
      ),
    },
    {
      id: "evento",
      title: "El día del evento: registro de entrada y álbum",
      body: (
        <>
          <p>
            Si tu paquete incluye el registro de entrada con QR, te damos un PIN para el personal del salón. Compártelo solo con quienes reciban a
            los invitados; puedes pedirnos cambiarlo cuando quieras.
          </p>
          <p>
            Si incluye el álbum de fotos, los invitados suben sus fotos con un código QR. Cada invitado es responsable de lo que sube; la pareja y
            nuestro equipo pueden ocultar o borrar cualquier foto. Puedes descargarlas todas juntas desde tu panel.
          </p>
        </>
      ),
    },
    {
      id: "vigencia",
      title: "Tiempo en línea y cierre",
      body: (
        <p>
          La invitación está en línea durante el tiempo de tu paquete
          {months.length > 0 ? <> ({months.join(" o ")} meses)</> : null}. Al terminar, el enlace muestra una página de cierre. Descarga antes tu
          lista final y tus fotos.
        </p>
      ),
    },
    {
      id: "garantia",
      title: "Nuestra garantía",
      body: (
        <p>
          Si algo no funciona como acordamos (un dato equivocado por nuestra parte, un enlace que no abre, un error en la lista final), lo corregimos
          sin costo. Escríbenos por WhatsApp apenas lo notes.
        </p>
      ),
    },
    {
      id: "propiedad",
      title: "Propiedad intelectual",
      body: (
        <>
          <p>
            Las plantillas, ilustraciones, la marca {b} y el software son nuestros. Te damos permiso para usar tu invitación para tu evento y
            compartirla con quien quieras.
          </p>
          <p>
            Las fotos, textos y demás contenido que nos das siguen siendo tuyos. Nos permites usarlos solo para hacer y publicar tu invitación. No
            usamos tu invitación ni tus fotos como muestra o en publicidad sin tu autorización.
          </p>
        </>
      ),
    },
    {
      id: "uso",
      title: "Uso aceptable",
      body: (
        <p>
          El servicio es para invitar a personas a un evento real. No se puede usar para enviar publicidad, mensajes no deseados, contenido ofensivo o
          ilegal, ni para escribir a personas que no son invitados. Si eso ocurre, podemos suspender los envíos.
        </p>
      ),
    },
    {
      id: "responsabilidad",
      title: "Disponibilidad y responsabilidad",
      body: (
        <>
          <p>
            Trabajamos para que la invitación y el panel estén disponibles siempre, en especial cerca de la fecha límite y el día del evento. Aun
            así, dependemos de proveedores como WhatsApp, el alojamiento y la conexión a internet, y puede haber interrupciones que no controlamos.
          </p>
          <p>
            Respondemos por prestar el servicio como lo describen estos términos. No respondemos por decisiones de los invitados, por errores en la
            información que nos entregó la pareja ni por fallas de servicios de terceros. Nada de esto limita los derechos que te da la ley de
            protección al consumidor de tu país.
          </p>
        </>
      ),
    },
    {
      id: "modificaciones",
      title: "Cambios a estos términos",
      body: (
        <p>
          Podemos actualizar estos términos; la fecha de arriba indica la última versión. Los cambios aplican a contrataciones nuevas. Lo que
          acordamos para tu boda se mantiene.
        </p>
      ),
    },
    ...(company.governingLaw
      ? [
          {
            id: "ley",
            title: "Ley aplicable",
            body: (
              <p>
                Estos términos se rigen por las leyes de {company.governingLaw}. Antes de cualquier reclamo formal, te pedimos que nos escribas:
                casi siempre se resuelve con una conversación.
              </p>
            ),
          } satisfies LegalSection,
        ]
      : []),
    {
      id: "contacto",
      title: "Contacto",
      body: <ContactBlock />,
    },
  ];

  return (
    <LegalPage
      title="Términos del servicio"
      other={{ href: "/privacidad", label: "Aviso de privacidad" }}
      intro={
        <p>
          Queremos que sepas exactamente qué recibes, cuánto pagas y qué pasa en cada etapa. Aquí están las condiciones del servicio, sin letras
          chiquitas.
        </p>
      }
      sections={sections}
    />
  );
}
