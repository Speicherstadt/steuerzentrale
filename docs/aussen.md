---
title: Prüfung von außen und Verfügbarkeit
description: >-
  Wie die Steuerzentrale jeden Dienst jede Minute über seinen öffentlichen Namen prüft (DNS, Zertifikat, Verbindung,
  Antwort) und daraus die Verfügbarkeit je Monat zählt.
---

# Prüfung von außen und Verfügbarkeit

Jede Minute ruft die Zentrale jeden Dienst so auf wie ein Besucher:

1. **DNS**: Sie fragt die Nameserver nach A und AAAA. Jede Adresse muss öffentlich sein, sonst endet die Prüfung hier;
   so führt ein Eintrag nie ins eigene Netz.
2. **TLS**: Sie verbindet sich auf Port 443 mit der ersten Adresse und prüft das Zertifikat gegen den Namen.
3. **Antwort**: Sie ruft den Pfad an derselben Adresse ab. Status 200 bis 399 ist gesund; Weiterleitungen folgt sie nicht.

Der erste Schritt, der scheitert, ist der angezeigte Grund. Ist die letzte Prüfung älter als drei Minuten, ist der Stand
unbekannt, nicht gut.

Damit die Prüfung etwas aussagt, läuft die Zentrale auf einem anderen Server als die Dienste.

## Verfügbarkeit

Die Verfügbarkeit ist der Anteil der Prüfungen, bei denen der Dienst erreichbar war, je Kalendermonat (Europe/Berlin).
Minuten ohne Prüfung zählen nicht, weder dafür noch dagegen. Die Zählung bleibt 13 Monate.
