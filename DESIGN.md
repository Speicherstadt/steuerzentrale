# Design

Wie die Oberfläche der Steuerzentrale aussieht und sich bedient, für Menschen und Agenten: ruhig, dicht, Zinc-Grautöne,
Geist, wie Kennwort und Soll. Bei Widerspruch gilt diese Datei; eine neue Regel kommt im selben Pull Request hierher.

## Grundsätze

- **Was einen Menschen braucht, steht oben**, das Schwerste zuerst; jeder Eintrag führt zu seiner Ursache.
- **Zustand mit Grund:** nie nur „Störung“, sondern „von außen nicht erreichbar (Antwort HTTP 503)“. „In Ordnung“ heißt
  geprüft; was nicht geprüft ist, heißt unbekannt.
- **Nur Anzeige:** Kein Knopf verspricht, auf einem Server etwas zu ändern.
- **Eine Hauptaktion je Ansicht**, dunkel gefüllt; alles andere umrandet.
- **Jedes Element hat eine Aufgabe**, die sich in einem Satz nennen lässt; sonst entfällt es. Was die Rolle nicht darf,
  fehlt, statt ausgegraut zu sein.
- **Ruhig:** Schatten nur bei Dialogen, keine Karte in einer Karte, keine Verläufe.

## Für alle verständlich

- **Einfache Sprache:** ein Gedanke je Satz, höchstens 20 Wörter, aktiv, wörtlich gemeint. Ein Fachwort steht nur, wenn es
  nötig ist, und wird an der Stelle erklärt, nie nur im Tooltip.
- **Gleiches am gleichen Ort, gleich benannt:** Hauptaktion rechts im Seitenkopf, im Dialog rechts neben „Abbrechen“,
  Feldfehler unter dem Feld.
- **Fehler bleiben stehen**, bis sie behoben sind; Eingaben gehen dabei nicht verloren.
- **Bestätigungen** nennen, was passiert, womit, und ob es sich rückgängig machen lässt.
- **Beim Seitenwechsel** ersetzt „Lädt …“ die alte Seite, wenn die neue nach 100 ms noch nicht da ist. Ausnahme: Fragt
  die Oberfläche erst nach der Sitzung, bleibt die alte Seite bis zur Antwort stehen.
- **Keine überraschende Bewegung:** Nichts blinkt, nichts spielt von selbst ab.

## Schrift

Geist; Geist Mono nur für Versionen, Adressen und Tokens.

| Stufe | Größe / Zeile | Gewicht | Wofür |
| --- | --- | --- | --- |
| Meta | 12 / 16 | 400, 500 | Zustands-Badge, Hilfetext, Zeitstempel |
| Text | 14 / 20 | 400 | Fließtext, Felder, Knöpfe, Tabellen |
| Titel klein | 16 / 24 | 600 | Karten, Dialoge |
| Titel mittel | 20 / 28 | 600 | Abschnitte, leere Zustände |
| Titel groß | 24 / 32 | 600 | Seitentitel, Urteil der Übersicht (ab 1024 px 28 px) |

Keine Größe unter 12 px. Zahlen in Spalten rechtsbündig mit `tabular-nums`. Fließtext linksbündig, höchstens 70 Zeichen
breit; lange Wörter und Adressen brechen um.

## Raster und Abstand

- Abstände in Vielfachen von 4 px: 4, 8, 12, 16, 24, 32, 48. Nähe heißt Zusammengehören.
- Der Inhalt nutzt die ganze Breite; Seitenrand 16 px, ab 1024 px 24 px.
- Unter 768 px ist die Seitenleiste eine Schublade, und die Tabelle der Dienste wird zur Liste: Name, Zustand, zwei
  Angaben, die ganze Zeile ein Verweis von mindestens 44 px. Die Seite scrollt nie seitlich.
- Trefferfläche mindestens 24 × 24 px (WCAG 2.5.8).

## Farben

Alle Werte sind CSS-Variablen in hell und dunkel (`packages/ui/src/styles.css`).

| Zustand | Token | Symbol | Bedeutung |
| --- | --- | --- | --- |
| ok | `--ok` | `CircleCheck` | geprüft und in Ordnung |
| warn | `--warn` | `TriangleAlert` | braucht Aufmerksamkeit, nichts ist kaputt |
| destructive | `--destructive` | `CircleX` | Störung, Fehler, zerstörende Aktion |
| info | `--info` | `LoaderCircle`, `Info` | läuft gerade, Hinweis |
| neutral | `--muted-foreground` | je nach Sache | unbekannt, gesperrt, Meta |

- Farbe nie allein: Jeder Zustand hat Symbol und Text (WCAG 1.4.1).
- Text mindestens 4.5:1, Symbole und Ränder von Bedienelementen mindestens 3:1, in hell und dunkel; `scripts/kontrast.ts`
  prüft die Farbpaare in `bun run lint`, axe jede Seite in beiden (`e2e/accessibility.spec.ts`).
- `--input` ist der Rand von Bedienelementen, `--border` der von Karten und Trennlinien.

## Bausteine

| Baustein | Wofür |
| --- | --- |
| Seitenleiste | Übersicht, Protokoll, Einstellungen; unten das eigene Konto |
| Seitenkopf, Karte (`teile/karte.tsx`) | Titel mit einem Satz und der Hauptaktion; gruppiert, was zusammengehört |
| Reiter (`Tabs`) | Teile einer Seite, der gewählte steht in der Adresse |
| Tabelle (`teile/tabelle.tsx`) | Kopf in `muted`, auf dem Handy eine Liste |
| Zustands-Badge (`teile/zeichen.tsx`) | umrandet, Symbol in Zustandsfarbe, Text grau |
| Dialog | Titel, ein Satz, Felder, „Abbrechen“ und Hauptaktion; nie ein Dialog auf einem Dialog |
| Speicherleiste (`teile/speicherleiste.tsx`) | Fuß eines Formulars, siehe unten |

### Speicherstand

Jedes Formular der Einstellungen zeigt links in der Speicherleiste, immer an derselben Stelle:
„Alle Änderungen gespeichert“, „Ungespeicherte Änderungen“, „Speichert …“ (erst nach 400 ms) oder „Speichern
fehlgeschlagen: {Grund} Deine Eingaben sind noch da.“ mit „Erneut versuchen“.

- **Geändert** heißt: anders als der gespeicherte Stand. Ein Geheimnis zählt erst, wenn etwas drinsteht.
- **Verwerfen** setzt ohne Rückfrage zurück.
- **Verlassen mit ungespeicherten Änderungen** fragt „Änderungen verwerfen?“; „Weiter bearbeiten“ ist die Hauptaktion und
  hat den Fokus. Während gespeichert wird, ist der Wechsel gesperrt. Beim Schließen des Tabs fragt der Browser.
- Der Stand steht in `role="status"`, ein Fehler in `role="alert"`.

## Bewegung

Nur als Rückmeldung auf eine Handlung: Farbwechsel 150 ms, Dialoge höchstens 200 ms, `ease-out`, nur `transform`,
`opacity` und Farben. Bei `prefers-reduced-motion: reduce` entfällt sie.

## Sprache

Deutsch und Englisch über Paraglide; Daten als TT.MM.JJJJ, Zeiten in `Europe/Berlin`. Angesprochen wird mit „du“.

- **Knöpfe tragen ein Verb**, bei Unklarheit mit Ziel: „Server hinzufügen“. Nie „OK“, „Ja“, „Absenden“.
- **Eine Fehlermeldung sagt was, warum, was tun.**
- **Titel in Satzschreibweise** ohne Punkt, Sätze mit Punkt. Kein Ausrufezeichen, kein Emoji, keine Schuld beim Menschen.
