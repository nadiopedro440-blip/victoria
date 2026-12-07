const fs = require('fs');
const { JSDOM, VirtualConsole } = require('jsdom');
const ino = fs.readFileSync('../firmware/victoria360_setup/victoria360_setup.ino', 'utf8');
const m = ino.match(/R"HTML\(([\s\S]*?)\)HTML"/);
if (!m) { console.log('Nao encontrei a pagina no .ino'); process.exit(1); }
const erros = [];
const pedidos = [];
const vc = new VirtualConsole();
vc.on('jsdomError', (e) => erros.push('ERRO: ' + ((e.detail && e.detail.message) || e.message)));
vc.on('error', (...a) => erros.push('console.error: ' + a.join(' ')));
const dom = new JSDOM(m[1], {
  runScripts: 'dangerously',
  url: 'http://192.168.4.1/',
  virtualConsole: vc,
  beforeParse(w) {
    w.alert = () => {}; w.confirm = () => true; w.prompt = () => '';
    w.fetch = (u, o) => {
      pedidos.push(((o && o.method) || 'GET') + ' ' + u);
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ ok: false, msg: 'teste' }), text: async () => '{"ok":false}' });
    };
    const X = w.XMLHttpRequest.prototype;
    const abrir = X.open;
    X.open = function (mt, u) { this._r = mt + ' ' + u; return abrir.apply(this, arguments); };
    X.send = function () { pedidos.push(this._r); };
  },
});
setTimeout(() => {
  const w = dom.window;
  const bs = w.document.querySelectorAll('button');
  console.log('Botoes na pagina:', bs.length);
  bs.forEach((b) => { try { b.click(); } catch (e) { erros.push('click: ' + e.message); } });
  setTimeout(() => {
    console.log('Pedidos feitos ao clicar nos botoes:');
    pedidos.forEach((p) => console.log('  ' + p));
    console.log(erros.length ? erros.join('\n') : 'Sem erros de execucao.');
    process.exit(0);
  }, 1500);
}, 1000);