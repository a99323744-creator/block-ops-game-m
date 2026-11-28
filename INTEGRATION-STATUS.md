# Integration status

This archive contains the browser game and standalone authoritative LAN server.

## Current integrated features
- LAN multiplayer join with player name, IP, port, and team preference.
- Team Deathmatch with server-authoritative health, ammo, weapon selection, hits, kills, scores, respawns, and match flow.
- Remote player movement interpolation.
- Reconnect handling and player roster.
- Respawn event-name mismatch corrected (`game:respawn`).
- F11 and Pause fullscreen action.
- Pause-screen loadout editing with server-side next-respawn application.
- TAB scoreboard ping column using server-measured WebSocket ping.
- In-game Create/Host Server UI through a loopback-only local manager.

## Start
Run `start-all.bat`, then open `http://localhost:5173`.
The manager window stays open and hosts server logs. Create a server from Multiplayer.

## Verification limits
JavaScript syntax and selected server unit checks passed. Full `npm test`, Vite build, and physical two-PC LAN verification remain to be run on a machine with dependencies installed.
