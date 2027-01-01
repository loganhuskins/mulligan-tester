export const metagameFormats = [
  "Standard",
  "Pioneer",
  "Modern",
  "Legacy",
  "Vintage",
  "Pauper",
  "Historic",
  "Timeless",
];

export function metagameUrl(format: string) {
  return "https://mtgdecks.net/" + encodeURIComponent(format) + "/metagame:last-30-days";
}

export const week = 7 * 24 * 60 * 60 * 1000;
