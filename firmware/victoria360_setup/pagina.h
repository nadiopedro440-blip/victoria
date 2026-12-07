#pragma once
const char PAGE[] PROGMEM = R"HTML(<!doctype html><html lang="pt"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="color-scheme" content="light">
<title>VICTORIA360 Setup</title>
<style>
:root{--bg:#f4f5f7;--sf:#fff;--ink:#14181f;--mut:#667085;--ln:#e2e5ea;--ln2:#eef0f3;--br:#d9531e;--brd:#b94212;--ok:#0e7a4f;--wa:#a15c07;--bd:#b3261e;--hd:#101820;
--sans:"Segoe UI Variable Text","Segoe UI",system-ui,-apple-system,"SF Pro Text",Roboto,"Helvetica Neue",Arial,sans-serif;
--mono:ui-monospace,"SF Mono","Cascadia Mono",Consolas,Menlo,monospace}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:14.5px/1.5 var(--sans);font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased}
header{background:var(--hd);color:#fff;height:52px;padding:0 16px;display:flex;align-items:center;justify-content:space-between}
.mark{font-weight:600;letter-spacing:.02em;font-size:15px;display:flex;align-items:center}.mark b{color:#f08a5d;font-weight:600}
.sub{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#8d9aab;margin-left:12px;padding-left:12px;border-left:1px solid #2b3744;font-weight:500}
.out{font:inherit;font-size:13px;background:transparent;color:#cdd6e0;border:1px solid #2f3b49;border-radius:6px;padding:5px 12px;cursor:pointer}
main{max-width:540px;margin:0 auto;padding:18px 14px 36px}
h1{font-size:16px;font-weight:600;margin:0 0 2px;letter-spacing:-.005em}
h2{font-size:13px;font-weight:600;margin:0}
p.s{margin:0 0 16px;color:var(--mut);font-size:13px}
.card{background:var(--sf);border:1px solid var(--ln);border-radius:8px;padding:18px 18px 20px;margin-bottom:12px}
.k{display:block;font-size:11px;font-weight:600;letter-spacing:.07em;text-transform:uppercase;color:var(--mut);margin:16px 0 6px}
.k .o{text-transform:none;letter-spacing:0;font-weight:400}
.unit{display:grid;grid-template-columns:1.3fr 1fr;gap:1px;background:var(--ln);border:1px solid var(--ln);border-radius:8px;overflow:hidden;margin-bottom:14px}
.unit>div{background:#fff;padding:11px 14px}.unit .v{font-weight:600;margin-top:2px;font-size:14px}
.unit .k{margin:0}.unit .w{grid-column:1/-1}
.tabs{display:flex;border-bottom:1px solid var(--ln);margin:0 0 14px}
.tabs button{font:inherit;font-size:13.5px;border:0;background:transparent;color:var(--mut);padding:10px 14px;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px}
.tabs button.on{color:var(--ink);font-weight:600;border-bottom-color:var(--br)}
.steps{display:flex;align-items:center;margin:0 0 14px;font-size:12.5px;color:var(--mut)}
.stp{display:flex;align-items:center;gap:8px;white-space:nowrap}
.stp i{font-style:normal;width:22px;height:22px;border-radius:50%;border:1.5px solid #c3c9d2;display:grid;place-items:center;font-size:11.5px;font-weight:600;background:#fff}
.stp.on{color:var(--ink);font-weight:600}.stp.on i{background:var(--ink);border-color:var(--ink);color:#fff}
.stp.dn i{background:var(--ok);border-color:var(--ok);color:#fff}
.bar{flex:1;height:1.5px;background:#d3d8df;margin:0 8px;min-width:10px}
.kv{display:flex;justify-content:space-between;gap:16px;padding:10px 0;border-top:1px solid var(--ln2);font-size:14px}
.kv:first-of-type{border-top:0}.kv span:first-child{color:var(--mut)}.kv b{font-weight:600;text-align:right}
.st{display:inline-flex;align-items:center;gap:7px;font-size:13px;font-weight:600}
.st:before{content:"";width:7px;height:7px;border-radius:50%;background:currentColor}
.s-ok{color:var(--ok)}.s-wa{color:var(--wa)}.s-bd{color:var(--bd)}.s-n{color:var(--mut)}
input,select{width:100%;height:44px;padding:0 12px;border:1px solid #ccd2da;border-radius:6px;font:inherit;background:#fff;color:var(--ink)}
input:focus,select:focus{outline:0;border-color:var(--ink);box-shadow:0 0 0 3px rgba(20,24,31,.08)}
input[type=checkbox]{height:18px;width:18px}
#cod{font-family:var(--mono);font-size:19px;letter-spacing:.12em;text-align:center;font-weight:500}
.mono{font-family:var(--mono)}
button{font:inherit;cursor:pointer}
.btn{display:block;width:100%;height:44px;margin-top:14px;border:0;border-radius:6px;background:var(--br);color:#fff;font-weight:600;font-size:14.5px}
.btn:hover{background:var(--brd)}.btn:disabled{opacity:.45;cursor:default}
.btn.g{background:#fff;color:var(--ink);border:1px solid #ccd2da}.btn.g:hover{background:#f6f7f9}
.btn.d{background:#fff;color:var(--bd);border:1px solid #e3b5b1}.btn.d:hover{background:#fdf3f2}
.seg{display:flex;border:1px solid #ccd2da;border-radius:6px;overflow:hidden}
.seg button{flex:1;border:0;background:#fff;padding:10px 6px;font-size:13.5px;color:var(--mut)}
.seg button+button{border-left:1px solid #ccd2da}.seg button.on{background:var(--ink);color:#fff;font-weight:600}
.err{margin-top:14px;padding:10px 12px;border-radius:6px;background:#fdf3f2;border:1px solid #f1cbc8;color:var(--bd);font-size:13.5px}
.okm{margin-top:14px;padding:10px 12px;border-radius:6px;background:#eef8f3;border:1px solid #c5e6d6;color:var(--ok);font-size:13.5px}
.tl{margin-top:8px}.tr{display:flex;gap:12px;padding:10px 0;border-top:1px solid var(--ln2)}.tr:first-child{border-top:0}
.ic{flex:none;width:18px;height:18px;border-radius:50%;border:1.5px solid #c3c9d2;margin-top:2px;position:relative}
.ic.i1{border-color:var(--br);border-top-color:transparent;animation:g .9s linear infinite}
.ic.i2{background:var(--ok);border-color:var(--ok)}.ic.i2:after{content:"";position:absolute;left:5px;top:2px;width:4px;height:8px;border:solid #fff;border-width:0 2px 2px 0;transform:rotate(45deg)}
.ic.i3{background:var(--bd);border-color:var(--bd)}.ic.i3:after{content:"×";position:absolute;inset:0;color:#fff;font-size:14px;line-height:15px;text-align:center}
@keyframes g{to{transform:rotate(360deg)}}
.dt{font-size:12.5px;color:var(--mut)}
.log{font:12px/1.65 var(--mono);color:#2b3542}.log div{padding:4px 0;border-top:1px solid var(--ln2)}.log div:first-child{border-top:0}
.chk{display:flex;align-items:center;gap:12px;padding:11px 0;border-top:1px solid var(--ln2);font-size:14px}
.chk:first-of-type{border-top:0}.chk input{flex:none;accent-color:var(--ink)}.chk label{margin:0}
.gh{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
.row2{display:flex;gap:10px}
footer{margin-top:18px;text-align:center;font-size:12px;color:var(--mut)}
[hidden]{display:none!important}
.rl{display:grid;gap:6px;margin:8px 0}
.rl button{display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%;padding:10px 12px;border:1px solid rgba(128,128,128,.35);border-radius:10px;background:transparent;color:inherit;font:inherit;text-align:left}
.rl button.sel{border-color:#ff6a1f}
.rl .q{opacity:.7;font-size:12px;white-space:nowrap}
.rl .m{opacity:.7;padding:6px 2px;font-size:13px}
</style></head><body>

<div id="vl"><header><div class="mark">VICTORIA<b>360</b><span class="sub">Setup</span></div></header>
<main><div class="card" style="margin-top:26px">
<h1>Acesso ao equipamento</h1><p class="s">Autenticação de técnico autorizado.</p>
<div class="seg"><button type="button" id="s1" class="on" onclick="seg('tecnico')">Técnico de instalação</button><button type="button" id="s2" onclick="seg('admin')">Administrador</button></div>
<label class="k" for="lp">Palavra-passe</label><input id="lp" type="password" autocomplete="off" onkeydown="if(event.key==='Enter')entrar()">
<button class="btn" onclick="entrar()">Autenticar</button><div class="err" id="le" hidden></div></div>
<footer>Acesso restrito a pessoal autorizado · Webtec Solution</footer></main></div>

<div id="va" hidden><header><div class="mark">VICTORIA<b>360</b><span class="sub">Setup</span></div><button class="out" onclick="sair()">Sair</button></header>
<main>
<div class="unit">
<div><span class="k">Unidade</span><div class="v mono" id="hid">—</div></div>
<div><span class="k">Modo</span><div class="v" id="hmodo"></div></div>
<div class="w"><span class="k">Associação</span><div class="v" id="hemp"></div></div>
<div class="w"><span class="k">Sessão</span><div class="v" id="hnv" style="font-weight:500"></div></div>
</div>
<nav class="tabs"><button id="t_inst" onclick="tabs('inst')">Instalação</button><button id="t_diag" onclick="tabs('diag')">Diagnóstico</button><button id="t_log" onclick="tabs('log')">Registo</button><button id="t_man" onclick="tabs('man')" hidden>Manutenção</button></nav>

<section id="s_inst">
<div class="card" id="lock" hidden><h1>Unidade associada</h1><p class="s" style="margin:0">Associada a <b id="lk_d"></b>. A configuração está bloqueada. Para reassociar, o administrador usa o separador Manutenção.</p></div>
<div id="wiz">
<div class="steps"><div class="stp on" id="c1"><i>1</i><span>Equipamento</span></div><div class="bar"></div><div class="stp" id="c2"><i>2</i><span>Rede</span></div><div class="bar"></div><div class="stp" id="c3"><i>3</i><span>Associação</span></div></div>

<section class="card" id="p1"><h1>Equipamento</h1><p class="s">Verifique a unidade antes de a associar.</p>
<div class="kv"><span>Identificação</span><b class="mono" id="i_id">—</b></div>
<div class="kv"><span>Firmware</span><b id="i_fw">—</b></div>
<div class="kv"><span>Módulo de comunicação</span><b id="i_md">—</b></div>
<button class="btn" onclick="ir(2)">Continuar</button></section>

<section class="card" id="p2" hidden><h1>Rede de comunicação</h1><p class="s">Escolha como a unidade comunica com a plataforma e teste a ligação.</p>
<div id="rd_i"></div>
<button class="btn" id="b2n" disabled onclick="ir(3)">Continuar</button>
<button class="btn g" onclick="ir(1)">Voltar</button></section>

<section class="card" id="p3" hidden><h1>Associação à plataforma</h1><p class="s">Introduza o código gerado na plataforma (Viaturas → Código do hardware).</p>
<label class="k" for="cod">Código de associação</label><input id="cod" inputmode="numeric" autocomplete="off" placeholder="0000-0000-0000-0000">
<button class="btn" id="bass" onclick="assoc()">Associar unidade</button><button class="btn g" onclick="ir(2)">Voltar</button><div class="err" id="e3" hidden></div></section>

<section class="card" id="prog" hidden><h1 id="pt">A associar</h1><p class="s" id="ps">Não desligue a unidade.</p>
<div class="tl"><div class="tr"><span class="ic" id="d1"></span><div>A ligar à rede</div></div>
<div class="tr"><span class="ic" id="d2"></span><div>A validar o código</div></div>
<div class="tr"><span class="ic" id="d3"></span><div>Unidade associada</div></div></div>
<div class="err" id="ep" hidden></div>
<div id="okb" hidden><div class="okm">Unidade <b id="okid"></b> associada. Aguarde a aprovação do administrador na plataforma.</div>
<button class="btn" id="bcon" onclick="concluir()">Concluir instalação</button></div>
<button class="btn g" id="btry" hidden onclick="ir(2)">Tentar de novo</button></section>
</div></section>

<section id="s_diag" hidden><div id="dg"></div></section>
<section id="s_log" hidden><div class="card"><h2>Registo de atividade</h2><div class="log" id="lg" style="margin-top:8px">—</div></div></section>

<section id="s_man" hidden>
<div class="card"><h1>Módulos instalados</h1><p class="s">Ative só o que está ligado. Os módulos desativados não geram leituras.</p>
<div class="chk"><input type="checkbox" id="m_gps"><label>Módulo GPS (UART2: RX 16, TX 17)</label></div>
<div class="chk"><input type="checkbox" id="m_nivel"><label>Sonda de nível (pino 34)</label></div>
<div class="chk"><input type="checkbox" id="m_valv"><label>Válvula (pino 25)</label></div>
<div class="chk"><input type="checkbox" id="m_tampa"><label>Sensor de abertura da tampa (pino 26)</label></div>
<div class="chk"><input type="checkbox" id="m_bat"><label>Medição de bateria (pino 35)</label></div>
<span class="k">Calibração do nível (0 a 4095): vazio e cheio</span>
<div class="row2"><input id="m_nmin" inputmode="numeric" placeholder="Vazio"><input id="m_nmax" inputmode="numeric" placeholder="Cheio"></div>
<button class="btn" onclick="salvarCfg()">Guardar módulos</button></div>

<div class="card"><h1>Rede de comunicação</h1><p class="s">Rede móvel (operadora) ou Wi-Fi.</p><div id="rd_m"></div></div>

<div class="card"><h1>Palavras-passe de acesso</h1><p class="s">Mínimo de 8 caracteres. Deixe em branco o que não quiser alterar.</p>
<label class="k" for="m_pt">Técnico</label><input id="m_pt" type="password" autocomplete="off">
<label class="k" for="m_pa">Administrador</label><input id="m_pa" type="password" autocomplete="off">
<button class="btn" onclick="salvarSenhas()">Alterar palavras-passe</button></div>

<div class="card"><h1>Operações sensíveis</h1><p class="s">Desassociar permite ligar a unidade a outra viatura. Repor de fábrica apaga tudo e gera credenciais novas.</p>
<button class="btn g" onclick="desassociar()">Desassociar da viatura</button><button class="btn d" onclick="repor()">Repor de fábrica</button></div>
<div id="mm"></div></section>
<footer>VICTORIA360 Setup v2.1 · Webtec Solution</footer></main></div>

<script>
const $=i=>document.getElementById(i);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const FD={'Content-Type':'application/x-www-form-urlencoded'};
const NPM=['Módulo de comunicação','Cartão SIM','Registo na rede móvel','Ligação de dados','Plataforma VICTORIA360'];
const NPW=['Canal de comunicação','Cartão SIM','Ligação Wi-Fi','Endereço IP','Plataforma VICTORIA360'];
let S=null,perfil='tecnico',tab='inst',timer=null,flow=false,rp={},popM=false,cn={};
const st=(t,c)=>'<span class="st s-'+c+'">'+t+'</span>';
async function api(u,b){const o=b?{method:'POST',headers:FD,body:new URLSearchParams(b)}:{};const r=await fetch(u,o);if(r.status===401){sair(true);throw 0}return r.json()}
function seg(p){perfil=p;$('s1').className=p==='tecnico'?'on':'';$('s2').className=p==='admin'?'on':''}
async function entrar(){const e=$('le');e.hidden=true;
 try{const r=await fetch('/api/login',{method:'POST',headers:FD,body:new URLSearchParams({u:perfil,p:$('lp').value})});const d=await r.json();
  if(!d.ok){e.textContent=d.msg||'Credenciais inválidas.';e.hidden=false;return}$('lp').value='';abrir()}
 catch(x){e.textContent='Sem resposta da unidade. Confirme que está ligado à rede VICTORIA360-SETUP.';e.hidden=false}}
async function sair(f){if(!f){try{await fetch('/api/logout',{method:'POST'})}catch(x){}}clearInterval(timer);flow=false;$('va').hidden=true;$('vl').hidden=false}
async function abrir(){$('vl').hidden=true;$('va').hidden=false;rp={};popM=false;flow=false;cn={};
 $('rd_i').innerHTML=redeHtml('i_');$('rd_m').innerHTML=redeHtml('m_');
 await refresh();clearInterval(timer);timer=setInterval(refresh,2000);ir(1);tabs('inst')}
async function refresh(){try{S=await api('/api/info');pintar();return true}catch(x){return false}}
function tabs(t){tab=t;['inst','diag','log','man'].forEach(k=>{$('s_'+k).hidden=k!==t;$('t_'+k).className=k===t?'on':''});
 if(t==='log')carregarLog();if(t==='man')popularMod();if(t==='diag')diag()}
function redeHtml(p){return '<div class="seg"><button type="button" id="'+p+'c0" onclick="setCanal(\''+p+'\',0)">Rede móvel</button><button type="button" id="'+p+'c1" onclick="setCanal(\''+p+'\',1)">Wi-Fi</button></div>'+
 '<div id="'+p+'mv"><label class="k" for="'+p+'op">Operadora</label><select id="'+p+'op"><option>Unitel</option><option>Africell</option><option>Movicel</option><option>Outra</option></select>'+
 '<label class="k" for="'+p+'apn">APN <span class="o">(em branco = detetar pelo cartão)</span></label><input id="'+p+'apn" autocapitalize="none" autocomplete="off" placeholder="Automático">'+
 '<label class="k" for="'+p+'pin">PIN do cartão SIM <span class="o">(opcional; em branco mantém; - remove)</span></label><input id="'+p+'pin" type="password" inputmode="numeric" autocomplete="off"></div>'+
 '<div id="'+p+'wf" hidden><button type="button" class="btn g" id="'+p+'sc" onclick="procurarRedes(\''+p+'\')">Procurar redes</button><div class="rl" id="'+p+'rl"></div><label class="k" for="'+p+'ws">Rede escolhida <span class="o">(toque numa rede da lista ou escreva o nome)</span></label><input id="'+p+'ws" autocapitalize="none" autocomplete="off">'+
 '<label class="k" for="'+p+'wp">Palavra-passe do Wi-Fi <span class="o">(em branco mantém a atual)</span></label><input id="'+p+'wp" type="password" autocomplete="off"></div>'+
 '<button class="btn g" id="'+p+'bt" onclick="testarRede(\''+p+'\')">Guardar e testar comunicação</button>'+
 '<div class="err" id="'+p+'er" hidden></div><div class="tl" id="'+p+'tl"></div>'}
function setCanal(p,c){cn[p]=c;$(p+'c0').className=c===0?'on':'';$(p+'c1').className=c===1?'on':'';$(p+'mv').hidden=c===1;$(p+'wf').hidden=c===0}
async function procurarRedes(p){
  const b=$(p+'sc'),l=$(p+'rl');if(b.disabled)return;
  b.disabled=true;b.textContent='A procurar...';
  l.innerHTML='<div class="m">A procurar redes. Se a página parar de responder uns segundos, é normal: a placa muda de canal durante a procura.</div>';
  let r=null,msg='';
  try{await api('/api/redes?novo=1')}catch(x){}
  for(let i=0;i<25&&r===null&&!msg;i++){
    await new Promise(z=>setTimeout(z,900));
    try{const d=await api('/api/redes');if(!d.ok)msg=d.msg||'A procura falhou.';else if(!d.a)r=d.r}catch(x){}
  }
  b.disabled=false;b.textContent='Procurar redes';l.innerHTML='';
  if(r===null){l.innerHTML='<div class="m">'+esc(msg||'Sem resposta. Carregue de novo em Procurar redes. Se o telemóvel saiu da VICTORIA360-SETUP, volte a ligá-lo.')+'</div>';return}
  if(!r.length){l.innerHTML='<div class="m">Nenhuma rede de 2,4 GHz encontrada. Aproxime a placa do router e tente de novo.</div>';return}
  r.sort((a,c)=>c.q-a.q).forEach(x=>{const e=document.createElement('button');e.type='button';e.dataset.s=x.s;
    e.innerHTML='<span></span><span class="q"></span>';e.firstChild.textContent=x.s;
    e.lastChild.textContent=(x.a?'🔒 ':'')+(x.q>=-60?'sinal forte':x.q>=-75?'sinal médio':'sinal fraco');
    e.onclick=()=>escolherRede(p,x.s);l.appendChild(e)})}
function escolherRede(p,s){$(p+'ws').value=s;[...$(p+'rl').children].forEach(c=>c.classList.toggle('sel',c.dataset.s===s));$(p+'wp').focus()}
function popularRede(p){if(rp[p]||!S)return;rp[p]=1;setCanal(p,S.canal===1?1:0);$(p+'op').value=S.cfg.op||'Unitel';$(p+'apn').value=S.cfg.apn||'';
 $(p+'ws').value=S.cfg.wssid||'';$(p+'pin').placeholder=S.cfg.pin?'PIN definido':'Sem PIN'}
function testeHtml(){if(!S||!S.teste||S.teste.est===0)return '';const NP=S.canal===1?NPW:NPM;
 return S.teste.p.map((p,i)=>'<div class="tr"><span class="ic i'+p.s+'"></span><div><div>'+NP[i]+'</div><div class="dt">'+esc(p.d)+'</div></div></div>').join('')}
function pintar(){if(!S)return;
 $('hid').textContent=S.id;
 $('hmodo').innerHTML=st(({instalacao:'Instalação',operacao:'Operação',manutencao:'Manutenção'})[S.modo]||S.modo,S.modo==='operacao'?'ok':'wa');
 $('hemp').innerHTML=S.emp?st('Associada a '+esc(S.disp),'ok'):st('Não associada','wa');
 $('hnv').textContent=S.nv===2?'Administrador de manutenção':'Técnico de instalação';
 $('t_man').hidden=S.nv<2;
 const lock=S.emp&&!flow;$('lock').hidden=!lock;$('wiz').hidden=lock;$('lk_d').textContent=S.disp;
 $('i_id').textContent=S.id;$('i_fw').textContent=S.fw;
 $('i_md').innerHTML=S.mdm.pres?st('Detetado','ok'):st('Não detetado','wa');
 popularRede('i_');popularRede('m_');
 const tl=testeHtml();['i_tl','m_tl','d_tl'].forEach(id=>{const e=$(id);if(e)e.innerHTML=tl});
 $('b2n').disabled=!(S.teste.est===2&&S.teste.ok);
 ['i_bt','m_bt','d_bt'].forEach(id=>{const e=$(id);if(e)e.disabled=S.teste.est===1});
 if(flow)pintarProg();
 if(tab==='diag')diag();
 if(tab==='log')carregarLog()}
function ir(n){for(let i=1;i<=3;i++){$('p'+i).hidden=i!==n;const c=$('c'+i);c.className='stp'+(i===n?' on':i<n?' dn':'');c.firstChild.textContent=i<n?'✓':String(i)}
 $('prog').hidden=true;flow=false}
async function testarRede(p){const c=cn[p]===undefined?(S&&S.canal===1?1:0):cn[p],e=$(p+'er');e.hidden=true;let b;
 if(c===1){const ws=$(p+'ws').value.trim();if(!ws){e.textContent='Indique o nome da rede Wi-Fi.';e.hidden=false;return}b={canal:1,ws,wp:$(p+'wp').value}}
 else{const apn=$(p+'apn').value.trim();b={canal:0,op:$(p+'op').value,apn,pin:$(p+'pin').value}}
 try{const d=await api('/api/rede',b);
  if(!d.ok){e.textContent=d.msg;e.hidden=false;return}$(p+'pin').value='';$(p+'wp').value='';rp[p]=0;
  const t=await api('/api/testar',{});if(!t.ok){e.textContent=t.msg;e.hidden=false;return}
  await refresh()}catch(x){e.textContent='Sem resposta da unidade. Se mudou de rede, volte a ligar o telemóvel a VICTORIA360-SETUP.';e.hidden=false}}
$('cod').oninput=e=>{e.target.value=e.target.value.replace(/\D/g,'').slice(0,16).replace(/(\d{4})(?=\d)/g,'$1-')};
function dots(f){const m={1:['i1','',''],2:['i2','i1',''],3:['i2','i2','i2']};const a=m[f]||['','',''];['d1','d2','d3'].forEach((id,i)=>$(id).className='ic '+a[i])}
async function assoc(){const c=$('cod').value,e=$('e3');
 if(c.replace(/\D/g,'').length!==16){e.textContent='O código tem 16 dígitos.';e.hidden=false;return}
 e.hidden=true;$('bass').disabled=true;
 try{const d=await api('/api/associar',{c});$('bass').disabled=false;
  if(!d.ok){e.textContent=d.msg;e.hidden=false;return}
  flow=true;for(let i=1;i<=3;i++)$('p'+i).hidden=true;$('prog').hidden=false;
  $('pt').textContent='A associar';$('ps').textContent='Não desligue a unidade.';$('ep').hidden=true;$('okb').hidden=true;$('btry').hidden=true;dots(1)}
 catch(x){$('bass').disabled=false;e.textContent='Sem resposta da unidade.';e.hidden=false}}
function pintarProg(){dots(S.fase);
 if(S.fase===3){$('pt').textContent='Associação concluída';$('ps').textContent='';$('okid').textContent=S.disp;$('okb').hidden=false}
 if(S.fase===4){$('pt').textContent='Não foi possível associar';$('ps').textContent='';$('ep').textContent=S.msg;$('ep').hidden=false;$('btry').hidden=false}}
async function concluir(){try{await api('/api/concluir',{});$('bcon').hidden=true;
 $('okb').insertAdjacentHTML('beforeend','<div class="okm">Instalação concluída. A rede de configuração desliga-se em instantes.</div>')}catch(x){}}
const R=(a,b)=>'<div class="kv"><span>'+a+'</span>'+(b.charAt(0)==='<'?b:'<b>'+b+'</b>')+'</div>';
const C=(t,p,body)=>'<div class="card"><div class="gh"><h2>'+t+'</h2>'+p+'</div>'+body+'</div>';
const sinal=q=>{if(q<0||q>31)return '—';const d=-113+2*q;return d+' dBm ('+(q<10?'fraco':q<15?'razoável':q<20?'bom':'excelente')+')'};
const sv=(inst,val,f)=>!inst?st('Não instalado','n'):(val===null||val===undefined)?st('Sem leitura','wa'):'<b>'+f(val)+'</b>';
function diag(){if(!S)return;const c=S.cfg,m=S.mdm,w=S.wifi;let h='';
 if(S.canal===1){h+=C('Wi-Fi',w.ok?st('Ligada','ok'):st('Desligada','bd'),R('Rede',esc(w.ssid||c.wssid||'—'))+R('Sinal',w.rssi===null?'—':w.rssi+' dBm')+R('Endereço IP',esc(w.ip)))}
 else{h+=C('Rede móvel',m.dados?st('Dados ativos','ok'):m.reg?st('Registada','wa'):m.pres?st('Sem rede','wa'):st('Módulo não detetado','bd'),
  R('Operadora',esc(c.op||'—'))+R('APN',esc(c.apn||'—'))+R('Rede',esc(m.oper))+R('Sinal',m.reg?sinal(m.csq):'—')+R('Endereço IP',esc(m.ip)))}
 h+=C('Plataforma',S.srv===null?st('Sem contacto','wa'):st('Contacto há '+S.srv+' s','ok'),R('Hora','<span>'+(S.hora?'Sincronizada':'Não sincronizada')+'</span>')+
  '<button class="btn g" id="d_bt" onclick="testarDiag()" '+(S.teste.est===1?'disabled':'')+'>Testar comunicação</button><div class="tl" id="d_tl">'+testeHtml()+'</div>');
 h+=C('Posição GPS',!c.gps?st('Não instalado','n'):S.gps.fix?st('Com sinal','ok'):st('Sem sinal','wa'),
  c.gps?R('Latitude',S.gps.fix?S.gps.lat.toFixed(6):'—')+R('Longitude',S.gps.fix?S.gps.lng.toFixed(6):'—')+R('Satélites',String(S.gps.sat)):R('Módulo','Ative em Manutenção quando instalado'));
 h+=C('Sensores','',R('Temperatura',S.sTemp?'<b>'+S.temp.toFixed(1)+' °C</b>':st('Não detetado','wa'))+R('Nível',sv(c.nivel,S.nivel,v=>v.toFixed(0)+' %'))+
  R('Válvula',sv(c.valvula,S.valv,v=>v?'Aberta':'Fechada'))+R('Tampa',sv(c.tampa,S.tampa,v=>v?'Aberta':'Fechada'))+
  R('Bateria',sv(c.bat,S.bat.pct,v=>v+' %'+(S.bat.v?' · '+S.bat.v.toFixed(2)+' V':''))));
 $('dg').innerHTML=h}
async function testarDiag(){try{const t=await api('/api/testar',{});if(t.ok)await refresh()}catch(x){}}
async function carregarLog(){try{const l=await api('/api/log');$('lg').innerHTML=l.length?'':'Sem registos.';l.forEach(t=>{const d=document.createElement('div');d.textContent=t;$('lg').append(d)})}catch(x){}}
function popularMod(){if(!S||popM)return;popM=true;const c=S.cfg;
 $('m_gps').checked=c.gps;$('m_nivel').checked=c.nivel;$('m_valv').checked=c.valvula;$('m_tampa').checked=c.tampa;$('m_bat').checked=c.bat;
 $('m_nmin').value=c.nmin;$('m_nmax').value=c.nmax}
function mm(t,ok){$('mm').innerHTML='<div class="'+(ok?'okm':'err')+'">'+esc(t)+'</div>'}
async function salvarCfg(){try{const d=await api('/api/config',{gps:$('m_gps').checked?1:0,nivel:$('m_nivel').checked?1:0,valvula:$('m_valv').checked?1:0,tampa:$('m_tampa').checked?1:0,bat:$('m_bat').checked?1:0,nmin:$('m_nmin').value,nmax:$('m_nmax').value});mm(d.ok?'Módulos guardados.':d.msg,d.ok);popM=false;refresh()}catch(x){}}
async function salvarSenhas(){try{const d=await api('/api/senhas',{t:$('m_pt').value,a:$('m_pa').value});mm(d.ok?'Palavras-passe alteradas.':d.msg,d.ok);if(d.ok){$('m_pt').value='';$('m_pa').value=''}}catch(x){}}
async function desassociar(){if(!confirm('Desassociar esta unidade da viatura?'))return;try{const d=await api('/api/desassociar',{});mm(d.ok?'Unidade desassociada. Já pode ser associada de novo.':d.msg,d.ok);refresh()}catch(x){}}
async function repor(){if(!confirm('Repor de fábrica? Apaga a associação, a rede e as credenciais.'))return;try{await api('/api/repor',{});mm('Unidade reposta. Vai reiniciar com credenciais novas (ver monitor série).',true);setTimeout(()=>sair(true),1500)}catch(x){}}
</script></body></html>)HTML";
