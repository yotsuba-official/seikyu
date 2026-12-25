/* 外注請求 — 計算だけのファイル（画面にも保存先にもさわらない）
   計算の決まりは「よつば建設工業 計算例」の紙（2026-12-25）のとおり */
(function (root) {
"use strict";
var C = {};
/* 掛け率のキー：1文字目 w=日勤 h=休日 n=夜勤 x=休日夜勤 ／ 2文字目 1=1日 2=残業 3=深夜残業 4=移動 5=早出 6=突発
   hr=残業などの1時間を出す時の割り算。5と6の 0 は「まだ入れていない」 */
C.PAPER = { w1:1, h1:1.35, n1:1.25, x1:1.6, w2:1.25, h2:1.35, n2:1.25, x2:1.35, w3:1.5, h3:1.6, w4:1, h4:1, w5:0, h5:0, w6:0, h6:0, hr:8 };
C.SOLO = "個人応援";                 /* この所属の人は、1人ずつ請求書にする */
C.H7_FROM = "2027-01-01";            /* この日から、日報の「1日」は 7.0（その前は 8.0） */
C.dayLen = function (d) { return d >= C.H7_FROM ? 7 : 8; };
C.num = function (v) { v = +v; return isFinite(v) && v > 0 ? v : 0; };
C.key = function (s) { return String(s).replace(/[.#$\[\]\/\u0000-\u001f]/g, "_").slice(0, 200) || "_"; };

/* 祝日（日報アプリの jpHolidays と同じ決まり。2026年から） */
C.holidays = function (y) {
  var H = {}, p = function (n) { return (n < 10 ? "0" : "") + n; }, set = function (m, d) { H[y + "-" + p(m) + "-" + p(d)] = 1; };
  var nth = function (m, n) { var w = new Date(y, m - 1, 1).getDay(); return 1 + ((8 - w) % 7) + (n - 1) * 7; };
  [[1,1],[2,11],[2,23],[4,29],[5,3],[5,4],[5,5],[8,11],[11,3],[11,23]].forEach(function (a) { set(a[0], a[1]); });
  set(1, nth(1, 2)); set(7, nth(7, 3)); set(9, nth(9, 3)); set(10, nth(10, 2));
  set(3, Math.floor(20.8431 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4)));
  set(9, Math.floor(23.2488 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4)));
  var fmt = function (t) { return t.getFullYear() + "-" + p(t.getMonth() + 1) + "-" + p(t.getDate()); };
  Object.keys(H).sort().forEach(function (k) {             /* 振替休日 */
    var t = new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8)); if (t.getDay() !== 0) return;
    do { t.setDate(t.getDate() + 1); } while (H[fmt(t)]); H[fmt(t)] = 1;
  });
  Object.keys(H).sort().forEach(function (k) {             /* 国民の休日（はさまれた日） */
    var t = new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8)); t.setDate(t.getDate() + 2);
    if (H[fmt(t)]) { t.setDate(t.getDate() - 1); if (t.getDay() !== 0) H[fmt(t)] = 1; }
  });
  return H;
};
var hc = {};
C.isHol = function (d) { var y = +d.slice(0, 4); hc[y] = hc[y] || C.holidays(y); return new Date(y, +d.slice(5, 7) - 1, +d.slice(8)).getDay() === 0 || !!hc[y][d]; };

/* 日報の1行 → このアプリの1行。自社・休み・時間の無い行は null */
C.row = function (r) {
  if (!r || r.k === "自社" || r.off || !/^\d{4}-\d{2}-\d{2}$/.test(r.d || "") || !r.n) return null;
  var h = r.h || {}, n = C.num, wd = n(h["平日工場"]) + n(h["平日現場"]), hd = n(h["休日工場"]) + n(h["休日現場"]);
  var o = { d: r.d, n: String(r.n), no: String(r.no || ""), j: String(r.j || ""), co: String(r.shozoku || "").trim(),
    w: wd, hw: hd, ot: n(h["工場残業"]) + n(h["現場残業"]), dp: n(h["深夜"]), er: n(h["早出"]), sd: n(h["突発"]),
    mv: n(h["移動行き"]) + n(h["移動帰り"]), lt: n(r.late) + n(r.early), s: r.s ? 1 : 0, y: r.y ? 1 : 0 };
  return wd + hd + o.ot + o.dp + o.er + o.sd + o.mv > 0 ? o : null;
};
/* その行を休日の単価で数えるか：入れ方（平日／休日）を先に見る。残業や移動だけの行は、こよみで決める */
C.rowHol = function (r) { return r.hw > 0 ? true : r.w > 0 ? false : C.isHol(r.d); };

/* だれの請求書に入れるか。asg＝手で決めた割り当て（{ 名前のキー: 請求先のキー か "-"（請求しない） }） */
C.group = function (rows, asg) {
  var G = {}, none = {};
  rows.forEach(function (r) {
    var a = (asg || {})[C.key(r.n)], id, name, solo = false;
    if (r.co === C.SOLO) { id = C.key(C.SOLO + "・" + r.n); name = r.n; solo = true; }
    else if (r.co) { id = C.key(r.co); name = r.co; }
    else if (a === "-") return;
    else if (a === "solo") { id = C.key(C.SOLO + "・" + r.n); name = r.n; solo = true; }
    else if (a) { id = a; name = a; }
    else { (none[r.n] = none[r.n] || { n: r.n, days: {} }).days[r.d] = 1; return; }
    (G[id] = G[id] || { id: id, name: name, solo: solo, rows: [] }).rows.push(r);
  });
  Object.keys(G).forEach(function (k) { G[k].rows.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : a.n < b.n ? -1 : a.n > b.n ? 1 : 0; }); });
  return { G: G, none: Object.keys(none).map(function (k) { return { n: k, days: Object.keys(none[k].days).length }; }) };
};

/* 単価 × 掛け率 ÷ 時間。1円未満は切り捨て（小数の誤差で1円ずれないように、整数にしてから割る） */
C.cut = function (b, m, h) { return Math.floor(Math.round(b * m * 1000) / (1000 * (h || 1)) + 1e-9); };
C.price = function (P, base, k) { return C.cut(base, C.num(P[k]), "14".indexOf(k[1]) >= 0 ? 1 : (C.num(P.hr) || 8)); };

C.compute = function (rows, P, rate, ex, foodDays) {
  P = Object.assign({}, C.PAPER, P); rate = rate || {}; ex = ex || [];
  var M = {}, order = [], need = {}, fd = {}, warn = [], pd = {};
  function add(r, kind, q, u, base, k, rk) {
    if (!(q > 0)) return;
    if (!C.num(rate[rk])) need[rk] = 1;
    if (!C.num(P[k])) need[k[1] === "6" ? "sudden" : k[1] === "5" ? "early" : "rate"] = 1;
    var jk = r.no || "~" + r.j, id = jk + "|" + kind + "|" + rk;
    if (!M[id]) { M[id] = { jk: jk, no: r.no, name: r.j, kind: kind, q: 0, u: u, p: C.price(P, C.num(rate[rk]), k) }; order.push(id); }
    M[id].q += q;
  }
  rows.forEach(function (r) {
    var h = C.rowHol(r), rk = r.s ? "t" : "d", a = h ? "h" : "w", b = r.y ? (h ? "x" : "n") : a, pre = (r.s ? "出張 " : "") + (h ? "休日 " : ""), ny = r.y ? "夜勤" : "";
    var q = Math.max(0, (r.w + r.hw) / C.dayLen(r.d) - r.lt / 8);
    add(r, (pre + (ny || (h ? "" : "日勤"))).trim(), q, "日", 0, b + "1", rk);
    add(r, pre + "早出", r.er, "時間", 0, a + "5", rk);
    add(r, pre + ny + "残業", r.ot, "時間", 0, b + "2", rk);
    add(r, pre + ny + "深夜残業", r.dp, "時間", 0, a + "3", rk);
    add(r, pre + "突発", r.sd, "時間", 0, a + "6", rk);
    add(r, (h ? "休日 " : "") + "移動", r.mv, "時間", 0, a + "4", "m");
    if (r.s) fd[r.n + r.d] = 1;
    if (r.w > 0 && C.isHol(r.d)) warn.push({ t: "平日", d: r.d, n: r.n });
    if (r.hw > 0 && !C.isHol(r.d)) warn.push({ t: "休日", d: r.d, n: r.n });
    var pk = r.d + "|" + r.n; pd[pk] = (pd[pk] || 0) + r.w + r.hw;
  });
  Object.keys(pd).forEach(function (k) { var a = k.split("|"); if (pd[k] > C.dayLen(a[0]) + 1e-9) warn.push({ t: "時間", d: a[0], n: a.slice(1).join("|"), h: pd[k] }); });
  var lines = order.map(function (id) { var l = M[id]; l.q = Math.round(l.q * 1e6) / 1e6; l.a = Math.floor(l.q * l.p + 1e-6); return l; });
  var auto = Object.keys(fd).length, days = foodDays == null || foodDays === "" ? auto : Math.max(0, Math.floor(+foodDays) || 0);
  if (days > 0 && !C.num(rate.f)) need.f = 1;
  var s = lines.reduce(function (t, l) { return t + l.a; }, 0) + ex.reduce(function (t, e) { return t + Math.floor(C.num(e.a)) * (e.s < 0 ? -1 : 1); }, 0);
  var tax = s > 0 ? Math.floor(s / 10) : 0, food = days * C.num(rate.f);
  return { lines: lines, s: s, tax: tax, autoDays: auto, foodDays: days, food: food, all: s + tax + food, need: Object.keys(need), warn: warn };
};
/* 工事ごとにまとめる。同じ注番で件名の書き方がちがう時は、はじめの件名を使う */
C.byJob = function (lines) {
  var M = {}, o = [];
  lines.forEach(function (l) { if (!M[l.jk]) { M[l.jk] = { no: l.no, name: l.name, lines: [] }; o.push(l.jk); } M[l.jk].lines.push(l); });
  return o.sort().map(function (k) { return M[k]; });
};
root.GS = C; if (typeof module !== "undefined") module.exports = C;
})(typeof window !== "undefined" ? window : globalThis);
