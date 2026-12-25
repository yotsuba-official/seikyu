/* 外注請求 — 請求書のPDF。紙（A4・mm単位）に描いて、画像としてPDFに入れる。2枚目からは日ごとの明細 */
(function () {
"use strict";
var GO = '"Zen Kaku Gothic New","Hiragino Sans","BIZ UDPGothic","Noto Sans CJK JP",Meiryo,sans-serif', MI = '"Shippori Mincho","Hiragino Mincho ProN","Yu Mincho","Noto Serif CJK JP",serif';
const N = v => Math.round(v).toLocaleString("ja-JP"), num = n => String(+(+n).toFixed(3)), K = 2067 / 210;
async function pages(v) {
  const out = [], l = 22, r = 188; let g, y, head = () => {};
  const all = JSON.stringify(v) + "請求書株式会社御中様発行日登録番号ご請求金額税込内容数量単価小計消費税出張食費合計日ごとの明細名前工事仕事早出残業深夜突発移動印夜勤時間0123456789¥,.%×（）年月火水木金土〜";
  await Promise.race([Promise.all(['500 20px "Shippori Mincho"', '600 20px "Shippori Mincho"', '400 20px "Zen Kaku Gothic New"', '700 20px "Zen Kaku Gothic New"'].map(f => document.fonts.load(f, all))), new Promise(k => setTimeout(k, 5000))]).catch(() => {});
  const page = () => { const c = document.createElement("canvas"); c.width = 2067; c.height = 2923; g = c.getContext("2d"); g.scale(K, K); g.fillStyle = "#fff"; g.fillRect(0, 0, 210, 297.1); out.push(c); y = 24; };
  const T = (t, px, py, mm, o = {}) => { t = String(t); g.font = `${o.w || 400} ${mm}px ${o.m ? MI : GO}`; g.fillStyle = o.c || "#1a1a1a"; g.textAlign = o.a || "left"; if (o.cut) while (t.length > 1 && g.measureText(t).width > o.cut) t = t.replace(/…$/, "").slice(0, -1) + "…"; g.fillText(t, px, py); };
  const H = (x1, x2, py, w = .15, col = "#bbb") => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x1, py); g.lineTo(x2, py); g.stroke(); };
  const room = h => { if (y + h > 279) { page(); head(); } };
  page();
  T("請　求　書", 105, 34, 8.5, { a: "center", m: 1, w: 500 });
  T(v.us + "　御中", l, 52, 5.2, { m: 1, w: 600 }); H(l, 112, 54.5, .25, "#1a1a1a"); T(v.period, l, 61, 3.4, { c: "#444" });
  T("発行日　" + v.issued, 128, 52, 3.4, { c: "#444" }); T(v.name, 128, 59, 4.2, { w: 700, cut: 60 }); if (v.reg) T("登録番号　" + v.reg, 128, 65, 3.2, { c: "#444" });
  g.fillStyle = "#f1f5f1"; g.fillRect(l, 74, r - l, 15); T("ご請求金額（税込）", l + 5, 83.2, 3.7); T("¥" + N(v.all), r - 5, 84, 7.4, { a: "right", w: 700 });
  y = 99;
  head = () => { T("内容", l + 1, y, 3, { c: "#666" }); [["数量", 118], ["単価", 150], ["金額", r - 1]].forEach(a => T(a[0], a[1], y, 3, { a: "right", c: "#666" })); H(l, r, y + 2.2, .25, "#1a1a1a"); y += 8; };
  head();
  const grp = (n, no) => { room(18); y += 2; T(n, l + 1, y, 3.6, { w: 700, cut: 125 }); if (no) T(no, r - 1, y, 3, { c: "#666", a: "right" }); H(l, r, y + 2, .2, "#999"); y += 7; };
  const row = (a, b, d, e) => { room(7); T(a, l + 1, y, 3.5, { cut: 75 }); T(b, 118, y, 3.5, { a: "right" }); T(d, 150, y, 3.5, { a: "right" }); T(e, r - 1, y, 3.5, { a: "right" }); H(l, r, y + 2, .1, "#ddd"); y += 6.4; };
  v.jobs.forEach(j => { grp(j.name || j.no || "（工事の名前なし）", j.no); j.lines.forEach(k => row(k.kind, num(k.q) + k.u, N(k.p), N(k.a))); });
  if (v.ex.length) { grp("そのほか"); v.ex.forEach(e => row(e.t, "", "", N(e.a * e.s))); }
  room(38); y += 5;
  const tt = (a, b) => { T(a, 113, y, 3.5); T(b, r - 1, y, 3.5, { a: "right" }); H(112, r, y + 2, .1, "#ccc"); y += 6.6; };
  tt("小計", N(v.s)); tt("消費税（10%）", N(v.tax)); if (v.food) tt(`出張食費（税込）${v.foodDays}日 × ${N(v.foodP)}`, N(v.food));
  H(112, r, y - 4.4, .3, "#1a1a1a"); T("合計", 113, y + 1.4, 4.4, { w: 700 }); T("¥" + N(v.all), r - 1, y + 1.4, 4.8, { w: 700, a: "right" }); H(112, r, y + 4.2, .2, "#1a1a1a"); H(112, r, y + 4.9, .2, "#1a1a1a");
  /* 日ごとの明細 */
  if (v.days.length) {
    const cx = [118, 130, 142, 154, 166];
    page(); T("日ごとの明細", l, y, 5, { w: 700 }); T(v.name + "　" + v.period, l, y + 7, 3.2, { c: "#555" }); y += 17;
    head = () => { T("日", l + 1, y, 3, { c: "#666" }); T("名前", 42, y, 3, { c: "#666" }); T("工事", 64, y, 3, { c: "#666" }); ["仕事", "早出", "残業", "深夜", "移動"].forEach((t, i) => T(t, cx[i], y, 3, { a: "right", c: "#666" })); H(l, r, y + 2.2, .25, "#1a1a1a"); y += 7.4; };
    head();
    v.days.forEach(d => { room(7); T(d.day, l + 1, y, 3.2, { c: d.hol ? "#a8281f" : "#1a1a1a" }); T(d.n, 42, y, 3.2, { cut: 20 }); T(d.job, 64, y, 3.2, { cut: 44 }); d.v.forEach((x, i) => { if (x) T(num(x), cx[i], y, 3.2, { a: "right" }); }); T(d.mark, r - 1, y, 2.9, { a: "right", c: "#666", cut: 21 }); H(l, r, y + 2, .1, "#ddd"); y += 5.9; });
    room(8); T("合計（時間）", l + 1, y + .6, 3.2, { w: 700 }); [0, 1, 2, 3, 4].forEach(i => { const t = v.days.reduce((a, d) => a + d.v[i], 0); if (t) T(num(t), cx[i], y + .6, 3.2, { a: "right", w: 700 }); });
  }
  if (out.length > 1) out.forEach((c, i) => { g = c.getContext("2d"); T(`${i + 1} / ${out.length}`, r, 288, 2.9, { a: "right", c: "#888" }); });
  return out;
}
window.makePdf = async function (v) {
  const P = await pages(v), B = [], off = [], en = new TextEncoder(); let len = 0;
  const put = d => { const u = typeof d === "string" ? en.encode(d) : d; B.push(u); len += u.length; }, obj = (n, d) => { off[n] = len; put(`${n} 0 obj\n${d}\nendobj\n`); };
  put("%PDF-1.4\n"); obj(1, "<</Type/Catalog/Pages 2 0 R>>"); obj(2, `<</Type/Pages/Count ${P.length}/Kids[${P.map((_, i) => `${3 + i * 3} 0 R`).join(" ")}]>>`);
  for (let i = 0; i < P.length; i++) {
    const n = 3 + i * 3, b = new Uint8Array(await (await new Promise(r => P[i].toBlob(r, "image/jpeg", .92))).arrayBuffer()), st = "q 595.28 0 0 841.89 0 0 cm /I Do Q";
    obj(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</XObject<</I ${n + 1} 0 R>>>>/Contents ${n + 2} 0 R>>`);
    off[n + 1] = len; put(`${n + 1} 0 obj\n<</Type/XObject/Subtype/Image/Width ${P[i].width}/Height ${P[i].height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${b.length}>>\nstream\n`); put(b); put("\nendstream\nendobj\n");
    obj(n + 2, `<</Length ${st.length}>>\nstream\n${st}\nendstream`);
  }
  const z = off.length, xr = len; put(`xref\n0 ${z}\n0000000000 65535 f \n${off.slice(1).map(o => String(o).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<</Size ${z}/Root 1 0 R>>\nstartxref\n${xr}\n%%EOF`);
  return new Blob(B, { type: "application/pdf" });
};
})();
