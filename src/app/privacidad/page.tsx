import type { Metadata } from "next";
import Link from "next/link";
import { cacheLife } from "next/cache";
import { asSystem } from "@/lib/db";
import { LegalPage, ContactBlock, type LegalSection } from "@/legal/legal-page";
import { company } from "@/legal/company";

export const metadata: Metadata = {
  title: "Aviso de privacidad",
  description: `Cómo ${company.brand} trata los datos de las parejas y de sus invitados.`,
  robots: { index: true, follow: true },
};

async function notices() {
  "use cache";
  cacheLife("hours");
  try {
    return await asSystem(
      (tx) => tx.query<{ name: string; privacy_notice_md: string }>(`select name, privacy_notice_md from public.country_settings where is_active order by name`),
      { cacheable: true },
    );
  } catch {
    return [];
  }
}

/** Aviso de privacidad general + texto por país (editable en /admin/paises). Datos del responsable en src/legal/company.ts. */
export default async function PrivacyPage() {
  const rows = await notices();
  const b = company.brand;

  const sections: LegalSection[] = [
    {
      id: "responsable",
      title: "Quién trata tus datos",
      body: (
        <>
          <p>
            {b} diseña invitaciones digitales de boda, las envía por WhatsApp, gestiona las confirmaciones y entrega la lista final del evento.
          </p>
          <ul>
            <li>
              <strong>Datos de las parejas (nuestros clientes):</strong> {b} es responsable de su tratamiento.
            </li>
            <li>
              <strong>Datos de los invitados:</strong> la pareja decide a quién invita y nos entrega esos datos. Nosotros los tratamos por
              encargo suyo y solo para organizar su evento.
            </li>
          </ul>
          <ContactBlock />
        </>
      ),
    },
    {
      id: "datos",
      title: "Qué datos tratamos",
      body: (
        <>
          <p>
            <strong>Si eres parte de la pareja:</strong> sus nombres, correo y número de WhatsApp; la fecha, los lugares y el horario del evento; y
            el contenido que nos compartes para la invitación (fotos, su historia, música, mesa de regalos, código de vestimenta). Cuando pagas con
            tarjeta, los datos de la tarjeta los procesa directamente el proveedor de pagos: nosotros no los vemos ni los guardamos.
          </p>
          <p>
            <strong>Si eres invitado:</strong>
          </p>
          <ul>
            <li>Los datos que nos da la pareja: tu nombre o el de tu familia, teléfono, correo si lo hay, idioma, cuántos lugares tienes y tu mesa.</li>
            <li>
              Lo que respondes en la invitación: si asistes, cuántas personas van y sus nombres, la elección de menú, las alergias o restricciones
              alimentarias que quieras contarnos y el mensaje que le dejes a la pareja.
            </li>
            <li>Cuándo abriste la invitación y desde qué tipo de dispositivo (celular o computador).</li>
            <li>
              Los mensajes de WhatsApp que intercambies con nosotros sobre la boda, y si los que te enviamos se entregaron o se leyeron (WhatsApp nos
              informa ese estado).
            </li>
            <li>Si aceptaste recibir mensajes por WhatsApp y si pediste no recibir más.</li>
            <li>El día del evento, el registro de tu llegada si el salón usa el pase con código QR.</li>
            <li>Si subes fotos al álbum de la boda: las fotos y el nombre que escribas al subirlas.</li>
          </ul>
          <p>
            <strong>Si trabajas en el salón:</strong> el personal que registra la entrada no tiene cuenta. Solo usa un PIN que le da la pareja o
            nuestro equipo.
          </p>
          <p>
            <strong>Si solo visitas nuestra página:</strong> no te pedimos datos ni usamos herramientas de analítica o publicidad. La calculadora y el
            selector de fecha funcionan en tu dispositivo y no envían nada. Si nos escribes por WhatsApp, tratamos tu número y la conversación para
            atenderte.
          </p>
        </>
      ),
    },
    {
      id: "finalidades",
      title: "Para qué los usamos",
      body: (
        <>
          <ul>
            <li>Diseñar y publicar la invitación y mostrar a cada invitado su información y sus lugares.</li>
            <li>Enviar la invitación por WhatsApp y recordar la fecha límite solo a quienes no han respondido.</li>
            <li>Registrar las confirmaciones y mostrarle a la pareja, en tiempo real, quién va.</li>
            <li>Entregar la lista final para el salón y el catering (asistentes, acompañantes, menús, alergias y mesas).</li>
            <li>Validar los pases el día del evento y reunir las fotos del álbum, si el paquete los incluye.</li>
            <li>Responder dudas, atender solicitudes de cambio y prestar soporte.</li>
            <li>Proteger el servicio: evitar abusos y respuestas automatizadas y llevar un registro de cambios.</li>
          </ul>
          <p>
            No vendemos datos, no los usamos para publicidad propia ni de terceros y no tomamos decisiones automatizadas que te afecten. Tampoco
            usamos la invitación ni las fotos de una pareja como muestra sin su autorización.
          </p>
        </>
      ),
    },
    {
      id: "autorizacion",
      title: "Con qué autorización",
      body: (
        <>
          <p>
            Tratamos los datos de la pareja para cumplir el servicio que contrata y con su autorización. La pareja nos declara que puede compartir con
            nosotros los datos de sus invitados para enviarles la invitación y gestionar sus respuestas.
          </p>
          <p>
            Como invitado, tú decides qué respondes. Las alergias o restricciones alimentarias son opcionales: al escribirlas nos autorizas a
            compartirlas con la pareja y, a través de ella, con el catering, solo para cuidar tu comida ese día.
          </p>
        </>
      ),
    },
    {
      id: "whatsapp",
      title: "Mensajes por WhatsApp",
      body: (
        <>
          <p>
            Escribimos desde el número de WhatsApp Business de {b}, con mensajes aprobados por Meta. Solo le escribimos a un invitado cuando la
            pareja nos confirma que esa persona aceptó recibir mensajes sobre la boda.
          </p>
          <ul>
            <li>Te enviamos la invitación con tu enlace personal y, si la pareja lo pidió, recordatorios mientras no hayas respondido.</li>
            <li>
              Si nos respondes por WhatsApp, nuestro equipo lee tu mensaje para ayudarte. Tu confirmación de asistencia la das en la invitación: un
              mensaje de texto no la cambia.
            </li>
            <li>
              Si respondes <strong>BAJA</strong>, dejamos de escribirte desde ese momento, para esa boda y para cualquier otra que organicemos.
            </li>
            <li>
              WhatsApp es un servicio de Meta, que trata los mensajes según sus propias condiciones y su política de privacidad.
            </li>
          </ul>
        </>
      ),
    },
    {
      id: "acceso",
      title: "Quién puede ver tus datos",
      body: (
        <>
          <ul>
            <li>
              <strong>La pareja de esa boda</strong> y las personas que ella autorice en su panel. Nadie de otra boda puede ver tus datos.
            </li>
            <li>
              <strong>Nuestro equipo asignado a esa boda</strong>, para preparar la invitación, hacer los envíos y darle seguimiento.
            </li>
            <li>
              <strong>El personal del salón</strong>, solo el día del evento y solo lo necesario para recibirte: tu nombre, tus lugares y tu mesa.
            </li>
            <li>
              <strong>Proveedores técnicos</strong> que nos ayudan a prestar el servicio y solo pueden usar los datos para eso: base de datos y
              almacenamiento de archivos (Supabase), alojamiento de la página, WhatsApp Business de Meta para los mensajes, un servicio de envío de
              correos para los accesos al panel y el proveedor de pagos.
            </li>
            <li>Autoridades, solo si una ley o una orden válida nos obliga.</li>
          </ul>
        </>
      ),
    },
    {
      id: "transferencias",
      title: "Datos fuera de tu país",
      body: (
        <p>
          Atendemos parejas de Latinoamérica y Estados Unidos, y algunos de nuestros proveedores guardan la información en servidores de otros países,
          principalmente Estados Unidos. Elegimos proveedores con medidas de seguridad reconocidas y les exigimos usar los datos solo para prestar el
          servicio.
        </p>
      ),
    },
    {
      id: "conservacion",
      title: "Cuánto tiempo los guardamos",
      body: (
        <>
          <p>
            La invitación está en línea durante el tiempo del paquete (6 o 12 meses). Después se cierra y muestra una página de despedida: los datos
            de los invitados ya no se ven desde el enlace.
          </p>
          <p>
            Conservamos la información solo mientras la pareja pueda necesitar su lista final o mientras una ley nos lo exija. La pareja puede
            pedirnos en cualquier momento que eliminemos o anonimicemos los datos de sus invitados, y cada invitado puede pedir que se borren los
            suyos. Las invitaciones de muestra (demos) vencen solas.
          </p>
        </>
      ),
    },
    {
      id: "seguridad",
      title: "Cómo los protegemos",
      body: (
        <ul>
          <li>Cada invitación tiene un enlace único, largo y que no se puede adivinar.</li>
          <li>Cada boda está aislada: la base de datos solo deja ver los datos de una boda a quienes pertenecen a ella.</li>
          <li>Se entra al panel con un enlace que llega al correo o con la cuenta de Google, sin contraseñas que se puedan filtrar.</li>
          <li>No guardamos tu dirección IP: solo una huella cifrada que sirve para frenar intentos abusivos.</li>
          <li>El álbum de fotos es privado y las fotos se ven con enlaces que vencen.</li>
          <li>Registramos quién cambia qué, para poder revisar y corregir.</li>
        </ul>
      ),
    },
    {
      id: "cookies",
      title: "Cookies y almacenamiento en tu dispositivo",
      body: (
        <>
          <p>Solo usamos lo indispensable para que el servicio funcione:</p>
          <ul>
            <li>
              <strong>Sesión del panel:</strong> mantiene abierta la sesión de la pareja y de nuestro equipo.
            </li>
            <li>
              <strong>Sesión del registro de entrada:</strong> recuerda que el personal del salón ya ingresó el PIN, durante 18 horas.
            </li>
            <li>
              <strong>Álbum de fotos:</strong> recuerda en tu celular el nombre que escribiste, para no pedírtelo con cada foto.
            </li>
          </ul>
          <p>No usamos cookies de publicidad, de analítica ni de redes sociales.</p>
        </>
      ),
    },
    {
      id: "derechos",
      title: "Tus derechos",
      body: (
        <>
          <p>
            Puedes conocer los datos que tenemos sobre ti, corregirlos, actualizarlos, pedir que los borremos, oponerte a que los usemos o retirar tu
            autorización. Para hacerlo, escríbenos por los canales de contacto de este aviso o pídeselo a la pareja que te invitó.
          </p>
          <p>
            Si eres invitado y no quieres recibir más mensajes, responde <strong>BAJA</strong> a nuestro WhatsApp y dejaremos de escribirte.
          </p>
          <p>
            Respondemos dentro de los plazos que fija la ley de tu país. En Colombia, por ejemplo, son 10 días hábiles para consultas y 15 para
            reclamos. Si no quedas conforme, puedes acudir a la autoridad de protección de datos de tu país.
          </p>
        </>
      ),
    },
    {
      id: "eliminacion",
      title: "Cómo pedir que borremos tus datos",
      body: (
        <>
          <p>Puedes pedirlo en cualquier momento, seas parte de la pareja o invitado:</p>
          <ol>
            <li>
              Escríbenos por WhatsApp o al correo de contacto de este aviso, con tu nombre, tu número de teléfono y los nombres de la pareja de la
              boda.
            </li>
            <li>Confirmaremos que la solicitud es tuya, por ejemplo escribiéndote al mismo número.</li>
            <li>
              Borraremos o anonimizaremos tus datos y tus respuestas en un plazo máximo de 15 días hábiles, y te avisaremos cuando esté hecho.
            </li>
          </ol>
          <p>
            Si te diste de baja de los mensajes, solo conservamos tu número en la lista de bajas, para no volver a escribirte. Si la pareja ya
            descargó su lista final, le pediremos que también borre tus datos de su copia.
          </p>
        </>
      ),
    },
    {
      id: "menores",
      title: "Menores de edad",
      body: (
        <p>
          Algunas invitaciones incluyen niños o celebran unos quince años. En esos casos, los datos los entrega un adulto (la pareja, la familia
          anfitriona o el adulto que confirma) y se limitan a lo necesario para el evento, como el nombre y si asiste.
        </p>
      ),
    },
    ...(rows.length > 0
      ? [
          {
            id: "paises",
            title: "Información por país",
            body: (
              <div className="space-y-4">
                <p>Este es el aviso corto que ven los invitados en cada invitación, según el país de la boda:</p>
                {rows.map((r) => (
                  <div key={r.name} className="rounded-2xl border bg-card p-5">
                    <h3 className="font-medium text-foreground">{r.name}</h3>
                    <p className="mt-2 text-sm">{r.privacy_notice_md}</p>
                  </div>
                ))}
              </div>
            ),
          } satisfies LegalSection,
        ]
      : []),
    {
      id: "cambios",
      title: "Cambios a este aviso",
      body: (
        <p>
          Si cambiamos la forma en que tratamos los datos, actualizaremos este aviso y su fecha. Si el cambio es importante, se lo avisaremos a las
          parejas con bodas activas.
        </p>
      ),
    },
    {
      id: "contacto",
      title: "Contacto",
      body: (
        <>
          <p>Para cualquier pregunta o solicitud sobre tus datos:</p>
          <ContactBlock />
        </>
      ),
    },
  ];

  return (
    <LegalPage
      title="Aviso de privacidad"
      other={{ href: "/terminos", label: "Términos del servicio" }}
      intro={
        <>
          <p>
            En {b} tratamos los datos de las parejas y de sus invitados con el mismo cuidado que una invitación impresa: solo para el evento, solo
            con quien corresponde y nunca para venderlos.
          </p>
          <p>
            Aquí te contamos qué datos usamos, para qué, quién los ve y cómo puedes pedirnos que los corrijamos o los borremos. Para las condiciones
            del servicio, consulta los <Link href="/terminos" className="underline underline-offset-4">términos del servicio</Link>.
          </p>
        </>
      }
      sections={sections}
    />
  );
}
