/* 外注請求 — つなぐ先の設定。直すのはここだけ。
   パスワードやサービスアカウントの鍵は、ここに書かない */
window.GS_CONFIG = {
  appName: "外注請求",
  /* Firebase の画面（プロジェクトの設定 → マイアプリ）の firebaseConfig と同じ内容 */
  firebase: {
    apiKey: "AIzaSyAtyUpvn1pFcNvpfK-KYwOioZlI_C7f4do",
    authDomain: "yotsuba-seikyu-66010.firebaseapp.com",
    databaseURL: "https://yotsuba-seikyu-66010-default-rtdb.firebaseio.com",
    projectId: "yotsuba-seikyu-66010",
    messagingSenderId: "82151252807",
    appId: "1:82151252807:web:993b6602371e19c443e262"
  },
  /* 日報アプリのデータベース。読むだけ。書きこまない */
  nippoDbUrl: "https://yotsuba-nippo-default-rtdb.firebaseio.com",
  us: "株式会社よつば建設工業"
};
