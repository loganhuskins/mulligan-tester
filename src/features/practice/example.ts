import type { Setup } from "./engine";
export const defaults: Setup = {
  name: "",
  deck: "",
  plan: "",
  format: "Standard",
  count: 12,
  position: "mixed",
  matchups: "",
  order: "",
  start: "7",
  seed: "",
};
export const example: Setup = {
  ...defaults,
  name: "Izzet tempo",
  format: "Modern",
  deck: `4 Dragon's Rage Channeler
4 Monastery Swiftspear
4 Delver of Secrets
4 Lightning Bolt
4 Consider
4 Preordain
4 Counterspell
4 Spell Pierce
4 Unholy Heat
4 Expressive Iteration
4 Spirebluff Canal
4 Steam Vents
4 Scalding Tarn
4 Island
4 Mountain

Sideboard
3 Negate
3 Pyroclasm
3 Abrade
3 Tormod's Crypt
3 Blood Moon`,
  plan: `[Control]
+3 Negate
+2 Blood Moon
-4 Unholy Heat
-1 Lightning Bolt

[Aggro]
+3 Pyroclasm
+3 Abrade
-4 Spell Pierce
-2 Counterspell`,
};
