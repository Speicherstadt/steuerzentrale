# Hinweise für Coding-Agenten

Steuerzentrale: zeigt, ob die selbst betriebenen Dienste eines Betreibers laufen, und meldet sich, wenn nicht. Sie prüft
jeden Dienst von außen und nimmt Meldungen der Server entgegen. **Sie zeigt nur an**: Auf einem Server etwas auszulösen,
zu installieren oder zu ändern gehört nicht hierher. So wenig Code wie nötig. Open Source (AGPL), Beiträge unter dem DCO.

Die Regeln stehen einmal, in [`docs/mitwirken.md`](docs/mitwirken.md) (Beitragen) und
[`docs/entwicklung.md`](docs/entwicklung.md) (Bauen), auf Deutsch, für Menschen und Agenten. Diese Datei sagt, wo was
steht und was nie passieren darf. Sie gilt für jeden Agenten; `CLAUDE.md` verweist nur hierher. Vor dem Start die
Abschnitte lesen, die die Änderung berühren.

## Wo was steht

| Was | Wo |
| --- | --- |
| Aussehen und Verhalten der Oberfläche | `DESIGN.md` |
| Format der Meldung eines Servers | `docs/meldung.md` |
| Umgebung, Befehle, Konventionen, Besonderheiten, Quellen | `docs/entwicklung.md` |
| Pull Request, Review, wer mergt, was CI und PR-Regeln prüfen | `docs/mitwirken.md` |
| Laufzeit-Pakete, die ein Workspace nutzen darf, mit Grund | `allowed-dependencies.json` |

Die Doku liegt in `docs/`, nur auf Deutsch. Links in README und Doku zeigen auf die Website
(<https://speicherstadt.org/steuerzentrale/>), nicht auf `docs/*.md`.

## Skills

Weitere aus der Werkbank: `sicherheitsmeldungen` (private Meldungen über GitHub finden und beheben).

Weitere aus der Werkbank: `funde-sichten` (ob aus einem Nebenfund ein Issue wird).

Weitere aus der Werkbank: `sicherheit-pruefen` (Lücken mit Angriffstest belegen, parallel zu `tdd-review` oder als Audit).

Die Schritte für wiederkehrende Aufgaben stehen in [`.agents/skills`](.agents/skills); jeder Agent folgt denselben
Dateien. Aus der [Werkbank](https://github.com/Speicherstadt/werkbank) (gleich in allen Projekten, Änderungen dort):
`beitrag` (Branch, Commits, Pull Request als Entwurf, dann Selbstprüfung und Review), `beitrag-pruefen` (gewollt,
Quellen, einfachste Lösung, Regeln), `doku-pruefen` (Review des Markdowns), `design-pruefen` (Oberfläche gegen `DESIGN.md`, Screenshots und Barrierefreiheit prüfen), `fork-pushen` (Push auf den Fork einer
anderen Person), `prs-abarbeiten` (alle offenen Pull Requests, vom einfachsten Merge an), `issue-schreiben`,
`board-pflegen` (das Board auf GitHub), `release`, `fehler-eingrenzen` (Ursache eines Fehlers über eine rote
Prüfung finden) und `vorhaben-klaeren` (einen Plan vor dem Bauen mit der Person durchfragen).
Aus diesem Projekt: `checks` (alle Prüfungen, auch E2E und Doku), `solid-2` (vor jeder Arbeit an
Solid-Code) und `tdd-review` (unabhängiges Review, ein Befund braucht einen fehlschlagenden Test; die eigene Fassung
der Steuerzentrale statt der aus der Werkbank).

## Nie

- Der Zentrale einen Weg geben, auf einem Server etwas auszulösen oder Zugangsdaten eines Servers zu speichern.
- Ein Geheimnis außerhalb einer verschlüsselten Spalte speichern, über die API zurückgeben oder in ein Log schreiben
  (einzige Ausnahme: der einmalige Einrichtungscode für den ersten Inhaber, `docs/anmeldung.md`).
- Aus einer Aufgabe hier ein anderes Repository der Speicherstadt ändern.
- Tests auf einen echten Server oder echte Kundendaten richten; einen Test oder ein Gate überspringen, abschwächen
  oder löschen, um grün zu werden; einen übersprungenen Test als bestanden melden.
- Eine Laufzeit-Abhängigkeit ohne Eintrag mit Grund in `allowed-dependencies.json` hinzufügen, mit einer Version, die
  nicht exakt ist oder außerhalb von `major` des Eintrags liegt, oder ein Paket aus dessen `forbidden`-Liste
  (`bun add` mit Version: `docs/entwicklung.md`, Abhängigkeiten). Jede neue Abhängigkeit erst nach dem Versuch mit
  eigenem Code und mit dem Grund je Paket unter „## Neue Abhängigkeiten“ im Pull Request.
- Auf `main` pushen (Ausnahme: Reparatur eines roten `main` durch oder auf Anweisung des Maintainers), Commits von
  Beitragenden umschreiben, eigenen Code reviewen. Mergen nur der Maintainer oder ein Collaborator mit dessen Zustimmung;
  eine sicherheitsrelevante Änderung nie ohne das unabhängige Review
  (`docs/mitwirken.md`, Review).
- Issues und Pull Requests ohne Auftrag anlegen oder kommentieren.
- Prozesse oder Container der Nutzerin oder des Nutzers stoppen; `sudo` umgehen. Befehle als root (`sudo`, `pkexec`)
  auf ihrem Rechner führen sie selbst aus; in Workflows der CI ist `sudo` erlaubt.

## Bei jeder Änderung

Mitziehen, was die Änderung berührt, im selben Pull Request, und nur das:

- die Tests: Vitest neben dem Code, Datenbank-Tests neben dem Modul, Playwright für das, was ein Nutzer tut (Desktop und `@phone`); ein Bugfix beginnt mit einem fehlschlagenden
  Test;
- die Doku in `docs/`, die es beschreibt, kurz und für Menschen; `docs/meldung.md` bei jeder Änderung am Format;
- `README.md`, wenn eine Funktion, die Nutzer sehen, dazukommt, sich ändert oder wegfällt;
- die Texte in `messages/de.json` und `messages/en.json`;
- die Demodaten in `apps/web/src/demo/`, wenn sich die API ändert;
- nach einer Änderung am Aussehen die Screenshots: Sie laufen nach dem nächsten Release von selbst; wer sie eher
  braucht: **Actions → Update screenshots → Run workflow**. Danach die neuen Bilder ansehen.

Dazu: jede berührte Datei sauberer hinterlassen, ohne das Verhalten zu ändern, und unter „Aufgeräumt“ nennen; Issues
mit `Umgesetzt #…` oder `Refs #…`, nie `Closes`/`Fixes`; Prüfungen grün vor jedem Push (Skill `checks`),
übersprungene nennen, danach die CI prüfen; die Beschreibung des Pull Requests wird die Squash-Nachricht und wird bei
jedem Push nachgezogen, der etwas daran ändert. Das unabhängige Review durch einen eigenen Agenten (`tdd-review` für
Code, `doku-pruefen` für Markdown) nach `docs/mitwirken.md`, Review.

## Arbeitsweise

- Sprache: Code, Kommentare und Commits auf Englisch; `README.md` und die Doku auf Deutsch; die Oberfläche über
  Paraglide mit `messages/de.json` und `messages/en.json`.
- Funktional, keine Klassen; Clean Code, Technik und die Grenzen für Dateien und Funktionen nach
  `docs/entwicklung.md`, Konventionen. Dort stehen auch die Besonderheiten (Rechte, Schreiben, Geheimnisse,
  Adressen, Zeiten); vor einer Änderung daran lesen.
- Details stützen sich auf Quellen, nicht auf das Gedächtnis (`docs/entwicklung.md`, Quellen); wo eine Quelle ein Detail
  entscheidet, steht sie im Kommentar oder im Test.
- Die Oberfläche ist Solid 2.0, dessen API sich stark von 1.x unterscheidet: vor jeder Arbeit an Solid-Code den Skill
  `solid-2` laden.
- Für Tests andere Ports nehmen; sie stehen im Skill `checks`.
- Fremde, nicht committete Änderungen gehören jemand anderem (oft einem anderen Agenten): beim eigenen Umfang bleiben.
