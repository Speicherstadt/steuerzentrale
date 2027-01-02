// Die Karten in docs/ueberblick.md nennen Symbole von Material (`:material-…:`). Dafür stehen die Linien-Symbole von
// lucide wie in der App; ein unbekannter Name bricht den Build ab.
import {
  Bell,
  CodeXml,
  Database,
  GitPullRequest,
  KeyRound,
  LayoutDashboard,
  Radar,
  Send,
  Server,
  ShieldCheck,
  Tag,
  Webhook,
} from "lucide-static";

export const symbols = {
  "material-bell-outline": Bell,
  "material-code-tags": CodeXml,
  "material-database-outline": Database,
  "material-key-outline": KeyRound,
  "material-radar": Radar,
  "material-send-outline": Send,
  "material-server-outline": Server,
  "material-shield-check-outline": ShieldCheck,
  "material-source-pull": GitPullRequest,
  "material-tag-outline": Tag,
  "material-view-dashboard-outline": LayoutDashboard,
  "material-webhook": Webhook,
};
