
const $=i=>document.getElementById(i);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const FD={'Content-Type':'application/x-www-form-urlencoded'};
const NPM=['Módulo de comunicação','Cartão SIM','Registo na rede móvel','Ligação de dados','Plataforma VICTORIA360'];
const NPW=['Canal de comunicação','Cartão SIM','Ligação Wi-Fi','Endereço IP','Plataforma VICTORIA360'];
let S=null,perfil='tecnico',tab='inst',timer=null,flow=false,rp={},popM=false,cn={};
const st=(t,c)=>'<span class="st s-'+c+'">'+t+'</span>';
#line 230 "C:\\Users\\LENOVO\\victoria360\\firmware\\victoria360_setup\\victoria360_setup.ino"
asyncfunction api(u,b);
#line 231 "C:\\Users\\LENOVO\\victoria360\\firmware\\victoria360_setup\\victoria360_setup.ino"
function seg(p);
#line 232 "C:\\Users\\LENOVO\\victoria360\\firmware\\victoria360_setup\\victoria360_setup.ino"
asyncfunction entrar();
#line 236 "C:\\Users\\LENOVO\\victoria360\\firmware\\victoria360_setup\\victoria360_setup.ino"
asyncfunction sair(f);
#line 237 "C:\\Users\\LENOVO\\victoria360\\firmware\\victoria360_setup\\victoria360_setup.ino"
asyncfunction abrir();
#line 240 "C:\\Users\\LENOVO\\victoria360\\firmware\\victoria360_setup\\victoria360_setup.ino"
asyncfunction refresh();
#line 241 "C:\\Users\\LENOVO\\victoria360\\firmware\\victoria360_setup\\victoria360_setup.ino"
function tabs(t);
#line 243 "C:\\Users\\LENOVO\\victoria360\\firmware\\victoria360_setup\\victoria360_setup.ino"
function redeHtml(p);
#line 251 "C:\\Users\\LENOVO\\victoria360\\firmware\\victoria360_setup\\victoria360_setup.ino"
function setCanal(p,c);
#line 252 "C:\\Users\\LENOVO\\victoria360\\firmware\\victoria360_setup\\victoria360_setup.ino"
function popularRede(p);
#line 254 "C:\\Users\\LENOVO\\victoria360\\firmware\\victoria360_setup\\victoria360_setup.ino"
function testeHtml();
#line 256 "C:\\Users\\LENOVO\\victoria360\\firmware\\victoria360_setup\\victoria360_setup.ino"
function pintar();
#line 230 "C:\\Users\\LENOVO\\victoria360\\firmware\\victoria360_setup\\victoria360_setup.ino"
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
