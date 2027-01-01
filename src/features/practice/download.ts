import atlas from "../../app/atlas.webp";
import { cardStyles, sheetStyles } from "./sheet-styles";

function asDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () =>
      typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new Error("Image unavailable")),
    );
    reader.addEventListener("error", () => reject(new Error("Image unavailable")));
    reader.readAsDataURL(blob);
  });
}

export async function downloadReview(sheet: HTMLElement, id: number) {
  // Only copy the document. App controls, unseen cards and other runs stay private.
  const copy = sheet.cloneNode(true);
  if (!(copy instanceof HTMLElement)) throw new Error("Missing review");
  for (const el of copy.querySelectorAll(".prior")) el.remove();
  const response = await fetch(atlas.src);
  const art = response.ok ? await asDataUrl(await response.blob()) : "";
  const doc = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Mulligan · Run ${id}</title>
<style>*{box-sizing:border-box}body{margin:0;background:#f7f7f3;padding:clamp(12px,3vw,40px)}h2,h3,p,pre{margin:0}
${cardStyles}
${sheetStyles}
.art{background-image:url("${art}")}</style></head><body>${copy.outerHTML}</body></html>`;
  const url = URL.createObjectURL(new Blob([doc], { type: "text/html;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "mulligan-review-" + id + ".html";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
