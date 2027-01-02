import { and, eq, inArray } from "drizzle-orm";
import type { Db } from "../../db/oeffnen.ts";
import { dienste, quellen } from "../../db/schema.ts";

/*
 * The name behind an event's or audit entry's target, written `art:id`: events name `dienst:` and
 * `quelle:`, the audit log the table (`dienste:`, `quellen:`). Only the operator's own rows.
 */

export type ZielVerweis = { art: "dienst" | "quelle"; id: string; name: string };

const ARTEN: Record<string, ZielVerweis["art"]> = {
  dienst: "dienst",
  dienste: "dienst",
  quelle: "quelle",
  quellen: "quelle",
};

const teilen = (ziel: string) => {
  const [vorne = "", ...rest] = ziel.split(":");
  return { art: ARTEN[vorne], id: rest.join(":") };
};

/** The names of the targets on a page, by target */
export const zielVerweise = (
  db: Db,
  betreiberId: string,
  ziele: string[],
): Map<string, ZielVerweis> => {
  const ids = (art: ZielVerweis["art"]) =>
    ziele.map(teilen).flatMap((z) => (z.art === art && z.id ? [z.id] : []));
  const namen = new Map<string, string>();
  for (const z of db
    .select({ id: dienste.dienstId, name: dienste.name })
    .from(dienste)
    .where(and(eq(dienste.betreiberId, betreiberId), inArray(dienste.dienstId, ids("dienst"))))
    .all())
    namen.set(`dienst:${z.id}`, z.name);
  for (const z of db
    .select({ id: quellen.quelleId, name: quellen.name })
    .from(quellen)
    .where(and(eq(quellen.betreiberId, betreiberId), inArray(quellen.quelleId, ids("quelle"))))
    .all())
    namen.set(`quelle:${z.id}`, z.name);
  return new Map(
    ziele.flatMap((ziel) => {
      const { art, id } = teilen(ziel);
      const name = art && namen.get(`${art}:${id}`);
      return art && name ? [[ziel, { art, id, name }] as const] : [];
    }),
  );
};
