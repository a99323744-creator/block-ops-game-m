# BLOCK OPS – Menu Exit & Weapon Model Update

## Changes in this update

- Added an **EXIT GAME** button to the main menu. It requests the browser to close the game tab; browsers generally block scripts from closing tabs they did not open, so a clear close-tab notification is shown as a fallback.
- Added a separate blocky first-person viewmodel shape for each of the 15 weapons introduced in the previous weapon expansion.
- Kept the five original weapon viewmodels (`ar`, `sniper`, `shotgun`, `smg`, `pistol`) on their original model-building branches without changing their geometry.
- The new weapon silhouettes vary by receiver, barrel length, stock, magazine shape/position, sight, and weapon-specific details. Existing muzzle flash and magazine animation hooks remain connected.

## Validation

- `node --check src/game/weapons.js` passed.
- `node --check src/game/game.js` passed.
- A full Vite production build could not be completed in this environment because the local dependency installation did not provide the Vite executable (`vite: not found`). Run `npm install` and `npm run build` locally before publishing.

## Run

```bash
npm install
npm run dev
```
