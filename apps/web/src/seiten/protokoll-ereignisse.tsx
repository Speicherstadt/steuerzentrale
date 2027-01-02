import { m, Tabs } from "@steuerzentrale/ui";
import { type Schwere, zentrale } from "../daten/zentrale.ts";
import { Karte, KartenInhalt } from "../teile/karte.tsx";
import { Ereignisliste } from "../teile/listen.tsx";
import { Seitenweise } from "../teile/seitenweise.tsx";

/** The events, newest first, page by page; a tab per severity asks for that one only */

const Liste = (props: { schwere?: Schwere }) => (
  <Karte>
    <KartenInhalt class="grid gap-4 pt-5">
      <Seitenweise
        laden={(weiter) =>
          zentrale().ereignisse(props.schwere ? { schwere: [props.schwere] } : {}, weiter)
        }
        ladenText={m.ereig_laden()}
        zeigen={(eintraege) => <Ereignisliste ereignisse={eintraege()} />}
      />
    </KartenInhalt>
  </Karte>
);

/** The tab "Ereignisse" of the Protokoll (routes/protokoll.tsx) */
export const Ereignisse = () => (
  <Tabs
    label={m.ereig_filter()}
    tabs={[
      { id: "alle", label: m.filter_alle(), content: () => <Liste /> },
      { id: "krit", label: m.ereig_stoerungen(), content: () => <Liste schwere="fehler" /> },
      { id: "warn", label: m.ereig_warnungen(), content: () => <Liste schwere="warn" /> },
    ]}
  />
);
