---
name: checks
description: "Prüfungen der Steuerzentrale ausführen (Typen, Lint, Vitest, Build, die geteilten Regeln, Playwright, Doku). Vor jedem Push, im Review und wenn Bun oder ein Werkzeug für die Tests fehlt."
---

# Prüfungen

Vor jedem Push grün, danach die CI prüfen. Voraussetzung: Bun in der Version aus `package.json`
(`packageManager`). Umgebung und alle Befehle:
`docs/entwicklung.md`, Umgebung.

```sh
bun install --frozen-lockfile   # übersetzt auch die Texte aus messages/ (Paraglide)
bun run check             # typecheck, lint (Biome, allowed-dependencies.json, Muster aus Solid 1.x, Kontrast der Farbpaare), test, build
bun run e2e               # Playwright gegen die Zentrale und den Demo-Build, Desktop und @phone
(cd website && bun install --frozen-lockfile && bun run build && bun run typecheck && bun run check:dist)   # wenn docs/ oder website/ geändert sind
```

Die geteilten Prüfungen aus firsttris/workflows (`checks.json`: Dateien über 400 Zeilen, Funktionen über 80,
Zyklen zwischen Paketen, kein `let` außerhalb von `.checks/let.txt`, Texte, jede Route in
`e2e/accessibility.spec.ts`) installiert die CI ohne Eintrag in `bun.lock`:

```sh
bun add --dev --no-save "github:firsttris/workflows#v1" && bunx checks && bunx checks pr
```

In einer Sandbox ohne Zugriff auf Tarballs von GitHub geht das nicht; dann „nur CI“.

Die Regeln am Pull Request selbst prüft vor dem Push die Werkbank (Skill `beitrag`); dazu prüft der Job
`projekt` in `.github/workflows/pr-regeln.yml` `Signed-off-by` an jedem Commit.

## Was übersprungen wird

- Datenbank-Tests laufen gegen SQLite in einer temporären Datei; keiner braucht eine laufende Datenbank.
- Der Test gegen Mailpit (`apps/zentrale/src/modules/benachrichtigung/mailpit.test.ts`) läuft nur mit
  `SZ_TEST_MAILPIT_SMTP` und `SZ_TEST_MAILPIT_API`; lokal sonst übersprungen, in der CI nie.
- Das Image mit seiner Unit unter systemd (`scripts/image-pruefen.sh`) läuft nur in der CI, Job `image`; nie auf einem
  echten Server.

Was lokal nicht läuft, steht im Pull Request unter „Wie geprüft“ als „nur CI“; die CI entscheidet. Übersprungenes mit Grund nennen, nie als bestanden.

## Ports und Namen

Laufende Prozesse und Container der Nutzerin oder des Nutzers nicht stoppen. Für Tests andere Ports: Dev Zentrale 18300
und Vite 5181, E2E Zentrale 28300, Vite 5182 und Demo-Build 5184.
