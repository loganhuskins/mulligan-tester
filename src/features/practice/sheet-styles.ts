// The downloaded file contains the same layout as the in-app review, with no runtime.
export const cardStyles = `
.face {display:flex;flex-direction:column;height:100%;background:#fff;border-radius:10px;overflow:hidden;text-align:left;min-width:0}
.art {display:block;aspect-ratio:1;background-color:#edf0f4;background-size:303% 303%;width:100%;flex:none}
.card-copy {padding:11px;display:flex;flex:1;gap:10px;flex-direction:column;justify-content:space-between;min-width:0}
.card-name {font-size:15px;line-height:1.2;font-weight:700;letter-spacing:-.28px;overflow-wrap:anywhere}
.card-facts {display:flex;flex-direction:column;gap:6px}
.card-type {font-size:11px;color:#4b596f;font-weight:550}
.mana {display:flex;flex-wrap:wrap;gap:2px}
.mana:empty {display:none}
.mana span {border-radius:16px;min-width:16px;padding:0 3px;text-align:center;font:600 10px/16px Arial,sans-serif;background:#e6e8ea;color:#344158}
.mana [data-color=U]{background:#c7e4fa;color:#09416a}
.mana [data-color=R]{background:#ffd2c5;color:#96290d}
.mana [data-color=B]{background:#e0d4ed;color:#402257}
.mana [data-color=G]{background:#bee6d0;color:#0b4e33}
.mana [data-color=W]{background:#ffedb5;color:#654508}
`;

export const sheetStyles = `
.sheet{max-width:1080px;margin:auto;color:#152844;font:15px/1.5 "DM Sans Variable",Arial,sans-serif;overflow-wrap:anywhere}
.sheet>header{background:#142949;color:white;padding:26px 28px;border-radius:14px 14px 0 0}
.sheet h2{display:block;font:600 36px/1.2 "Fraunces Variable",Georgia,serif;letter-spacing:-1px;margin:8px 0}
.sheet .kicker,.turn-label{font-size:11px;letter-spacing:1.5px;text-transform:uppercase;font-weight:700}
.sheet .seed{text-transform:none;white-space:pre-wrap}
.sheet .kicker{color:#c7d9ff}
.sheet p{margin:5px 0 0}
.sheet .feedback{font-size:13px;color:#e0e8f6;margin-top:12px}
.sheet .lists,.sheet article{border:1px solid #dce0e6;background:white;border-radius:14px;margin:18px 0}
.sheet .lists{margin:0;border-radius:0 0 14px 14px;padding:22px 28px;display:flex;gap:22px;flex-wrap:wrap}
.sheet .lists section{flex:1 1 220px;min-width:0}
.sheet h3{margin:0;font:bold 17px/1.35 "DM Sans Variable",Arial,sans-serif}
.sheet pre{margin:9px 0 0;white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.55 "Liberation Mono",monospace}
.sheet article{padding:20px 24px}
.sheet article>header,.sheet .verdict{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px 16px}
.sheet article>header{color:#24439a;padding-bottom:14px;border-bottom:1px solid #dce0e6;font-size:14px;font-weight:600}
.sheet .turn{padding-top:15px;break-inside:avoid}
.sheet .turn+.turn{margin-top:16px;border-top:1px dashed #ced5df}
.sheet .turn-label{color:#5c6c82;margin-bottom:8px}
.sheet .spread{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px}
.sheet .face{border:1px solid #dce0e6;border-radius:7px}
.sheet .art{aspect-ratio:2/1;background-size:304% auto}
.sheet .card-copy{padding:8px}
.sheet .card-name{font-size:13px}
.sheet .card-facts{gap:4px}
.sheet .card-type{font-size:10px}
.sheet .verdict{margin-top:12px;justify-content:start;font-size:14px}
.sheet .verdict b{color:#126346;background:#e4f6ed;padding:4px 10px;border-radius:6px}
.sheet .verdict .red{color:#aa341d;background:#fff0e9}
.sheet .note{border-left:2px solid #b5c9f8;padding-left:10px;margin-top:12px;white-space:pre-wrap}
@media screen and (max-width:760px){
  .sheet>header,.sheet article,.sheet .lists{padding:16px}
  .sheet .spread{grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}
  .sheet .face{flex-direction:row;align-items:center}
  .sheet .art{width:30px;aspect-ratio:1;border-radius:4px;margin-left:4px}
  .sheet .card-copy{padding:6px;gap:4px}
  .sheet .card-name{font-size:12px}
  .sheet .card-type{display:none}
  .sheet h2{font-size:29px}
}
@page{size:auto;margin:13mm}
@media print{
  body,main.wrap{background:#fff!important;padding:0!important;margin:0!important;max-width:none!important}
  .nav,.review-tools,.prior,nextjs-portal{display:none!important}
  .sheet{font-size:10pt;print-color-adjust:exact;-webkit-print-color-adjust:exact}
  .sheet>header{background:white;color:#142949;border-bottom:2px solid #142949;padding:0 0 12px}
  .sheet .feedback,.sheet .kicker{color:#24439a}
  .sheet h2{font-size:22pt}
  .sheet h3{font-size:12pt;break-after:avoid}
  .sheet .lists{padding:10px 0;gap:12px;border:none;display:block;column-count:3;column-gap:18px}
  .sheet .lists section{margin-bottom:12px}
  .sheet pre{font-size:8.5pt;margin-top:4px}
  .sheet article{padding:12px;margin:12px 0;break-inside:avoid}
  .sheet article>header{break-after:avoid;padding-bottom:8px;font-size:10pt}
  .sheet .turn{padding-top:9px}
  .sheet .spread{gap:4px}
  .sheet .card-copy{padding:5px;gap:5px}
  .sheet .card-name{font-size:8.5pt}
  .sheet .card-type{font-size:7pt}
  .sheet .mana span{font-size:7pt;min-width:12px;line-height:12px}
  .sheet .verdict,.sheet .note{font-size:9pt;margin-top:6px}
}`;
