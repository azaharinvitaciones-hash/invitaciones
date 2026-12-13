---
name: Azahar
description: Invitaciones de boda digitales con confirmaciones por WhatsApp; identidad del manual de marca Azahar v1.0.
colors:
  bosque: "#2F3A2A"
  salvia: "#5E6F55"
  oro-azahar: "#B08D4A"
  champana: "#E8DBBB"
  crema: "#F7F2EA"
  marfil: "#FBF8F2"
  crema-honda: "#EFE8DA"
  champana-velo: "#ECE3CE"
  lino: "#E6DCC6"
  lino-trazo: "#D8CBAE"
  bosque-alzado: "#37442F"
  bosque-quieto: "#3B4934"
  crema-en-bosque: "#D5CFBF"
  verde-de-la-a: "#46563F"
  oro-foil: "#D9BE86"
  confirmado: "#4E7A45"
  pendiente: "#C99A3E"
  pendiente-en-bosque: "#D8B060"
  rechazado: "#A33B2B"
typography:
  display:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "clamp(2.6rem, 7.2vw, 4.4rem)"
    fontWeight: 500
    lineHeight: 1.02
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "clamp(2.25rem, 5.5vw, 3.5rem)"
    fontWeight: 500
    lineHeight: 1.05
    letterSpacing: "-0.005em"
  title:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "1.5rem"
    fontWeight: 500
    lineHeight: 1.375
  figure:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "3.75rem"
    fontWeight: 500
    lineHeight: 1
    fontFeature: "\"lnum\" 1, \"tnum\" 1"
  script:
    fontFamily: "Pinyon Script, cursive"
    fontWeight: 400
    lineHeight: 0.9
  lead:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.625
  body:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    letterSpacing: "0.2em"
rounded:
  sm: "0.15rem"
  md: "0.2rem"
  lg: "0.25rem"
  full: "9999px"
spacing:
  gutter: "16px"
  gutter-sm: "24px"
  stack: "32px"
  block: "56px"
  section: "96px"
  container: "72rem"
components:
  button-primary-on-bosque:
    backgroundColor: "{colors.champana}"
    textColor: "{colors.bosque}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "0 32px"
    height: "56px"
  button-primary-on-bosque-hover:
    backgroundColor: "{colors.crema}"
    textColor: "{colors.bosque}"
  button-outline-on-bosque:
    backgroundColor: "transparent"
    textColor: "{colors.crema}"
    rounded: "{rounded.sm}"
    padding: "0 32px"
    height: "56px"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.bosque}"
    rounded: "{rounded.sm}"
    padding: "0 24px"
    height: "48px"
  button-outline-hover:
    backgroundColor: "{colors.bosque}"
    textColor: "{colors.crema}"
  button-app:
    backgroundColor: "{colors.bosque}"
    textColor: "{colors.crema}"
    rounded: "{rounded.lg}"
    padding: "0 10px"
    height: "32px"
  input:
    backgroundColor: "transparent"
    textColor: "{colors.bosque}"
    rounded: "{rounded.lg}"
    padding: "4px 10px"
    height: "32px"
  card:
    backgroundColor: "{colors.marfil}"
    textColor: "{colors.bosque}"
    rounded: "{rounded.md}"
    padding: "28px"
  card-featured:
    backgroundColor: "{colors.bosque}"
    textColor: "{colors.crema}"
    rounded: "{rounded.md}"
    padding: "48px 32px"
  chip:
    backgroundColor: "{colors.crema}"
    textColor: "{colors.bosque}"
    rounded: "{rounded.sm}"
    padding: "4px 12px"
  badge-featured:
    backgroundColor: "{colors.champana}"
    textColor: "{colors.bosque}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "4px 16px"
  nav-bar:
    backgroundColor: "{colors.bosque}"
    textColor: "{colors.crema}"
    height: "4.25rem"
---

# Design System: Azahar

## Overview

**Creative North Star: "La casa de invitaciones"**

Azahar se ve como una papelería de bodas, no como un software. Crema de papel fino es el suelo, el verde bosque de las hojas de naranjo enmarca lo importante (encabezado, portada, paquete destacado, cierre y pie) y el oro de la luz de la tarde aparece solo en los dibujos de la casa: el filete, la flor de cinco pétalos, el laurel y el patrón de flores sueltas. Las tres voces tipográficas del manual se reparten el trabajo sin cruzarse: Cormorant Garamond Medium titula, Pinyon Script firma (solo la A del logo y los nombres de la pareja) e Inter explica, vende y pone precios.

La densidad es de impreso, no de panel: secciones de 96px, columnas de lectura cortas, esquinas casi rectas como una tarjeta cortada, bordes de lino de 1px y sombras largas y suaves que levantan el papel sin despegarlo. El movimiento es de pluma: todo se escribe con tinta. En la portada el laurel del monograma crece desde la flor y la A se dibuja con pluma (el contorno se traza y luego se llena); la misma A se vuelve a dibujar en el logo del pie, cerrando la página con la firma. Los títulos se escriben con una máscara de borde suave, el filete se abre desde la flor mientras ésta gira un quinto de vuelta, el laurel de cada paso crece desde su flor, el sello «Recomendado» se estampa como cera, el celular llega como una tarjeta que se deja sobre la mesa y el encabezado toma sombra al hacer scroll. Los botones se hunden al presionarse (escala 0.98). Con movimiento reducido no hay desplazamientos: todo pasa a fundidos.

El sistema rechaza la plantilla genérica de boda en crema y serif con íconos en mosaico: sus ornamentos son dibujos propios, y el verde bosque como campo es lo que lo distingue.

**Key Characteristics:**
- Crema como suelo, marfil para tarjetas, bosque como campo de marco; la proporción del manual es crema 48, bosque 22, marfil 12, salvia 8, champaña 6, oro 4.
- Oro solo en elementos gráficos de trazo fino, uno o dos por pieza; nunca en texto.
- Títulos en Cormorant Garamond Medium con una segunda frase en cursiva de acento.
- Esquinas de papelería (0.15rem a 0.25rem) y bordes de 1px.
- Las franjas bosque invierten los mismos tokens en lugar de inventar otros.
- Movimiento de trazo y dibujo con alternativa de fundido.

## Colors

Una paleta de papel, hoja y luz: neutros cálidos de crema, dos verdes de naranjo y un oro reservado para los ornamentos.

### Primary
- **Bosque** (`bosque`): el verde de las hojas de naranjo. Texto principal sobre crema, color de los botones de la app y campo de las franjas que enmarcan (encabezado, portada, paquete destacado, cierre, pie).

### Secondary
- **Salvia** (`salvia`): texto secundario sobre crema (4.8:1) y el acento de texto en claro: cuando un título pide su segunda frase en color, va en salvia cursiva. También el color de los íconos de línea menores.
- **Champaña** (`champana`): el acento sobre bosque. Botón principal en franjas bosque, segunda frase cursiva del titular, cifras destacadas y la A del logo positivo.

### Tertiary
- **Oro azahar** (`oro-azahar`): exclusivo de filete, flor, laurel, patrón, anillo de foco, relleno del control deslizante y barras de progreso. Nunca texto, ni siquiera en franjas bosque.
- **Oro foil** (`oro-foil`): solo la versión dorada del logo (portadas y empaques).

### Neutral
- **Crema** (`crema`): fondo de página y texto sobre bosque.
- **Marfil** (`marfil`): tarjetas, popovers, el contador de confirmados y los avisos.
- **Crema honda** (`crema-honda`): superficies apagadas y secundarias (burbujas de chat, fondos de carga).
- **Champaña velo** (`champana-velo`): acento y hover suave de listas y menús.
- **Lino** (`lino`): bordes y divisores de 1px.
- **Lino trazo** (`lino-trazo`): borde de campos de formulario.
- **Bosque alzado / Bosque quieto / Crema en bosque** (`bosque-alzado`, `bosque-quieto`, `crema-en-bosque`): tarjeta, superficie apagada y texto secundario dentro de una franja bosque.
- **Verde de la A** (`verde-de-la-a`): la A caligráfica del logo sobre bosque detrás del logo principal del pie. La A siempre se dibuja como SVG recortado a la tinta de la letra (`ScriptA`), nunca como texto suelto que se corte.

### Functional
- **Confirmado / Pendiente / Rechazado** (`confirmado`, `pendiente`, `rechazado`): estados de RSVP y errores, nada más. `pendiente-en-bosque` es la variante de pendiente dentro de franjas bosque. El botón flotante de WhatsApp conserva el verde de WhatsApp a propósito, como marca ajena reconocible.

### Named Rules
**The Gold Never Speaks Rule.** El oro azahar dibuja y nunca escribe. Todo texto de acento es salvia sobre claro y champaña sobre bosque; el token `--gold-text` existe para eso y vale salvia.

**The Inverted Band Rule.** Una franja bosque no define colores nuevos: aplica `.dark-band`, que reasigna los mismos tokens (fondo bosque, texto crema, primario champaña, textos secundarios tintados de crema, nunca grises). Los componentes dentro se adaptan solos.

**The Proportion Rule.** Una página respeta aproximadamente crema 48, bosque 22, marfil 12, salvia 8, champaña 6, oro 4. Si el oro se nota como color de la página y no como dibujo, hay demasiado.

## Typography

**Display Font:** Cormorant Garamond (con Georgia, serif), pesos 400, 500 y 600, redonda y cursiva
**Body Font:** Inter (con system-ui, sans-serif)
**Script Font:** Pinyon Script (con cursive)

**Character:** Una serif de libro de bodas en peso medio para todo lo que se titula, contra una sans neutra que explica y vende. La caligrafía es una firma, no una voz.

### Hierarchy
- **Display** (500, clamp 2.6rem a 4.4rem, 1.02): titular de portada. Entra frase por frase detrás de una máscara; la segunda frase va en cursiva champaña.
- **Headline** (500, clamp 2.25rem a 3.5rem, 1.05): títulos de sección, con frase de acento opcional en cursiva (salvia en claro, champaña en bosque).
- **Title** (500, 1.5rem, 1.375): títulos de tarjeta, pasos, beneficios y citas.
- **Figure** (500, 3.75rem, 1, cifras de caja alta tabulares): precios, contadores y números de paso.
- **Script** (400): solo la A del logo y los nombres de la pareja.
- **Lead** (400, 1.125rem, 1.625): bajadas de título, máximo unos 36rem.
- **Body** (400, 1rem, 1.5): texto, botones, precios aproximados y listas. Párrafos largos a 65ch.
- **Label** (500, 0.75rem, 0.18em a 0.22em, mayúsculas): rótulos de datos y de lista (Confirmados, Siempre incluye, el sello del paquete destacado). No va encima de un titular.

### Named Rules
**The Three Voices Rule.** Cormorant Medium titula, Inter habla, Pinyon firma. Pinyon nunca en frases, botones ni etiquetas.

**The Lining Figures Rule.** Las cifras de Cormorant son elzevirianas por defecto; en datos, precios y contadores van alineadas y tabulares (`.nums`).

**The Offset Accent Note.** Los acentos agudos de Cormorant caen a la derecha de la vocal por diseño de la fuente. No es un error ni se corrige con kerning.

## Layout

Contenedor central de 72rem (`max-w-6xl`), con márgenes de 16px en móvil y 24px desde `sm`. Las secciones respiran 96px arriba y abajo y alternan crema, marfil con borde de lino y, en los momentos de marco, franjas bosque. Dentro de una sección, título y contenido se separan 48 a 56px; las pilas internas usan 32px. Los títulos se centran por defecto a 48rem; las secciones de argumento usan dos columnas asimétricas desde `lg` (1.15fr y 1fr en la portada). El encabezado es una barra bosque pegajosa de 4.25rem. Todo objetivo táctil mide al menos 44px; los botones de venta, 56px.

## Elevation & Depth

Papel sobre papel. La profundidad viene de capas tonales (crema, marfil, bosque) y de sombras largas, desplazadas hacia abajo y con extensión negativa, tintadas de bosque oscuro: levantan la tarjeta sin halo a los lados. Sobre bosque la sombra es negra. No hay sombras duras ni de contorno.

### Shadow Vocabulary
- **Papel en reposo** (`box-shadow: 0 24px 48px -36px rgb(31 39 28 / 0.45)`): tarjetas de contenido sobre crema.
- **Papel alzado** (`box-shadow: 0 34px 60px -34px rgb(31 39 28 / 0.6)`): hover de muestras de estilo.
- **Paquete destacado** (`box-shadow: 0 44px 80px -40px rgb(31 39 28 / 0.85)`): la tarjeta bosque de precios.
- **Botón sobre bosque** (`box-shadow: 0 18px 36px -20px rgb(0 0 0 / 0.6)`): CTA champaña de la portada.
- **Teléfono** (`box-shadow: 0 50px 90px -30px rgb(0 0 0 / 0.6)`): el marco del teléfono de muestra y sus avisos flotantes.

### Named Rules
**The Long Soft Shadow Rule.** Toda sombra tiene extensión negativa al menos de la mitad de su desenfoque. Si se ve el borde de la sombra, está mal.

## Shapes

Esquinas de papelería: casi rectas, como una tarjeta impresa (`--radius` 0.25rem). Botones, chips y sellos usan la más pequeña; tarjetas y muestras, la media. El círculo completo se reserva para lo que es redondo en papel: sellos, el laurel de los pasos, el botón de abrir pregunta, insignias de estado y burbujas de chat (que además cortan una esquina). Los bordes son de 1px en lino; en bosque, champaña al 15 a 35 %. La forma propia del sistema es la flor de cinco pétalos, angosta en el centro y redonda en la punta, con centro relleno: aparece sola, en el filete, al pie del laurel y repetida en el patrón.

## Components

### Buttons
Papel cortado, firme y sin brillo.
- **Shape:** esquina mínima (`rounded.sm`).
- **Primario sobre bosque:** champaña con texto bosque, 56px de alto y 32px de lado, flecha que avanza 4px al hover; el fondo pasa a crema. Es el CTA de venta en portada, encabezado (40px) y paquete destacado.
- **Contorno sobre bosque:** transparente, texto crema, borde champaña al 35 % que se completa al hover.
- **Contorno sobre claro:** borde bosque al 30 %, se rellena de bosque con texto crema al hover.
- **App (shadcn):** bosque sobre crema, 32px, radio 0.25rem; hover al 80 %.
- **Focus:** anillo oro de 2px a 3px de distancia en todo el sitio.

### Chips
- **Style:** fondo crema, borde oro al 45 %, texto bosque, 14px; se usan para listas de lo que siempre incluye un paquete.

### Cards / Containers
- **Corner Style:** `rounded.md`.
- **Background:** marfil sobre crema; el destacado invierte a bosque, sobresale 16px arriba y abajo y lleva un sello champaña con borde oro centrado en su canto superior.
- **Shadow Strategy:** Papel en reposo; Paquete destacado para el destacado.
- **Border:** 1px lino.
- **Internal Padding:** 28px, 32px desde `sm`.

### Inputs / Fields
- **Style:** transparente, borde lino trazo de 1px, radio 0.25rem, 32px; cursor de escritura salvia.
- **Focus:** borde oro con halo oro al 50 %.
- **Error / Disabled:** borde y halo en rechazado; deshabilitado al 50 %.
- **Control deslizante:** pista de 6px que se llena de oro, perilla marfil de 24px con borde oro.

### Navigation
- **Style:** barra bosque pegajosa con el logo horizontal en negativo a la izquierda y el CTA champaña a la derecha. Enlaces Inter 14px en crema al 75 %, a crema plena al hover, con un subrayado oro de 1px que crece desde la izquierda. En móvil quedan solo logo y CTA.

### Logo
La identidad tiene tres versiones, elegidas por el fondo: positiva (sobre crema o marfil), negativa (sobre bosque o fotos oscuras) y dorada (portadas y empaques). Principal: la A caligráfica abraza el logotipo AZAHAR espaciado en Cormorant, con filete y descriptor en Inter espaciado. Horizontal: monograma (A dentro del laurel) más logotipo, para barras. Todo se escala por tamaño de fuente.

### Filete y laurel
- **Filete:** dos líneas de 1px y la flor al centro, en oro. Bajo el titular de portada y bajo títulos de sección escogidos; se dibuja desde la flor hacia afuera al entrar.
- **Laurel:** dos ramas especulares con la flor al pie; enmarca iniciales, el monograma y los números de paso.
- **Patrón:** flores sueltas y puntos en mosaico de 112px, siempre en oro, sobre crema y sobre bosque, muy tenue (12 % a 14 %), solo en superficies secundarias (tarjetas y franjas). La portada no lleva patrón: verde liso con el monograma (laurel en oro y A en crema) como firma sobre el titular, como la pantalla de invitación del manual.

## Do's and Don'ts

### Do:
- **Do** reservar el oro azahar para filete, flor, laurel, patrón, foco y barras; uno o dos elementos gráficos por pieza, en trazo fino.
- **Do** poner el acento de texto en salvia sobre claro y en champaña sobre bosque.
- **Do** enmarcar con franjas bosque usando `.dark-band`, no con colores sueltos.
- **Do** titular en Cormorant Garamond Medium y alinear las cifras de datos y precios.
- **Do** elegir la versión del logo por el fondo: positiva en claro, negativa en bosque, dorada en ocasiones especiales.
- **Do** dar a cada animación de trazo una alternativa de fundido con `prefers-reduced-motion`.
- **Do** escribir con voz cálida, clara y con chispa, tuteando.

### Don't:
- **Don't** usar oro azahar en texto, de ningún tamaño.
- **Don't** usar Pinyon Script fuera de la A del logo y los nombres de la pareja.
- **Don't** distorsionar, rotar, recolorear, aplicar efectos ni cambiar la tipografía del logo.
- **Don't** usar grises neutros: los secundarios se tintan de salvia en claro y de crema en bosque.
- **Don't** usar los colores de estado (confirmado, pendiente, rechazado) como decoración.
- **Don't** redondear más allá de 0.25rem salvo lo que es redondo en papel (sellos, insignias, burbujas).
- **Don't** aplicar este sistema a las plantillas de invitación de las parejas: cada una tiene su propio diseño y sus tokens `--inv-*`.
