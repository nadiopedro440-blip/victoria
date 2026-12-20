// VICTORIA360 SETUP · firmware universal v2.1 (rede móvel ou Wi-Fi à escolha)
// Placa: ESP32 Dev Module · Partition Scheme: Huge APP (3MB No OTA/1MB SPIFFS)
// Bibliotecas: TinyGSM (Volodymyr Shymanskyy), se USAR_MODEM = 1
#define USAR_MODEM 1          // 0 = compila só com Wi-Fi (sem a biblioteca TinyGSM)

#if USAR_MODEM
#define TINY_GSM_MODEM_SIM7600    // outro modem: troque por TINY_GSM_MODEM_SIM800, etc.
#define TINY_GSM_RX_BUFFER 1024
#endif

#include <WiFi.h>
#include "json_tol.h"
// MANUT_REMOTA
volatile bool soLeitura = false;
volatile unsigned long abrirRemoto = 0;   // REMOTO_062
volatile bool reconfPedida = false, aberturaLocal = false, avisarEntrada = false;
bool bloqLeitura();
// BLOQ_MOVEL
#define CANAL_FIXO_MOVEL 0   // 0 = bancada (tudo livre); 1 = producao (associada em rede movel fica bloqueada)
volatile unsigned long reconfAte = 0;
#include "apn_auto.h"
#include <WebServer.h>
#include <Preferences.h>
#include <WiFiClientSecure.h>
#if USAR_MODEM
#include <TinyGsmClient.h>
#endif
#include <esp_system.h>
#include <time.h>
#include <sys/time.h>
#include "mbedtls/sha256.h"

const char* SUPA_URL  = "https://vgunktktibperxpaphfj.supabase.co";
const char* SUPA_ANON = "sb_publishable_zUxUqkFAAvF2F0fFzHU46w_4rNOvxr-";
const char* FW        = "2.2.0";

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
unsigned long tCmd = 0, tHora = 0;
unsigned long tPing = 0, tEstado = 0, tLeitura = 0, tNivel = 0, tValv = 0, tGps = 0, tSens = 0, tLigar = 0;

// ================================================================ PÁGINA
#include "pagina.h"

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
  cfg.canal = 0;   // arranca sempre em rede movel; o Wi-Fi de teste escolhe-se na pagina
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
  if (apn == "") {
    String imsi = modem.getIMSI();
    const OpAngola* o = operadoraPorImsi(imsi);
    if (!o) {
      d = imsi.length() < 5 ? String("Não foi possível ler o cartão SIM. Indique o APN à mão.")
                            : "Operadora não reconhecida (código " + imsi.substring(0, 5) + "). Indique o APN à mão.";
      return false;
    }
    apn = o->apn;
    { Lock l; cfg.apn = apn; cfg.op = o->nome; }
    logar(String("APN automático: ") + o->nome + " (" + apn + ")");
  }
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
void sincronizarHora() {
  static bool ctzu = false;
  if (!ctzu) { modem.sendAT("+CTZU=1"); modem.waitResponse(2000L); ctzu = true; }
  modem.sendAT("+CCLK?");
  if (modem.waitResponse(2000L, "+CCLK: \"") != 1) { logar("Hora da rede móvel indisponível"); return; }
  String s = SerialAT.readStringUntil('"');
  modem.waitResponse(1000L);
  int yy = 0, mo = 0, dd = 0, hh = 0, mi = 0, ss = 0, zz = 0;
  if (sscanf(s.c_str(), "%d/%d/%d,%d:%d:%d%d", &yy, &mo, &dd, &hh, &mi, &ss, &zz) < 6 || yy < 24 || yy > 60) { logar("Hora da rede ainda inválida: " + s); return; }
  struct tm tmv = {}; tmv.tm_year = 100 + yy; tmv.tm_mon = mo - 1; tmv.tm_mday = dd; tmv.tm_hour = hh; tmv.tm_min = mi - zz * 15; tmv.tm_sec = ss;
  struct timeval tv = { mktime(&tmv), 0 }; settimeofday(&tv, nullptr);
  logar("Hora sincronizada pela rede móvel");
}
#else
bool modemIniciar() { return false; }
bool simPronta(String& d) { d = "Este firmware foi compilado sem módulo móvel (USAR_MODEM 0)."; return false; }
bool redeMovel(String& d) { d = "Este firmware foi compilado sem módulo móvel (USAR_MODEM 0)."; return false; }
bool dadosMoveis(String& d) { d = "Este firmware foi compilado sem módulo móvel (USAR_MODEM 0)."; return false; }
void httpMovel(bool get, const String& path, const String& corpo, int& cod, String& resp) { cod = 0; resp = ""; }
int csqAtual() { return -1; }
void sincronizarHora() {}
#endif

bool ligarWifi(String& d) {
  String ws, wp; { Lock l; ws = cfg.wssid; wp = cfg.wpass; }
  if (ws == "") { d = "Wi-Fi sem rede definida."; return false; }
  if (WiFi.status() != WL_CONNECTED) {
    WiFi.begin(ws.c_str(), wp.c_str());
    unsigned long t = millis();
    while (WiFi.status() != WL_CONNECTED && millis() - t < 20000) delay(250);
  }
  if (WiFi.status() != WL_CONNECTED) {
    wl_status_t st = WiFi.status();
    logar("Wi-Fi: não ligou (estado " + String((int)st) + ")");
    if (st == WL_NO_SSID_AVAIL) d = "Rede \"" + ws + "\" não encontrada. A placa só liga a redes de 2,4 GHz. Confirme o nome e a distância ao router.";
    else if (st == WL_CONNECT_FAILED) d = "O router recusou a ligação. Confirme a palavra-passe (a placa não liga a redes só WPA3).";
    else d = "Não ligou ao Wi-Fi em 20 s. Pode ser a palavra-passe, uma rede de 5 GHz ou sinal fraco. Escolha a rede na lista e volte a tentar.";
    WiFi.disconnect();
    return false;
  }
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
  String er = jsonTol(r, "erro");
  if (er != "") {
    String m = er.indexOf("expirado") >= 0 ? String("Código inválido ou expirado. Confirme o código atual na plataforma, ou gere um novo.") : "Código recusado: " + er;
    setMsg(m); logar("Emparelhamento recusado: " + er); return false;
  }
  String d = jsonTol(r, "dispositivo"), c = jsonTol(r, "chave");
  if (d == "" || c == "") { setMsg("Resposta inesperada do servidor: " + r.substring(0, r.length() > 120 ? 120 : r.length())); logar("Resposta inesperada: " + r); return false; }
  { Lock l; disp = d; chave = c; }
  // WIFI_TESTE: so a rede movel persiste; em Wi-Fi a associacao fica so em memoria
  { int cn; { Lock l; cn = cfg.canal; } if (cn == 0) { nvs.putString("disp", d); nvs.putString("chave", c); } else logar("Wi-Fi de teste: associação não guardada (perde-se ao desligar)"); }
  emparelhado = true;
  logar("Unidade associada: " + d);
  return true;
}
void fecharAP() {
  if (!apOn) return;
  web.stop(); WiFi.softAPdisconnect(true);
  WiFi.mode(cfg.canal == 1 ? WIFI_STA : WIFI_OFF);
  apOn = false; manutencao = false; apFim = 0; reconfAte = 0; aberturaLocal = false;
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
long numJson(const String& j, const String& k) {
  int i = j.indexOf("\"" + k + "\":"); if (i < 0) return -1;
  i += k.length() + 3; while (i < (int)j.length() && j[i] == ' ') i++;
  return j.substring(i).toInt();
}
void verificarComandos(const String& d, const String& k) {
  int canal; { Lock l; canal = cfg.canal; }
  String r;
  if (!post("dispositivo_comandos", "{\"p_dispositivo\":\"" + d + "\",\"p_chave\":\"" + k + "\",\"p_rede\":\"" + (canal == 1 ? "wifi" : "4g") + "\"}", r)) return;
  long id = numJson(r, "id"); if (id < 0) return;
  String tipo = jsonTol(r, "tipo"); long m = numJson(r, "min"); if (m < 1 || m > 30) m = 15;
  String res = "ok";
  if (tipo != "abrir_manutencao" && tipo != "desbloquear_reconfig") res = "tipo_desconhecido";
  else { reconfPedida = (tipo == "desbloquear_reconfig"); abrirRemoto = (unsigned long)m; }
  logar("Comando remoto: " + tipo + " (" + res + ")");
  String x;
  post("dispositivo_comando_resultado", "{\"p_dispositivo\":\"" + d + "\",\"p_chave\":\"" + k + "\",\"p_id\":" + String(id) + ",\"p_resultado\":\"" + res + "\"}", x);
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
  if (avisarEntrada) { avisarEntrada = false; String re; post("dispositivo_tecnico_entrou", "{\"p_dispositivo\":\"" + d + "\",\"p_chave\":\"" + k + "\"}", re); if (!linkOk) return; }
  if (ag - tCmd > 60000UL) { tCmd = ag; verificarComandos(d, k); if (!linkOk) return; }
  if (cfg.canal == 0 && !horaOk && (tHora == 0 || ag - tHora > 300000UL)) { tHora = ag; sincronizarHora(); if (!linkOk) return; }
  if (ag - tEstado > 30000UL) { tEstado = ag; enviarEstado(d, k); if (!linkOk) return; }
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
  if (n == 2) avisarEntrada = true;
  if (n == 2 && aberturaLocal && manutencao && apOn) reconfAte = apFim;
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
bool bloqFixo() {
#if CANAL_FIXO_MOVEL
  bool livre = reconfAte && millis() < reconfAte;
  if (emparelhado && cfg.canal == 0 && !livre) {
    js(403, "{\"ok\":false,\"msg\":\"Unidade fixa na rede móvel. Para mudar de rede, desassociar ou repor, entre em manutenção (BOOT 3 s) como administrador.\"}");
    return true;
  }
#endif
  return false;
}
void apiRede() {
  if (bloqFixo()) return;
  AUTH(1);
  int canal = web.arg("canal") == "1" ? 1 : 0;
  if (canal == 1) {
    String ws = web.arg("ws"), wp = web.arg("wp"); ws.trim();
    if (ws == "" || ws.length() > 32) { js(200, "{\"ok\":false,\"msg\":\"Indique o nome da rede Wi-Fi.\"}"); return; }
    { Lock l; cfg.canal = 1; cfg.wssid = ws; if (wp.length()) cfg.wpass = wp; }
    // Wi-Fi de teste: nao se grava
    WiFi.mode(apOn ? WIFI_AP_STA : WIFI_STA); WiFi.disconnect();
    linkOk = false; ntpIni = false; { Lock l; teste.est = 0; }
    logar("Canal: Wi-Fi (" + ws + ")");
    js(200, "{\"ok\":true}"); return;
  }
  String op = web.arg("op"), apn = web.arg("apn"), pin = web.arg("pin");
  apn.trim(); pin.trim();
  if (apn.length() > 60) { js(200, "{\"ok\":false,\"msg\":\"Indique o APN da operadora.\"}"); return; }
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
// ---- procura de redes Wi-Fi (assincrona, so 2,4 GHz) ----
void apiRedes() {
  AUTH(1);
  if (teste.est == 1) { js(200, "{\"ok\":false,\"msg\":\"Há um teste em curso. Aguarde.\"}"); return; }
  if (web.arg("novo") == "1") {
    WiFi.scanDelete();
    WiFi.scanNetworks(true, false, false, 300);
    js(200, "{\"ok\":true,\"a\":true,\"r\":[]}"); return;
  }
  int n = WiFi.scanComplete();
  if (n == WIFI_SCAN_RUNNING) { js(200, "{\"ok\":true,\"a\":true,\"r\":[]}"); return; }
  if (n < 0) { js(200, "{\"ok\":false,\"msg\":\"A procura de redes falhou. Tente de novo.\"}"); return; }
  String j = "{\"ok\":true,\"a\":false,\"r\":[";
  int dados = 0;
  for (int i = 0; i < n && dados < 20; i++) {
    String s = WiFi.SSID(i);
    if (s.length() == 0) continue;
    bool melhor = true;
    for (int k = 0; k < n; k++) {
      if (k != i && WiFi.SSID(k) == s && (WiFi.RSSI(k) > WiFi.RSSI(i) || (WiFi.RSSI(k) == WiFi.RSSI(i) && k < i))) { melhor = false; break; }
    }
    if (!melhor) continue;
    if (dados > 0) j += ",";
    j += "{\"s\":\"" + esc(s) + "\",\"q\":" + String(WiFi.RSSI(i)) + ",\"a\":" + String(WiFi.encryptionType(i) != WIFI_AUTH_OPEN ? 1 : 0) + "}";
    dados++;
  }
  j += "]}";
  WiFi.scanDelete();
  js(200, j);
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
  if (bloqFixo()) return;
  AUTH(2);
  nvs.remove("disp"); nvs.remove("chave");
  { Lock l; disp = ""; chave = ""; }
  emparelhado = false; fase = 0; linkOk = false; setMsg("");
  logar("Unidade desassociada pelo administrador"); js(200, "{\"ok\":true}");
}
void apiRepor() { AUTH(2); if (bloqFixo()) return; logar("Reposição de fábrica pedida"); js(200, "{\"ok\":true}"); reiniciarEm = millis() + 1500; }

void iniciarPortal() {
  static bool reg = false;
  if (reg) { web.begin(); return; }
  reg = true;
  const char* hdrs[] = { "Cookie" }; web.collectHeaders(hdrs, 1);
  web.on("/", HTTP_GET, []() { web.send_P(200, "text/html; charset=utf-8", PAGE); });
  web.on("/api/login", HTTP_POST, apiLogin);       web.on("/api/logout", HTTP_POST, apiLogout);
  web.on("/api/info", HTTP_GET, apiInfo);          web.on("/api/rede", HTTP_POST, apiRede);
  web.on("/api/testar", HTTP_POST, apiTestar);     web.on("/api/associar", HTTP_POST, apiAssociar);
  web.on("/api/log", HTTP_GET, apiLog);            web.on("/api/concluir", HTTP_POST, apiConcluir);
  web.on("/api/config", HTTP_POST, apiConfig);
  web.on("/api/redes", HTTP_GET, apiRedes);
  web.on("/api/senhas", HTTP_POST, apiSenhas);     web.on("/api/desassociar", HTTP_POST, apiDesassociar);
  web.on("/api/repor", HTTP_POST, apiRepor);
  web.onNotFound([]() { web.sendHeader("Location", "/"); web.send(302, "text/plain", ""); });
  web.begin();
}

void abrirAP(unsigned long ms) {
  if (apOn) { apFim = millis() + ms; manutencao = true; return; }
  WiFi.mode(WIFI_AP_STA);
  WiFi.softAP("VICTORIA360-SETUP", nvs.getString("wpa", "").c_str());
  apOn = true; manutencao = true; apFim = millis() + ms;
  iniciarPortal();
  logar("Ponto de acesso aberto remotamente");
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
    bool fixa = CANAL_FIXO_MOVEL && nvs.getString("disp", "") != "" && nvs.getInt("c_canal", 0) == 0;
    if (d >= 10000 && fixa) { pedirManut = true; Serial.println("Reposicao por BOOT desativada (unidade fixa na rede movel). Manutencao aberta: use a pagina como administrador."); }
    else if (d >= 10000) { nvs.clear(); Serial.println("REPOSICAO DE FABRICA."); }
    else if (d >= 3000) pedirManut = true;
  }
  provisionar();
  if (nvs.getInt("c_canal", 0) == 1) {   // WIFI_TESTE: resto de teste por Wi-Fi: voltar ao estado de instalacao
    nvs.remove("disp"); nvs.remove("chave"); nvs.remove("c_canal"); nvs.remove("c_ws"); nvs.remove("c_wp");
    Serial.println("Configuracao por Wi-Fi (teste) removida: nova instalacao.");
  }
  disp = nvs.getString("disp", ""); chave = nvs.getString("chave", ""); pinSim = nvs.getString("pin", "");
  emparelhado = disp != "" && chave != "";
  hostSup = String(SUPA_URL); hostSup.replace("https://", ""); if (hostSup.endsWith("/")) hostSup.remove(hostSup.length() - 1);
  carregarCfg(); aplicarCfg();

  if (emparelhado && !pedirManut) {
    WiFi.mode(cfg.canal == 1 ? WIFI_STA : WIFI_OFF);
    logar("Modo operação: " + disp);
  } else {
    WiFi.mode(WIFI_AP_STA);
    WiFi.softAP("VICTORIA360-SETUP", nvs.getString("wpa", "").c_str());
    apOn = true; manutencao = pedirManut; aberturaLocal = pedirManut; if (pedirManut) apFim = millis() + 900000UL;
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
  if (abrirRemoto) {
    unsigned long m = abrirRemoto; abrirRemoto = 0;
    abrirAP(m * 60000UL);
    if (reconfPedida) { reconfAte = millis() + m * 60000UL; logar("Reconfiguração desbloqueada pela plataforma"); }
    reconfPedida = false;
  }
  if (apFim && ag > apFim) fecharAP();
  delay(2);
}