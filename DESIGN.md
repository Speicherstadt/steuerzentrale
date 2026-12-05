# Design

Wie die Oberfläche der Steuerzentrale aussieht und sich bedient, für Menschen und Agenten. Vorbild
ist das Mockup in [`design/mockup/`](design/mockup/README.md) und der Look von Kennwort und Soll:
ruhig, dicht, Zinc-Grautöne, Geist. `packages/ui` übernimmt die Komponenten von Kennwort. Bei
Widerspruch gilt diese Datei; eine neue Regel kommt im selben Pull Request hierher.

Diese Datei beschreibt den Soll-Stand. Was der Code heute anders macht, steht als **Ist**; was erst
noch gebaut wird, als **geplant (eigener PR)**. Ein Satz ohne eines von beiden gilt schon.

## Grundsätze

- **Nur für Betreiber**: keine Ansicht für Kunden; Kunden melden sich nie an.
- **Was Aufmerksamkeit braucht, steht oben**: die Übersicht sortiert nach Schwere (Störung, Warnung,
  Hinweis); jeder Eintrag führt zu seiner Ursache.
- **Zustand mit Grund**: jeder Zustand (Wörter unter „Zustände und Meldungen“) immer mit einem Satz, warum („Backup
  älter als 26 h: Platte zu 91 % voll“). „In Ordnung“ heißt geprüft, sonst nichts.
- **Nur, was das Manifest anbietet**: eine Aktion, die eine App nicht kann, fehlt; sie ist nicht
  ausgegraut. Auf der Seite einer App im „Katalog“ steht sie als „nicht unterstützt“ mit dem Issue.
- **Jede schreibende Aktion fragt nach dem Grund** und nennt ihr Ziel; der Grund steht im Audit-Log.
- **Keine App fest eingebaut**: Formulare, Prüfungen und Texte kommen aus dem Manifest.
- **Eine Hauptaktion je Ansicht**, dunkel gefüllt; alles andere umrandet oder im Menü.
- **Ruhig und dicht**: keine Verläufe außer der leichten Tönung der Kennzahlen, Schatten nur bei
  schwebenden Elementen (Menüs, Dialoge).

Je Gestalter ein Satz, den man an einer Ansicht prüfen kann:

- **Rams, weniger aber besser, ehrlich**: Jedes Element hat eine Aufgabe, die sich in einem Satz
  nennen lässt; sonst entfällt es. Eine Farbe, ein Symbol oder eine Zahl behauptet nie mehr, als
  geprüft ist.
- **Vignelli, Disziplin**: Eine Schrift (Geist; Geist Mono nur für Maschinentext), fünf Größenstufen,
  drei Gewichte. Eine Größe oder ein Gewicht, das hier nicht steht, gibt es nicht.
- **Müller-Brockmann, Raster**: Jeder Abstand kommt aus der Abstandsskala, jede Spalte aus dem
  Raster; Titel, Text und Tabellenspalten einer Karte teilen eine linke Kante.
- **Aicher, ein Symbolsystem**: Ein Icon-Satz (`packages/ui/src/icons.ts`), eine Strichstärke, ein
  Symbol bedeutet genau eines (Tabelle unter „Zustände und Meldungen“).
- **Norman, Rückmeldung, Zuordnung, Fehler verhindern**: Jede Eingabe zeigt binnen 100 ms eine
  Reaktion; ein Bedienelement liegt neben dem, was es ändert; was nicht geht, wird nicht angeboten,
  statt danach zu warnen.
- **Tufte, Kennzahlen ohne Zierrat**: Eine Kennzahl ist Zahl, Einheit und Bezug; ein Diagramm
  wiederholt nur, was als Text dasteht, ohne 3D, Gitter, Legende (direkt beschriften) und Rahmen
  um Rahmen (keine Karte in einer Karte).

## Für alle verständlich

Die Oberfläche muss auch für Menschen mit Autismus, mit ADHS und ohne IT-Kenntnisse bedienbar sein.
Das ist kein Sondermodus, sondern die Regel für jede Ansicht.

- **Einfache Sprache**: ein Gedanke je Satz, höchstens 20 Wörter, aktiv, wörtlich gemeint (keine
  Redewendungen, keine Ironie, keine Bilder). Ein Fachwort steht nur, wenn es nötig ist, und wird an
  der Stelle in einem Satz erklärt (Beschreibung am Kartenkopf oder Hilfetext am Feld, nie nur im
  Tooltip: Touch und Tastatur erreichen ihn nicht).
- **Rohcodes** (HTTP-Status, OpenSSL-Codes wie `CERT_HAS_EXPIRED`, Unit-Namen) stehen nur im Reiter
  Technik oder aufklappbar; davor ein Satz in Alltagssprache. **Ist:** Übersicht, Apps und Updates
  zeigen Health, Unit, Registry, Rohcodes und „12 grün“.
- **Gleiches am gleichen Ort, gleich benannt**: Hauptaktion rechts im Seitenkopf, Abbrechen links
  neben der Hauptaktion im Dialog, Reiter unter dem Seitenkopf, Toast unten rechts, Hinweis-Kasten
  oben im Inhalt, Feldfehler unter dem Feld. Eine Sache hat einen Namen in der ganzen Oberfläche.
- **Ein Schritt nach dem anderen**: Abläufe mit mehreren Entscheidungen (Installieren,
  Einrichten) zeigen eine Frage je Schritt, „Schritt 2 von 4“ mit Titel, Zurück jederzeit, Eingaben
  bleiben beim Zurückgehen (**geplant (eigener PR)**; **Ist:** ein Dialog mit allen Feldern).
- **Kein Zeitdruck**: Nichts läuft ab, was der Mensch lesen oder entscheiden muss. Läuft eine
  Sitzung aus, kommt vorher ein Hinweis, und eingegebene Werte bleiben erhalten (**geplant (eigener PR)**).
- **Fehler bleiben stehen**, bis sie bestätigt oder behoben sind; sie verschwinden nie von selbst
  (**geplant (eigener PR)**; **Ist:** Toasts laufen nach `TOAST_MS` ab, auch Fehler, siehe Toast).
- **Bestätigung nennt drei Dinge**: was passiert, womit (Ziel, Server, Zeitpunkt), ob es sich
  rückgängig machen lässt und wie.
- **Keine überraschende Bewegung**: Nichts bewegt sich ohne Handlung des Menschen; Listen sortieren
  sich nicht von selbst um; neue Einträge kommen als „2 neue Einträge anzeigen“ statt von selbst
  hineinzurutschen. Kein Blinken, kein Karussell, nichts spielt von selbst ab.
- **Wenig gleichzeitig**: höchstens ein Toast (**geplant (eigener PR)**; **Ist:** Toasts stapeln
  sich), höchstens drei Hinweis-Kästen je Ansicht (der Rest
  als „4 weitere Hinweise“ eingeklappt), „Zu tun“ in der Übersicht zeigt fünf Einträge und dahinter
  „Alle 12 anzeigen“ (Miller, Hick; **geplant (eigener PR)**, **Ist:** alle Einträge). Zähler in der Seitenleiste nur, wo es etwas zu tun gibt.
- **Zeiten eindeutig**: „vor 6 Min. (10:36)“, nie nur relativ; Daten als TT.MM.JJJJ.

### Glossar

Jeder Begriff steht in der Oberfläche so wie links; die Erklärung rechts ist der Satz, der an der
Stelle erscheint, wo der Begriff zum ersten Mal vorkommt. Neue Fachwörter kommen im selben Pull
Request hierher.

| Begriff | Alltagswort | Erklärung für die Oberfläche |
| --- | --- | --- |
| Health | Zustand | Ob die App gerade richtig läuft: in Ordnung, Warnung, Störung oder unbekannt. |
| Manifest | Beschreibung einer App | Eine signierte Datei, die sagt, was die App kann und was die Zentrale mit ihr tun darf. |
| Agent | Helfer auf dem Server | Ein kleines Programm auf deinem Server. Es führt nur aus, was das Manifest erlaubt. |
| Auftrag | Aufgabe | Eine Aktion, die die Zentrale dem Helfer gibt, zum Beispiel „neu starten“. |
| Snapshot | Sicherungsstand | Ein Abbild der Daten zu einem Zeitpunkt, mit dem man zu diesem Stand zurück kann. |
| Backup | Sicherung | Eine Kopie der Daten an einem anderen Ort. |
| Restore | Wiederherstellen | Eine Sicherung zurückspielen. Prüf-Restore: ausprobieren, ob das geht, ohne etwas zu ändern. |
| Welle | Gruppe beim Update | Welche Installationen ein Update zuerst bekommen; „alle“ heißt: alle zugleich. |
| Sperrzeit | Zeit ohne Änderungen | Zeitraum, in dem die App nicht aktualisiert oder neu gestartet wird. |
| Wartungsfenster | Zeit für Änderungen | Zeitraum, in dem Updates und Neustarts erlaubt sind. |
| Unit | Dienst | Ein Teil der App, der auf dem Server läuft und von systemd gestartet wird. |
| Quadlet | Dienstbeschreibung | Die Datei, die beschreibt, wie ein Dienst als Container startet. |
| Registry | Paketlager | Der Ort im Netz, an dem die Programmpakete liegen, aus denen der Server die App holt. |
| Image, Digest | Programmpaket, Prüfsumme | Das Paket mit der App und die Zahl, die zeigt, dass es nicht verändert wurde. |
| Secret | Geheimnis | Ein Passwort oder Schlüssel; die Oberfläche zeigt ihn nie im Klartext. |
| Audit-Log, Protokoll | Verlaufsliste | Wer wann was getan hat, mit Grund. |
| Passkey | Anmeldeschlüssel | Anmelden mit Fingerabdruck, Gesicht oder Gerätecode statt Passwort. |
| Zertifikat | Echtheitsnachweis | Der Nachweis, dass eine Adresse (https) wirklich dir gehört; er läuft ab und muss erneuert werden. |
| Pforte | Eingang | Die Stelle, an der Anfragen aus dem Internet zur richtigen App geleitet werden. |
| Vorabversion | Testversion | Eine neue Version, die noch nicht für alle gedacht ist. |
| Katalog | Liste der installierbaren Apps | Alle Apps, deren Manifest die Zentrale kennt. |

## Typografie

Geist bleibt, Geist Mono für Versionen, Adressen, Prüfsummen und Befehle. Grundschrift **14 px**
(`body`, `text-sm`).

| Stufe | Größe / Zeile | Gewicht | Wofür |
| --- | --- | --- | --- |
| Meta | 12 / 16 | 400 oder 500 | Badge, Hilfetext unter Feld, Zeitstempel, Tabellenkopf |
| Text | 14 / 20 | 400 | Fließtext, Felder, Knöpfe, Tabellen, Menüs (Grundschrift) |
| Titel klein | 16 / 24 | 600 | Kartentitel, Gruppenüberschrift, Dialogtitel |
| Titel mittel | 20 / 28 | 600 | Abschnitt in langen Seiten, leere Zustände |
| Titel groß | 24 / 32 | 600 | Seitentitel, Kennzahl (mit Tabellenziffern; **Ist:** ab 1024 px noch 28 bis 30 px in `routes/index.tsx` und `teile/listen.tsx`) |

- Keine Größe unter 12 px, keine zwischen den Stufen. Gewichte: 400 Text, 500 Beschriftung (Feldname,
  Badge), 600 Titel. Kein Kursiv, kein Unterstreichen außer Verweise im Fließtext, keine
  Großbuchstaben als Hervorhebung (**Ist:** `uppercase` in `seiten/app-angaben.tsx`).
- Zeilenhöhe immer aus der Tabelle (Vielfache von 4 px). Fließtext höchstens 70 Zeichen breit
  (`max-w-[70ch]`); Tabellen und Felder sind davon ausgenommen. **Ist:** der Seitenkopf-Untertitel (`max-w-3xl`) wird
  etwa 95 Zeichen breit.
- Feldbeschriftung ist Text 14/20 (**Ist:** `text-xs` in `packages/ui/src/components/input.tsx`).
- Eingabefelder sind unter 768 px 16 px hoch gesetzt (`text-base`), weil iOS Safari bei kleinerer Schrift beim Fokus die Seite zoomt; ab 768 px gilt
  Text 14/20. **Ist:** nur das Suchfeld der Kommandopalette; `Input` in `packages/ui` bleibt bei 14 px (**geplant (eigener PR)**).
- Zahlen in Spalten, Kennzahlen, Uhrzeiten und Zählern mit `tabular-nums`, rechtsbündig in Spalten.
- Fließtext linksbündig, nie Blocksatz, nie zentriert über mehr als zwei Zeilen. Lange Wörter und
  Adressen brechen um (`break-words`), nie abgeschnitten ohne volle Fassung zum Aufklappen.

## Raster und Abstand

- **Abstandsskala** (Vielfache von 4 px): 4, 8, 12, 16, 24, 32, 48 (Tailwind 1, 2, 3, 4, 6, 8, 12).
  Kein anderer Abstand im Markup (**Ist:** `p-5` und halbe Stufen wie `px-1.5` kommen vor und werden
  mit dem Umbau angeglichen).
- **Nähe heißt Zusammengehören**: innerhalb einer Gruppe 4 bis 8, zwischen Gruppen 16 bis 24,
  zwischen Abschnitten 32 bis 48 (Proximity).
- **Seite**: Inhalt höchstens 1280 px breit, links bündig zur Seitenleiste; Seitenrand 16 px unter
  768, 24 px ab 768.
- **Raster**: 1 Spalte unter 768 px; 2 Spalten von 768 bis 1023; 12 Spalten ab 1024 (Kennzahlen je
  3 Spalten, Hauptspalte 8 und Nebenspalte 4). Lücke zwischen Spalten und Karten 16 px unter 768,
  24 px ab 768.
- **Karte**: Innenabstand 16 px unter 768, 24 px ab 768; Kopf, Inhalt und Fuß mit gleichem
  Innenabstand; Kartentitel 16/24 (**Ist:** 14 px in `KartenKopf`, `apps/web/src/teile/karte.tsx`).
- **Trefferfläche**: mindestens 24 × 24 px mit Maus (WCAG 2.5.8), mindestens 44 × 44 px bei Touch
  (`@media (pointer: coarse)`); kleinere Symbole erhalten unsichtbare Fläche, Abstand zwischen zwei
  Zielen mindestens 8 px. **Ist:** Knöpfe und Felder sind 28 bis 32 px hoch; die 44 px auf dem Handy
  sind **geplant (eigener PR)**.

| Breite | Verhalten |
| --- | --- |
| 375 px | eine Spalte; Seitenleiste als Schublade; Tabellen als Liste (siehe „Tabelle auf dem Handy“); „Zu tun“ vor den Kennzahlen, Kennzahlen kompakt (**geplant (eigener PR)**; **Ist:** Kennzahlen zuerst, etwa 1,5 Bildschirme); Dialog als Blatt von unten über volle Breite, Knöpfe untereinander, Hauptaktion oben; die Suche (Kommandopalette) als Vollbild mit dem Feld oben, weil die Tastatur ein Blatt von unten verdeckt |
| 768 px | Kennzahlen in 2 Spalten; Tabellen mit allen Spalten (**Ist:** breite Tabellen scrollen in ihrem Rahmen); Seitenleiste als Schublade |
| 1440 px | Seitenleiste fest; Inhalt höchstens 1280 px; Kennzahlen in 4 Spalten; Zu tun und Als Nächstes nebeneinander |

## Farben

Tailwind 4, alle Werte als CSS-Variablen in hell und dunkel wie in Kennwort (shadcn Zinc). **Eine
Benennung je Zustand**, im Token, in der Klasse und im Text:

| Zustand | Token | Fläche | Bedeutung |
| --- | --- | --- | --- |
| ok | `--ok` | `--ok-surface` | geprüft und in Ordnung; Erfolg |
| warn | `--warn` | `--warn-surface` | braucht Aufmerksamkeit, nichts ist kaputt |
| destructive | `--destructive` | `--destructive-surface` | Störung, Fehler, zerstörende Aktion |
| info | `--info` | `--info-surface` | läuft gerade, neutraler Hinweis |
| neutral | `--muted-foreground` | `--muted` | unbekannt, entfernt, gekündigt, Meta |

Die Namen `success`, `warning`, `danger` und `warning-surface` gibt es nicht mehr. Werte:

- Hell: ok `#15803d` auf `#f0fdf4` (4.79:1), warn `#b45309` auf `#fffbeb` (4.84:1), destructive
  `#b91c1c` auf `#fef2f2` (5.91:1), info `#1d4ed8` auf `#eff6ff` (6.16:1).
- Dunkel: ok `#4ade80` auf `#052e16` (8.55:1), warn `#fbbf24` auf `#422006` (8.73:1), destructive
  `#f87171` auf `#450a0a` (5.84:1), info `#60a5fa` auf `#172554` (5.78:1).

Regeln:

- Farbe nie allein: jeder Zustand hat Symbol und Text (WCAG 1.4.1). Ein Mensch, der keine Farben
  unterscheidet, versteht dieselbe Ansicht.
- Auf einer Zustandsfläche sind Symbol und Titel in der Zustandsfarbe, der Fließtext in
  `foreground` (über 13:1). `muted-foreground` steht nicht auf Zustandsflächen.
- Text mindestens 4.5:1, Symbole und Rahmen von Bedienelementen mindestens 3:1, in hell und dunkel
  einzeln geprüft (`scripts/kontrast.ts` in `bun run lint`). `--muted-foreground` hell ist
  `#52525b` (7.0:1 und besser auf allen Flächen; `#71717a` hatte nur 4.40:1 auf `accent`).
  Gefüllter Zerstören-Knopf: `--destructive-foreground` (hell `#ffffff`, dunkel `#09090b`), weil
  Weiß auf `#f87171` nur etwa 2.8:1 hat.
- Eine Zustandsfarbe je Ding, nie zwei. Höchstens ein Hauptakzent je Ansicht: der dunkle
  Hauptknopf. Keine reine Farbe `#000` oder `#fff` als Text, Zinc-Werte nehmen.
- **`--input`** ist der Rand von Bedienelementen (Felder, umrandete Knöpfe, Combobox): hell `#71717a`
  (4.83:1 auf `--background`, 4.63:1 auf `--muted`, 4.40:1 auf `--accent`), dunkel `#71717a` (4.12:1,
  3.67:1 und 3.08:1 auf denselben Flächen). `--border` (`#e4e4e7`, dunkel `#27272a`) bleibt für Kartenrahmen und Trennlinien.
- **`--overlay`** dunkelt den Hintergrund hinter Dialogen ab: hell `rgb(0 0 0 / 0.4)`, dunkel
  `rgb(0 0 0 / 0.7)`, weil dunkle Flächen sonst kaum zurücktreten.
- `--info` gilt für „läuft“ und den Info-Hinweis; blaue Verweise gibt es nicht.

## Zustände und Meldungen

Die Schwere eines Befunds kommt aus einer Quelle (`apps/web/src/daten/bewertung.ts`) und ist in
jeder Ansicht gleich; Kopf, Prüfzeile und „Zu tun“ zeigen dasselbe Zustandswort. **Ist:** „Platte zu
91 % voll“ ist in „Zu tun“ eine Störung, auf der Serverseite eine Warnung; „HTTP 503“ ist im App-Kopf
eine Störung, in der Prüfzeile „Prüfen“.

Ein Symbol bedeutet genau eines. Symbole kommen aus `packages/ui/src/icons.ts`, 14 px im Badge,
16 px im Kasten, Strichstärke einheitlich.

| Bedeutung | Symbol | Wort (**geplant**; **Ist:** Grün, Gelb, Rot) |
| --- | --- | --- |
| ok | `CircleCheck` | In Ordnung |
| warn | `TriangleAlert` | Warnung |
| destructive | `CircleX` | Störung (bei Aktionen: Fehler) |
| unbekannt | `CircleHelp` | Unbekannt |
| läuft, wird eingerichtet | `LoaderCircle` | Läuft, Wird eingerichtet |
| entfernt, gekündigt | `CircleDashed`, `CalendarX` | Entfernt, Gekündigt |
| Agent still, getrennt | `ClockAlert`, `Unplug` | Still, Getrennt |
| Info | `Info` | (Hinweis-Kasten) |

### Zustands-Badge (gibt es: `apps/web/src/teile/zeichen.tsx`, `Zustand`)

- **Wann**: der Zustand eines Dings (Installation, Server, Agent, Backup).
- **Aussehen**: umrandet, 12/16, Symbol 14 px in Zustandsfarbe, Text in `muted-foreground`, nie
  auf `accent`; eine Zeile, `whitespace-nowrap`.
- **Text**: ein Zustandswort aus der Tabelle; den Grund nennt der Satz daneben, nicht das Badge.
  **Ist:** die Zustandsspalte der Apps-Tabelle zeigt farbigen Text statt dieses Badges.
- **Nicht**: kein Zähler, keine Fläche in Zustandsfarbe, keine Bedienung.

### Badge für Zähler (gibt es: `packages/ui/src/components/badge.tsx`)

Gefüllt, rund; nur für Zahlen und Marker („3“, „ändern“), nie für einen Zustand. Töne heißen wie die
Tokens (`neutral`, `ok`, `warn`, `destructive`), Schrift 12 px.

### Hinweis-Kasten in vier Tönen (**geplant (eigener PR)**)

- **Ist**: `Hinweisbox` in `teile/karte.tsx` kennt zwei Töne (neutral, warn) mit Rand.
- **Wann**: etwas, das der Mensch wissen muss, solange er auf der Seite ist; steht oben im Inhalt,
  nie über dem Seitenkopf.
- **Aussehen**: Fläche `*-surface`, Rand in Zustandsfarbe bei 40 %, Symbol 16 px und Titel (14/20,
  600) in Zustandsfarbe, Text in `foreground`; Info `Info`, Warnung `TriangleAlert`, Fehler
  `CircleX`, Erfolg `CircleCheck`. Optional eine Aktion rechts oder unten. Fehler `role="alert"`,
  die anderen `role="status"`.
- **Text**: Titel sagt was, ein Satz sagt warum und was zu tun ist. „Backup fehlgeschlagen. Die
  Platte von Server 3 ist zu 91 % voll. Gib Platz frei und starte das Backup neu.“
- **Verhalten**: Fehler und Warnung bleiben, bis die Ursache behoben oder bestätigt ist; Info und
  Erfolg lassen sich schließen. Höchstens drei sichtbar.
- **Nicht**: nicht für Bestätigungen nach einer Aktion (Toast), nicht für Feldfehler.

### Speicherstand (gibt es: `apps/web/src/teile/speicherleiste.tsx`)

- **Wann**: jedes Formular und jede Einstellungsseite, die man ändert. **Ist:** die vier Formulare der Einstellungen
  (Werte für Apps, Backup, DNS, Versand); Dialoge wie „Empfänger anlegen“ haben ihn nicht.
- **Zustände**, immer an derselben Stelle (links in der Speicherleiste am Fuß des Formulars), jeder mit Symbol und Wort:
  „Alle Änderungen gespeichert“ (neutral, `CircleCheck`), „Ungespeicherte Änderungen“ (warn, `TriangleAlert`),
  „Speichert …“ (info, `LoaderCircle`, erst nach 400 ms gezeigt), „Speichern fehlgeschlagen: {Grund} Deine Eingaben sind
  noch da.“ (destructive, `CircleX`, mit „Erneut versuchen“). Das Symbol trägt die Zustandsfarbe, der Text steht in
  `foreground` (gespeichert: `muted-foreground`).
- **Geändert** heißt: die Felder unterscheiden sich vom gespeicherten Stand; wer etwas ändert und zurückändert, hat nichts
  geändert. Ein Geheimnis (immer leer, leer behält den Wert) zählt erst, wenn etwas drinsteht.
- **Verwerfen** (links neben „Speichern“) setzt die Felder ohne Rückfrage auf den gespeicherten Stand zurück und nimmt einen
  Fehler weg.
- **Verlassen mit ungespeicherten Änderungen** (anderer Abschnitt, andere Seite, anderer App-Reiter): Dialog „Änderungen
  verwerfen?“ mit „Weiter bearbeiten“ (Hauptaktion, Fokus beim Öffnen) und „Verwerfen“. Escape und Schließen bedeuten „Weiter
  bearbeiten“. Der Text nennt, was ungespeichert ist, was beim Weitergehen passiert und wie man hierbleibt. **Ausnahme zu
  „Wichtige oder gefährliche Aktion“, Stufe 3:** „Verwerfen“ ist hier nicht `destructive` und der Dialog hat nicht die drei
  Zeilen, denn es geht nur um eigene, noch nicht gesendete Eingaben und nicht um Daten der Zentrale oder eines Servers; der
  sichere Weg „Weiter bearbeiten“ ist die Hauptaktion und hat den Fokus, was dem Fokus auf „Abbrechen“ der Stufe 3 entspricht.
  Während ein Speichern läuft, wird der Wechsel nicht gefragt, sondern abgelehnt: ein „Verwerfen“ ließe die Anfrage weiterlaufen,
  ihr Fehler bliebe unsichtbar. Beim Schließen oder
  Neuladen des Tabs fragt der Browser (`beforeunload`). Wer nichts geändert hat, wird nie gefragt.
- **Für Screenreader**: der Zustand steht in `role="status"`, ein Fehler in `role="alert"`; ein Speichern bestätigt der
  Speicherstand, nicht zusätzlich ein Toast.
- **Nicht**: kein automatisches Speichern ohne Anzeige; kein Verlust der Eingaben bei einem Fehler.

### Feldfehler (**geplant (eigener PR)**)

- **Wann**: ein Wert ist ungültig. Prüfung beim Verlassen des Feldes, nicht bei jedem Tastendruck;
  nach dem Absenden zusätzlich ein Hinweis-Kasten „2 Felder prüfen“ mit Verweisen auf die Felder,
  Fokus auf das erste.
- **Aussehen**: Beschriftung über dem Feld (14/20, 500), Rand in `destructive`, darunter `CircleX`
  und Text 14/20 in `destructive`, per `aria-describedby` am Feld, `aria-invalid="true"`.
  Hilfetext (12/16) bleibt sichtbar. Pflichtfelder tragen „(Pflicht)“ im Text, nicht nur einen Stern.
- **Text**: was falsch ist und wie es richtig geht: „Die Adresse braucht eine Endung, zum Beispiel
  .de.“, nicht „Ungültige Eingabe“.
- **Nicht**: kein Platzhalter als Beschriftung, kein Fehler nur oben auf der Seite, kein Fehler,
  bevor jemand fertig getippt hat.

### Fehlerseite und nicht gefunden (**Ist:** `teile/nicht-gefunden.tsx`; Fehlerseite **geplant**)

- **Wann**: Adresse unbekannt, Zentrale nicht erreichbar, Ladefehler der ganzen Seite.
- **Aussehen**: Titel 20/28, ein Satz warum, genau ein Weg zurück („Zur Übersicht“) als Hauptaktion;
  technische Angabe (Code, Zeit) klein darunter, einklappbar, kopierbar.
- **Text**: „Diese Seite gibt es nicht. Vielleicht wurde die App entfernt. Zur Übersicht.“
- **Nicht**: keine Schuldzuweisung, kein „Oops“, kein Stacktrace.

### Wichtige oder gefährliche Aktion (Dialog und Grund: gibt es; Stufe 3 **geplant (eigener PR)**)

Drei Stufen, die Oberfläche wählt sie aus dem, was die Aktion tut:

1. **Rückgängig und folgenlos** (Reiter wechseln, Filter): direkt, kein Dialog; hat ein Formular auf der Seite ungespeicherte
   Änderungen, fragt der Wechsel (siehe „Speicherstand“).
2. **Schreibend** (Neu starten, Update starten): Dialog mit Ziel, Grund (Pflicht), Abbrechen und
   Hauptaktion; danach Toast und Eintrag im Protokoll.
3. **Zerstörend oder nicht rückgängig** (Entfernen, Löschen, Wiederherstellen über Vorhandenes):
   Dialog wie Stufe 2, dazu drei Zeilen: **Was passiert**, **Womit** (Ziel, Server, Zeitpunkt),
   **Rückweg** („Ja: ein Backup von 02:00 wird vorher angelegt“ oder „Nein: die Daten sind danach
   weg“). Hauptknopf `destructive`, benannt mit Verb und Ziel („Haben bei Studio Lind entfernen“),
   Fokus beim Öffnen auf Abbrechen. **Ist:** die drei Zeilen, der Fokus auf Abbrechen und das
   Schließen per Klick daneben fehlen noch (`packages/ui/src/components/dialog.tsx`).

Die Beschreibung eines Dialogs steht in Stufe Text (14/20) in `foreground`, nicht in 12 px grau
(**Ist:** `text-xs text-muted-foreground` in `packages/ui/src/components/dialog.tsx`, Umsetzung
**geplant (eigener PR)**). Der Knopf nennt Verb und Ziel.

Der Dialog schließt mit Escape und Klick daneben nur bei Stufe 2; bei Stufe 3 mit Escape und
Abbrechen. Nie ein Dialog auf einen Dialog. Ist eine angebotene Aktion gerade nicht erlaubt (Sperrzeit),
nennt die Oberfläche den Grund in einem Satz, statt den Knopf wortlos auszugrauen (**geplant
(eigener PR)**; **Ist:** bei gesperrten Apps nur die Marke „aktiv“, `apps/web/src/seiten/app-angaben.tsx`).

### Toast (gibt es: `packages/ui/src/components/toast.tsx`)

- **Wann**: nur Bestätigungen einer eigenen Aktion („Neustart angelegt“, „Gespeichert“). Ein Toast
  zugleich, ein neuer ersetzt den alten (**geplant (eigener PR)**; **Ist:** sie stapeln sich).
- **Aussehen**: unten rechts (unter 768 px unten über volle Breite, **geplant**; **Ist:** fest 320 px breit), 14/20, Schließen-Knopf,
  `role="status"` in polite Live-Region, nimmt keinen Fokus.
- **Verhalten**: verschwindet nach 8 s und nie, solange Zeiger oder Fokus darin ist. **Ist:** alle
  Töne verschwinden nach 5 s (`TOAST_MS`), auch Fehler; Anpassung **geplant (eigener PR)**.
- **Regel**: ein Fehler ist nie ein Toast und nie automatisch weg; er steht als Hinweis-Kasten oder
  am Feld, bis er behoben oder bestätigt ist. Was nur ein Toast meldet, steht auch im Protokoll.

### Leer- und Ladezustand

- **Leer**: ein Satz, was fehlt und warum, und der nächste Schritt als Knopf oder Verweis: „Noch
  keine Server. Ein Server führt deine Apps aus. Server hinzufügen.“ Titel 20/28 in `foreground`,
  Text `muted-foreground`, kein Bild, kein Witz. Bei Filtern: „Keine Treffer für ‚xyz‘. Filter
  zurücksetzen.“ (**geplant (eigener PR)**; **Ist:** nur kurze Sätze ohne Grund und ohne nächsten
  Schritt: „Keine Apps.“, „Keine Treffer“, „Noch keine Einträge.“)
- **Laden**: Skelett in Form des späteren Inhalts, Platz reserviert, nichts springt. Unter 400 ms
  nichts zeigen. Nach 1 s ein Text („Lädt die Server …“), nach 10 s mit Fortschritt oder „Das dauert
  länger als üblich“. Ein Spinner steht nie allein ohne Text. Schlägt es fehl: Hinweis-Kasten Fehler
  mit „Erneut laden“ (alles **geplant (eigener PR)**; **Ist:** kein Skelett, keine Schwelle; die
  `Loading`-Grenzen zeigen sofort einen grauen Satz, z. B. „Apps werden geladen …“ (`inst_laden`)
  in `dienste.tsx` und `update-tabelle.tsx`, an manchen Stellen gar nichts (`fallback={null}`, z. B.
  in `installation-backups.tsx`), und ein „Erneut laden“ gibt es nicht).
- **Laufende Vorgänge** (Update, Backup): Zähler und Satz („1 von 3 Apps fertig“), nicht nur ein
  Ring (**geplant (eigener PR)**).

### Kommandopalette (gibt es: `apps/web/src/rahmen/palette.tsx`)

- **Wann**: Der Mensch weiß, wohin er will: eine Seite, eine App, einen Server, einen Kunden oder eine Aktion finden. Sie ersetzt weder die
  Seitenleiste noch die Suchfelder der Listen.
- **Öffnen**: ⌘K am Mac, sonst Strg+K, auf jeder Seite nach der Anmeldung, auch aus einem Eingabefeld. Ab 768 px steht dazu das Feld „Suchen“
  oben in der Seitenleiste; unter 768 px steht an seiner Stelle ein Symbolknopf im Seitenkopf (44 × 44 px), nur dort. Ein offener Dialog hat Vorrang: Dann tut das Kürzel nichts. Esc, das Kürzel und
  „Schließen“ schließen; der Fokus kehrt dorthin zurück, wo er war.
- **Aussehen**: Ab 768 px eine Box, 576 px breit, oben mittig; darunter Vollbild. Oben das Feld, darunter Gruppen: Seiten (mit den Abschnitten der
  Einstellungen), Apps, Server, Kunden, Aktionen. Eine Zeile ist mindestens 44 px hoch und zeigt Symbol, Name und eine Angabe zur
  Unterscheidung (bei einer App Kunde und Server). Die gewählte Zeile trägt Fläche und Balken, nie Farbe allein.
- **Verhalten**: Der Fokus bleibt im Feld. ↑ und ↓ wählen im Kreis, Enter öffnet, Esc schließt. Gesucht wird im Browser in dem, was die Seiten ohnehin
  laden, ohne Rücksicht auf Groß- und Kleinschreibung und Umlaute. Eine Aktion (Neustart, Log-Auszug, Nur lesen) erscheint nur, wenn die App
  läuft, das Manifest sie anbietet und die Rolle sie darf, und nur, wenn die Frage ihr Verb nennt („Neustart Haben“). Ein Treffer öffnet die Seite oder
  den Dialog der Aktion; ausgeführt wird erst dort, nach Bestätigung. Aktionen werden für höchstens 8 laufende Apps gesucht, die zur Frage
  passen; wer mehr hat, grenzt mit dem App-Namen ein.
- **Nicht**: kein „zuletzt benutzt“, kein Eintrag im Browser-Speicher, kein Katalog, kein Protokoll, keine Aktion ohne Dialog.

## Bewegung

Bewegung ist nur Rückmeldung auf eine Handlung oder auf einen Zustandswechsel, den der Mensch
auslöste. Nie Dekoration, nie Dauerschleife außer dem Drehen des Ladesymbols.

- **Dauer**: Druck auf Knopf 100 bis 160 ms (`scale(0.98)` bei `:active`, **geplant (eigener PR)**; **Ist:** nur Farbwechsel), Farbwechsel 150 ms,
  Dialog und Menü ein 200 ms, aus 120 ms (aus schneller als ein). Nie über 300 ms.
- **Kurve**: `cubic-bezier(0.23, 1, 0.32, 1)` (ease-out); kein ease-in, kein `transition: all`,
  nur `transform`, `opacity` und Farben.
- **Anfangsbild**: Einblenden aus `opacity: 0` und `scale(0.97)`, nie aus `scale(0)`; Menüs wachsen
  vom Auslöser, Dialoge von der Mitte.
- **Nie animieren**: Tastaturbefehle, die Kommandopalette, Tabellenzeilen beim Sortieren, Zahlen
  beim Aktualisieren. Hover-Effekte nur mit `@media (hover: hover) and (pointer: fine)`.
- **`prefers-reduced-motion: reduce`**: alle Übergänge und Animationen dauern 0,01 ms (eine
  Wiederholung, kein sanftes Scrollen), das Ladesymbol steht still und der Text „Läuft …“ bleibt
  (Regel in `packages/ui/src/styles.css`). Das gilt für Deckkraft und Bewegung gleich.

## Bausteine

| Baustein | Wofür |
| --- | --- |
| Seitenleiste | acht Einträge in zwei Gruppen, jedes Ding hat ein Zuhause: **Betrieb** (Übersicht, Apps, Server, Kunden, Updates) und **Verwaltung** (Katalog, Protokoll, Einstellungen); Zähler nur, wo es etwas zu tun gibt (Übersicht: was Aufmerksamkeit braucht, Updates); unten das eigene Konto. Oben das Feld „Suchen“ (Abschnitt „Kommandopalette“). Installationen heißen „Apps“, die Manifeste „Katalog“; Seiten ohne eigenen Eintrag sind Reiter ihres Bereichs (Backups bei Apps, Ereignisse, Aufträge und Änderungen im Protokoll) und markieren ihn in der Seitenleiste |
| Seitenkopf | Titel 24/32, ein bis zwei Sätze, rechts die eine Hauptaktion (`teile/karte.tsx`) |
| Karte | Titel 16/24, Innenabstand aus der Skala; gruppiert zusammengehörige Dinge, nie verschachtelt |
| Reiter | Teile einer Seite (`Tabs`, der Reiter in der Adresse, wo man ihn verlinkt) oder eigene Seiten eines Bereichs als Links im selben Aussehen |
| Kennzahl | vier oben in der Übersicht, mit Badge, kleinem Diagramm (`teile/diagramme.tsx`: ein Segment je Server oder Backup, Anteile der Zustände als Balken, Fortschritt als Ring mit Prozent) und zwei Zeilen Erklärung; Zahl 24/32 mit Tabellenziffern; Farbe nur mit Bedeutung (ok, warn, destructive), das Diagramm wiederholt nur, was als Text dasteht, wie in Belegt |
| Tabelle | Kopf in `muted`, Zeile hover; Server-Gruppierung als graue Zwischenzeile; Zahlen rechtsbündig mit Tabellenziffern |
| Tabelle auf dem Handy | unter 768 px zeigen Apps, Server, Kunden und Backups eine Liste statt der Tabelle (`Liste` und `Eintrag` in `teile/tabelle.tsx`, Prop `liste` an `Tabelle`); ein Rahmen um die Liste, Trennlinien zwischen den Einträgen; je Eintrag Name (16/24, 600), darunter in eigener Zeile das Zustands-Badge, dann zwei Angaben als „Name: Wert“ (14/20); die ganze Zeile ein Verweis von mindestens 44 px, der Fokusring liegt um die Zeile; Apps nach Kunde oder Server mit Zwischenüberschrift (16/24, 600); Leerzustand wie die Tabelle; kein seitliches Scrollen. **Ist:** das Badge der Apps ist der Zustand in Worten (`ZustandWorte`), nicht das umrandete `Zustand`, weil dessen `nowrap` lange Gründe aus der Zeile drückt; die übrigen Tabellen (Reiter, Updates, Einstellungen) scrollen auf dem Handy seitlich in ihrem Rahmen, die Seite nie |
| Zustands-Badge | umrandet, Symbol in Zustandsfarbe, Text grau (Abschnitt „Zustände und Meldungen“) |
| Badge | gefüllt, nur Zähler und Marker |
| Hinweis-Kasten | **geplant (eigener PR)**: vier Töne; **Ist** `Hinweisbox` mit zwei |
| Speicherleiste | am Fuß eines Formulars fest sichtbar (`sticky`), links der Speicherstand, rechts „Verwerfen“ und „Speichern“ (Hauptaktion); unter 768 px zwei Zeilen: oben der Speicherstand, darunter beide Knöpfe je halbe Breite, mit sicherem Rand unten (`env(safe-area-inset-bottom)`, wirkt erst mit `viewport-fit=cover`); Zielgröße 44 px bei Touch (`teile/speicherleiste.tsx`) |
| Dialog | Titel, ein Satz in Text 14/20 `foreground`, was passiert; Felder; Grund; Abbrechen und Hauptaktion; Stufen siehe oben |
| Toast | nur Bestätigungen, ein Toast zugleich |
| Prüfzeile | Symbol, Name, Detail, Zustandswort (In Ordnung, Warnung, Störung, Unbekannt) |
| Kommandopalette | eine Suche über Seiten, Apps, Server, Kunden und die Aktionen, die ein Manifest anbietet; ein Treffer öffnet die Seite oder den Dialog der Aktion und führt nie selbst etwas Schreibendes aus (Abschnitt „Kommandopalette“) |

## Sprache

Deutsch in der Oberfläche, Englisch über Paraglide; kurze Sätze, Zahlen mit Einheit, Daten als
TT.MM.JJJJ, Zeiten in `Europe/Berlin`. Angesprochen wird mit „du“ (**Ist:** zwei Texte in `messages/de.json` siezen noch).

- **Knöpfe tragen ein Verb**, bei Unklarheit mit Ziel: „Server hinzufügen“, „Neu starten“,
  „Backup anlegen“. Nie „OK“, „Ja“, „Nein“, „Absenden“; „Weiter“ nur in Schrittfolgen. Eine Aktion
  heißt überall gleich; das Hauptwort („Neustart“) benennt das Ereignis, nicht den Knopf. **Ist:**
  ein Knopf heißt „Neustart“ statt „Neu starten“.
- **Eine Fehlermeldung sagt was, warum, was tun**: „Belegt bei Studio Lind ließ sich nicht neu
  starten. Der Server meldet: Platte voll. Gib Platz auf Server 3 frei und versuche es erneut.“
  Ist die Ursache unbekannt, steht das da, mit dem nächsten Schritt („Sieh ins Protokoll“).
- **Eine Bestätigung sagt, was geschah, und wo**: „Neustart für Haben bei Studio Lind angelegt.“
- **Titel in Satzschreibweise**, ohne Punkt; Sätze mit Punkt. Kein Ausrufezeichen, keine
  Großbuchstaben als Ruf, kein Emoji, kein „Oops“, keine Schuld beim Menschen („Du hast …“).
- **Zustandswörter fest**: In Ordnung, Warnung, Störung, Unbekannt (**Ist:** Grün, Gelb, Rot).
  „Läuft“ heißt nur „Vorgang in Arbeit“ (info); „In Ordnung“ heißt nie „läuft“. **Ist:** „Alles
  andere läuft“ kommt als Text vor.
- **Diagramme**: „In Ordnung“ ist `foreground`, nur Abweichungen sind farbig. **Ist:** so in den
  Segmenten (`teile/diagramme.tsx`); die Tagesbalken färben „In Ordnung“ noch mit `bg-ok`.
- **Abkürzungen** nur, wenn das Glossar sie erklärt; Einheiten ausgeschrieben oder üblich (MB, %, h,
  Min.). Relative Zeit immer mit der genauen Zeit daneben.

## Quellen

Originale, keine Blogs.

- Massimo Vignelli: *The Vignelli Canon* (2010).
- Dieter Rams: *Zehn Thesen für gutes Design* (ab den 1970er Jahren; Braun und Vitsoe).
- Josef Müller-Brockmann: *Rastersysteme für die visuelle Gestaltung* (Niggli, 1981).
- Otl Aicher: *Die Welt als Entwurf* (Ernst & Sohn, 1991); Piktogramme der Olympischen Spiele
  München 1972.
- Don Norman: *The Design of Everyday Things* (überarbeitete Ausgabe, 2013).
- Edward Tufte: *The Visual Display of Quantitative Information* (2. Ausgabe, 2001).
- Gesetze: Hick (1952), Fitts (1954), Miller (1956), Doherty und Thadani (IBM, 1982); die
  Schwellenwerte sind Faustregeln, im Zweifel am Bildschirm prüfen.
- W3C: Web Content Accessibility Guidelines (WCAG) 2.2, insbesondere 1.4.1 Benutzung von Farbe,
  1.4.3 Kontrast, 2.1.1 Tastatur, 2.2.1 Zeitbegrenzung, 2.5.8 Zielgröße, 3.3.1 Fehlererkennung, 3.3.3
  Fehlerempfehlung, 3.3.4 Fehlervermeidung.
- W3C: WAI-ARIA Authoring Practices Guide, Muster Combobox (mit Listbox) und Listbox mit Gruppen.

## Offene Vermerke

Jede Zeile ist ein geplanter Baustein-PR; mit ihm verschwindet sein **Ist** oder **geplant** oben.

- [ ] Schwere aus `daten/bewertung.ts` in allen Ansichten, Zustandswörter statt Grün, Gelb, Rot
- [ ] Hinweis-Kasten in vier Tönen
- [x] Speicherstand und Speicherleiste
- [ ] Feldfehler mit `aria-describedby`
- [ ] Fehlerseite
- [ ] Dialog: Beschreibung 14/20, drei Zeilen und Fokus bei Stufe 3
- [ ] Toast: ein Toast, 8 s, Fehler bleiben
- [x] Tabelle auf dem Handy
- [ ] „Zu tun“ vor den Kennzahlen
- [ ] Trefferfläche 44 px mit Touch
- [ ] Rohcodes nur im Reiter Technik
- [ ] Mehrschritt-Abläufe, Sitzungsablauf-Hinweis, „Zu tun“ auf fünf Einträge
- [ ] Schrift: Kartentitel 16/24, Feldbeschriftung 14/20, Kennzahl 24/32, kein `uppercase`
- [ ] Abstandsskala ohne halbe Stufen; Sie-Texte in `messages/de.json`
- [x] Kommandopalette
- [ ] Druck-Rückmeldung `scale(0.98)`
