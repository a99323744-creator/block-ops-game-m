# BLOCK OPS Multiplayer Upgrade

## Multiplayer fixes and additions

1. **Authoritative respawn event fixed**
   - The server broadcasts `game:respawn`.
   - The browser client previously listened for `player:respawn`.
   - The client now handles `game:respawn`, resets death state, movement state, camera-related player state, health, and clears the red vignette/death screen.
   - The local countdown is display-only in multiplayer; the server remains responsible for the actual respawn.

2. **Fullscreen**
   - F11 toggles fullscreen through the browser Fullscreen API.
   - Pause menu includes a Fullscreen action.
   - Settings fullscreen control uses the same handler.

3. **Create server from the Multiplayer screen**
   - Added server name, port, player limit, score limit, and match duration settings.
   - `start-all.bat` starts a loopback-only local server manager and the game client.
   - The manager launches the authoritative server as a child process and forwards server logs to its CMD window.
   - The host can join the server at `127.0.0.1`.
   - The manager is restricted to loopback requests and known local game origins; it is not exposed to LAN clients.

4. **Scoreboard ping**
   - TAB scoreboard includes a PING column.
   - Server ping values are measured using WebSocket ping/pong control frames rather than trusting client-reported latency.
   - The client also retains its own application-level RTT for the local player.

5. **Pause loadout**
   - Pause menu now includes LOADOUT.
   - Saving while online submits the loadout to the authoritative server.
   - The server queues it for the next spawn (or applies it during the initial spawn grace period).
   - The browser switches to the saved local weapon models when the server respawns the player.

## Server hardening

- HTTP static-file path containment now uses `path.relative` instead of a vulnerable string-prefix check.
- Client-reported ping is no longer used as the server's scoreboard ping.
- Existing packet validation, per-message rate limiting, anti-cheat movement checks, authoritative combat, reconnect handling, and slow-client protection are retained.

## Validation performed in this environment

- `node --check` passed for every JavaScript file under `src/` and the server source tree.
- Direct unit checks passed for config loading, packet validation, anti-cheat movement bounds, and ray/AABB hit testing.
- Full multiplayer integration tests and Vite production build were **not run** here because the npm registry dependency download timed out and the `ws` dependency was not available in this environment.
- A two-computer LAN test is still required after installing dependencies on the target Windows PC.
