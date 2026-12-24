import { m } from "@steuerzentrale/ui";
import { type IconNode, LayoutDashboard, ScrollText, Settings } from "@steuerzentrale/ui/icons";

/** The areas of the sidebar; a service's page belongs to the overview, which lists it */

export type Pfad = "/" | "/protokoll" | "/einstellungen";

export type Bereich = { pfad: Pfad; name: () => string; icon: IconNode };

export const UEBERSICHT: Bereich = {
  pfad: "/",
  name: () => m.nav_uebersicht(),
  icon: LayoutDashboard,
};

export const BEREICHE: Bereich[] = [
  UEBERSICHT,
  { pfad: "/protokoll", name: () => m.nav_protokoll(), icon: ScrollText },
  { pfad: "/einstellungen", name: () => m.nav_einstellungen(), icon: Settings },
];

/** The area a path belongs to */
export const heimat = (pathname: string): Bereich =>
  BEREICHE.find((b) => b.pfad !== "/" && pathname.startsWith(b.pfad)) ?? UEBERSICHT;
