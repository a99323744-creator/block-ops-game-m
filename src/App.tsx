import { useEffect } from "react";
// @ts-ignore - plain JS game module
import { startGame } from "./game/game.js";

// The game renders into the static DOM defined in index.html (canvas, HUD, menus).
export default function App() {
  useEffect(() => {
    startGame();
  }, []);
  return null;
}
