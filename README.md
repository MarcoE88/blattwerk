# Blattwerk – RSS-Reader mit E-Reader-Gefühl

Eine Web-App (PWA) für das iPhone: Feeds abonnieren und Artikel lesen wie auf einem E-Book-Reader.
Kein App Store und kein Mac nötig. Alle Daten bleiben auf dem Gerät.

## Funktionen
- RSS, Atom und RDF; Feeds per Webseiten-Adresse finden; OPML Import/Export
- Leseansicht mit Serifenschriften (New York, Iowan, Charter, Palatino, Georgia), Initiale, Blocksatz mit Silbentrennung
- Themen: Papier, Sepia, Dämmerung, Nacht (echtes Schwarz), Automatisch
- Blättern wie im E-Reader (Tippen links/rechts oder Wischen) oder klassisch scrollen
- Schriftgröße, Zeilenabstand und Ränder einstellbar; Lesefortschritt wird gemerkt
- Volltext: Liefert ein Feed nur einen Anriss, wird der Artikel von der Webseite geholt (Mozilla Readability)
- Merkliste, Ungelesen-Filter, offline lesbar (einmal geladene Artikel)

## Auf dem iPhone installieren
1. Die Adresse der App in **Safari** öffnen.
2. Unten auf **Teilen** (Quadrat mit Pfeil) tippen.
3. **Zum Home-Bildschirm** wählen → **Hinzufügen**.
4. Blattwerk startet jetzt vom Home-Bildschirm im Vollbild, ohne Safari-Leisten.

## Hinweis zu CORS
Browser dürfen fremde Feeds nicht direkt laden. Blattwerk versucht es erst direkt und nutzt sonst
öffentliche Proxys (allorigins, corsproxy.io, codetabs). Für mehr Zuverlässigkeit kann ein eigener,
kostenloser Proxy eingerichtet werden: siehe `proxy/cloudflare-worker.js`.

## Hosting
Reine statische Dateien – läuft auf GitHub Pages, Netlify, Cloudflare Pages o. ä. (HTTPS nötig).

Lizenz Drittsoftware: `vendor/Readability.js` © Mozilla, Apache-2.0.
