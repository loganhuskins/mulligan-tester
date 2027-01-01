import { getCardInfo, type Catalog, type CardInfo } from "./card-info";

const landArt: Record<string, number> = { R: 0, U: 1, G: 2, W: 3, B: 4 };
const hues: Record<string, number> = { R: 0, U: 216, G: 137, W: 42, B: 282 };
const tileHues = [0, 216, 137, 42, 282, 215, 0, 216, 137];

// The illustration hints at the type. The ink color follows the card's color.
function illustration(info: CardInfo | undefined, name: string) {
  const color = info?.colors[0] ?? "";
  const hash = new TextEncoder().encode(name).reduce((sum, byte) => sum + byte, 0);
  if (!info) return hash % 9;
  if (info.type.includes("Land")) return landArt[color] ?? 5;
  if (info.type.includes("Creature")) return hash % 2 === 0 ? 6 : 8;
  if (info.type.includes("Instant")) return 7;
  if (info.type.includes("Sorcery")) return hash % 2 === 0 ? 4 : 0;
  return 5;
}

function artwork(info: CardInfo | undefined, name: string) {
  const tile = illustration(info, name);
  const color = info?.colors[0] ?? "";
  const base = tileHues[tile] ?? 0;
  const rotation = (hues[color] ?? base) - base;
  return {
    backgroundPosition: (tile % 3) * 50 + "% " + Math.floor(tile / 3) * 50 + "%",
    filter: rotation ? "hue-rotate(" + rotation + "deg)" : undefined,
  };
}

export function Card({ name, catalog }: { name: string; catalog: Catalog }) {
  const info = getCardInfo(name, catalog);
  const cost = info?.cost.match(/[^{}]+/g) ?? [];
  return (
    <span className="face">
      <span className="art" aria-hidden="true" style={artwork(info, name)} />
      <span className="card-copy">
        <span data-testid="card-name" className="card-name">
          {name}
        </span>
        {info && (
          <span className="card-facts">
            <span className="card-type">{info.type}</span>
            <span className="mana">
              {cost.map((symbol, i) => (
                <span key={i} data-color={symbol}>
                  {symbol}
                </span>
              ))}
            </span>
          </span>
        )}
      </span>
    </span>
  );
}
