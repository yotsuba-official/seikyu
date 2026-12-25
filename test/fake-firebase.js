/* テスト用の、にせものの Firebase（firebase-app.js のかわりに読ませる） */
(function(){
let T=JSON.parse(localStorage.getItem('T')||'{}'),L=[],user=JSON.parse(localStorage.getItem('U')||'null'),ac;
const get=p=>p.split('/').filter(Boolean).reduce((o,k)=>o==null?null:o[k]??null,T);
const clean=v=>{if(v&&typeof v==='object'){const o={};Object.entries(v).forEach(([k,x])=>{if(/[.#$\[\]\/]/.test(k))throw Error('bad key '+k);x=clean(x);if(x!==null&&x!==undefined)o[k]=x});return Object.keys(o).length?o:null}if(typeof v==='number'&&!isFinite(v))throw Error('NaN');return v};
const set=(p,v)=>{const a=p.split('/').filter(Boolean),k=a.pop();let o=T;a.forEach(x=>o=o[x]??={});v=clean(v);if(v===null)delete o[k];else o[k]=v;T=clean(T)||{};localStorage.setItem('T',JSON.stringify(T))};
const arr=v=>{if(v&&typeof v==='object'){const ks=Object.keys(v);const o={};ks.forEach(k=>o[k]=arr(v[k]));if(ks.every(k=>/^\d+$/.test(k))&&Math.max(...ks)<ks.length*2)return ks.reduce((a,k)=>(a[k]=o[k],a),[]);return o}return v};
const fire=()=>L.forEach(f=>f());const okU=()=>user&&(T.admins||{})[user.email.replace(/\./g,',')];
const ref=p=>({on(e,cb,er){const f=()=>okU()?cb({val:()=>arr(get(p))}):er({code:'PERMISSION_DENIED',message:'permission_denied'});L.push(f);setTimeout(f)},off(){L=[]},
 update(o){if(window.FAIL)return Promise.reject(Error('x'));Object.entries(o).forEach(([k,v])=>set(p+'/'+k,v));fire();return Promise.resolve()},push(v){set(p+'/L'+Date.now()+Math.random().toString().slice(2,8),{...v,at:Date.now()});fire();return Promise.resolve()}});
const auth=()=>({onAuthStateChanged(f){ac=f;setTimeout(()=>f(user))},signInWithPopup(){user={email:window.LOGIN||'a.b@example.com'};localStorage.setItem('U',JSON.stringify(user));ac(user);return Promise.resolve()},signOut(){user=null;localStorage.removeItem('U');ac(null);return Promise.resolve()}});
auth.GoogleAuthProvider=function(){this.setCustomParameters=()=>{}};const database=()=>({ref});database.ServerValue={TIMESTAMP:0};
window.firebase={initializeApp(){},auth,database};window.TREE=()=>T;
})();
