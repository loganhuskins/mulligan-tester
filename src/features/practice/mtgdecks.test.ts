import { expect, it } from "vitest";
import { parseMetagame } from "./mtgdecks";

const row = (
  name: string,
  share: string,
) => `<tr><td><strong name="${name}"><a>${name}</a></strong></td>
<td><b class="meta-share visible-xs">11%</b><b class="meta-share hidden-xs">${share}%</b></td>
<td>+4.51%</td><td>54%</td></tr>`;

const range =
  '<select id="range-picker"><option value="last-30-days" selected="selected">Last 30 days</option></select>';
const body = [
  row("Smaller", "0.15"),
  row("Rogue", "13.51"),
  row("Big &amp; Red", "10.64"),
  ...Array.from({ length: 19 }, (_, i) => row("Deck " + i, "2.45")),
].join("");
const page = `<h1>MTG Standard Decks</h1>${range}<table id="allArchetypes">${body}</table>`;

it("takes the 20 largest named 30-day shares, independent of mobile rounding, win rates and the Rogue group", () => {
  const snapshot = parseMetagame("Standard", page);
  expect(snapshot?.decks).toHaveLength(20);
  expect(snapshot?.decks[0]).toEqual({ name: "Big & Red", share: 10.64 });
  expect(snapshot?.decks[19]).toEqual({ name: "Deck 18", share: 2.45 });
});

it.each([
  page.replace("last-30-days", "last-60-days"),
  page.replace("Standard", "Modern"),
  page.replace("10.64%", "10.64"),
  page.replace("10.64%", "N/A"),
  page.replace("</table>", ""),
  "<table></table>" + page.replace("</table>", ""),
  page.replace("Big &amp; Red</a>", "Deck 0</a>"),
  "<h1>Just a moment...</h1>",
])("rejects an unrelated, incomplete or malformed page", (html) => {
  expect(parseMetagame("Standard", html)).toBeUndefined();
});
