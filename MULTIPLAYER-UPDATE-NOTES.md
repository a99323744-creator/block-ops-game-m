# BLOCK OPS Multiplayer Update

This update is limited to the LAN multiplayer client and server. Single-player gameplay logic and balancing are left unchanged.

## Included
- Added server-authoritative health and ammo pickup collection for LAN matches.
- Pickup availability is synchronized to all connected players and pickups return after 30 seconds.
- The server validates pickup index, player position, player life state, and reward eligibility before granting health/ammo.
- Multiplayer loadout selection now displays a card grid with a dedicated SVG image for every weapon; selecting a card updates the saved selection.
- Multiplayer equipment is now a harmless smoke canister. It uses the server's existing smoke equipment definition (zero damage); the server broadcasts its smoke effect to all clients.

## Verification
- JavaScript syntax checks passed for the edited client and server modules.
- Custom Node checks passed for server-side health/ammo pickup rewards and pickup packet validation.
- The bundled server test suite could not be run in this environment because the `ws` dependency was not installed; dependency installation timed out. Run `npm install` in `BLOCK-OPS-LAN-SERVER` before running `npm test` there.
