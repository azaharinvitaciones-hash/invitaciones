# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Buyer (landing):** a bride or couple planning a wedding in Latin America or the US, arriving on a phone from Instagram, TikTok or an ad. Their job: decide quickly whether to message us on WhatsApp for a free demo. Mobile first.
- **Guests (invitation):** people of all ages, including grandparents who rarely use a phone, opening a link from WhatsApp. Their job: open the invitation, read the details and confirm attendance with companions.
- **Couple (panel) and staff (admin):** follow confirmations and manage guests, tables, sends and exports.

## Product Purpose

Done-for-you digital wedding invitations whose real value is guest control: each guest confirms by name and seat count, reminders go only to pending guests over WhatsApp, and the couple receives a final list for the venue. Success = the couple knows exactly who is coming without chasing anyone.

## Positioning

We sell the resolved guest list, not a pretty invitation. One-time payment in USD with no per-guest or per-send cost, delivered in 72 hours, with WhatsApp follow-up done by us.

## Operating Context

Sales happen entirely over WhatsApp (every CTA opens a chat with `SALES_NUMBER` in `src/landing/whatsapp.ts`). Invitations are opened from WhatsApp links on phones; the envelope + wax seal is the first moment. Prices, plans, add-ons, templates and exchange rates come from the database.

## Capabilities and Constraints

- Next.js 16 App Router, Tailwind 4, shadcn/ui, framer-motion (LazyMotion `m`), Supabase or local PGlite.
- Six programmed invitation templates: sobre-marfil, jardin-botanico, noche, terracota, mediterraneo, editorial.
- Landing copy lives in `src/landing/copy.ts`; Spanish, tuteo, no emojis outside chat mockups.
- Brand: **Azahar** · Invitaciones de boda (brand manual v1.0, Dec 2026). Logo, monogram, seal, flower, laurel, filete and pattern live in `src/components/shared/brand.tsx` (geometry in `brand-geometry.ts`). Never redraw or retype the logo.

## Brand Commitments

- Azahar manual is binding: palette Bosque #2F3A2A, Salvia #5E6F55, Oro azahar #B08D4A (never small text), Champaña #E8DBBB, Crema #F7F2EA, Marfil #FBF8F2; Cormorant Garamond for titles, Pinyon Script only for couple names and initials, Inter for text. Graphic elements always in gold, one or two per piece.
- Brand phrase: «El sí más bonito empieza con una invitación.» Promise: «Invitaciones que se ven hermosas y se confirman solas.»
- Tone (manual): cálida, clara, con chispa; tuteo, como una amiga que sabe de bodas. Direct, warm, confident. Urgency only through real deadlines, never fake scarcity.

## Evidence on Hand

- Demo couple photos in `public/demo/parejas/` (stock-like demo imagery for invitations).
- Testimonials: none yet (`src/landing/testimonials.ts` is empty; the section hides). Never fabricate testimonials, client counts or ratings.
- Panel numbers on the landing (98 / 150) are explicitly fictional examples.

## Product Principles

1. Control over decoration: every section should move the buyer toward "I'll know exactly who comes".
2. Show, don't claim: the live demo invitation is the strongest proof.
3. Phone first, WhatsApp always one tap away.
4. Guests of any age must be able to open and confirm without help.

## Accessibility & Inclusion

Guests include older people: large tap targets, readable contrast, reduced-motion respected, the invitation must work without music or animation.
