/* 外注請求 — 画面。日報から来た文字は、だれでも書きこめる場所のものなので、出す時は必ず esc を通す */
(function () {
"use strict";
const C = window.GS, CFG = window.GS_CONFIG, $ = i => document.getElementById(i), N = v => Math.round(v).toLocaleString("ja-JP"), yen = n => "¥" + N(n);
const esc = t => String(t ?? "").replace(/[&<>"']/g, m => "&#" + m.charCodeAt() + ";"), num = n => String(+(+n).toFixed(3)), p2 = n => String(n).padStart(2, "0");
const I = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const DOC = "M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7", YENI = "M6 4l6 8 6-8M12 12v8M7 13h10M7 16.5h10", SET = "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4", LN = "M12 4c5 0 9 3 9 7 0 3-3 6-9 9v-3c-5 0-9-2.500-9-6s4-7 9-7z", ML = "M3 6h18v12H3zM3 7l9 7 9-7", PR = "M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z";
const NAV = [["home", "請求", DOC], ["rate", "単価", YENI], ["conf", "設定", SET]], ST = ["まだ作っていない", "よつばで確認中", "外注さんが確認中", "確定ずみ"];
const HOW = { line: "LINEで送りました。", mail: "メールで送りました。", pdf: "印刷してわたしました。" };
const ADD = [["高速代・駐車場代", 1], ["追加工事一式", 1], ["", 1, "そのほか"], ["差し引き", -1]];
const OKM = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v || ""), OKR = v => /^T\d{13}$/.test(v || "");
const now = new Date(), ymOf = t => t.getFullYear() + "-" + p2(t.getMonth() + 1), shift = (ym, n) => ymOf(new Date(+ym.slice(0, 4), +ym.slice(5) - 1 + n, 1));
let D = {}, gate = "load", W = "", busy = false;
const S = { t: "home", c: null, o: false, v: 0, g: 0, ym: ymOf(new Date(now.getFullYear(), now.getMonth() - 1, 1)) };
let NP = { ym: "", st: "", rows: [], at: 0 }, MW = [];

/* ---------- データ ---------- */
const P = () => Object.assign({}, C.PAPER, D.P), co = id => (D.co || {})[id] || {}, inv = id => ((D.inv || {})[S.ym] || {})[id] || {};
const exOf = v => Object.values(v.ex || {}).map(e => ({ t: String(e.t || ""), a: +e.a || 0, s: e.s < 0 ? -1 : 1 }));
function months() { const [y, m] = S.ym.split("-").map(Number), last = new Date(y, m, 0).getDate(), n = new Date(y, m, 10); return { y, m, last, label: `${y}年${m}月分`, period: `${y}年${m}月分（${m}月1日〜${last}日）`, issued: `${y}年${m}月${last}日`, due: `${n.getMonth() + 1}月10日` }; }
function base() { return C.group(NP.rows, D.asg); }
/* 今月出す会社。日報にいる会社と、もう作った請求書 */
function list() {
  const g = base().G, out = {};
  Object.values(g).forEach(x => out[x.id] = x);
  Object.entries((D.inv || {})[S.ym] || {}).forEach(([id, v]) => { if (!out[id] && v && v.st) out[id] = { id, name: v.name || id, solo: !!v.solo, rows: [] }; });
  return Object.values(out).sort((a, b) => (a.solo - b.solo) || a.name.localeCompare(b.name, "ja"));
}
const disp = c => c.solo ? `${c.name}（個人応援）` : c.name, atena = c => co(c.id).full || c.name;
/* 送ったあとは、送った時の中身（snap）で計算する */
function calc(c) {
  const v = inv(c.id), s = v.st > 1 && v.snap;
  return s ? C.compute(Object.values(s.rows || {}), s.P, s.rate, exOf(v), v.foodDays) : C.compute(c.rows, P(), co(c.id).rate, exOf(v), v.foodDays);
}
const need = r => r.need.length > 0;
const NEED = r => r.need.some(k => "dtmf".includes(k)) ? "単価がまだ入っていない" : r.need.includes("early") ? "早出の掛け率がまだ" : r.need.includes("sudden") ? "突発の掛け率がまだ" : r.need.length ? "掛け率がまだ" : "";
const save = o => Store.update(o).then(() => true, () => { toast("保存できませんでした。電波を確かめて、もう一度してください。", 1); return false; });
const ip = id => `inv/${S.ym}/${id}`;
let tt; function toast(m, bad) { const t = $("toast"); t.textContent = m; t.className = bad ? "bad" : ""; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, bad ? 6000 : 2600); }

async function readNippo(force) {
  if (!force && NP.ym === S.ym && NP.st === "ok" && Date.now() - NP.at < 60000) return;
  const ym = S.ym; if (NP.ym !== ym) NP = { ym, st: "load", rows: [], at: 0 };
  try { const v = await Store.nippo("nippo/" + ym + "/rows"); if (S.ym !== ym) return; NP = { ym, st: "ok", rows: v.map(C.row).filter(r => r && r.d.startsWith(ym)), at: Date.now() }; }
  catch (e) { if (S.ym === ym) NP = { ym, st: "err", rows: [], at: 0 }; }
  if (!MW.length) try { MW = await Store.nippo("master/workers"); } catch (e) {}
  later();
}

/* ---------- 画面 ---------- */
const tag = (st, r) => !st && need(r) ? `<span class="tag no">${NEED(r)}</span>` : `<span class="tag t${st}">${ST[st]}</span>`;
function vList(L) {
  const m = months(), R = L.map(c => [c, calc(c), inv(c.id).st || 0]), f = R.filter(x => x[2] === 3).length, t = R.reduce((a, x) => a + (x[2] && !need(x[1]) ? x[1].all : 0), 0), no = base().none;
  return `<div class="mon"><button id="m-1" aria-label="前の月">‹</button><b>${m.label}</b><button id="m1" aria-label="次の月">›</button></div>
  <p class="mo">作った請求書の合計</p><p class="big n">${yen(t)}</p><div class="pg"><i style="width:${L.length ? f / L.length * 100 : 0}%"></i></div><p class="pgt">${L.length}社のうち ${f}社が確定ずみ</p>
  ${NP.st === "err" ? `<div class="alert"><b>日報が読めませんでした</b>電波を確かめて、もう一度読んでください。<br><button class="sec" id="reload" style="margin-top:8px">もう一度読む</button></div>` : ""}
  ${no.length ? `<div class="alert"><b>会社が分からない人がいます</b>日報に会社の名前がありません。どこの請求書に入れるかを、えらんでください。${no.map((x, i) => `<div class="as"><span>${esc(x.n)}（${x.days}日）</span><select class="f" id="as${i}" data-n="${esc(x.n)}" aria-label="${esc(x.n)}の会社">${asOpt()}</select></div>`).join("")}</div>` : ""}
  ${L.length ? `<div class="cos">${R.map(([c, r, st]) => `<button data-co="${esc(c.id)}" aria-current="${c.id === S.c}"><b>${esc(disp(c))}</b><span class="n">${st && !need(r) ? yen(r.all) : "—"}</span>${tag(st, r)}<span class="ar">›</span></button>`).join("")}</div>` : `<p class="tiny">${NP.st === "load" ? "日報を読んでいます…" : NP.st === "ok" ? "この月は、外注さんの日報がありません。" : ""}</p>`}`;
}
const known = () => { const s = {}; MW.forEach(w => { if (w.kubun !== "自社" && w.shozoku && w.shozoku !== C.SOLO) s[C.key(w.shozoku)] = w.shozoku; }); Object.values(base().G).forEach(g => { if (!g.solo) s[g.id] = g.name; }); return Object.entries(s).sort((a, b) => a[1].localeCompare(b[1], "ja")); };
const asOpt = v => `<option value="">えらぶ</option>${known().map(([k, n]) => `<option value="${esc(k)}" ${v === k ? "selected" : ""}>${esc(n)}</option>`).join("")}<option value="solo" ${v === "solo" ? "selected" : ""}>この人だけの請求書</option><option value="-" ${v === "-" ? "selected" : ""}>請求書は作らない</option>`;

function model(c) {
  const v = inv(c.id), r = calc(c), s = v.st > 1 && v.snap, m = months(), rows = s ? Object.values(s.rows || {}) : c.rows, W7 = "日月火水木金土";
  return { us: CFG.us, name: s ? s.full : atena(c), reg: s ? s.reg || "" : co(c.id).reg || "", period: m.period, issued: m.issued, jobs: C.byJob(r.lines), ex: exOf(v).filter(e => e.a), s: r.s, tax: r.tax, food: r.food, foodDays: r.foodDays, foodP: C.num((s ? s.rate : co(c.id).rate || {}).f), all: r.all,
    days: rows.map(x => ({ day: `${+x.d.slice(8)}日（${W7[new Date(+x.d.slice(0, 4), +x.d.slice(5, 7) - 1, +x.d.slice(8)).getDay()]}）`, hol: C.rowHol(x), n: x.n, no: x.no, job: [x.no, x.j].filter(Boolean).join(" "), v: [Math.max(0, x.w + x.hw - x.lt), x.er, x.ot, x.dp, x.mv], mark: [x.s ? "出張" : "", x.y ? "夜勤" : "", x.sd ? "突発" + num(x.sd) : "", x.lt ? "遅刻早退" + num(x.lt) : ""].filter(Boolean).join(" ") })) };
}
function paper(c) {
  const x = model(c), row = (k, q, p, a) => `<tr><td>${k}</td><td class="r">${q}</td><td class="r">${p}</td><td class="r">${a}</td></tr>`;
  return `<h2>請求書</h2><div class="ht"><div><div class="to">${esc(x.us)}　御中</div>${x.period}</div><div>発行日　${x.issued}<br><b>${esc(x.name)}</b>${x.reg ? `<br>登録番号　${esc(x.reg)}` : ""}</div></div>
  <div class="sum"><span>ご請求金額（税込）</span><b class="n">${yen(x.all)}</b></div>
  <table><thead><tr><th>内容</th><th class="r">数量</th><th class="r">単価</th><th class="r">金額</th></tr></thead><tbody>
  ${x.jobs.map(j => `<tr class="jb"><td colspan="4">${esc(j.name || j.no || "（工事の名前なし）")}<small>${esc(j.no)}</small></td></tr>` + j.lines.map(l => row(l.kind, num(l.q) + l.u, N(l.p), N(l.a))).join("")).join("")}
  ${x.ex.length ? '<tr class="jb"><td colspan="4">そのほか</td></tr>' + x.ex.map(e => row(esc(e.t) || "（内容を入れてください）", "", "", N(e.a * e.s))).join("") : ""}</tbody></table>
  <div class="tot n"><div><span>小計</span><span>${N(x.s)}</span></div><div><span>消費税（10%）</span><span>${N(x.tax)}</span></div>${x.food ? `<div><span>出張食費（税込）${x.foodDays}日 × ${N(x.foodP)}</span><span>${N(x.food)}</span></div>` : ""}<div><span>合計</span><span>${yen(x.all)}</span></div></div>`;
}
const wd = d => `${+d.slice(5, 7)}/${+d.slice(8)}`;
function warns(r) { return r.warn.length ? `<div class="alert"><b>日報を確かめてください</b><ul>${r.warn.map(w => `<li>${wd(w.d)}　${esc(w.n)}：${w.t === "平日" ? "日曜・祝日なのに「平日」で入っています" : w.t === "休日" ? "平日なのに「休日」で入っています" : `1日の仕事が ${num(w.h)}時間あります`}</li>`).join("")}</ul>まちがっていたら、日報の管理画面で直すと、ここも変わります。</div>` : ""; }
function vBill(c) {
  const v = inv(c.id), t = v.st || 0, r = calc(c), m = months();
  const st = `<ol class="steps">${["よつばで<br>作る", "よつばで<br>確認", "外注さんが<br>確認", "確定"].map((n, i) => `<li class="${i < t || t === 3 ? "ok" : i === t ? "now" : ""}">${n}</li>`).join("")}</ol>`;
  if (need(r) && t < 2) { const rt = r.need.some(k => "dtmf".includes(k)); return st + `<div class="card empty">${I(DOC)}<p>${rt ? "先に、この会社の単価を入れてください。" : "先に、" + NEED(r).replace("がまだ", "") + "を入れてください。"}</p><button class="go" id="${rt ? "torate" : "toearly"}">${rt ? "単価" : "掛け率"}を入れる</button></div>`; }
  if (!t) return st + warns(r) + `<div class="card empty">${I(DOC)}<p>${esc(disp(c))}からよつばへの請求書を、<br>日報の時間と単価で作ります。</p><button class="go" id="mk">請求書を作る</button></div>`;
  const ex = exOf(v);
  const ext = t === 1 ? `<div class="card"><h3>日報にないものを足す</h3>${ex.map((e, i) => `<div class="xr"><input class="f" id="xn${i}" aria-label="内容" maxlength="60" value="${esc(e.t)}" placeholder="内容"><span>${e.s > 0 ? "足す" : "引く"}</span><input class="f r" id="xa${i}" aria-label="金額（税抜き・円）" inputmode="numeric" value="${e.a ? N(e.a) : ""}" placeholder="円"><button id="xd${i}" aria-label="この行を消す">×</button></div>`).join("")}
  <div class="chips">${ADD.map((a, i) => `<button id="ad${i}">＋ ${a[2] || a[0]}</button>`).join("")}</div><p class="lk">金額は税抜きで入れます。</p>${r.autoDays || r.foodDays ? `<label class="fd">出張食費 <input class="f" id="food" inputmode="numeric" value="${r.foodDays}"> 日 <small>日報の「出張」の印は ${r.autoDays}日</small></label>` : ""}</div>` : "";
  let ch = ""; if (t > 1 && v.snap && NP.st === "ok") { const n = C.compute(c.rows, v.snap.P, v.snap.rate, exOf(v), v.foodDays); if (n.all !== r.all) ch = `<div class="alert"><b>送ったあとに、日報が変わりました</b>今の日報で作ると ${yen(n.all)} になります（送った金額は ${yen(r.all)}）。直すときは、下の「${t === 2 ? "直しがある" : "確定を取り消す"}」を押してください。</div>`; }
  const act = [, `<p>金額を確かめたら、送ります。</p><button class="go" id="snd">外注さんに確かめてもらう</button>`, `<p>${HOW[v.how] || ""}返事を待っています。${m.due}をすぎると、翌月の支払いになります。</p><button class="sec" id="s1">直しがある</button><button class="go" id="s3">OKが来た・確定する</button>`, `<p>確定ずみです。この金額で支払います。</p><button class="sec" id="s1">確定を取り消す</button>`][t];
  return st + ch + (t === 1 ? warns(r) : "") + ext + `<button class="pb" id="pdf">${I(PR)}PDF・印刷</button><div class="paper" id="paper">${paper(c)}</div><div class="act">${act}</div>`;
}
function vDays(c) {
  const d = model(c).days, E = [1, 2, 3, 4].filter(i => i === 2 || d.some(x => x.v[i])), H = ["仕事", "早出", "残業", "深夜", "移動"], Q = [0, ...E], sum = i => d.reduce((a, x) => a + x.v[i], 0);
  return `<div class="card" style="margin-bottom:28px"><h3>日報から集まった時間</h3><p class="lk" style="margin:2px 0 10px"><span class="hol">赤い日</span>は休日です。</p><div class="tb"><table><thead><tr><th>日</th><th>名前</th><th>工事</th>${Q.map(i => `<th class="r">${H[i]}</th>`).join("")}</tr></thead><tbody>
  ${d.map(x => `<tr><td class="${x.hol ? "hol" : ""}">${x.day}</td><td>${esc(x.n)}</td><td title="${esc(x.job)}">${esc(x.no || (x.job.length > 8 ? x.job.slice(0, 8) + "…" : x.job))}${x.mark ? `<br><span class="tag">${esc(x.mark)}</span>` : ""}</td>${Q.map(i => `<td class="r">${x.v[i] ? num(x.v[i]) : ""}</td>`).join("")}</tr>`).join("")}</tbody>
  <tfoot><tr><td colspan="3">合計（時間）</td>${Q.map(i => `<td class="r">${sum(i) ? num(sum(i)) : ""}</td>`).join("")}</tr></tfoot></table></div></div>`;
}
function vHome() {
  const L = list(); if (!L.some(c => c.id === S.c)) { S.c = L[0] ? L[0].id : null; S.o = false; }
  const c = L.find(x => x.id === S.c);
  return `<div class="two"><section class="list">${vList(L)}</section><section class="det">${c ? `<button class="back" id="back">‹ 会社の一覧</button><div class="hd"><h2>${esc(disp(c))}</h2><div class="seg"><button id="v0" aria-pressed="${!S.v}">請求書</button><button id="v1" aria-pressed="${!!S.v}">日報の明細</button></div></div>${S.v ? vDays(c) : vBill(c)}` : ""}</section></div>`;
}
/* 単価・設定に出す会社：名簿の会社、個人応援の人、今月いる会社 */
function all() {
  const o = {}; known().forEach(([id, name]) => o[id] = { id, name, solo: false });
  MW.forEach(w => { if (w.shozoku === C.SOLO && w.kubun !== "自社" && w.active !== false && w.name) { const id = C.key(C.SOLO + "・" + w.name); o[id] = { id, name: w.name, solo: true }; } });
  list().forEach(c => o[c.id] = o[c.id] || c);
  return Object.values(o).sort((a, b) => (a.solo - b.solo) || a.name.localeCompare(b.name, "ja"));
}
const RT = [["d", "単価", "1日"], ["t", "出張単価", "1日"], ["m", "移動費", "1時間"], ["f", "出張食費", "1日・税込"]];
function tbl(id) {
  const R = co(id).rate || {}, q = P(), pr = (b, k) => q[k] && C.num(b) ? N(C.price(q, C.num(b), k)) : "—";
  return `<div class="tb">${[["ふだん", R.d], ["出張", R.t]].map(([n, b]) => `<table><thead><tr><th>${n}</th><th class="r">1日</th><th class="r">残業1h</th><th class="r">深夜残業1h</th></tr></thead><tbody>${[["日勤", "w"], ["休日", "h"], ["夜勤", "n"], ["休日夜勤", "x"]].map(k => `<tr><td>${k[0]}</td>${["1", "2", "3"].map(i => `<td class="r">${pr(b, k[1] + i)}</td>`).join("")}</tr>`).join("")}</tbody></table>`).join("")}</div><p class="lk">移動1時間　平日 ${pr(R.m, "w4")}円 ／ 休日 ${pr(R.m, "h4")}円</p>`;
}
let AL = [];
function vRate() { AL = all(); return `<div class="pt"><h2>会社ごとの単価</h2><p>会社ごとに4つ入れるだけです。残業・休日・夜勤の金額は、「設定」の掛け率で自動で出ます。もう送った請求書は変わりません。</p></div><div class="rs">${AL.map((c, i) => `<section class="card" id="rb${i}"><div class="rh"><h3>${esc(disp(c))}</h3></div><div class="rg">${RT.map(r => `<label>${r[1]}<small>${r[2]}</small><span><input class="f r" id="r-${r[0]}-${i}" inputmode="numeric" autocomplete="off" value="${C.num((co(c.id).rate || {})[r[0]]) ? N(co(c.id).rate[r[0]]) : ""}"><i>円</i></span></label>`).join("")}</div><details id="dt${i}"><summary>自動で出る金額を見る</summary><div id="tb${i}">${tbl(c.id)}</div></details></section>`).join("")}</div>`; }
const exv = k => { const q = P(); return q[k] ? yen(C.price(q, k[1] === "4" ? 1500 : 15000, k)) : "—"; }, CN = ["1日", "残業", "深夜残業", "移動"];
function vRegs() {
  AL = all(); const as = Object.entries(D.asg || {});
  return `<p class="lk" style="margin:0 0 16px">外注さんごとに、送り方と連絡先を登録します。</p><div class="rs">${AL.map((c, i) => { const x = co(c.id), w = x.way || "line"; return `<section class="card"><h3 style="font-size:18px">${esc(disp(c))}</h3><div class="cr"><label class="fl" style="margin-top:0">請求書に出す名前<input class="f" id="q-full-${i}" autocomplete="off" maxlength="60" value="${esc(x.full || "")}" placeholder="${esc(c.name)}"></label></div>
  <div class="cr"><p class="lb">送り方</p><div class="seg"><button id="y-line-${i}" aria-pressed="${w === "line"}">事務員のLINE</button><button id="y-mail-${i}" aria-pressed="${w === "mail"}">メール</button></div>${w === "mail" ? `<label class="fl">メールアドレス<input class="f" id="q-to-${i}" type="email" autocomplete="off" value="${esc(x.to || "")}" placeholder="例：info@example.com"></label><p class="er" id="er-to-${i}">${x.to && !OKM(x.to) ? "アドレスの形を確かめてください。" : ""}</p>` : `<label class="fl">LINEのトークの名前<input class="f" id="q-ln-${i}" autocomplete="off" maxlength="60" value="${esc(x.ln || "")}" placeholder="例：〇〇工業 山田さん"></label>`}</div>
  <div class="cr"><label class="fl" style="margin-top:0">インボイスの登録番号<input class="f" id="q-reg-${i}" autocomplete="off" maxlength="20" value="${esc(x.reg || "")}" placeholder="T ＋ 数字13けた"></label><p class="er" id="er-reg-${i}">${x.reg && !OKR(x.reg) ? "T のあとに、数字が13けた要ります。" : ""}</p></div></section>`; }).join("")}</div>
  ${as.length ? `<div class="card" style="max-width:560px;margin-bottom:32px"><h3>会社の名前がない人の割り当て</h3>${as.map(([n, v], i) => `<div class="as"><span>${esc(n)}</span><select class="f" id="ar${i}" data-n="${esc(n)}" aria-label="${esc(n)}の会社">${asOpt(v)}</select></div>`).join("")}</div>` : ""}`;
}
function vKake() { const q = P(); return `<p class="lk" style="margin:0 0 16px">掛け率は、全部の会社に使います。小さい金額は、単価15,000円・移動費1,500円の場合です。</p><div class="card" style="max-width:680px;margin-bottom:32px"><div class="tb"><table class="cf"><thead><tr><th></th>${CN.map(n => `<th>${n}</th>`).join("")}</tr></thead><tbody>
  ${[["w", "日勤"], ["h", "休日"], ["n", "夜勤"], ["x", "休日夜勤"]].map(r => `<tr><td>${r[1]}</td>${[1, 2, 3, 4].map(i => { const k = r[0] + i; return k in C.PAPER ? `<td><input class="f" id="p-${k}" aria-label="${r[1]} ${CN[i - 1]}の掛け率" inputmode="decimal" value="${q[k]}"><small class="n" id="e-${k}">${exv(k)}</small></td>` : '<td><small style="padding-top:11px">—</small></td>'; }).join("")}</tr>`).join("")}</tbody></table></div>
  <label class="dv">残業1時間 ＝ 単価 ÷ <input class="f" id="p-hr" inputmode="decimal" value="${q.hr}"> 時間 × 掛け率</label><p class="lk">移動1時間 ＝ 会社ごとの移動費 × 掛け率<br>もう送った請求書は、ここを変えても金額は変わりません。</p><button class="sec" id="rst" style="margin-top:18px">よつばの計算例の数字にもどす</button></div>`; }
function vEarly() { const q = P(), box = (t, a) => `<div class="card" style="max-width:460px;margin-bottom:16px"><h3>${t}の掛け率</h3><div class="rg" style="margin-top:14px">${a.map(([k, n]) => `<label>${n}<span><input class="f r" id="p-${k}" inputmode="decimal" autocomplete="off" value="${q[k] || ""}" placeholder="例：1.25" style="padding-right:12px"></span><small class="n" id="e-${k}" style="display:block;margin:4px 0 0">${exv(k)}</small></label>`).join("")}</div></div>`; return `<p class="lk" style="margin:0 0 16px">1時間 ＝ 単価 ÷ ${q.hr} × 掛け率。小さい金額は、単価15,000円の場合です。</p>${box("早出", [["w5", "平日"], ["h5", "休日"]])}${box("突発", [["w6", "平日"], ["h6", "休日"]])}`; }
const vConf = () => `<div class="pt" style="display:flex;justify-content:space-between;align-items:center"><h2>設定</h2><button class="out" id="logout">ログアウト</button></div><div class="seg" style="max-width:460px;margin-bottom:18px">${["会社の登録", "掛け率", "早出・突発"].map((n, i) => `<button id="g${i}" aria-pressed="${S.g === i}">${n}</button>`).join("")}</div>${[vRegs, vKake, vEarly][S.g]()}`;

function draw() {
  document.body.classList.toggle("open", gate === "ok" && S.t === "home" && S.o);
  if (gate !== "ok") {
    const m = { load: ["", "読みこんでいます…"], wait: ["", "いま準備中です。"], err: ["", "つながりませんでした。電波を確かめて、開き直してください。"], out: [`<button class="go" id="login">Googleでログイン</button>`, "事務所の人だけが使えます。"], deny: [`<button class="sec" id="logout">ちがうアカウントで入る</button>`, `${esc(Store.user && Store.user.email)} は、使える人の名簿に入っていません。`] }[gate];
    $("root").innerHTML = `<main class="gate"><div class="card"><h1>${esc(CFG.appName)}</h1><p>${m[1]}</p>${m[0]}<p class="er" id="lge" role="alert"></p></div></main>`; return;
  }
  const op = [...document.querySelectorAll("details[open]")].map(d => d.id);
  $("root").innerHTML = `<header><div class="bar"><h1>${esc(CFG.appName)}</h1><nav>${NAV.map(n => `<button id="nav-${n[0]}" ${S.t === n[0] ? 'aria-current="page"' : ""}>${I(n[2])}${n[1]}</button>`).join("")}</nav></div></header><div id="app">${{ home: vHome, rate: vRate, conf: vConf }[S.t]()}</div>`;
  op.forEach(i => { if ($(i)) $(i).open = true; });
}
/* 入力のとちゅうやボタンを押しているあいだは、描き直さない（字や、押したことが消えないように） */
let press = 0, lt;
document.addEventListener("pointerdown", () => press = Date.now() + 5000, true); document.addEventListener("pointerup", () => press = Date.now() + 120, true); document.addEventListener("pointercancel", () => press = 0, true);
function later() { clearTimeout(lt); lt = setTimeout(function go() { const a = document.activeElement; if (Date.now() < press || (a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) && $("root").contains(a))) { lt = setTimeout(go, 60); return; } draw(); }, 0); }

/* ---------- 送る ---------- */
const cur = () => list().find(c => c.id === S.c), fname = c => `請求書_${months().y}年${p2(months().m)}月分_${atena(c).replace(/[\\\/:*?"<>|（）\s]/g, "_").replace(/_+$/, "")}.pdf`;
const body = (c, k) => `${atena(c)}　${c.solo ? "様" : "御中"}\n\nお世話になっております。よつば建設工業です。\nよつばあての${months().m}月分のご請求書を、日報をもとにこちらで作りました。\n\nご請求金額　${N(calc(c).all)}円（税込）\n\nPDFを見て、まちがいがないか確かめてください。2枚目からは、日ごとの明細です。\n追加工事や立て替えなど、入っていないものがあれば教えてください。こちらで書き足します。\n\n${months().due}までに「OK」か「直しがある」のお返事をお願いします。`;
function dlg() {
  const c = cur(), d = $("dlg"); if (!c) return; const x = co(c.id), way = x.way || "line", h = t => `<div class="dh"><h2 id="dt">${t}</h2><button id="w-x" aria-label="閉じる">×</button></div>`, at = `<div class="att">${I(DOC)}<span>${esc(fname(c))}</span></div>`, cs = navigator.canShare && matchMedia("(pointer:coarse)").matches;
  const st = inv(c.id).st || 0;
  d.innerHTML = !W ? h(`${esc(disp(c))}に確かめてもらう`) + `<div class="db"><p>ご請求金額　<b class="n">${yen(calc(c).all)}</b></p>${[["line", LN, "LINE", x.ln ? esc(x.ln) + " のトークへ" : "事務員さんのLINEから送ります"], ["mail", ML, "メール", OKM(x.to) ? esc(x.to) + " へ" : "会社のメールから送ります"], ["pdf", PR, "PDF・印刷", "PDFを保存します。紙でわたす時もこちら"]].sort((a, b) => (b[0] === way) - (a[0] === way)).map(w => `<button class="way" id="w-${w[0]}">${I(w[1])}<span><b>${w[2]}${w[0] === way ? ' <span class="tag t3">いつもの送り方</span>' : ""}</b><small>${w[3]}</small></span><i>›</i></button>`).join("")}</div>`
  : W === "pdf" ? h("PDF・印刷") + `<div class="db">${at}<div class="dact"><button class="go" id="w-save">PDFを保存する</button></div><p class="msg" id="w-m" role="status">印刷は、保存したPDFを開いてからします。</p>${st === 1 ? '<div class="dact"><button class="sec" id="w-paper" style="flex:1">印刷してわたした（返事を待つ）</button></div>' : ""}</div>`
  : W === "line" ? h("LINEで送る") + `<div class="db"><p>送る相手　<b>${esc(x.ln || "（設定でトークの名前を登録できます）")}</b></p><label class="fl">文章<textarea class="f" id="w-tx">${esc(body(c, W))}</textarea></label><div class="two2"><button class="sec" id="w-copy">1　文章をコピー</button><button class="sec" id="${cs ? "w-share" : "w-save"}">2　${cs ? "PDFをLINEへ" : "PDFを保存"}</button></div><p class="msg" id="w-m" role="status">3　LINEのトークに、文章とPDFを送ります。</p><div class="dact"><button class="sec" id="w-back">もどる</button><button class="go" id="w-ok">LINEで送った</button></div></div>`
  : h("メールで送る") + `<div class="db"><p style="font-size:14px"><span style="color:var(--sub)">差出人</span>　${esc((D.mailFrom || ""))}</p><label class="fl">宛先<input class="f" id="w-to" type="email" value="${esc(x.to || "")}" placeholder="例：info@example.com"></label><label class="fl">件名<input class="f" id="w-sub" value="【よつば建設工業】${months().m}月分ご請求書の確認のお願い"></label><label class="fl">文章<textarea class="f" id="w-tx">${esc(body(c, W))}</textarea></label><div class="two2"><button class="sec" id="w-save">1　PDFを保存</button><button class="sec" id="w-gmail" ${OKM(x.to) ? "" : "disabled"}>2　Gmailを開く</button></div><p class="msg" id="w-m" role="status">3　Gmailに、保存したPDFを付けて送ります。</p><div class="dact"><button class="sec" id="w-back">もどる</button><button class="go" id="w-ok">メールで送った</button></div></div>`;
  if (!d.open) d.showModal();
}
async function pdfOf(b, use) {
  const c = cur(), m = t => { if ($("w-m")) $("w-m").textContent = t; }; if (busy) return; busy = true; b.disabled = true; m("PDFを作っています…");
  try { const bl = await makePdf(model(c)); await use(bl, fname(c), m); } catch (e) { m(e && e.name === "AbortError" ? "とちゅうでやめました。" : "PDFを作れませんでした。もう一度押してください。"); } finally { busy = false; b.disabled = false; }
}
const dl = (bl, f, m) => { const a = document.createElement("a"); a.href = URL.createObjectURL(bl); a.download = f; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); m("PDFを保存しました。"); };
const share = async (bl, f, m) => { const file = new File([bl], f, { type: "application/pdf" }); if (!navigator.canShare({ files: [file] })) return dl(bl, f, m); await navigator.share({ files: [file] }); m("送る相手のトークで、文章もはりつけてください。"); };
async function sent(how) {
  const c = cur(), r = calc(c), x = co(c.id); if (need(r)) { toast("単価か掛け率が、まだ入っていません。", 1); return; }
  const o = {}; o[ip(c.id) + "/st"] = 2; o[ip(c.id) + "/how"] = how; o[ip(c.id) + "/sentAt"] = Date.now(); o[ip(c.id) + "/snap"] = { rows: c.rows, P: P(), rate: x.rate || {}, full: atena(c), reg: x.reg || "", all: r.all };
  if (await save(o)) { Store.log(`${S.ym} ${c.name} 送った（${how}）${r.all}円`); $("dlg").close(); draw(); scrollTo(0, 0); }
}

/* ---------- 操作 ---------- */
const toN = v => Math.min(99999999, +String(v).normalize("NFKC").replace(/\D/g, "") || 0);
const exSave = (c, ex) => save({ [ip(c.id) + "/ex"]: ex.length ? ex : null });
document.addEventListener("click", async e => {
  const b = e.target.closest("button"); if (!b) return; const i = b.id, c = gate === "ok" ? cur() : null; let top = 1;
  if (b.dataset.co != null) { S.c = b.dataset.co; S.o = true; S.v = 0; draw(); scrollTo(0, 0); readNippo(); return; }
  if (i === "login") { b.disabled = true; try { await Store.login(); } catch (x) { b.disabled = false; $("lge").textContent = /popup-blocked/.test(x.code) ? "ログインの窓が開けませんでした。ポップアップを許可してください。" : /closed|cancel/.test(x.code) ? "" : "ログインできませんでした。もう一度押してください。"; } return; }
  if (i === "logout") { Store.logout(); return; }
  if (i === "reload") { readNippo(1); return; }
  if (i === "snd" || i === "pdf") { W = i === "pdf" ? "pdf" : ""; dlg(); return; }
  if (i.startsWith("w-")) {
    const k = i.slice(2);
    if (k === "x") $("dlg").close(); else if (k === "back") { W = ""; dlg(); } else if (k === "ok") sent(W); else if (k === "paper") sent("pdf"); else if (k === "save") pdfOf(b, dl); else if (k === "share") pdfOf(b, share);
    else if (k === "copy") navigator.clipboard.writeText($("w-tx").value).then(() => $("w-m").textContent = "文章をコピーしました。LINEのトークで、はりつけます。", () => { $("w-tx").select(); $("w-m").textContent = "文章をえらびました。コピーしてください。"; });
    else if (k === "gmail") { window.open(`https://mail.google.com/mail/?authuser=${encodeURIComponent((D.mailFrom || ""))}&view=cm&fs=1&to=${encodeURIComponent($("w-to").value.trim())}&su=${encodeURIComponent($("w-sub").value)}&body=${encodeURIComponent($("w-tx").value)}`, "_blank", "noopener"); $("w-m").textContent = "Gmailが開いたら、保存したPDFを付けて送ってください。"; }
    else { W = k; dlg(); } return;
  }
  if (/^m-?1$/.test(i)) { S.ym = shift(S.ym, +i.slice(1)); S.c = null; S.o = false; NP = { ym: S.ym, st: "load", rows: [], at: 0 }; draw(); readNippo(1); return; }
  if (i.startsWith("nav-")) { S.t = i.slice(4); S.o = false; }
  else if (i === "back") S.o = false;
  else if (i === "torate") { S.t = "rate"; S.o = false; draw(); const n = AL.findIndex(x => x.id === S.c); if (n >= 0) { $("rb" + n).scrollIntoView({ block: "center" }); const f = calc(c).need.find(k => "dtmf".includes(k)) || "d"; $("r-" + f + "-" + n).focus({ preventScroll: true }); } return; }
  else if (i === "toearly") { const n = calc(c).need; S.t = "conf"; S.o = false; S.g = n.includes("early") || n.includes("sudden") ? 2 : 1; draw(); return; }
  else if (/^g\d$/.test(i)) S.g = +i[1];
  else if (/^v\d$/.test(i)) S.v = +i[1];
  else if (i.startsWith("y-")) { const n = +i.slice(7); await save({ [`co/${AL[n].id}/way`]: i.slice(2, 6) }); top = 0; }
  else if (i === "rst") { const q = P(); await save({ P: Object.assign({}, C.PAPER, { w5: q.w5, h5: q.h5, w6: q.w6, h6: q.h6 }) }); top = 0; }
  else if (i === "mk") { await readNippo(1); const n = cur(); if (!n) return; if (await save({ [ip(n.id) + "/st"]: 1, [ip(n.id) + "/name"]: n.name, [ip(n.id) + "/solo"]: n.solo, [ip(n.id) + "/at"]: Date.now() })) Store.log(`${S.ym} ${n.name} 作った`); }
  else if (i === "s1" || i === "s3") { const v = inv(c.id), all = calc(c).all; if (await save(i === "s3" ? { [ip(c.id) + "/st"]: 3, [ip(c.id) + "/okAt"]: Date.now() } : { [ip(c.id) + "/st"]: 1, [ip(c.id) + "/snap"]: null, [ip(c.id) + "/okAt"]: null })) Store.log(`${S.ym} ${c.name} ${i === "s3" ? "確定した" : v.st === 3 ? "確定を取り消した" : "直しにもどした"} ${all}円`); }
  else if (i.startsWith("ad")) { const a = ADD[+i[2]], ex = exOf(inv(c.id)); ex.push({ t: a[0], a: 0, s: a[1] }); await exSave(c, ex); draw(); $((a[0] ? "xa" : "xn") + (ex.length - 1))?.focus(); return; }
  else if (i.startsWith("xd")) { const ex = exOf(inv(c.id)); ex.splice(+i.slice(2), 1); await exSave(c, ex); top = 0; }
  else return;
  draw(); if (top) scrollTo(0, 0); $(i)?.focus({ preventScroll: true });
});
/* 打っているあいだは画面だけ直し、らんを出た時に保存する */
document.addEventListener("input", e => {
  const id = e.target.id, v = e.target.value;
  if (id === "w-to") { $("w-gmail").disabled = !OKM(v.trim()); return; }
  if (/^x[na]\d/.test(id) || id === "food") { const c = cur(), iv = ((D.inv ??= {})[S.ym] ??= {})[c.id] ??= {}; if (id === "food") iv.foodDays = toN(v); else { const ex = exOf(iv), n = +id.slice(2); if (!ex[n]) return; if (id[1] === "n") ex[n].t = v; else ex[n].a = toN(v); iv.ex = ex; } $("paper").innerHTML = paper(c); }
  else if (id.startsWith("r-")) { const n = +id.slice(4), a = AL[n].id; ((D.co ??= {})[a] ??= {}).rate = Object.assign({}, co(a).rate, { [id[2]]: toN(v) }); $("tb" + n).innerHTML = tbl(a); }
  else if (id.startsWith("p-")) { const k = id.slice(2), x = parseFloat(v.normalize("NFKC")); if (x > 0 && x <= 24) D.P = Object.assign(P(), { [k]: Math.round(x * 1000) / 1000 }); else if ("56".includes(k[1]) && !v.trim()) D.P = Object.assign(P(), { [k]: 0 }); document.querySelectorAll("[id^=e-]").forEach(z => { if (z.id.length === 4) z.textContent = exv(z.id.slice(2)); }); }
});
document.addEventListener("change", async e => {
  const t = e.target, id = t.id; let ok;
  if (/^x[na]\d/.test(id)) { const c = cur(), ex = exOf(inv(c.id)), n = +id.slice(2); if (!ex[n]) return; if (id[1] === "a") t.value = ex[n].a ? N(ex[n].a) : ""; ok = exSave(c, ex); }
  else if (id === "food") { t.value = toN(t.value); ok = save({ [ip(S.c) + "/foodDays"]: toN(t.value) }); }
  else if (id.startsWith("r-")) { const n = toN(t.value), a = AL[+id.slice(4)]; t.value = n ? N(n) : ""; ok = save({ [`co/${a.id}/rate/${id[2]}`]: n || null, [`co/${a.id}/name`]: a.name }); Store.log(`単価 ${a.name} ${RT.find(r => r[0] === id[2])[1]} ${n}円`); }
  else if (id.startsWith("p-")) { const k = id.slice(2); t.value = P()[k] || ""; ok = save({ P: P() }); Store.log(`掛け率 ${k} ${P()[k]}`); }
  else if (id.startsWith("q-")) { const [, f, n] = id.split("-"), a = AL[+n]; let v = f === "to" || f === "reg" ? t.value.normalize("NFKC").trim() : t.value.trim(); if (f === "reg") v = v.toUpperCase().replace(/[\s-]/g, ""); t.value = v; const er = $(`er-${f}-${n}`); if (er) er.textContent = !v ? "" : f === "to" ? (OKM(v) ? "" : "アドレスの形を確かめてください。") : OKR(v) ? "" : "T のあとに、数字が13けた要ります。"; ok = save({ [`co/${a.id}/${f}`]: v || null, [`co/${a.id}/name`]: a.name }); }
  else if (id === "w-to") { const v = t.value.trim(); if (OKM(v)) save({ [`co/${S.c}/to`]: v }); return; }
  else if (/^a[sr]\d/.test(id)) { ok = save({ ["asg/" + C.key(t.dataset.n)]: t.value || null }); t.blur(); }
  else return;
  if (await ok) toast("保存しました"); later();
});
document.addEventListener("visibilitychange", () => { if (!document.hidden && gate === "ok") readNippo(); });
draw();
Store.init((g, d) => { const first = gate !== "ok" && g === "ok"; gate = g; if (g === "ok") D = d; else if (g !== "load") { D = {}; $("dlg").open && $("dlg").close(); } if (first) { draw(); readNippo(1); } else later(); });
})();
