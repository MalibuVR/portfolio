# Spielserver

Cloudflare Worker mit einem Durable Object pro Raum. Rollen werden nur hier verteilt, jedes Gerät bekommt nur, was es sehen darf.

- `src/game.js`: Regeln für Werwolf
- `src/mole.js` und `src/words.js`: Regeln und Wörter für Maulwurf
- `src/index.js`: Räume, Verbindungen, Zeit und Aufräumen
- Räume verschwinden drei Stunden nach der letzten Aktion oder zehn Minuten, nachdem während des Spiels alle weg sind.

Lokal starten: `npx wrangler dev`
