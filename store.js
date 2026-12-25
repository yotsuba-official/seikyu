/* 外注請求 — 保存とログイン。
   保存先は Firebase Realtime Database の data/ の下。入れるのは、admins にいるメールの Google アカウントだけ（守りのルールが決める）
     data/P            掛け率
     data/co/{会社}    { rate:{d,t,m,f}, way, to, ln, reg, full }
     data/asg/{名前}   会社の名前が無い人の割り当て
     data/inv/{年月}/{会社}  { st, ex, foodDays, how, at, by, snap }
     data/log          変えた記録
     data/mailFrom     メールの差出人（Firebase の画面から入れる） */
(function () {
"use strict";
var CFG = window.GS_CONFIG, base = "https://www.gstatic.com/firebasejs/8.10.1/", auth, ref;
var S = { user: null };
function load(src) { return new Promise(function (ok, ng) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = function () { ng(new Error("load")); }; document.head.appendChild(s); }); }
/* cb(状態, データ) … "out"=ログイン前 "deny"=名簿にいない "ok"=データが来た "err"=つながらない */
S.init = function (cb) {
  if (!CFG.firebase || !CFG.firebase.apiKey) { cb("wait"); return; }
  load(base + "firebase-app.js").then(function () { return Promise.all([load(base + "firebase-auth.js"), load(base + "firebase-database.js")]); }).then(function () {
    firebase.initializeApp(CFG.firebase); auth = firebase.auth(); auth.languageCode = "ja";
    auth.onAuthStateChanged(function (u) {
      if (ref) { ref.off(); ref = null; }
      S.user = u; if (!u) { cb("out"); return; }
      cb("load"); ref = firebase.database().ref("data");
      ref.on("value", function (s) { cb("ok", s.val() || {}); }, function (e) { ref = null; cb(/permission/i.test(e.code + e.message) ? "deny" : "err"); });
    });
  }).catch(function () { cb("err"); });
};
S.login = function () { var p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" }); return auth.signInWithPopup(p); };
S.logout = function () { return auth.signOut(); };
S.update = function (o) { return firebase.database().ref("data").update(JSON.parse(JSON.stringify(o, function (k, v) { return v === undefined ? null : v; }))); };
S.log = function (what) { return firebase.database().ref("data/log").push({ at: firebase.database.ServerValue.TIMESTAMP, by: S.user.email, what: what }); };
/* 日報は読むだけ */
S.nippo = function (path) { return fetch(CFG.nippoDbUrl + "/" + path + ".json", { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("nippo " + r.status); return r.json(); }).then(function (v) { return Object.values(v || {}).filter(Boolean); }); };
window.Store = S;
})();
