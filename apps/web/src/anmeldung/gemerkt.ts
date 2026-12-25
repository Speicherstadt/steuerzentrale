/**
 * What the interface keeps about the session: how long it is taken as ready without asking the
 * Zentrale (sitzung.ts). A new object once the session ended or changed, so an answer still on its
 * way ends up at the old one.
 */
export const gemerkt = { sitzung: { bereitBis: 0 } };

export const sitzungVerwerfen = (): void => {
  gemerkt.sitzung = { bereitBis: 0 };
};
