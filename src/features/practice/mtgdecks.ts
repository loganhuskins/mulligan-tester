import { connect } from "node:http2";
import { load } from "cheerio/slim";
import { metagameSchema } from "./metagame.ts";
import { metagameUrl } from "./formats.ts";

export function parseMetagame(format: string, html: string) {
  const start = html.search(/<table\b[^>]*\bid=["']allArchetypes["']/i);
  // The HTML parser repairs unfinished tags. Reject a truncated table before it does.
  if (start < 0 || !html.includes("</table>", start)) return undefined;
  const $ = load(html);
  // The unfiltered page covers 60 days. A redirect or a challenge must not replace a good file.
  if (
    $("h1").text().trim() !== "MTG " + format + " Decks" ||
    $("#range-picker option[selected]").attr("value") !== "last-30-days"
  )
    return undefined;

  const decks = [];
  for (const row of $("#allArchetypes tr:has(td)").toArray()) {
    const name = $(row).find("strong a").text().trim();
    // Mobile rounds to an integer. Trend and win rate also contain percentages.
    const share = $(row).find(".meta-share.hidden-xs").text().trim();
    if (!name || !/^\d+(?:\.\d+)?%$/.test(share)) return undefined;
    if (name.toLowerCase() !== "rogue" && parseFloat(share) > 0) {
      decks.push({ name, share: parseFloat(share) });
    }
  }
  decks.sort((a, b) => b.share - a.share);
  const snapshot = metagameSchema.safeParse({
    format,
    fetchedAt: new Date().toISOString(),
    decks: decks.slice(0, 20),
  });
  return snapshot.success ? snapshot.data : undefined;
}

export async function fetchMetagame(format: string) {
  const url = new URL(metagameUrl(format));
  const client = connect(url.origin);
  try {
    const html = await new Promise<string>((resolve, reject) => {
      const request = client.request(
        {
          ":path": url.pathname,
          "user-agent":
            "Mulligan/1.0 (personal practice; +https://github.com/loganhuskins/mulligan-tester)",
          accept: "text/html",
        },
        { signal: AbortSignal.timeout(20000) },
      );
      client.on("error", reject);
      request.on("error", reject);
      request.on("response", (headers) => {
        if (headers[":status"] !== 200 || !headers["content-type"]?.startsWith("text/html")) {
          reject(new Error("Unexpected MTGDecks response: " + String(headers[":status"])));
        }
      });
      let body = "";
      request.setEncoding("utf8");
      request.on("data", (chunk: string) => {
        body += chunk;
        if (body.length > 4_000_000) request.destroy(new Error("Oversized MTGDecks response"));
      });
      request.once("end", () => {
        if (!request.aborted && !request.rstCode) resolve(body);
      });
      request.once("close", () => reject(new Error("Incomplete MTGDecks response")));
      request.end();
    });
    return parseMetagame(format, html);
  } finally {
    client.destroy();
  }
}
