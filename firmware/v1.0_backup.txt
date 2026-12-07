// VICTORIA360 SETUP · firmware universal v1.0
// Placa: ESP32 Dev Module · Bibliotecas: OneWire, DallasTemperature
#include <WiFi.h>
#include <WebServer.h>
#include <Preferences.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include <esp_system.h>
#include <time.h>
#include "mbedtls/sha256.h"

const char* SUPA_URL  = "https://vgunktktibperxpaphfj.supabase.co";
const char* SUPA_ANON = "sb_publishable_zUxUqkFAAvF2F0fFzHU46w_4rNOvxr-";
const char* FW        = "1.0.0";

// ---- pinos (modulos opcionais ficam desligados ate o administrador os activar) ----
#define PIN_TEMP     4    // DS18B20 (+ resistencia 4,7k ao 3V3)
#define PIN_BOOT     0    // botao BOOT: 3 s = manutencao, 10 s = reposicao de fabrica
#define PIN_NIVEL    34   // sonda de nivel (analogica, 0-3,3 V)
#define PIN_BAT      35   // bateria via divisor 1:2
#define PIN_VALVULA  25   // contacto da valvula (LOW = aberta)
#define PIN_TAMPA    26   // contacto da tampa (LOW = aberta)
#define PIN_GPS_RX   16   // RX do ESP32 <- TX do GPS
#define PIN_GPS_TX   17
OneWire ow(PIN_TEMP);
DallasTemperature sensor(&ow);
Preferences nvs;
WebServer web(80);

struct Cfg { bool gps, nivel, valvula, tampa, bat, sim; String apn, op; int nmin, nmax; } cfg;
struct Sess { String id; unsigned long ate; int nivel; } sess[4];
struct Gps { bool fix; double lat, lng; int sat; } gps = { false, 0, 0, 0 };

String ssid, pass, disp, chave, caPem;
String pssid, ppass, pcod, msgFase = "", gpsBuf = "";
String logv[40]; int logi = 0;
bool emparelhado = false, apOn = false, manutencao = false, horaOk = false, ntpIni = false;
int fase = 0;                       // 0 repouso, 1 Wi-Fi, 2 codigo, 3 ok, 4 erro
float tempAtual = NAN, nivelPct = NAN; bool sensorOk = false;
int valvEstado = -1, tampaEstado = -1, tampaAnt = -1, valvAnt = -1, batPct = -1; float batV = NAN;
int tentativas = 0, falhasLogin = 0;
unsigned long bloqueadoAte = 0, bloqLogin = 0, tFase = 0, apFim = 0, ultimoOk = 0;
unsigned long tPing = 0, tEstado = 0, tLeitura = 0, tTemp = 0, tNivel = 0, tValv = 0, tGps = 0, tSens = 0;
unsigned long reiniciarEm = 0;

// ================================================================ PAGINA
const char PAGE[] PROGMEM = R"HTML(<!doctype html><html lang="pt"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>VICTORIA360 SETUP</title>
<style>
:root{--bg:#f3f5f7;--card:#fff;--ink:#0f1720;--mut:#5b6675;--line:#dfe4ea;--brand:#e8590c;--ok:#16794c;--warn:#b45309;--bad:#b42318;--side:#111a24}
*{box-sizing:border-box}body{margin:0;font:15px/1.45 -apple-system,"Segoe UI",Roboto,Inter,sans-serif;background:var(--bg);color:var(--ink)}
header{background:var(--side);color:#fff;padding:13px 18px;display:flex;align-items:center;justify-content:space-between;gap:10px}
.logo{font-weight:700;letter-spacing:.2px}.logo b{color:var(--brand)}
.tag{font-size:11px;letter-spacing:.8px;text-transform:uppercase;color:#9fb0c3;border:1px solid #2a3846;border-radius:6px;padding:3px 8px}
.out{font:inherit;font-size:12.5px;background:transparent;color:#cdd6e0;border:1px solid #2a3846;border-radius:6px;padding:4px 10px;cursor:pointer}
main{max-width:520px;margin:0 auto;padding:16px 14px 40px}
.hero{background:var(--side);color:#fff;border-radius:10px;padding:14px 16px;margin-bottom:14px}
.hero small{color:#9fb0c3;font-size:11.5px;letter-spacing:.6px;text-transform:uppercase}
.hero .id{font-size:19px;font-weight:700;margin:2px 0 8px}
.hero .meta{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:12.5px;color:#cdd6e0}
.tabs{display:flex;gap:4px;background:#e4e9ee;border-radius:9px;padding:3px;margin-bottom:14px}
.tabs button{flex:1;font:inherit;font-size:13px;border:0;background:transparent;color:var(--mut);padding:8px 4px;border-radius:7px;cursor:pointer}
.tabs button.on{background:#fff;color:var(--ink);font-weight:600;box-shadow:0 0 0 1px var(--line)}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:16px;margin-bottom:12px}
h1{font-size:17px;margin:0 0 2px}h2{font-size:14.5px;margin:0 0 10px}p.s{margin:0 0 14px;color:var(--mut);font-size:13px}
.steps{display:flex;gap:6px;margin-bottom:12px}
.chip{flex:1;display:flex;align-items:center;gap:7px;font-size:12px;color:var(--mut);background:#e9edf1;border-radius:8px;padding:7px 8px}
.chip i{font-style:normal;display:grid;place-items:center;width:19px;height:19px;border-radius:50%;background:#cfd6de;color:#fff;font-size:11px;font-weight:700}
.chip.on{background:#fff;color:var(--ink);box-shadow:0 0 0 1px var(--line)}.chip.on i{background:var(--brand)}.chip.done i{background:var(--ok)}
.row{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-top:1px solid var(--line);font-size:14px}
.row:first-of-type{border-top:0}.row span:first-child{color:var(--mut)}.row b{font-weight:600;text-align:right}
.pill{display:inline-block;font-size:11.5px;font-weight:600;border-radius:999px;padding:2px 9px}
.p-ok{background:#e3f4ec;color:var(--ok)}.p-bad{background:#fde8e6;color:var(--bad)}.p-warn{background:#fdf0dc;color:var(--warn)}.p-n{background:#e9edf1;color:var(--mut)}
label{display:block;font-size:12.5px;color:var(--mut);margin:12px 0 5px}
input,select,textarea{width:100%;padding:11px;border:1px solid #cbd3dc;border-radius:8px;font:inherit;background:#fff;color:var(--ink)}
textarea{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;min-height:90px}
input:focus,select:focus,textarea:focus{outline:0;border-color:var(--brand);box-shadow:0 0 0 3px rgba(232,89,12,.15)}
#cod{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:19px;letter-spacing:2px;text-align:center}
button{font:inherit;cursor:pointer}
.btn{width:100%;margin-top:14px;padding:12px;border:0;border-radius:8px;background:var(--brand);color:#fff;font-weight:600}
.btn.g{background:#fff;color:var(--ink);border:1px solid #cbd3dc}.btn.d{background:var(--bad)}.btn:disabled{opacity:.55}
.btn.sm{margin-top:10px;padding:8px;font-size:13px}
.seg{display:flex;gap:4px;background:#e4e9ee;border-radius:9px;padding:3px}
.seg button{flex:1;border:0;background:transparent;padding:9px 4px;border-radius:7px;font-size:13px;color:var(--mut)}
.seg button.on{background:#fff;color:var(--ink);font-weight:600;box-shadow:0 0 0 1px var(--line)}
.net{display:flex;justify-content:space-between;align-items:center;width:100%;text-align:left;padding:10px 12px;margin-top:6px;border:1px solid var(--line);border-radius:8px;background:#fff}
.net small{color:var(--mut)}.net.sel{border-color:var(--brand);background:#fff7f2}
#lista{max-height:200px;overflow:auto;margin-top:6px}
.err{margin-top:12px;padding:10px 12px;border-radius:8px;background:#fde8e6;color:var(--bad);font-size:13.5px}
.okm{margin-top:12px;padding:10px 12px;border-radius:8px;background:#e3f4ec;color:var(--ok);font-size:13.5px}
.pr{display:flex;align-items:center;gap:12px;padding:9px 0;font-size:14.5px}
.dot{width:18px;height:18px;border-radius:50%;border:2px solid #cbd3dc;flex:none}
.dot.run{border-color:var(--brand);border-top-color:transparent;animation:g 1s linear infinite}.dot.ok{background:var(--ok);border-color:var(--ok)}
@keyframes g{to{transform:rotate(360deg)}}
.gh{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}
.log{font:12px/1.6 ui-monospace,Menlo,Consolas,monospace;color:#2b3542}.log div{padding:3px 0;border-top:1px solid var(--line)}
.chk{display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--line);font-size:14px}.chk input{width:auto}
footer{margin-top:16px;text-align:center;font-size:12px;color:var(--mut)}
[hidden]{display:none!important}
</style></head><body>

<div id="vl"><header><div class="logo">VICTORIA<b>360</b></div><div class="tag">Device Management</div></header>
<main><div class="card" style="margin-top:22px">
<h1>Acesso ao SETUP</h1><p class="s">Autenticação de técnico autorizado</p>
<div class="seg"><button id="s1" class="on" onclick="seg('tecnico')">Técnico de instalação</button><button id="s2" onclick="seg('admin')">Administrador de manutenção</button></div>
<label for="lp">Palavra-passe</label><input id="lp" type="password" autocomplete="off" onkeydown="if(event.key==='Enter')entrar()">
<button class="btn" onclick="entrar()">Autenticar</button><div class="err" id="le" hidden></div></div>
<footer>Acesso restrito a pessoal autorizado · SETUP v1.0 · Webtec Solution</footer></main></div>

<div id="va" hidden><header><div class="logo">VICTORIA<b>360</b> <span class="tag" style="margin-left:6px">Setup</span></div><button class="out" onclick="sair()">Sair</button></header>
<main>
<div class="hero"><small>Unidade</small><div class="id" id="hid">—</div>
<div class="meta"><span id="hmodo"></span><span id="hdisp"></span><span id="hnv"></span></div></div>
<nav class="tabs"><button id="t_inst" onclick="tabs('inst')">Instalação</button><button id="t_diag" onclick="tabs('diag')">Diagnóstico</button><button id="t_log" onclick="tabs('log')">Registo</button><button id="t_man" onclick="tabs('man')" hidden>Manutenção</button></nav>

<section id="s_inst">
<div class="card" id="lock" hidden><h1>Unidade associada</h1><p class="s">Associada a <b id="lk_d"></b>. A configuração está bloqueada. Para reassociar, o administrador de manutenção usa o separador Manutenção.</p></div>
<div id="wiz">
<div class="steps"><div class="chip on" id="c1"><i>1</i>Equipamento</div><div class="chip" id="c2"><i>2</i>Rede</div><div class="chip" id="c3"><i>3</i>Associação</div></div>
<section class="card" id="p1"><h1>Equipamento</h1><p class="s">Verifique a unidade antes de a associar.</p>
<div class="row"><span>Identificação</span><b id="i_id">—</b></div><div class="row"><span>Firmware</span><b id="i_fw">—</b></div>
<div class="row"><span>Sensor de temperatura</span><b id="i_sn">—</b></div><div class="row"><span>Temperatura atual</span><b id="i_tp">—</b></div>
<button class="btn" onclick="ir(2);redes()">Continuar</button></section>
<section class="card" id="p2" hidden><h1>Rede Wi-Fi</h1><p class="s">A unidade usa esta rede para comunicar com a plataforma.</p>
<button class="btn g" style="margin-top:0" id="bscan" onclick="redes()">Procurar redes</button><div id="lista"></div>
<label for="ssid">Nome da rede</label><input id="ssid" autocomplete="off" autocapitalize="none" placeholder="Escolha acima ou escreva">
<label for="pass">Palavra-passe</label><input id="pass" type="password" autocomplete="off">
<button class="btn" onclick="seg2()">Continuar</button><button class="btn g" onclick="ir(1)">Voltar</button><div class="err" id="e2" hidden></div></section>
<section class="card" id="p3" hidden><h1>Associação à plataforma</h1><p class="s">Introduza o código gerado em Registos → Nova viatura.</p>
<label for="cod">Código de associação</label><input id="cod" inputmode="numeric" autocomplete="off" placeholder="0000-0000-0000-0000">
<button class="btn" id="bass" onclick="assoc()">Associar unidade</button><button class="btn g" onclick="ir(2)">Voltar</button><div class="err" id="e3" hidden></div></section>
<section class="card" id="prog" hidden><h1 id="pt">A associar…</h1><p class="s" id="ps">Não desligue a unidade.</p>
<div class="pr"><span class="dot" id="d1"></span><span>A ligar à rede Wi-Fi</span></div>
<div class="pr"><span class="dot" id="d2"></span><span>A validar o código</span></div>
<div class="pr"><span class="dot" id="d3"></span><span>Unidade associada</span></div>
<div class="err" id="ep" hidden></div>
<div id="okb" hidden><div class="okm">Unidade <b id="okid"></b> associada. Verifique o Diagnóstico e conclua a instalação. Aguarde a aprovação do administrador na plataforma.</div>
<button class="btn" onclick="concluir()">Concluir instalação</button></div>
<button class="btn g" id="btry" hidden onclick="ir(2)">Tentar de novo</button></section>
</div></section>

<section id="s_diag" hidden><div id="dg"></div></section>
<section id="s_log" hidden><div class="card"><h2>Registo de actividade</h2><div class="log" id="lg">—</div></div></section>

<section id="s_man" hidden>
<div class="card"><h2>Módulos instalados</h2><p class="s">Active só o que está ligado. Os módulos desligados não geram leituras.</p>
<div class="chk"><input type="checkbox" id="m_gps"><label style="margin:0">Módulo GPS (UART2: RX 16, TX 17)</label></div>
<div class="chk"><input type="checkbox" id="m_nivel"><label style="margin:0">Sonda de nível (pino 34)</label></div>
<div class="chk"><input type="checkbox" id="m_valv"><label style="margin:0">Válvula (pino 25)</label></div>
<div class="chk"><input type="checkbox" id="m_tampa"><label style="margin:0">Sensor de abertura da tampa (pino 26)</label></div>
<div class="chk"><input type="checkbox" id="m_bat"><label style="margin:0">Medição de bateria (pino 35)</label></div>
<div class="chk"><input type="checkbox" id="m_sim"><label style="margin:0">Módulo SIM / rede móvel</label></div>
<label>Calibração do nível: leitura com tanque vazio / cheio (0–4095)</label>
<div style="display:flex;gap:8px"><input id="m_nmin" inputmode="numeric" placeholder="vazio"><input id="m_nmax" inputmode="numeric" placeholder="cheio"></div>
<label>Operadora</label><select id="m_op"><option>Unitel</option><option>Africell</option><option>Movicel</option><option>Outra</option></select>
<label>APN da rede móvel</label><input id="m_apn" autocapitalize="none" autocomplete="off">
<button class="btn" onclick="salvarCfg()">Guardar configuração</button></div>
<div class="card"><h2>Segurança da ligação</h2><p class="s">Estado: <span id="m_cs"></span>. Cole o certificado de raiz (PEM) do servidor para validar a ligação.</p>
<textarea id="m_ca" placeholder="-----BEGIN CERTIFICATE-----"></textarea>
<button class="btn" onclick="salvarCert(false)">Guardar certificado</button><button class="btn g" onclick="salvarCert(true)">Remover certificado</button></div>
<div class="card"><h2>Palavras-passe de acesso</h2><p class="s">Mínimo de 8 caracteres. Deixe em branco o que não quiser alterar.</p>
<label>Nova palavra-passe do técnico</label><input id="m_pt" type="password" autocomplete="off">
<label>Nova palavra-passe do administrador</label><input id="m_pa" type="password" autocomplete="off">
<button class="btn" onclick="salvarSenhas()">Alterar</button></div>
<div class="card"><h2>Operações sensíveis</h2><p class="s">Desassociar permite ligar a unidade a outra viatura. Repor de fábrica apaga tudo e gera credenciais novas.</p>
<button class="btn g" onclick="desassociar()">Desassociar da viatura</button><button class="btn d" onclick="repor()">Repor de fábrica</button></div>
<div id="mm"></div></section>
<footer>VICTORIA360 SETUP v1.0 · Webtec Solution</footer></main></div>

<script>
const $=i=>document.getElementById(i);
let S=null,perfil='tecnico',tab='inst',timer=null,tmr2=null,flow=false,pp=1,trTxt='',popd=false;
const pill=(t,c)=>'<span class="pill p-'+c+'">'+t+'</span>';
const FD={'Content-Type':'application/x-www-form-urlencoded'};
async function api(u,b){const o=b?{method:'POST',headers:FD,body:new URLSearchParams(b)}:{};const r=await fetch(u,o);if(r.status===401){sair(true);throw 0}return r.json()}
function seg(p){perfil=p;$('s1').className=p==='tecnico'?'on':'';$('s2').className=p==='admin'?'on':''}
async function entrar(){const e=$('le');e.hidden=true;
 try{const r=await fetch('/api/login',{method:'POST',headers:FD,body:new URLSearchParams({u:perfil,p:$('lp').value})});const d=await r.json();
  if(!d.ok){e.textContent=d.msg||'Credenciais inválidas.';e.hidden=false;return}$('lp').value='';abrir()}
 catch(x){e.textContent='Sem resposta da unidade. Confirme que está ligado à rede VICTORIA360-SETUP.';e.hidden=false}}
async function sair(f){if(!f){try{await fetch('/api/logout',{method:'POST'})}catch(x){}}clearInterval(timer);clearInterval(tmr2);$('va').hidden=true;$('vl').hidden=false}
async function abrir(){$('vl').hidden=true;$('va').hidden=false;popd=false;await refresh();clearInterval(timer);timer=setInterval(refresh,3000);tabs('inst')}
async function refresh(){try{S=await api('/api/info');pintar();return true}catch(x){return false}}
function tabs(t){tab=t;['inst','diag','log','man'].forEach(k=>{$('s_'+k).hidden=k!==t;$('t_'+k).className=k===t?'on':''});if(t==='log')carregarLog();if(t==='man')popular()}
function pintar(){if(!S)return;
 $('hid').textContent=S.id;
 $('hmodo').innerHTML=pill({instalacao:'Instalação',operacao:'Operação',manutencao:'Manutenção'}[S.modo]||S.modo,S.modo==='operacao'?'ok':'warn');
 $('hdisp').innerHTML=S.emp?pill('Associada · '+S.disp,'ok'):pill('Não associada','warn');
 $('hnv').textContent=S.nv===2?'Administrador de manutenção':'Técnico de instalação';
 $('t_man').hidden=S.nv<2;
 const lock=S.emp&&!flow;$('lock').hidden=!lock;$('wiz').hidden=lock;$('lk_d').textContent=S.disp;
 $('i_id').textContent=S.id;$('i_fw').textContent=S.fw;
 $('i_sn').innerHTML=S.sTemp?pill('Detetado','ok'):pill('Não detetado','warn');
 $('i_tp').textContent=S.temp===null?'—':S.temp.toFixed(1)+' °C';
 diag()}
function ir(n){pp=n;for(let i=1;i<=3;i++){$('p'+i).hidden=i!==n;$('c'+i).className='chip'+(i===n?' on':i<n?' done':'')}$('prog').hidden=true;flow=false;clearInterval(tmr2)}
async function redes(){const b=$('bscan'),u=$('lista');b.disabled=true;b.textContent='A procurar…';
 try{const l=await api('/api/redes');u.innerHTML='';
  l.forEach(r=>{const x=document.createElement('button');x.type='button';x.className='net';
   const n=document.createElement('span');n.textContent=r.s;const q=document.createElement('small');q.textContent=(r.l?'Protegida':'Aberta')+' · '+r.r+' dBm';x.append(n,q);
   x.onclick=()=>{$('ssid').value=r.s;[...u.children].forEach(c=>c.classList.remove('sel'));x.classList.add('sel')};u.append(x)});
  if(!l.length)u.textContent='Nenhuma rede encontrada.'}catch(e){u.textContent='Não foi possível procurar redes.'}
 b.disabled=false;b.textContent='Procurar redes'}
function seg2(){if(!$('ssid').value.trim()){const e=$('e2');e.textContent='Escolha ou escreva o nome da rede.';e.hidden=false;return}$('e2').hidden=true;ir(3)}
$('cod').oninput=e=>{e.target.value=e.target.value.replace(/\D/g,'').slice(0,16).replace(/(\d{4})(?=\d)/g,'$1-')};
function dots(f){const m={1:['run','',''],2:['ok','run',''],3:['ok','ok','ok']};const a=m[f]||['','',''];['d1','d2','d3'].forEach((id,i)=>$(id).className='dot '+a[i])}
async function assoc(){const c=$('cod').value,e=$('e3');
 if(c.replace(/\D/g,'').length!==16){e.textContent='O código tem 16 dígitos.';e.hidden=false;return}
 e.hidden=true;$('bass').disabled=true;
 try{const d=await api('/api/associar',{s:$('ssid').value.trim(),p:$('pass').value,c});$('bass').disabled=false;
  if(!d.ok){e.textContent=d.msg;e.hidden=false;return}
  flow=true;for(let i=1;i<=3;i++)$('p'+i).hidden=true;$('prog').hidden=false;
  $('pt').textContent='A associar…';$('ps').textContent='Não desligue a unidade.';$('ep').hidden=true;$('okb').hidden=true;$('btry').hidden=true;dots(1);poll()}
 catch(x){$('bass').disabled=false;e.textContent='Sem resposta da unidade.';e.hidden=false}}
function poll(){clearInterval(tmr2);
 tmr2=setInterval(async()=>{const ok=await refresh();
  if(!ok){$('ps').textContent='A aguardar a ligação à unidade…';return}
  $('ps').textContent='Não desligue a unidade.';dots(S.fase);
  if(S.fase===3){clearInterval(tmr2);$('pt').textContent='Associação concluída';$('ps').textContent='';$('okid').textContent=S.disp;$('okb').hidden=false}
  if(S.fase===4){clearInterval(tmr2);$('pt').textContent='Não foi possível associar';$('ep').textContent=S.msg;$('ep').hidden=false;$('btry').hidden=false}},1500)}
async function concluir(){try{await api('/api/concluir',{});}catch(x){}flow=false;pintar();alert('Instalação concluída. A rede de configuração desliga-se em instantes.')}
function st(inst,val,f){if(!inst)return pill('Não instalado','n');if(val===null||val===undefined)return pill('Sem leitura','warn');return '<b>'+f(val)+'</b>'}
const R=(a,b)=>'<div class="row"><span>'+a+'</span>'+(b.startsWith('<')?b:'<b>'+b+'</b>')+'</div>';
const C=(t,p,body)=>'<div class="card"><div class="gh"><h2 style="margin:0">'+t+'</h2>'+p+'</div>'+body+'</div>';
function diag(){if(!S||tab!=='diag')return;const c=S.cfg,w=S.wifi;let h='';
 h+=C('Rede Wi-Fi',w.ok?pill('Ligada','ok'):pill('Desligada','bad'),R('Rede',w.ssid||'—')+R('Sinal',w.rssi===null?'—':w.rssi+' dBm')+R('Endereço IP',w.ip));
 h+=C('Rede móvel',c.sim?pill('Activo','warn'):pill('Não instalado','n'),R('Operadora',c.op||'—')+R('APN',c.apn||'—')+(c.sim?R('Ligação','Módulo ainda sem driver nesta versão'):''));
 h+=C('Servidor',S.srv===null?pill('Sem contacto','warn'):pill('Contacto há '+S.srv+' s','ok'),R('Hora (NTP)',S.hora?pill('Sincronizada','ok'):pill('Por sincronizar','warn'))+R('Certificado',S.cert?pill('Validado','ok'):pill('Sem validação','warn'))+'<button class="btn g sm" onclick="testar()">Testar ligação ao servidor</button><div style="margin-top:8px">'+trTxt+'</div>');
 h+=C('Posição GPS',!c.gps?pill('Não instalado','n'):S.gps.fix?pill('Com sinal','ok'):pill('Sem sinal','warn'),c.gps?R('Latitude',S.gps.fix?S.gps.lat.toFixed(6):'—')+R('Longitude',S.gps.fix?S.gps.lng.toFixed(6):'—')+R('Satélites',String(S.gps.sat)):R('Módulo','Active em Manutenção quando instalado'));
 h+=C('Sensores','',R('Temperatura',S.sTemp?'<b>'+S.temp.toFixed(1)+' °C</b>':pill('Sensor não detetado','warn'))+R('Nível',st(c.nivel,S.nivel,v=>v.toFixed(0)+' %'))+R('Válvula',st(c.valvula,S.valv,v=>v?'Aberta':'Fechada'))+R('Tampa',st(c.tampa,S.tampa,v=>v?'Aberta':'Fechada'))+R('Bateria',st(c.bat,S.bat.pct,v=>v+' %'+(S.bat.v?' · '+S.bat.v.toFixed(2)+' V':''))));
 $('dg').innerHTML=h}
async function testar(){trTxt='A testar…';diag();try{const d=await api('/api/testar',{});trTxt=d.ok?pill('Servidor alcançável · '+d.ms+' ms','ok'):pill(d.msg||'Falhou','bad')}catch(x){trTxt=''}diag()}
async function carregarLog(){try{const l=await api('/api/log');$('lg').innerHTML=l.length?'':'Sem registos.';l.forEach(t=>{const d=document.createElement('div');d.textContent=t;$('lg').append(d)})}catch(x){}}
function popular(){if(!S||popd)return;popd=true;const c=S.cfg;
 $('m_gps').checked=c.gps;$('m_nivel').checked=c.nivel;$('m_valv').checked=c.valvula;$('m_tampa').checked=c.tampa;$('m_bat').checked=c.bat;$('m_sim').checked=c.sim;
 $('m_nmin').value=c.nmin;$('m_nmax').value=c.nmax;$('m_op').value=c.op||'Unitel';$('m_apn').value=c.apn||'';
 $('m_cs').innerHTML=S.cert?pill('certificado definido','ok'):pill('sem validação de certificado','warn')}
function mm(t,ok){$('mm').innerHTML='<div class="'+(ok?'okm':'err')+'">'+t+'</div>'}
async function salvarCfg(){try{const d=await api('/api/config',{gps:$('m_gps').checked?1:0,nivel:$('m_nivel').checked?1:0,valvula:$('m_valv').checked?1:0,tampa:$('m_tampa').checked?1:0,bat:$('m_bat').checked?1:0,sim:$('m_sim').checked?1:0,nmin:$('m_nmin').value,nmax:$('m_nmax').value,op:$('m_op').value,apn:$('m_apn').value});mm(d.ok?'Configuração guardada.':d.msg,d.ok);popd=false;refresh()}catch(x){}}
async function salvarCert(rem){try{const d=await api('/api/cert',{ca:rem?'':$('m_ca').value});mm(d.ok?(rem?'Certificado removido.':'Certificado guardado.'):d.msg,d.ok);popd=false;await refresh();popular()}catch(x){}}
async function salvarSenhas(){try{const d=await api('/api/senhas',{t:$('m_pt').value,a:$('m_pa').value});mm(d.ok?'Palavras-passe alteradas.':d.msg,d.ok);if(d.ok){$('m_pt').value='';$('m_pa').value=''}}catch(x){}}
async function desassociar(){if(!confirm('Desassociar esta unidade da viatura?'))return;try{const d=await api('/api/desassociar',{});mm(d.ok?'Unidade desassociada. Já pode ser associada de novo.':d.msg,d.ok);refresh()}catch(x){}}
async function repor(){if(!confirm('Repor de fábrica? Apaga a associação, a rede e as credenciais.'))return;try{await api('/api/repor',{});alert('Unidade reposta. Vai reiniciar com credenciais novas (ver monitor série).');sair(true)}catch(x){}}
</script></body></html>)HTML";

// ================================================================ UTILITARIOS
String aleat(int n) {
  const char* a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; String s;
  for (int i = 0; i < n; i++) s += a[esp_random() % 32];
  return s;
}
String hashPw(const String& p) {
  String s = nvs.getString("salt", "") + p; uint8_t h[32];
  mbedtls_sha256((const unsigned char*)s.c_str(), s.length(), h, 0);
  char b[65]; for (int i = 0; i < 32; i++) sprintf(b + i * 2, "%02x", h[i]);
  return String(b);
}
String idCurto() {
  uint64_t m = ESP.getEfuseMac();
  char b[16]; snprintf(b, sizeof b, "ESP32-%02X%02X%02X", (uint8_t)(m >> 24), (uint8_t)(m >> 16), (uint8_t)(m >> 8));
  return String(b);
}
String esc(String s) { s.replace("\\", "\\\\"); s.replace("\"", "\\\""); s.replace("\n", " "); s.replace("\r", ""); return s; }
String bs(bool b) { return b ? "true" : "false"; }
String num(float v, int d = 1) { return isnan(v) ? String("null") : String(v, d); }
void js(int c, const String& s) { web.send(c, "application/json", s); }
String campoJson(const String& j, const String& k) {
  int i = j.indexOf("\"" + k + "\":\""); if (i < 0) return "";
  i += k.length() + 4; int f = j.indexOf('"', i); return f < 0 ? "" : j.substring(i, f);
}
void logar(const String& m) {
  char b[14];
  if (horaOk) { time_t t = time(nullptr) + 3600; struct tm* tm = gmtime(&t); strftime(b, sizeof b, "%H:%M:%S", tm); }
  else snprintf(b, sizeof b, "+%lus", millis() / 1000);
  logv[logi % 40] = String(b) + "  " + m; logi++;
  Serial.println(String(b) + "  " + m);
}
String modoStr() { return apOn ? (manutencao ? "manutencao" : "instalacao") : "operacao"; }

// ================================================================ CONFIG / CREDENCIAIS
void carregarCfg() {
  cfg.gps = nvs.getBool("c_gps", false); cfg.nivel = nvs.getBool("c_niv", false); cfg.valvula = nvs.getBool("c_val", false);
  cfg.tampa = nvs.getBool("c_tam", false); cfg.bat = nvs.getBool("c_bat", false); cfg.sim = nvs.getBool("c_sim", false);
  cfg.apn = nvs.getString("c_apn", ""); cfg.op = nvs.getString("c_op", "Unitel");
  cfg.nmin = nvs.getInt("c_nmin", 0); cfg.nmax = nvs.getInt("c_nmax", 4095);
}
void guardarCfg() {
  nvs.putBool("c_gps", cfg.gps); nvs.putBool("c_niv", cfg.nivel); nvs.putBool("c_val", cfg.valvula);
  nvs.putBool("c_tam", cfg.tampa); nvs.putBool("c_bat", cfg.bat); nvs.putBool("c_sim", cfg.sim);
  nvs.putString("c_apn", cfg.apn); nvs.putString("c_op", cfg.op);
  nvs.putInt("c_nmin", cfg.nmin); nvs.putInt("c_nmax", cfg.nmax);
}
void aplicarCfg() {
  static bool gpsAberto = false;
  if (cfg.gps && !gpsAberto) { Serial2.begin(9600, SERIAL_8N1, PIN_GPS_RX, PIN_GPS_TX); gpsAberto = true; }
  if (!cfg.gps && gpsAberto) { Serial2.end(); gpsAberto = false; gps.fix = false; }
}
void provisionar() {
  if (nvs.getString("wpa", "") != "") return;
  nvs.putString("salt", aleat(16));
  nvs.putString("wpa", "V360-" + aleat(8));
  String t = aleat(8), a = aleat(10);
  nvs.putString("pit", t); nvs.putString("pia", a);
  nvs.putString("ht", hashPw(t)); nvs.putString("ha", hashPw(a));
}

// ================================================================ REDE / SERVIDOR
void clienteSeguro(WiFiClientSecure& c) {
  if (caPem.length() > 100) c.setCACert(caPem.c_str()); else c.setInsecure();
}
bool post(const String& fn, const String& corpo, String& resp) {
  if (caPem.length() > 100 && !horaOk) { resp = "{\"message\":\"Hora não sincronizada: não é possível validar o certificado.\"}"; return false; }
  WiFiClientSecure c; clienteSeguro(c);
  HTTPClient h;
  if (!h.begin(c, String(SUPA_URL) + "/rest/v1/rpc/" + fn)) { resp = ""; return false; }
  h.addHeader("Content-Type", "application/json");
  h.addHeader("apikey", SUPA_ANON);
  h.addHeader("Authorization", String("Bearer ") + SUPA_ANON);
  h.setTimeout(10000);
  int cod = h.POST(corpo);
  resp = h.getString(); h.end();
  if (cod <= 0) { resp = "{\"message\":\"Falha de ligação segura ao servidor (código " + String(cod) + ").\"}"; return false; }
  if (cod >= 200 && cod < 300) { ultimoOk = millis(); return true; }
  return false;
}
String erroServidor(const String& r) {
  String m = campoJson(r, "message");
  return m == "" ? String("Sem resposta do servidor. Verifique a internet da rede Wi-Fi.") : m;
}
bool emparelhar(const String& codigo) {
  String r;
  String corpo = "{\"p_codigo\":\"" + codigo + "\",\"p_firmware\":\"" + FW + "\"}";
  if (!post("emparelhar_dispositivo", corpo, r)) { msgFase = erroServidor(r); logar("Emparelhamento recusado: " + msgFase); return false; }
  String d = campoJson(r, "dispositivo"), c = campoJson(r, "chave");
  if (d == "" || c == "") { msgFase = "Resposta inesperada do servidor."; logar("Resposta inesperada: " + r); return false; }
  disp = d; chave = c;
  nvs.putString("disp", d); nvs.putString("chave", c);   // o codigo nunca e guardado
  emparelhado = true;
  logar("Unidade associada: " + d);
  return true;
}
void fecharAP() {
  if (!apOn) return;
  web.stop(); WiFi.softAPdisconnect(true); WiFi.mode(WIFI_STA);
  apOn = false; manutencao = false; apFim = 0;
  logar("Rede de configuração desligada");
}

// ================================================================ SESSOES
int autenticar() {
  String c = web.header("Cookie"); int i = c.indexOf("sid="); if (i < 0) return 0;
  i += 4; int f = c.indexOf(';', i);
  String id = f < 0 ? c.substring(i) : c.substring(i, f);
  unsigned long ag = millis();
  for (auto& s : sess) if (id.length() > 10 && s.id == id && ag < s.ate) { s.ate = ag + 600000UL; return s.nivel; }
  return 0;
}
#define AUTH(n) int nv = autenticar(); if (nv < (n)) { js(401, "{\"ok\":false}"); return; }

void apiLogin() {
  unsigned long ag = millis();
  if (ag < bloqLogin) { js(429, "{\"ok\":false,\"msg\":\"Demasiadas tentativas. Aguarde alguns minutos.\"}"); return; }
  String u = web.arg("u"), h = hashPw(web.arg("p")); int n = 0;
  if (u == "admin" && h == nvs.getString("ha", "")) n = 2;
  else if (u == "tecnico" && h == nvs.getString("ht", "")) n = 1;
  if (!n) {
    if (++falhasLogin >= 5) { bloqLogin = ag + 300000UL; falhasLogin = 0; }
    logar("Login falhado (" + u + ")");
    js(401, "{\"ok\":false,\"msg\":\"Credenciais inválidas.\"}"); return;
  }
  falhasLogin = 0;
  String id; for (int i = 0; i < 4; i++) { char b[9]; snprintf(b, 9, "%08x", esp_random()); id += b; }
  int k = 0; for (int i = 0; i < 4; i++) if (sess[i].ate < ag) { k = i; break; }
  sess[k].id = id; sess[k].ate = ag + 600000UL; sess[k].nivel = n;
  web.sendHeader("Set-Cookie", "sid=" + id + "; Path=/; HttpOnly; SameSite=Strict");
  logar(String("Login: ") + (n == 2 ? "administrador" : "técnico"));
  js(200, "{\"ok\":true,\"nivel\":" + String(n) + "}");
}
void apiLogout() {
  String c = web.header("Cookie"); int i = c.indexOf("sid=");
  if (i >= 0) { String id = c.substring(i + 4); int f = id.indexOf(';'); if (f >= 0) id = id.substring(0, f); for (auto& s : sess) if (s.id == id) s.ate = 0; }
  js(200, "{\"ok\":true}");
}

// ================================================================ API
void apiInfo() {
  AUTH(1);
  unsigned long ag = millis(); bool wok = WiFi.status() == WL_CONNECTED;
  String j; j.reserve(1100);
  j = "{\"id\":\"" + idCurto() + "\",\"fw\":\"" + FW + "\",\"modo\":\"" + modoStr() + "\",\"nv\":" + String(nv) +
      ",\"emp\":" + bs(emparelhado) + ",\"disp\":\"" + esc(disp) + "\",\"fase\":" + String(fase) + ",\"msg\":\"" + esc(msgFase) + "\"";
  j += ",\"wifi\":{\"ok\":" + bs(wok) + ",\"ssid\":\"" + esc(wok ? WiFi.SSID() : String("")) + "\",\"rssi\":" + (wok ? String(WiFi.RSSI()) : String("null")) +
       ",\"ip\":\"" + (wok ? WiFi.localIP().toString() : String("—")) + "\"}";
  j += ",\"srv\":" + (ultimoOk ? String((ag - ultimoOk) / 1000) : String("null")) + ",\"hora\":" + bs(horaOk) + ",\"cert\":" + bs(caPem.length() > 100);
  j += ",\"sTemp\":" + bs(sensorOk) + ",\"temp\":" + num(tempAtual) + ",\"nivel\":" + (cfg.nivel ? num(nivelPct, 0) : String("null")) +
       ",\"valv\":" + (cfg.valvula && valvEstado >= 0 ? String(valvEstado) : String("null")) +
       ",\"tampa\":" + (cfg.tampa && tampaEstado >= 0 ? String(tampaEstado) : String("null"));
  j += ",\"bat\":{\"pct\":" + (cfg.bat && batPct >= 0 ? String(batPct) : String("null")) + ",\"v\":" + (cfg.bat ? num(batV, 2) : String("null")) + "}";
  j += ",\"gps\":{\"fix\":" + bs(cfg.gps && gps.fix) + ",\"lat\":" + String(gps.lat, 6) + ",\"lng\":" + String(gps.lng, 6) + ",\"sat\":" + String(gps.sat) + "}";
  j += ",\"cfg\":{\"gps\":" + bs(cfg.gps) + ",\"nivel\":" + bs(cfg.nivel) + ",\"valvula\":" + bs(cfg.valvula) + ",\"tampa\":" + bs(cfg.tampa) +
       ",\"bat\":" + bs(cfg.bat) + ",\"sim\":" + bs(cfg.sim) + ",\"apn\":\"" + esc(cfg.apn) + "\",\"op\":\"" + esc(cfg.op) +
       "\",\"nmin\":" + String(cfg.nmin) + ",\"nmax\":" + String(cfg.nmax) + "}}";
  js(200, j);
}
void apiRedes() {
  AUTH(1);
  int n = WiFi.scanNetworks(); String j = "[", vistos = "|"; int c = 0;
  for (int i = 0; i < n && c < 15; i++) {
    String s = WiFi.SSID(i);
    if (s == "" || vistos.indexOf("|" + s + "|") >= 0) continue;
    vistos += s + "|"; if (c++) j += ",";
    j += "{\"s\":\"" + esc(s) + "\",\"r\":" + String(WiFi.RSSI(i)) + ",\"l\":" + bs(WiFi.encryptionType(i) != WIFI_AUTH_OPEN) + "}";
  }
  WiFi.scanDelete(); js(200, j + "]");
}
void apiAssociar() {
  AUTH(1);
  unsigned long ag = millis();
  if (emparelhado) { js(403, "{\"ok\":false,\"msg\":\"Unidade já associada. Peça ao administrador de manutenção para a desassociar.\"}"); return; }
  if (ag < bloqueadoAte) { js(429, "{\"ok\":false,\"msg\":\"Demasiadas tentativas. Aguarde alguns minutos.\"}"); return; }
  if (fase == 1 || fase == 2) { js(200, "{\"ok\":false,\"msg\":\"Já existe uma associação em curso.\"}"); return; }
  pssid = web.arg("s"); ppass = web.arg("p"); pcod = web.arg("c");
  if (pssid == "" || pcod.length() < 16) { js(200, "{\"ok\":false,\"msg\":\"Dados em falta.\"}"); return; }
  msgFase = ""; fase = 1; tFase = ag; WiFi.begin(pssid.c_str(), ppass.c_str());
  logar("A ligar ao Wi-Fi: " + pssid);
  js(200, "{\"ok\":true}");
}
void apiTestar() {
  AUTH(1);
  if (WiFi.status() != WL_CONNECTED) { js(200, "{\"ok\":false,\"msg\":\"Sem ligação Wi-Fi.\"}"); return; }
  if (caPem.length() > 100 && !horaOk) { js(200, "{\"ok\":false,\"msg\":\"Hora não sincronizada.\"}"); return; }
  WiFiClientSecure c; clienteSeguro(c); HTTPClient h;
  if (!h.begin(c, String(SUPA_URL) + "/auth/v1/health")) { js(200, "{\"ok\":false,\"msg\":\"URL do servidor inválido.\"}"); return; }
  h.addHeader("apikey", SUPA_ANON); h.setTimeout(8000);
  unsigned long t = millis(); int cod = h.GET(); unsigned long ms = millis() - t; h.end();
  if (cod > 0 && cod < 500) { ultimoOk = millis(); logar("Teste ao servidor: ok (" + String(ms) + " ms)"); js(200, "{\"ok\":true,\"ms\":" + String(ms) + "}"); }
  else { logar("Teste ao servidor falhou (" + String(cod) + ")"); js(200, "{\"ok\":false,\"msg\":\"Falha de ligação segura (código " + String(cod) + ").\"}"); }
}
void apiLog() {
  AUTH(1);
  String j = "["; int n = logi < 40 ? logi : 40;
  for (int k = 0; k < n; k++) { if (k) j += ","; j += "\"" + esc(logv[(logi - 1 - k) % 40]) + "\""; }
  js(200, j + "]");
}
void apiConcluir() { AUTH(1); apFim = millis() + 4000; js(200, "{\"ok\":true}"); }
void apiConfig() {
  AUTH(2);
  cfg.gps = web.arg("gps") == "1"; cfg.nivel = web.arg("nivel") == "1"; cfg.valvula = web.arg("valvula") == "1";
  cfg.tampa = web.arg("tampa") == "1"; cfg.bat = web.arg("bat") == "1"; cfg.sim = web.arg("sim") == "1";
  cfg.apn = web.arg("apn"); cfg.op = web.arg("op");
  int a = web.arg("nmin").toInt(), b = web.arg("nmax").toInt();
  if (web.arg("nmin") == "" && web.arg("nmax") == "") { a = 0; b = 4095; }
  if (b <= a) { js(200, "{\"ok\":false,\"msg\":\"Calibração inválida: o valor de cheio tem de ser maior que o de vazio.\"}"); return; }
  cfg.nmin = a; cfg.nmax = b; guardarCfg(); aplicarCfg(); logar("Configuração de módulos alterada");
  js(200, "{\"ok\":true}");
}
void apiSenhas() {
  AUTH(2);
  String t = web.arg("t"), a = web.arg("a");
  if ((t.length() && t.length() < 8) || (a.length() && a.length() < 8)) { js(200, "{\"ok\":false,\"msg\":\"A palavra-passe tem de ter pelo menos 8 caracteres.\"}"); return; }
  if (t.length()) { nvs.putString("ht", hashPw(t)); nvs.remove("pit"); }
  if (a.length()) { nvs.putString("ha", hashPw(a)); nvs.remove("pia"); }
  logar("Palavras-passe de acesso alteradas"); js(200, "{\"ok\":true}");
}
void apiCert() {
  AUTH(2);
  String ca = web.arg("ca");
  if (ca == "") { nvs.remove("ca"); caPem = ""; logar("Certificado removido"); js(200, "{\"ok\":true}"); return; }
  if (ca.indexOf("BEGIN CERTIFICATE") < 0 || ca.length() > 3900) { js(200, "{\"ok\":false,\"msg\":\"Certificado inválido (PEM com BEGIN CERTIFICATE, até 3900 caracteres).\"}"); return; }
  nvs.putString("ca", ca); caPem = ca; logar("Certificado de raiz definido"); js(200, "{\"ok\":true}");
}
void apiDesassociar() {
  AUTH(2);
  nvs.remove("disp"); nvs.remove("chave"); disp = ""; chave = ""; emparelhado = false; fase = 0; msgFase = "";
  logar("Unidade desassociada pelo administrador"); js(200, "{\"ok\":true}");
}
void apiRepor() { AUTH(2); logar("Reposição de fábrica pedida"); js(200, "{\"ok\":true}"); reiniciarEm = millis() + 1500; }

void iniciarPortal() {
  const char* hdrs[] = { "Cookie" }; web.collectHeaders(hdrs, 1);
  web.on("/", HTTP_GET, []() { web.send_P(200, "text/html; charset=utf-8", PAGE); });
  web.on("/api/login", HTTP_POST, apiLogin);       web.on("/api/logout", HTTP_POST, apiLogout);
  web.on("/api/info", HTTP_GET, apiInfo);          web.on("/api/redes", HTTP_GET, apiRedes);
  web.on("/api/associar", HTTP_POST, apiAssociar); web.on("/api/testar", HTTP_POST, apiTestar);
  web.on("/api/log", HTTP_GET, apiLog);            web.on("/api/concluir", HTTP_POST, apiConcluir);
  web.on("/api/config", HTTP_POST, apiConfig);     web.on("/api/senhas", HTTP_POST, apiSenhas);
  web.on("/api/cert", HTTP_POST, apiCert);         web.on("/api/desassociar", HTTP_POST, apiDesassociar);
  web.on("/api/repor", HTTP_POST, apiRepor);
  web.onNotFound([]() { web.sendHeader("Location", "/"); web.send(302, "text/plain", ""); });
  web.begin();
}

// ================================================================ SENSORES
String campoNmea(const String& l, int n) {
  int ini = 0;
  for (int i = 0; i < n; i++) { ini = l.indexOf(',', ini); if (ini < 0) return ""; ini++; }
  int f = l.indexOf(',', ini); return f < 0 ? l.substring(ini) : l.substring(ini, f);
}
double grausNmea(const String& v, const String& h) {
  if (v.length() < 4) return 0; double x = v.toDouble(); int g = (int)(x / 100); double d = g + (x - g * 100) / 60.0;
  return (h == "S" || h == "W") ? -d : d;
}
void gpsLinha(const String& l) {
  if (!(l.startsWith("$GPGGA") || l.startsWith("$GNGGA"))) return;
  int fixq = campoNmea(l, 6).toInt(); gps.sat = campoNmea(l, 7).toInt();
  if (fixq > 0) { gps.lat = grausNmea(campoNmea(l, 2), campoNmea(l, 3)); gps.lng = grausNmea(campoNmea(l, 4), campoNmea(l, 5)); gps.fix = true; }
  else gps.fix = false;
}
void lerGps() {
  if (!cfg.gps) return;
  while (Serial2.available()) { char ch = Serial2.read(); if (ch == '\n') { gpsLinha(gpsBuf); gpsBuf = ""; } else if (ch != '\r' && gpsBuf.length() < 120) gpsBuf += ch; }
}
void lerSensores() {
  sensor.requestTemperatures(); float t = sensor.getTempCByIndex(0);
  sensorOk = t != DEVICE_DISCONNECTED_C; tempAtual = sensorOk ? t : NAN;
  if (cfg.nivel) { int raw = analogRead(PIN_NIVEL); nivelPct = constrain((raw - cfg.nmin) * 100.0f / (cfg.nmax - cfg.nmin), 0.0f, 100.0f); }
  if (cfg.bat) { batV = analogReadMilliVolts(PIN_BAT) * 2 / 1000.0f; batPct = (int)constrain((batV - 3.3f) / 0.9f * 100.0f, 0.0f, 100.0f); }
}
void lerContactos() {
  if (cfg.valvula) valvEstado = digitalRead(PIN_VALVULA) == LOW ? 1 : 0;
  if (cfg.tampa) tampaEstado = digitalRead(PIN_TAMPA) == LOW ? 1 : 0;
}

// ================================================================ ENVIO
void enviarLeitura(const char* tipo, float v) {
  String r;
  String corpo = "{\"p_dispositivo\":\"" + disp + "\",\"p_chave\":\"" + chave + "\",\"p_tipo\":\"" + tipo + "\",\"p_valor\":" + String(v, 2) + ",\"p_simulado\":false}";
  if (!post("dispositivo_leitura", corpo, r)) logar(String("Leitura ") + tipo + " falhou: " + erroServidor(r));
}
void enviarEstado() {
  String r;
  String c = "{\"p_dispositivo\":\"" + disp + "\",\"p_chave\":\"" + chave + "\",\"p_rede\":\"wifi\",\"p_rssi\":" + String(WiFi.RSSI()) + ",\"p_simulado\":false";
  if (cfg.bat && batPct >= 0) c += ",\"p_bateria\":" + String(batPct);
  if (cfg.gps) c += ",\"p_satelites\":" + String(gps.sat) + ",\"p_gnss_ok\":" + bs(gps.fix);
  post("dispositivo_estado", c + "}", r);
}
void enviarGps() {
  String r;
  String c = "{\"p_dispositivo\":\"" + disp + "\",\"p_chave\":\"" + chave + "\",\"p_lat\":" + String(gps.lat, 6) + ",\"p_lng\":" + String(gps.lng, 6) +
             ",\"p_satelites\":" + String(gps.sat) + ",\"p_simulado\":false}";
  if (!post("dispositivo_gps", c, r)) logar("Posição GPS falhou: " + erroServidor(r));
}
void enviarAbertura(bool aberta) {
  String r;
  String c = "{\"p_dispositivo\":\"" + disp + "\",\"p_chave\":\"" + chave + "\",\"p_tipo\":\"abertura\",\"p_simulado\":false,\"p_aberto\":" + bs(aberta) + "}";
  post("maquete_evento", c, r); logar(aberta ? "Tampa aberta" : "Tampa fechada");
}

// ================================================================ SETUP / LOOP
void setup() {
  Serial.begin(115200);
  nvs.begin("v360", false);
  pinMode(PIN_BOOT, INPUT_PULLUP); pinMode(PIN_VALVULA, INPUT_PULLUP); pinMode(PIN_TAMPA, INPUT_PULLUP);
  pinMode(PIN_NIVEL, INPUT); pinMode(PIN_BAT, INPUT);
  bool pedirManut = false;
  if (digitalRead(PIN_BOOT) == LOW) {            // 3 s = manutencao; 10 s = reposicao de fabrica
    unsigned long t0 = millis();
    while (digitalRead(PIN_BOOT) == LOW && millis() - t0 < 10000) delay(50);
    unsigned long d = millis() - t0;
    if (d >= 10000) { nvs.clear(); Serial.println("REPOSICAO DE FABRICA."); }
    else if (d >= 3000) pedirManut = true;
  }
  provisionar();
  ssid = nvs.getString("ssid", ""); pass = nvs.getString("pass", "");
  disp = nvs.getString("disp", ""); chave = nvs.getString("chave", ""); caPem = nvs.getString("ca", "");
  emparelhado = disp != "" && chave != "";
  carregarCfg(); aplicarCfg(); sensor.begin();

  if (emparelhado && ssid != "" && !pedirManut) {
    WiFi.mode(WIFI_STA); WiFi.begin(ssid.c_str(), pass.c_str());
    logar("Modo operação: " + disp);
  } else {
    emparelhado = emparelhado && ssid != "";
    WiFi.mode(WIFI_AP_STA);
    WiFi.softAP("VICTORIA360-SETUP", nvs.getString("wpa", "").c_str());
    apOn = true; manutencao = pedirManut; if (pedirManut) apFim = millis() + 900000UL;
    if (ssid != "") WiFi.begin(ssid.c_str(), pass.c_str());
    iniciarPortal();
    Serial.println("==============================================");
    Serial.println(pedirManut ? "MODO MANUTENCAO (fecha em 15 min)" : "MODO INSTALACAO");
    Serial.println("Rede Wi-Fi : VICTORIA360-SETUP");
    Serial.println("Palavra-passe da rede: " + nvs.getString("wpa", ""));
    Serial.println("Pagina     : http://192.168.4.1");
    if (nvs.getString("pit", "") != "") Serial.println("Tecnico (palavra-passe inicial)      : " + nvs.getString("pit", ""));
    if (nvs.getString("pia", "") != "") Serial.println("Administrador (palavra-passe inicial): " + nvs.getString("pia", ""));
    Serial.println("==============================================");
  }
}

void loop() {
  unsigned long ag = millis();
  if (apOn) web.handleClient();
  if (reiniciarEm && ag > reiniciarEm) { nvs.clear(); ESP.restart(); }
  lerGps();

  if (!ntpIni && WiFi.status() == WL_CONNECTED) { configTime(0, 0, "pool.ntp.org", "time.google.com"); ntpIni = true; }
  horaOk = time(nullptr) > 1700000000;
  if (ag - tSens > 5000) { tSens = ag; lerSensores(); }
  lerContactos();

  if (fase == 1) {
    if (WiFi.status() == WL_CONNECTED) fase = 2;
    else if (ag - tFase > 20000) { fase = 4; msgFase = "Não foi possível ligar ao Wi-Fi. Verifique o nome da rede e a palavra-passe."; WiFi.disconnect(); logar(msgFase); }
  } else if (fase == 2) {
    if (emparelhar(pcod)) {
      nvs.putString("ssid", pssid); nvs.putString("pass", ppass);
      ssid = pssid; pass = ppass; pcod = ""; ppass = ""; fase = 3; tEstado = 0; apFim = ag + 600000UL;
    } else {
      fase = 4;
      if (++tentativas >= 5) { bloqueadoAte = ag + 300000UL; tentativas = 0; msgFase = "Demasiadas tentativas. Aguarde 5 minutos."; }
    }
  }
  if (apFim && ag > apFim) fecharAP();

  if (!emparelhado) { delay(5); return; }
  if (WiFi.status() != WL_CONNECTED) { if (!apOn) { WiFi.reconnect(); delay(2000); } return; }

  if (ag - tPing > 12000) { tPing = ag; String r; post("dispositivo_ping", "{\"p_dispositivo\":\"" + disp + "\",\"p_chave\":\"" + chave + "\"}", r); }
  if (ag - tEstado > 30000) { tEstado = ag; enviarEstado(); }
  if (ag - tLeitura > 15000) {
    tLeitura = ag;
    if (sensorOk) enviarLeitura("temperatura", tempAtual); else logar("Sensor de temperatura desligado");
  }
  if (cfg.nivel && !isnan(nivelPct) && ag - tNivel > 30000) { tNivel = ag; enviarLeitura("nivel", nivelPct); }
  if (cfg.valvula && valvEstado >= 0 && (valvEstado != valvAnt || ag - tValv > 60000)) { valvAnt = valvEstado; tValv = ag; enviarLeitura("valvula", valvEstado); }
  if (cfg.tampa && tampaEstado >= 0 && tampaEstado != tampaAnt) { if (tampaAnt >= 0) enviarAbertura(tampaEstado == 1); tampaAnt = tampaEstado; }
  if (cfg.gps && gps.fix && ag - tGps > 10000) { tGps = ag; enviarGps(); }
}