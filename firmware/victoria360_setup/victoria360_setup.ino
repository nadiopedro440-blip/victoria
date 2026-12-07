// VICTORIA360 SETUP · firmware universal v2.1 (rede móvel ou Wi-Fi à escolha)
// Placa: ESP32 Dev Module · Partition Scheme: Huge APP (3MB No OTA/1MB SPIFFS)
// Bibliotecas: OneWire, DallasTemperature e, se USAR_MODEM = 1, TinyGSM (Volodymyr Shymanskyy)
#define USAR_MODEM 1          // 0 = compila só com Wi-Fi (sem a biblioteca TinyGSM)

#if USAR_MODEM
#define TINY_GSM_MODEM_SIM7600    // outro modem: troque por TINY_GSM_MODEM_SIM800, etc.
#define TINY_GSM_RX_BUFFER 1024
#endif

#include <WiFi.h>
#include <WebServer.h>
#include <Preferences.h>
#include <WiFiClientSecure.h>
#if USAR_MODEM
#include <TinyGsmClient.h>
#endif
#include <OneWire.h>
#include <DallasTemperature.h>
#include <esp_system.h>
#include <time.h>
#include "mbedtls/sha256.h"

const char* SUPA_URL  = "https://vgunktktibperxpaphfj.supabase.co";
const char* SUPA_ANON = "sb_publishable_zUxUqkFAAvF2F0fFzHU46w_4rNOvxr-";
const char* FW        = "2.1.0";

// ---- pinos ----
#define PIN_TEMP     4    // DS18B20 (+ resistência 4,7k ao 3V3)
#define PIN_BOOT     0    // BOOT: 3 s = manutenção, 10 s = reposição de fábrica
#define PIN_NIVEL    34   // sonda de nível (analógica, 0-3,3 V)
#define PIN_BAT      35   // bateria via divisor 1:2
#define PIN_VALVULA  25   // contacto da válvula (LOW = aberta)
#define PIN_TAMPA    26   // contacto da tampa (LOW = aberta)
#define PIN_GPS_RX   16
#define PIN_GPS_TX   17
#define SerialAT     Serial1
#define PIN_MODEM_RX 18   // ESP32 RX <- TX do modem
#define PIN_MODEM_TX 19   // ESP32 TX -> RX do modem
#define PIN_MODEM_PWR -1  // PWRKEY do modem (-1 = não usado)
#define MODEM_BAUD   115200

OneWire ow(PIN_TEMP);
DallasTemperature sensor(&ow);
Preferences nvs;
WebServer web(80);
#if USAR_MODEM
TinyGsm modem(SerialAT);
#endif

SemaphoreHandle_t mxd;
struct Lock {
  Lock() { xSemaphoreTakeRecursive(mxd, portMAX_DELAY); }
  ~Lock() { xSemaphoreGiveRecursive(mxd); }
};

struct Cfg { bool gps, nivel, valvula, tampa, bat; String op, apn, wssid, wpass; int canal, nmin, nmax; } cfg;
struct Mdm { bool presente, reg, dados; int csq; String sim, oper, ip; };
struct Teste { int est; bool ok; int s[5]; String d[5]; };
struct Sess { String id; unsigned long ate; int nivel; } sess[4];
struct Gps { bool fix; double lat, lng; int sat; } gps = { false, 0, 0, 0 };

Mdm mdm = { false, false, false, -1, "—", "—", "—" };
Teste teste;

String disp, chave, pcod, msgFase = "", pinSim = "", hostSup, gpsBuf = "", apnAtivo = "", ultLig = "";
String logv[40]; int logi = 0;
volatile bool emparelhado = false, apOn = false, manutencao = false, linkOk = false;
volatile bool horaOk = false, ntpIni = false, pinFalhou = false;
volatile int fase = 0;       // 0 repouso, 1 rede, 2 código, 3 ok, 4 erro
volatile int pedido = 0;     // 1 testar comunicação, 2 associar
bool mdmPronto = false;
float tempAtual = NAN, nivelPct = NAN; bool sensorOk = false;
int valvEstado = -1, tampaEstado = -1, tampaAnt = -1, valvAnt = -1, batPct = -1; float batV = NAN;
int tentativas = 0, falhasLogin = 0;
unsigned long bloqueadoAte = 0, bloqLogin = 0, apFim = 0, ultimoOk = 0, reiniciarEm = 0;
unsigned long tPing = 0, tEstado = 0, tLeitura = 0, tNivel = 0, tValv = 0, tGps = 0, tSens = 0, tLigar = 0;

// ================================================================ PÁGINA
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
 '<label class="k" for="'+p+'apn">APN</label><input id="'+p+'apn" autocapitalize="none" autocomplete="off" placeholder="Indicado pela operadora">'+
 '<label class="k" for="'+p+'pin">PIN do cartão SIM <span class="o">(opcional; em branco mantém; - remove)</span></label><input id="'+p+'pin" type="password" inputmode="numeric" autocomplete="off"></div>'+
 '<div id="'+p+'wf" hidden><label class="k" for="'+p+'ws">Nome da rede Wi-Fi</label><input id="'+p+'ws" autocapitalize="none" autocomplete="off">'+
 '<label class="k" for="'+p+'wp">Palavra-passe do Wi-Fi <span class="o">(em branco mantém a atual)</span></label><input id="'+p+'wp" type="password" autocomplete="off"></div>'+
 '<button class="btn g" id="'+p+'bt" onclick="testarRede(\''+p+'\')">Guardar e testar comunicação</button>'+
 '<div class="err" id="'+p+'er" hidden></div><div class="tl" id="'+p+'tl"></div>'}
function setCanal(p,c){cn[p]=c;$(p+'c0').className=c===0?'on':'';$(p+'c1').className=c===1?'on':'';$(p+'mv').hidden=c===1;$(p+'wf').hidden=c===0}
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
 else{const apn=$(p+'apn').value.trim();if(!apn){e.textContent='Indique o APN da operadora.';e.hidden=false;return}b={canal:0,op:$(p+'op').value,apn,pin:$(p+'pin').value}}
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

// ================================================================ UTILITÁRIOS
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
void setMsg(const String& m) { Lock l; msgFase = m; }
void logar(const String& m) {
  char b[14];
  if (horaOk) { time_t t = time(nullptr) + 3600; struct tm tmv; gmtime_r(&t, &tmv); strftime(b, sizeof b, "%H:%M:%S", &tmv); }
  else snprintf(b, sizeof b, "+%lus", millis() / 1000);
  String l = String(b) + "  " + m;
  { Lock x; logv[logi % 40] = l; logi++; }
  Serial.println(l);
}
String modoStr() { return apOn ? (manutencao ? "manutencao" : "instalacao") : "operacao"; }
String csqTxt(int q) {
  if (q < 0 || q > 31) return "desconhecido";
  int d = -113 + 2 * q;
  return String(d) + " dBm (" + (q < 10 ? "fraco" : q < 15 ? "razoável" : q < 20 ? "bom" : "excelente") + ")";
}

// ================================================================ CONFIG / CREDENCIAIS
void carregarCfg() {
  Lock l;
  cfg.gps = nvs.getBool("c_gps", false); cfg.nivel = nvs.getBool("c_niv", false); cfg.valvula = nvs.getBool("c_val", false);
  cfg.tampa = nvs.getBool("c_tam", false); cfg.bat = nvs.getBool("c_bat", false);
  cfg.op = nvs.getString("c_op", "Unitel"); cfg.apn = nvs.getString("c_apn", "");
  cfg.wssid = nvs.getString("c_ws", ""); cfg.wpass = nvs.getString("c_wp", "");
  cfg.canal = nvs.getInt("c_canal", 0);
  cfg.nmin = nvs.getInt("c_nmin", 0); cfg.nmax = nvs.getInt("c_nmax", 4095);
}
void guardarModulos() {
  nvs.putBool("c_gps", cfg.gps); nvs.putBool("c_niv", cfg.nivel); nvs.putBool("c_val", cfg.valvula);
  nvs.putBool("c_tam", cfg.tampa); nvs.putBool("c_bat", cfg.bat);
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

// ================================================================ HTTP mínimo sobre qualquer cliente TLS
String dechunk(const String& b) {
  String out; int i = 0;
  while (i < (int)b.length()) {
    int e = b.indexOf("\r\n", i); if (e < 0) break;
    long n = strtol(b.substring(i, e).c_str(), NULL, 16); if (n <= 0) break;
    i = e + 2; out += b.substring(i, i + n); i += n + 2;
  }
  return out;
}
bool httpReq(Client& c, bool get, const String& path, const String& corpo, int& cod, String& resp) {
  cod = 0; resp = "";
  if (!c.connect(hostSup.c_str(), 443)) return false;
  String r = String(get ? "GET " : "POST ") + path + " HTTP/1.1\r\nHost: " + hostSup + "\r\napikey: " + SUPA_ANON + "\r\nConnection: close\r\n";
  if (!get) r += String("Authorization: Bearer ") + SUPA_ANON + "\r\nContent-Type: application/json\r\nContent-Length: " + String(corpo.length()) + "\r\n";
  r += "\r\n";
  if (!get) r += corpo;
  c.print(r);
  String raw; unsigned long t = millis();
  while (millis() - t < 25000UL) {
    while (c.available()) { char ch = c.read(); if (raw.length() < 3000) raw += ch; t = millis(); }
    if (!c.connected() && !c.available()) break;
    delay(10);
  }
  c.stop();
  int p = raw.indexOf(' '); if (p < 0) return false;
  cod = raw.substring(p + 1, p + 4).toInt();
  int h = raw.indexOf("\r\n\r\n"); if (h < 0) return false;
  String head = raw.substring(0, h), body = raw.substring(h + 4);
  if (head.indexOf("chunked") >= 0) body = dechunk(body);
  resp = body;
  return true;
}

// ================================================================ MODEM (rede móvel)
#if USAR_MODEM
bool modemIniciar() {
  if (mdmPronto) return true;
  if (PIN_MODEM_PWR >= 0) {
    pinMode(PIN_MODEM_PWR, OUTPUT); digitalWrite(PIN_MODEM_PWR, HIGH); delay(1000);
    digitalWrite(PIN_MODEM_PWR, LOW); delay(3000);
  }
  static bool aberta = false;
  if (!aberta) { SerialAT.begin(MODEM_BAUD, SERIAL_8N1, PIN_MODEM_RX, PIN_MODEM_TX); aberta = true; }
  delay(200);
  bool ok = false;
  for (int i = 0; i < 3 && !ok; i++) ok = modem.testAT(2000);
  if (!ok) ok = modem.init();
  { Lock l; mdm.presente = ok; }
  mdmPronto = ok;
  logar(ok ? "Módulo de comunicação detetado" : "Módulo de comunicação não responde");
  return ok;
}
bool simPronta(String& d) {
  int s = modem.getSimStatus();
  if (s == SIM_LOCKED) {
    String pin; { Lock l; pin = pinSim; }
    if (pin == "") { d = "Cartão bloqueado por PIN. Indique o PIN."; return false; }
    if (pinFalhou) { d = "PIN recusado antes. Não se repete, para proteger o cartão. Corrija o PIN."; return false; }
    if (!modem.simUnlock(pin.c_str())) { pinFalhou = true; d = "PIN incorreto. Corrija o PIN antes de repetir."; return false; }
    delay(2000); s = modem.getSimStatus();
  }
  if (s == SIM_READY) { d = "Pronto"; { Lock l; mdm.sim = "Pronto"; } return true; }
  d = (s == SIM_ERROR) ? "Cartão SIM não detetado. Verifique se está inserido." : "Estado do cartão desconhecido.";
  return false;
}
bool redeMovel(String& d) {
  if (!modem.waitForNetwork(60000L, true)) {
    { Lock l; mdm.reg = false; }
    d = "Sem registo na rede. Verifique a antena, a cobertura e se o cartão está ativo.";
    return false;
  }
  int q = modem.getSignalQuality(); String op = modem.getOperator();
  { Lock l; mdm.reg = true; mdm.csq = q; mdm.oper = op == "" ? String("—") : op; }
  d = (op == "" ? String("Rede") : op) + " · sinal " + csqTxt(q);
  return true;
}
void tlsModem() {
  static bool feito = false; if (feito) return; feito = true;
  modem.sendAT("+CSSLCFG=\"sslversion\",0,4"); modem.waitResponse(3000);
  modem.sendAT("+CSSLCFG=\"authmode\",0,0"); modem.waitResponse(3000);
  modem.sendAT("+CSSLCFG=\"enableSNI\",0,1"); modem.waitResponse(3000);
}
bool dadosMoveis(String& d) {
  String apn; { Lock l; apn = cfg.apn; }
  if (apn == "") { d = "Defina o APN da operadora."; return false; }
  if (apn != apnAtivo && modem.isGprsConnected()) modem.gprsDisconnect();
  if (!modem.isGprsConnected()) {
    if (!modem.gprsConnect(apn.c_str(), "", "")) {
      { Lock l; mdm.dados = false; }
      d = "Não foi possível ativar os dados. Confirme o APN e se o cartão tem plano de dados.";
      return false;
    }
  }
  apnAtivo = apn;
  String ip = modem.getLocalIP();
  { Lock l; mdm.dados = true; mdm.ip = ip; }
  tlsModem();
  d = "IP " + ip;
  return true;
}
void httpMovel(bool get, const String& path, const String& corpo, int& cod, String& resp) {
  TinyGsmClientSecure c(modem);
  httpReq(c, get, path, corpo, cod, resp);
}
int csqAtual() { return modem.getSignalQuality(); }
#else
bool modemIniciar() { return false; }
bool simPronta(String& d) { d = "Este firmware foi compilado sem módulo móvel (USAR_MODEM 0)."; return false; }
bool redeMovel(String& d) { d = "Este firmware foi compilado sem módulo móvel (USAR_MODEM 0)."; return false; }
bool dadosMoveis(String& d) { d = "Este firmware foi compilado sem módulo móvel (USAR_MODEM 0)."; return false; }
void httpMovel(bool get, const String& path, const String& corpo, int& cod, String& resp) { cod = 0; resp = ""; }
int csqAtual() { return -1; }
#endif

bool ligarWifi(String& d) {
  String ws, wp; { Lock l; ws = cfg.wssid; wp = cfg.wpass; }
  if (ws == "") { d = "Wi-Fi sem rede definida."; return false; }
  if (WiFi.status() != WL_CONNECTED) {
    WiFi.begin(ws.c_str(), wp.c_str());
    unsigned long t = millis();
    while (WiFi.status() != WL_CONNECTED && millis() - t < 20000) delay(250);
  }
  if (WiFi.status() != WL_CONNECTED) { d = "Não ligou ao Wi-Fi. Verifique o nome da rede e a palavra-passe."; return false; }
  d = WiFi.SSID() + " · " + String(WiFi.RSSI()) + " dBm";
  return true;
}
bool ligar(String& d) {
  int canal; { Lock l; canal = cfg.canal; }
  bool ok;
  if (canal == 1) ok = ligarWifi(d);
  else {
    String x;
    if (!modemIniciar()) { d = "Módulo de comunicação não responde. Verifique a alimentação e a ligação série."; return false; }
    if (!simPronta(x)) { d = x; return false; }
    if (!redeMovel(x)) { d = x; return false; }
    ok = dadosMoveis(x); d = x;
  }
  linkOk = ok;
  return ok;
}

bool post(const String& fn, const String& corpo, String& resp) {
  int cod = 0, canal; { Lock l; canal = cfg.canal; }
  String path = "/rest/v1/rpc/" + fn;
  if (canal == 1) { WiFiClientSecure c; c.setInsecure(); httpReq(c, false, path, corpo, cod, resp); }
  else httpMovel(false, path, corpo, cod, resp);
  if (cod >= 200 && cod < 300) { ultimoOk = millis(); return true; }
  if (cod == 0) { linkOk = false; resp = "{\"message\":\"Sem ligação segura ao servidor.\"}"; }
  return false;
}
String erroServidor(const String& r) {
  String m = campoJson(r, "message");
  return m == "" ? String("Sem resposta do servidor. Verifique a rede.") : m;
}
bool emparelhar(const String& codigo) {
  String r;
  String corpo = "{\"p_codigo\":\"" + codigo + "\",\"p_firmware\":\"" + FW + "\"}";
  if (!post("emparelhar_dispositivo", corpo, r)) { String m = erroServidor(r); setMsg(m); logar("Emparelhamento recusado: " + m); return false; }
  String d = campoJson(r, "dispositivo"), c = campoJson(r, "chave");
  if (d == "" || c == "") { setMsg("Resposta inesperada do servidor."); logar("Resposta inesperada: " + r); return false; }
  { Lock l; disp = d; chave = c; }
  nvs.putString("disp", d); nvs.putString("chave", c);   // o código nunca é guardado
  emparelhado = true;
  logar("Unidade associada: " + d);
  return true;
}
void fecharAP() {
  if (!apOn) return;
  web.stop(); WiFi.softAPdisconnect(true);
  WiFi.mode(cfg.canal == 1 ? WIFI_STA : WIFI_OFF);
  apOn = false; manutencao = false; apFim = 0;
  logar("Rede de configuração desligada");
}

// ================================================================ TAREFAS DE REDE (núcleo 0)
void passo(int i, int s, const String& d) { Lock l; teste.s[i] = s; teste.d[i] = d; }
void testeFim(bool ok) { Lock l; teste.est = 2; teste.ok = ok; }
void executarTeste() {
  { Lock l; teste.est = 1; teste.ok = false; for (int i = 0; i < 5; i++) { teste.s[i] = 0; teste.d[i] = ""; } }
  int canal; { Lock l; canal = cfg.canal; }
  String d;
  if (canal == 1) {
    passo(0, 2, "Wi-Fi"); passo(1, 2, "Não necessário");
    passo(2, 1, "A ligar…");
    if (!ligarWifi(d)) { passo(2, 3, d); testeFim(false); return; }
    passo(2, 2, d); passo(3, 2, WiFi.localIP().toString()); linkOk = true;
  } else {
    passo(0, 1, "A iniciar…");
    if (!modemIniciar()) { passo(0, 3, "O módulo não responde. Verifique a alimentação, o RX/TX e o modelo de modem."); testeFim(false); return; }
    passo(0, 2, "Detetado");
    passo(1, 1, "A verificar…");
    if (!simPronta(d)) { passo(1, 3, d); testeFim(false); return; }
    passo(1, 2, d);
    passo(2, 1, "A procurar rede (até 60 s)…");
    if (!redeMovel(d)) { passo(2, 3, d); testeFim(false); return; }
    passo(2, 2, d);
    passo(3, 1, "A ativar os dados…");
    if (!dadosMoveis(d)) { passo(3, 3, d); testeFim(false); return; }
    passo(3, 2, d); linkOk = true;
  }
  passo(4, 1, "A contactar o servidor…");
  int cod = 0; String r; unsigned long t0 = millis();
  if (canal == 1) { WiFiClientSecure c; c.setInsecure(); httpReq(c, true, "/auth/v1/health", "", cod, r); }
  else httpMovel(true, "/auth/v1/health", "", cod, r);
  unsigned long ms = millis() - t0;
  if (cod > 0 && cod < 500) {
    ultimoOk = millis(); passo(4, 2, String(ms) + " ms"); logar("Teste de comunicação: ok (" + String(ms) + " ms)"); testeFim(true);
  } else {
    passo(4, 3, "Sem resposta segura do servidor (código " + String(cod) + "). Confirme a internet da rede escolhida.");
    logar("Teste de comunicação falhou no servidor (" + String(cod) + ")"); testeFim(false);
  }
}
void executarAssociar() {
  fase = 1; setMsg("");
  String d;
  if (!ligar(d)) { setMsg(d); fase = 4; logar("Associação: " + d); return; }
  fase = 2;
  if (emparelhar(pcod)) { pcod = ""; fase = 3; tEstado = 0; apFim = millis() + 600000UL; }
  else { fase = 4; if (++tentativas >= 5) { bloqueadoAte = millis() + 300000UL; tentativas = 0; setMsg("Demasiadas tentativas. Aguarde 5 minutos."); } }
}

void enviarLeitura(const char* tipo, float v, const String& d, const String& k) {
  String r;
  String corpo = "{\"p_dispositivo\":\"" + d + "\",\"p_chave\":\"" + k + "\",\"p_tipo\":\"" + tipo + "\",\"p_valor\":" + String(v, 2) + ",\"p_simulado\":false}";
  if (!post("dispositivo_leitura", corpo, r)) logar(String("Leitura ") + tipo + " falhou: " + erroServidor(r));
}
void enviarEstado(const String& d, const String& k) {
  int canal; { Lock l; canal = cfg.canal; }
  String c = "{\"p_dispositivo\":\"" + d + "\",\"p_chave\":\"" + k + "\",\"p_rede\":\"" + (canal == 1 ? "wifi" : "4g") + "\",\"p_simulado\":false";
  if (canal == 1) c += ",\"p_rssi\":" + String(WiFi.RSSI());
  else {
    int q = csqAtual();
    { Lock l; mdm.csq = q; }
    if (q >= 0 && q <= 31) c += ",\"p_rssi\":" + String(-113 + 2 * q);
  }
  if (cfg.bat && batPct >= 0) c += ",\"p_bateria\":" + String(batPct);
  if (cfg.gps) c += ",\"p_satelites\":" + String(gps.sat) + ",\"p_gnss_ok\":" + bs(gps.fix);
  String r; post("dispositivo_estado", c + "}", r);
}
void enviarGps(const String& d, const String& k) {
  String r;
  String c = "{\"p_dispositivo\":\"" + d + "\",\"p_chave\":\"" + k + "\",\"p_lat\":" + String(gps.lat, 6) + ",\"p_lng\":" + String(gps.lng, 6) +
             ",\"p_satelites\":" + String(gps.sat) + ",\"p_simulado\":false}";
  if (!post("dispositivo_gps", c, r)) logar("Posição GPS falhou: " + erroServidor(r));
}
void enviarAbertura(bool aberta, const String& d, const String& k) {
  String r;
  String c = "{\"p_dispositivo\":\"" + d + "\",\"p_chave\":\"" + k + "\",\"p_tipo\":\"abertura\",\"p_simulado\":false,\"p_aberto\":" + bs(aberta) + "}";
  post("maquete_evento", c, r); logar(aberta ? "Tampa aberta" : "Tampa fechada");
}
void reportar() {
  unsigned long ag = millis();
  if (!linkOk) {
    if (tLigar == 0 || ag - tLigar > 30000UL) {
      tLigar = ag; String d;
      if (ligar(d)) { logar("Ligação ativa"); tPing = 0; tEstado = 0; tLeitura = 0; }
      else if (d != ultLig) { ultLig = d; logar("Sem ligação: " + d); }
    }
    return;
  }
  String d, k; { Lock l; d = disp; k = chave; }
  if (ag - tPing > 12000UL) { tPing = ag; String r; post("dispositivo_ping", "{\"p_dispositivo\":\"" + d + "\",\"p_chave\":\"" + k + "\"}", r); if (!linkOk) return; }
  if (ag - tEstado > 30000UL) { tEstado = ag; enviarEstado(d, k); if (!linkOk) return; }
  if (ag - tLeitura > 15000UL) {
    tLeitura = ag;
    if (sensorOk) enviarLeitura("temperatura", tempAtual, d, k); else logar("Sensor de temperatura desligado");
    if (!linkOk) return;
  }
  if (cfg.nivel && !isnan(nivelPct) && ag - tNivel > 30000UL) { tNivel = ag; enviarLeitura("nivel", nivelPct, d, k); }
  if (cfg.valvula && valvEstado >= 0 && (valvEstado != valvAnt || ag - tValv > 60000UL)) { valvAnt = valvEstado; tValv = ag; enviarLeitura("valvula", valvEstado, d, k); }
  if (cfg.tampa && tampaEstado >= 0 && tampaEstado != tampaAnt) { if (tampaAnt >= 0) enviarAbertura(tampaEstado == 1, d, k); tampaAnt = tampaEstado; }
  if (cfg.gps && gps.fix && ag - tGps > 10000UL) { tGps = ag; enviarGps(d, k); }
}
void tarefaRede(void*) {
  vTaskDelay(1500 / portTICK_PERIOD_MS);
  int canal; { Lock l; canal = cfg.canal; }
  if (canal == 0) modemIniciar();
  for (;;) {
    if (pedido == 2) { executarAssociar(); pedido = 0; }
    else if (pedido == 1) { executarTeste(); pedido = 0; }
    else if (emparelhado) reportar();
    vTaskDelay(150 / portTICK_PERIOD_MS);
  }
}

// ================================================================ SESSÕES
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
  unsigned long ag = millis();
  String dispL, msgL, op, apn, ws; int canal; bool pinDef;
  Mdm m; Teste t;
  { Lock l; dispL = disp; msgL = msgFase; op = cfg.op; apn = cfg.apn; ws = cfg.wssid; canal = cfg.canal; pinDef = pinSim != ""; m = mdm; t = teste; }
  bool wok = WiFi.status() == WL_CONNECTED;
  String j; j.reserve(2400);
  j = "{\"id\":\"" + idCurto() + "\",\"fw\":\"" + String(FW) + "\",\"modo\":\"" + modoStr() + "\",\"nv\":" + String(nv);
  j += ",\"emp\":" + bs(emparelhado) + ",\"disp\":\"" + esc(dispL) + "\",\"fase\":" + String(fase) + ",\"msg\":\"" + esc(msgL) + "\",\"canal\":" + String(canal);
  j += ",\"mdm\":{\"pres\":" + bs(m.presente) + ",\"reg\":" + bs(m.reg) + ",\"dados\":" + bs(m.dados) + ",\"csq\":" + String(m.csq) +
       ",\"oper\":\"" + esc(m.oper) + "\",\"ip\":\"" + esc(m.ip) + "\"}";
  j += ",\"wifi\":{\"ok\":" + bs(wok) + ",\"ssid\":\"" + esc(wok ? WiFi.SSID() : String("")) + "\",\"rssi\":" + (wok ? String(WiFi.RSSI()) : String("null")) +
       ",\"ip\":\"" + (wok ? WiFi.localIP().toString() : String("—")) + "\"}";
  j += ",\"srv\":" + (ultimoOk ? String((ag - ultimoOk) / 1000) : String("null")) + ",\"hora\":" + bs(horaOk);
  j += ",\"teste\":{\"est\":" + String(t.est) + ",\"ok\":" + bs(t.ok) + ",\"p\":[";
  for (int i = 0; i < 5; i++) { if (i) j += ","; j += "{\"s\":" + String(t.s[i]) + ",\"d\":\"" + esc(t.d[i]) + "\"}"; }
  j += "]}";
  j += ",\"sTemp\":" + bs(sensorOk) + ",\"temp\":" + num(tempAtual) + ",\"nivel\":" + (cfg.nivel ? num(nivelPct, 0) : String("null")) +
       ",\"valv\":" + (cfg.valvula && valvEstado >= 0 ? String(valvEstado) : String("null")) +
       ",\"tampa\":" + (cfg.tampa && tampaEstado >= 0 ? String(tampaEstado) : String("null"));
  j += ",\"bat\":{\"pct\":" + (cfg.bat && batPct >= 0 ? String(batPct) : String("null")) + ",\"v\":" + (cfg.bat ? num(batV, 2) : String("null")) + "}";
  j += ",\"gps\":{\"fix\":" + bs(cfg.gps && gps.fix) + ",\"lat\":" + String(gps.lat, 6) + ",\"lng\":" + String(gps.lng, 6) + ",\"sat\":" + String(gps.sat) + "}";
  j += ",\"cfg\":{\"gps\":" + bs(cfg.gps) + ",\"nivel\":" + bs(cfg.nivel) + ",\"valvula\":" + bs(cfg.valvula) + ",\"tampa\":" + bs(cfg.tampa) +
       ",\"bat\":" + bs(cfg.bat) + ",\"op\":\"" + esc(op) + "\",\"apn\":\"" + esc(apn) + "\",\"wssid\":\"" + esc(ws) + "\",\"pin\":" + bs(pinDef) +
       ",\"nmin\":" + String(cfg.nmin) + ",\"nmax\":" + String(cfg.nmax) + "}}";
  js(200, j);
}
void apiRede() {
  AUTH(1);
  int canal = web.arg("canal") == "1" ? 1 : 0;
  if (canal == 1) {
    String ws = web.arg("ws"), wp = web.arg("wp"); ws.trim();
    if (ws == "" || ws.length() > 32) { js(200, "{\"ok\":false,\"msg\":\"Indique o nome da rede Wi-Fi.\"}"); return; }
    { Lock l; cfg.canal = 1; cfg.wssid = ws; if (wp.length()) cfg.wpass = wp; }
    nvs.putInt("c_canal", 1); nvs.putString("c_ws", ws); if (wp.length()) nvs.putString("c_wp", wp);
    WiFi.mode(apOn ? WIFI_AP_STA : WIFI_STA); WiFi.disconnect();
    linkOk = false; ntpIni = false; { Lock l; teste.est = 0; }
    logar("Canal: Wi-Fi (" + ws + ")");
    js(200, "{\"ok\":true}"); return;
  }
  String op = web.arg("op"), apn = web.arg("apn"), pin = web.arg("pin");
  apn.trim(); pin.trim();
  if (apn.length() == 0 || apn.length() > 60) { js(200, "{\"ok\":false,\"msg\":\"Indique o APN da operadora.\"}"); return; }
  for (size_t i = 0; i < apn.length(); i++) {
    char c = apn[i];
    if (!(isalnum(c) || c == '.' || c == '-' || c == '_')) { js(200, "{\"ok\":false,\"msg\":\"APN inválido: use só letras, números, ponto, hífen e sublinhado.\"}"); return; }
  }
  if (op != "Unitel" && op != "Africell" && op != "Movicel" && op != "Outra") op = "Outra";
  if (pin.length()) {
    if (pin == "-") { nvs.remove("pin"); { Lock l; pinSim = ""; } pinFalhou = false; }
    else {
      bool ok = pin.length() >= 4 && pin.length() <= 8;
      for (size_t i = 0; i < pin.length(); i++) if (!isdigit(pin[i])) ok = false;
      if (!ok) { js(200, "{\"ok\":false,\"msg\":\"O PIN tem 4 a 8 dígitos.\"}"); return; }
      nvs.putString("pin", pin); { Lock l; pinSim = pin; } pinFalhou = false;
    }
  }
  { Lock l; cfg.canal = 0; cfg.op = op; cfg.apn = apn; }
  nvs.putInt("c_canal", 0); nvs.putString("c_op", op); nvs.putString("c_apn", apn);
  WiFi.mode(apOn ? WIFI_AP_STA : WIFI_OFF);
  linkOk = false; { Lock l; teste.est = 0; }
  logar("Rede móvel configurada: " + op);
  js(200, "{\"ok\":true}");
}
void apiTestar() {
  AUTH(1);
  if (pedido != 0 || teste.est == 1) { js(200, "{\"ok\":false,\"msg\":\"Já existe um teste em curso.\"}"); return; }
  { Lock l; teste.est = 1; teste.ok = false; for (int i = 0; i < 5; i++) { teste.s[i] = 0; teste.d[i] = ""; } }
  pedido = 1;
  js(200, "{\"ok\":true}");
}
void apiAssociar() {
  AUTH(1);
  unsigned long ag = millis();
  if (emparelhado) { js(403, "{\"ok\":false,\"msg\":\"Unidade já associada. Peça ao administrador para a desassociar.\"}"); return; }
  if (ag < bloqueadoAte) { js(429, "{\"ok\":false,\"msg\":\"Demasiadas tentativas. Aguarde alguns minutos.\"}"); return; }
  if (pedido != 0 || fase == 1 || fase == 2) { js(200, "{\"ok\":false,\"msg\":\"Já existe uma operação em curso.\"}"); return; }
  String apn, ws; int canal; { Lock l; apn = cfg.apn; ws = cfg.wssid; canal = cfg.canal; }
  if (canal == 0 && apn == "") { js(200, "{\"ok\":false,\"msg\":\"Configure e teste primeiro a rede (passo 2).\"}"); return; }
  if (canal == 1 && ws == "") { js(200, "{\"ok\":false,\"msg\":\"Configure e teste primeiro o Wi-Fi (passo 2).\"}"); return; }
  String c = web.arg("c"); int n = 0; for (size_t i = 0; i < c.length(); i++) if (isdigit(c[i])) n++;
  if (n != 16) { js(200, "{\"ok\":false,\"msg\":\"O código tem 16 dígitos.\"}"); return; }
  pcod = c; setMsg(""); fase = 1; pedido = 2;
  logar("Associação iniciada");
  js(200, "{\"ok\":true}");
}
void apiLog() {
  AUTH(1);
  String j = "["; int n; { Lock l; n = logi < 40 ? logi : 40; }
  for (int k = 0; k < n; k++) { String s; { Lock l; s = logv[(logi - 1 - k) % 40]; } if (k) j += ","; j += "\"" + esc(s) + "\""; }
  js(200, j + "]");
}
void apiConcluir() { AUTH(1); apFim = millis() + 4000; js(200, "{\"ok\":true}"); }
void apiConfig() {
  AUTH(2);
  int a = web.arg("nmin").toInt(), b = web.arg("nmax").toInt();
  if (web.arg("nmin") == "" && web.arg("nmax") == "") { a = 0; b = 4095; }
  if (b <= a) { js(200, "{\"ok\":false,\"msg\":\"Calibração inválida: o valor de cheio tem de ser maior que o de vazio.\"}"); return; }
  { Lock l;
    cfg.gps = web.arg("gps") == "1"; cfg.nivel = web.arg("nivel") == "1"; cfg.valvula = web.arg("valvula") == "1";
    cfg.tampa = web.arg("tampa") == "1"; cfg.bat = web.arg("bat") == "1"; cfg.nmin = a; cfg.nmax = b; }
  guardarModulos(); aplicarCfg(); logar("Módulos alterados");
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
void apiDesassociar() {
  AUTH(2);
  nvs.remove("disp"); nvs.remove("chave");
  { Lock l; disp = ""; chave = ""; }
  emparelhado = false; fase = 0; linkOk = false; setMsg("");
  logar("Unidade desassociada pelo administrador"); js(200, "{\"ok\":true}");
}
void apiRepor() { AUTH(2); logar("Reposição de fábrica pedida"); js(200, "{\"ok\":true}"); reiniciarEm = millis() + 1500; }

void iniciarPortal() {
  const char* hdrs[] = { "Cookie" }; web.collectHeaders(hdrs, 1);
  web.on("/", HTTP_GET, []() { web.send_P(200, "text/html; charset=utf-8", PAGE); });
  web.on("/api/login", HTTP_POST, apiLogin);       web.on("/api/logout", HTTP_POST, apiLogout);
  web.on("/api/info", HTTP_GET, apiInfo);          web.on("/api/rede", HTTP_POST, apiRede);
  web.on("/api/testar", HTTP_POST, apiTestar);     web.on("/api/associar", HTTP_POST, apiAssociar);
  web.on("/api/log", HTTP_GET, apiLog);            web.on("/api/concluir", HTTP_POST, apiConcluir);
  web.on("/api/config", HTTP_POST, apiConfig);
  web.on("/api/senhas", HTTP_POST, apiSenhas);     web.on("/api/desassociar", HTTP_POST, apiDesassociar);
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
  static bool pedida = false;
  if (pedida) { float t = sensor.getTempCByIndex(0); sensorOk = t != DEVICE_DISCONNECTED_C; tempAtual = sensorOk ? t : NAN; }
  sensor.requestTemperatures(); pedida = true;
  if (cfg.nivel) { int raw = analogRead(PIN_NIVEL); nivelPct = constrain((raw - cfg.nmin) * 100.0f / (cfg.nmax - cfg.nmin), 0.0f, 100.0f); }
  if (cfg.bat) { batV = analogReadMilliVolts(PIN_BAT) * 2 / 1000.0f; batPct = (int)constrain((batV - 3.3f) / 0.9f * 100.0f, 0.0f, 100.0f); }
}
void lerContactos() {
  if (cfg.valvula) valvEstado = digitalRead(PIN_VALVULA) == LOW ? 1 : 0;
  if (cfg.tampa) tampaEstado = digitalRead(PIN_TAMPA) == LOW ? 1 : 0;
}

// ================================================================ SETUP / LOOP
void setup() {
  Serial.begin(115200);
  mxd = xSemaphoreCreateRecursiveMutex();
  nvs.begin("v360", false);
  pinMode(PIN_BOOT, INPUT_PULLUP); pinMode(PIN_VALVULA, INPUT_PULLUP); pinMode(PIN_TAMPA, INPUT_PULLUP);
  pinMode(PIN_NIVEL, INPUT); pinMode(PIN_BAT, INPUT);
  bool pedirManut = false;
  if (digitalRead(PIN_BOOT) == LOW) {            // 3 s = manutenção; 10 s = reposição de fábrica
    unsigned long t0 = millis();
    while (digitalRead(PIN_BOOT) == LOW && millis() - t0 < 10000) delay(50);
    unsigned long d = millis() - t0;
    if (d >= 10000) { nvs.clear(); Serial.println("REPOSICAO DE FABRICA."); }
    else if (d >= 3000) pedirManut = true;
  }
  provisionar();
  disp = nvs.getString("disp", ""); chave = nvs.getString("chave", ""); pinSim = nvs.getString("pin", "");
  emparelhado = disp != "" && chave != "";
  hostSup = String(SUPA_URL); hostSup.replace("https://", ""); if (hostSup.endsWith("/")) hostSup.remove(hostSup.length() - 1);
  carregarCfg(); aplicarCfg();
  sensor.begin(); sensor.setWaitForConversion(false);

  if (emparelhado && !pedirManut) {
    WiFi.mode(cfg.canal == 1 ? WIFI_STA : WIFI_OFF);
    logar("Modo operação: " + disp);
  } else {
    WiFi.mode(WIFI_AP_STA);
    WiFi.softAP("VICTORIA360-SETUP", nvs.getString("wpa", "").c_str());
    apOn = true; manutencao = pedirManut; if (pedirManut) apFim = millis() + 900000UL;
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
  xTaskCreatePinnedToCore(tarefaRede, "rede", 20480, NULL, 1, NULL, 0);
}

void loop() {
  unsigned long ag = millis();
  if (apOn) web.handleClient();
  if (reiniciarEm && ag > reiniciarEm) { nvs.clear(); ESP.restart(); }
  lerGps();
  if (!ntpIni && cfg.canal == 1 && WiFi.status() == WL_CONNECTED) { configTime(0, 0, "pool.ntp.org", "time.google.com"); ntpIni = true; }
  horaOk = time(nullptr) > 1700000000;
  if (ag - tSens > 5000) { tSens = ag; lerSensores(); }
  lerContactos();
  if (apFim && ag > apFim) fecharAP();
  delay(2);
}