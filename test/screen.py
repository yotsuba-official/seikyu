# 画面のテスト。python3 test/screen.py（playwright が要る）。にせものの Firebase と日報で動かす
import json,os,re,sys
from playwright.sync_api import sync_playwright as PW
H=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));O=os.environ.get('SHOT','/tmp');n=ng=0
def eq(a,b,m):
    global n,ng;n+=1
    if a!=b:ng+=1;print('×',m,repr(a)[:300],'≠',repr(b)[:300])
def R(d,who,co,h,no='OH26001',j='配管の架台づくり',**k):return dict(d=d,n=who,k=k.pop('kb','協力'),shozoku=co,no=no,j=j,h=h,late=0,early=0,s=k.pop('s',0),y=0,off=k.pop('off',0),**k)
rows=[R('2026-11-04','青木','みほん工業',{'平日現場':8}),R('2026-11-05','青木','みほん工業',{'平日現場':8,'現場残業':2}),R('2026-11-10','石井','みほん工業',{'平日現場':8,'移動行き':2},s=1,no='',j='<img src=x onerror=alert(1)>'),
 R('2026-11-08','青木','みほん工業',{'平日現場':8}),R('2026-11-11','青木','みほん工業',{},off=1),R('2026-11-04','江口','個人応援',{'平日工場':8,'早出':1}),R('2026-11-04','上田','個人応援',{'平日工場':8}),R('2026-11-06','山田<b>','',{'平日現場':8},kb=''),R('2026-11-04','自社太郎','よつば建設',{'平日現場':8},kb='自社')]
workers=[dict(name='青木',kubun='協力',shozoku='みほん工業',active=True),dict(name='江口',kubun='協力',shozoku='個人応援',active=True),dict(name='x',kubun='外注協力',shozoku='見本プラント',active=False),dict(name='自社太郎',kubun='自社',shozoku='よつば建設')]
def run(p,size,mob):
    global rows
    data={'r':list(rows)}
    b=p.chromium.launch();x=b.new_context(viewport=size,has_touch=mob,accept_downloads=True,permissions=['clipboard-read','clipboard-write']);g=x.new_page();er=[];g.set_default_timeout(6000)
    g.on('pageerror',lambda e:er.append(str(e)));g.on('dialog',lambda d:(er.append('dialog'),d.dismiss()))
    def rt(r):
        u=r.request.url
        if u.startswith('https://app/'):
            f=u[12:].split('?')[0] or 'index.html';t=open(H+'/'+f,encoding='utf8').read()
            if f=='config.js':t=t.replace('apiKey: ""','apiKey: "x"')
            return r.fulfill(body=t,content_type={'html':'text/html','css':'text/css'}.get(f.split('.')[-1],'text/javascript')+';charset=utf-8')
        if 'firebase-app' in u:return r.fulfill(body=open(H+'/test/fake-firebase.js',encoding='utf8').read(),content_type='text/javascript')
        if 'firebasejs' in u:return r.fulfill(body='',content_type='text/javascript')
        if 'yotsuba-nippo' in u:
            v=workers if 'workers' in u else data['r'] if '2026-11' in u else None
            return r.fulfill(json=v,headers={'access-control-allow-origin':'*'}) if v is not None else r.fulfill(body='null',content_type='application/json',headers={'access-control-allow-origin':'*'})
        r.abort()
    x.route('**/*',rt);
    g.add_init_script("const _D=Date;const o=new _D('2026-12-05T09:00:00+09:00')-_D.now();Date=class extends _D{constructor(...a){a.length?super(...a):super(_D.now()+o)}static now(){return _D.now()+o}}")
    T=lambda q:re.sub(r'\s+',' ',g.inner_text(q)).strip();tr=lambda:g.evaluate('TREE()');W=lambda:eq(g.evaluate('document.documentElement.scrollWidth')<=size['width'],True,'横にはみ出さない');w=lambda:g.wait_for_timeout(400)
    s='m' if mob else 'p';sh=lambda k:g.screenshot(path=f'{O}/{s}{k}.png',full_page=k!='dlg')
    g.goto('https://app/');g.wait_for_selector('#login');sh('login');g.click('#login');g.wait_for_selector('text=名簿に入っていません');eq(True,True,'名簿にいない人は入れない')
    g.evaluate("localStorage.setItem('T',JSON.stringify({data:{mailFrom:'jimu@example.com'},admins:{'a,b@example,com':true}}))");g.reload();g.wait_for_selector('.cos');w();sh('list')
    eq('みほん工業' in T('.cos') and '江口（個人応援）' in T('.cos') and '上田（個人応援）' in T('.cos') and '自社太郎' not in T('.cos'),True,'会社の一覧');eq(g.locator('.cos button').count(),3,'3つ');eq(g.locator('img,.list script').count(),0,'文字を命令にしない');W()
    g.select_option('#as0','みほん工業');w();eq(g.locator('#as0').count(),0,'割り当て');eq(tr()['data']['asg'],{'山田<b>':'みほん工業'},'割り当ての保存')
    co=lambda t:(g.click('#back') if mob and g.locator('#back').is_visible() else None,g.click(f'.cos button:has-text("{t}")'),w())
    co('みほん工業');eq('先に、この会社の単価' in T('.det'),True,'単価がまだ');g.click('#torate');g.keyboard.type('15000');g.keyboard.press('Tab');w();
    i=g.evaluate("[...document.querySelectorAll('.rs h3')].findIndex(e=>e.textContent==='みほん工業')");eq(g.input_value(f'#r-d-{i}'),'15,000','けたの点')
    for k,v in dict(t='２５０００',m='1500',f='2000').items():g.fill(f'#r-{k}-{i}',v)
    g.keyboard.press('Tab');w();g.click(f'#dt{i} summary');eq('2,343' in T(f'#tb{i}') and '4,687' in T(f'#tb{i}'),True,'自動で出る金額');sh('rate');W();eq(tr()['data']['co']['みほん工業']['rate'],dict(d=15000,t=25000,m=1500,f=2000),'単価の保存')
    g.click('#nav-home');co('みほん工業');eq('日曜・祝日なのに「平日」' in T('.det'),True,'日曜の平日を知らせる');g.click('#mk');g.wait_for_selector('#paper');w()
    # 15000*4(4,5,6,8日) + 2343*2 + 25000 + 1500*2 = 92686 → 税9268 → 食費2000
    eq(T('.sum .n'),'¥103,954','合計');eq('<img' in T('#paper'),True,'件名はただの文字');eq(g.locator('#paper img').count(),0,'絵にならない')
    g.click('#ad1');g.keyboard.type('50000');eq(T('.sum .n'),'¥158,954','打つとすぐ変わる');g.click('#ad3');w();g.keyboard.type('1000');g.keyboard.press('Tab');w();eq(T('.sum .n'),'¥157,854','差し引き')
    g.fill('#food','0');g.keyboard.press('Tab');w();eq(T('.sum .n'),'¥155,854','食費の日数');g.fill('#food','1');g.keyboard.press('Tab');w();sh('bill');W()
    g.reload();g.wait_for_selector('.cos');w();co('みほん工業');eq(T('.sum .n'),'¥157,854','開き直しても同じ')
    g.click('#v1');sh('days');W();eq('合計（時間） 40 2 2' in T('.det'),True,'明細の合計');g.click('#v0')
    g.click('#pdf');
    with g.expect_download() as d:g.click('#w-save')
    d.value.save_as(f'{O}/{s}.pdf');eq(d.value.suggested_filename,'請求書_2026年11月分_みほん工業.pdf','PDFの名前');w();g.click('#w-x')
    g.click('#snd');g.screenshot(path=f'{O}/{s}dlg.png');g.click('#w-line');g.click('#w-copy');w();eq('157,854円（税込）' in g.evaluate('navigator.clipboard.readText()'),True,'LINEの文章');g.click('#w-back');g.click('#w-mail');eq(g.is_disabled('#w-gmail'),True,'宛先が無いと開けない');g.fill('#w-to','a@example.com');eq(g.is_disabled('#w-gmail'),False,'宛先');g.screenshot(path=f'{O}/{s}mail.png')
    g.evaluate("window.open=u=>window.U=u");g.click('#w-gmail');eq('authuser=jimu%40example.com' in g.evaluate('U') and 'to=a%40example.com' in g.evaluate('U'),True,'Gmailの宛先');g.click('#w-ok');w()
    eq('メールで送りました' in T('.act') and '12月10日' in T('.act'),True,'送った');eq(tr()['data']['inv']['2026-11']['みほん工業']['st'],2,'保存')
    # 送ったあとは、単価・掛け率・日報が変わっても金額は変わらない
    g.evaluate("localStorage.setItem('T',JSON.stringify((t=>(t.data.co['みほん工業'].rate.d=99999,t.data.P={w2:9},t))(TREE())))");data['r']=rows+[R('2026-11-12','青木','みほん工業',{'平日現場':8})]
    g.reload();g.wait_for_selector('.cos');w();co('みほん工業');eq(T('.sum .n'),'¥157,854','送った金額は動かない');eq('日報が変わりました' in T('.det') and '¥174,354' in T('.det'),True,'変わったことを知らせる')
    g.click('#s3');w();eq('確定ずみです' in T('.act'),True,'確定');sh('done');g.click('#s1');w();eq(tr()['data']['inv']['2026-11']['みほん工業'].get('snap'),None,'取り消すと今の単価にもどる')
    # 早出
    if mob:g.click('#back')
    g.click('#nav-rate');i=g.evaluate("[...document.querySelectorAll('.rs h3')].findIndex(e=>e.textContent==='江口（個人応援）')");g.fill(f'#r-d-{i}','15000');g.keyboard.press('Tab');w();g.click('#nav-home');co('江口');eq('早出の掛け率' in T('.det'),True,'早出がまだ');g.click('#toearly');g.fill('#p-w5','1.25');g.keyboard.press('Tab');w();eq(T('#e-w5'),'¥2,343','早出の金額');sh('early');W();g.click('#g1');sh('kake');W();g.click('#rst');w();eq((g.input_value('#p-w2'),tr()['data']['P']['w5']),('1.25',1.25),'もどしても早出は残る')
    g.click('#nav-home');co('江口');g.click('#mk');g.wait_for_selector('#paper');eq(T('.sum .n'),'¥19,077','早出入り')
    if mob:g.click('#back')
    g.click('#nav-conf');g.click('#g0');sh('regs');W();j=g.evaluate("[...document.querySelectorAll('.rs h3')].findIndex(e=>e.textContent==='江口（個人応援）')");g.fill(f'#q-reg-{j}','ｔ１２３');g.keyboard.press('Tab');eq('13けた' in T(f'#er-reg-{j}'),True,'番号の形');g.fill(f'#q-full-{j}','江口 太郎');g.keyboard.press('Tab');w();g.click('#nav-home');co('江口');eq('江口 太郎' in T('#paper'),True,'請求書に出す名前')
    if mob:g.click('#back')
    g.click('#m1');w();eq('外注さんの日報がありません' in T('.list') and '2026年12月分' in T('.mon'),True,'次の月');g.click('#m-1');w();eq(g.locator('.cos button').count(),3,'もどる')
    g.evaluate('FAIL=1');co('上田');
    if g.locator('#torate').count():g.click('#torate');g.keyboard.type('1');g.keyboard.press('Tab');w();eq('保存できませんでした' in T('#toast'),True,'保存できない時に知らせる')
    g.evaluate('FAIL=0');g.click('#nav-conf');g.click('#logout');g.wait_for_selector('#login');eq(g.locator('.cos').count(),0,'ログアウトすると消える');eq(er,[],'エラーなし');b.close()
with PW() as p:run(p,dict(width=390,height=800),True);run(p,dict(width=1280,height=860),False)
print(f'× {ng}/{n}' if ng else f'○ {n}こ全部');sys.exit(1 if ng else 0)
