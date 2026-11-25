import "server-only";
import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { FinalList } from "./final-list";

const s = StyleSheet.create({
  page: { padding: 36, fontSize: 9.5, fontFamily: "Helvetica", color: "#2E2A24" },
  h1: { fontSize: 20, fontFamily: "Times-Roman", marginBottom: 2 },
  sub: { color: "#655C50", marginBottom: 14 },
  h2: { fontSize: 12, fontFamily: "Helvetica-Bold", marginTop: 14, marginBottom: 6 },
  totals: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  card: { borderWidth: 1, borderColor: "#E2D8C6", borderRadius: 4, padding: 8, width: "31%" },
  big: { fontSize: 18, fontFamily: "Helvetica-Bold" },
  row: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: "#E5DED2", paddingVertical: 3 },
  head: { flexDirection: "row", backgroundColor: "#F3ECE0", paddingVertical: 4, fontFamily: "Helvetica-Bold" },
  cell: { paddingHorizontal: 3 },
  footer: { position: "absolute", bottom: 18, left: 36, right: 36, fontSize: 8, color: "#8C8273", flexDirection: "row", justifyContent: "space-between" },
});

type Col<T> = { label: string; width: string; get: (r: T) => string };

function Table<T>({ cols, rows }: { cols: Col<T>[]; rows: T[] }) {
  return (
    <View>
      <View style={s.head} fixed>
        {cols.map((c) => (
          <Text key={c.label} style={[s.cell, { width: c.width }]}>
            {c.label}
          </Text>
        ))}
      </View>
      {rows.map((r, i) => (
        <View key={i} style={s.row} wrap={false}>
          {cols.map((c) => (
            <Text key={c.label} style={[s.cell, { width: c.width }]}>
              {c.get(r)}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

/** PDF de la lista final, listo para enviar al salón y al catering. */
export function finalListPdf(list: FinalList): Promise<Buffer> {
  const full = list.wedding.level === "completa";
  const date = new Intl.DateTimeFormat("es", { dateStyle: "full", timeStyle: "short", hour12: true, timeZone: list.wedding.timezone }).format(
    new Date(list.wedding.event_at),
  );
  const t = list.totals;
  const cards = [
    ["Personas que asisten", t.people],
    ["Invitaciones confirmadas", t.groups],
    ...(full ? ([["Con alergias", t.withAllergies]] as const) : []),
  ] as const;

  const doc = (
    <Document title={`Lista final · ${list.wedding.title}`} author="Invitaciones">
      <Page size="A4" style={s.page}>
        <Text style={s.h1}>{list.wedding.title}</Text>
        <Text style={s.sub}>Lista final de asistentes · {date}</Text>
        <View style={s.totals}>
          {cards.map(([label, value]) => (
            <View key={label} style={s.card}>
              <Text style={s.big}>{value}</Text>
              <Text>{label}</Text>
            </View>
          ))}
        </View>
        {full && list.menus.length > 0 && (
          <>
            <Text style={s.h2}>Menús</Text>
            <Table cols={[{ label: "Menú", width: "70%", get: (m) => m.menu }, { label: "Cantidad", width: "30%", get: (m) => String(m.count) }]} rows={list.menus} />
          </>
        )}
        {full && list.allergies.length > 0 && (
          <>
            <Text style={s.h2}>Alergias y restricciones</Text>
            <Table
              cols={[
                { label: "Nombre", width: "30%", get: (a) => a.full_name },
                { label: "Mesa", width: "15%", get: (a) => a.table ?? "" },
                { label: "Alergia / restricción", width: "55%", get: (a) => a.allergies },
              ]}
              rows={list.allergies}
            />
          </>
        )}
        <Text style={s.h2}>Asistentes ({t.people})</Text>
        <Table
          cols={
            full
              ? [
                  { label: "Mesa", width: "12%", get: (p) => p.table ?? "" },
                  { label: "Invitación", width: "26%", get: (p) => p.group_name },
                  { label: "Nombre", width: "26%", get: (p) => p.full_name },
                  { label: "Menú", width: "14%", get: (p) => p.menu ?? "" },
                  { label: "Alergias", width: "22%", get: (p) => p.allergies ?? "" },
                ]
              : [
                  { label: "Invitación", width: "50%", get: (p) => p.group_name },
                  { label: "Nombre", width: "50%", get: (p) => p.full_name },
                ]
          }
          rows={list.people}
        />
        <View style={s.footer} fixed>
          <Text>{list.wedding.title} · Lista final</Text>
          <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
  return renderToBuffer(doc);
}
