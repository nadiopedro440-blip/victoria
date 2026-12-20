#pragma once
const char PAGE[] PROGMEM = R"HTML(<!doctype html><html lang="pt"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="color-scheme" content="light">
<title>VICTORIA360 Setup</title>
<style>
:root{--bg:#f4f5f7;--sf:#fff;--ink:#14181f;--mut:#667085;--ln:#e2e5ea;--ln2:#eef0f3;--br:#d9531e;--brd:#b94212;--ok:#0e7a4f;--wa:#a15c07;--bd:#b3261e;--hd:#101820;
--sans:"Segoe UI Variable Text","Segoe UI",system-ui,-apple-system,"SF Pro Text",Roboto,"Helvetica Neue",Arial,sans-serif;
--mono:ui-monospace,"SF Mono","Cascadia Mono",Consolas,Menlo,monospace}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:13.5px/1.45 var(--sans);font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased}
header{background:var(--hd);color:#fff;height:46px;padding:0 16px;display:flex;align-items:center;justify-content:space-between}
.mark{font-weight:600;letter-spacing:.02em;font-size:15px;display:flex;align-items:center}.mark b{color:#f08a5d;font-weight:600}
.sub{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#8d9aab;margin-left:12px;padding-left:12px;border-left:1px solid #2b3744;font-weight:500}
.out{font:inherit;font-size:13px;background:transparent;color:#cdd6e0;border:1px solid #2f3b49;border-radius:6px;padding:5px 12px;cursor:pointer}
main{max-width:520px;margin:0 auto;padding:14px 12px 28px}
h1{font-size:15px;font-weight:600;margin:0 0 2px;letter-spacing:-.005em}
h2{font-size:13px;font-weight:600;margin:0}
p.s{margin:0 0 16px;color:var(--mut);font-size:13px}
.card{background:var(--sf);border:1px solid var(--ln);border-radius:10px;padding:14px 14px 16px;margin-bottom:10px;box-shadow:0 1px 2px rgba(16,24,32,.04)}
.k{display:block;font-size:10.5px;font-weight:600;letter-spacing:.07em;text-transform:uppercase;color:var(--mut);margin:12px 0 5px}
.k .o{text-transform:none;letter-spacing:0;font-weight:400}
.unit{display:grid;grid-template-columns:1.3fr 1fr;gap:1px;background:var(--ln);border:1px solid var(--ln);border-radius:8px;overflow:hidden;margin-bottom:14px}
.unit>div{background:#fff;padding:11px 14px}.unit .v{font-weight:600;margin-top:2px;font-size:14px}
.unit .k{margin:0}.unit .w{grid-column:1/-1}
.tabs{display:flex;border-bottom:1px solid var(--ln);margin:0 0 14px}
.tabs button{font:inherit;font-size:13px;border:0;background:transparent;color:var(--mut);padding:10px 14px;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px}
.tabs button.on{color:var(--ink);font-weight:600;border-bottom-color:var(--br)}
.steps{display:flex;align-items:center;margin:0 0 14px;font-size:12.5px;color:var(--mut)}
.stp{display:flex;align-items:center;gap:8px;white-space:nowrap}
.stp i{font-style:normal;width:22px;height:22px;border-radius:50%;border:1.5px solid #c3c9d2;display:grid;place-items:center;font-size:11.5px;font-weight:600;background:#fff}
.stp.on{color:var(--ink);font-weight:600}.stp.on i{background:var(--ink);border-color:var(--ink);color:#fff}
.stp.dn i{background:var(--ok);border-color:var(--ok);color:#fff}
.bar{flex:1;height:1.5px;background:#d3d8df;margin:0 8px;min-width:10px}
.kv{display:flex;justify-content:space-between;gap:16px;padding:8px 0;border-top:1px solid var(--ln2);font-size:14px}
.kv:first-of-type{border-top:0}.kv span:first-child{color:var(--mut)}.kv b{font-weight:600;text-align:right}
.st{display:inline-flex;align-items:center;gap:7px;font-size:13px;font-weight:600}
.st:before{content:"";width:7px;height:7px;border-radius:50%;background:currentColor}
.s-ok{color:var(--ok)}.s-wa{color:var(--wa)}.s-bd{color:var(--bd)}.s-n{color:var(--mut)}
input,select{width:100%;height:40px;padding:0 12px;border:1px solid #ccd2da;border-radius:6px;font:inherit;background:#fff;color:var(--ink)}
input:focus,select:focus{outline:0;border-color:var(--ink);box-shadow:0 0 0 3px rgba(20,24,31,.08)}
input[type=checkbox]{height:18px;width:18px}
#cod{font-family:var(--mono);font-size:19px;letter-spacing:.12em;text-align:center;font-weight:500}
.mono{font-family:var(--mono)}
button{font:inherit;cursor:pointer}
.btn{display:block;width:100%;height:40px;margin-top:12px;border:0;border-radius:8px;background:var(--br);color:#fff;font-weight:600;font-size:13.5px}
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
#vl{min-height:100vh;background:var(--bg)}
.lh{position:relative;overflow:hidden;background:radial-gradient(520px 360px at 12% 6%,rgba(255,106,31,.2),transparent 60%),#0d1014;color:#e9edf2;aspect-ratio:800/440;min-height:200px;max-height:300px}
.lh-sc{position:absolute;inset:0;pointer-events:none;-webkit-mask-image:linear-gradient(to bottom,transparent 0,#000 30%);mask-image:linear-gradient(to bottom,transparent 0,#000 30%)}
.lh-sc svg{width:100%;height:100%;display:block}
.lh-tx{position:relative;z-index:1;max-width:540px;margin:0 auto;padding:14px 16px 0}
.lh-lg{display:flex;align-items:center;gap:10px;font-weight:700;font-size:16px;letter-spacing:.01em}
.lh-lg i{width:30px;height:30px;border-radius:8px;background:#ff6a1f;color:#140803;display:grid;place-items:center}
.lh-lg i svg{width:17px;height:17px}
.lh-lg b{color:#ff6a1f;font-weight:700}
.lh h2{font-size:clamp(16px,4.4vw,22px);line-height:1.15;font-weight:700;margin:14px 0 0;max-width:420px}
.lh p{margin:6px 0 0;font-size:12px;color:#aab4c2;max-width:380px}
.lh-lc{position:relative;z-index:2;max-width:440px;margin:-18px auto 0;padding:0 14px 30px}
.lh-lc .card{box-shadow:0 8px 28px rgba(16,24,32,.12)}
.lh-pw{position:relative}.lh-pw input{padding-right:88px}
.lh-eye{position:absolute;right:4px;top:4px;height:36px;padding:0 12px;border:0;background:transparent;color:var(--mut);font-size:13px;font-weight:600}
@media(min-width:600px){.lh{max-width:560px;margin:28px auto 0;border-radius:14px}.lh-lc{margin-top:-30px}}
.lh .fx{transform-box:fill-box;transform-origin:center}
@keyframes v-rise{0%{transform:translateY(0);opacity:0}12%{opacity:.85}100%{transform:translateY(-460px);opacity:0}}
@keyframes v-fumo{0%{transform:translate(0,0) scale(.5);opacity:0}20%{opacity:.32}100%{transform:translate(34px,-150px) scale(2.4);opacity:0}}
@keyframes v-flame{0%,100%{transform:scale(1,1)}20%{transform:scale(.92,1.12)}45%{transform:scale(1.08,.94)}70%{transform:scale(.96,1.08)}}
@keyframes v-pulse{0%,100%{opacity:.7;transform:scale(1)}50%{opacity:1;transform:scale(1.06)}}
@keyframes v-spin{to{transform:rotate(360deg)}}
@keyframes v-blink{0%,100%{opacity:1}50%{opacity:.15}}
@keyframes v-ping{0%{transform:scale(1);opacity:.9}100%{transform:scale(4);opacity:0}}
@keyframes v-flow{to{stroke-dashoffset:-48}}
@keyframes v-road{to{stroke-dashoffset:-44}}
@keyframes v-drive{from{transform:translateX(-260px)}to{transform:translateX(900px)}}
@keyframes v-beam{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}
@keyframes v-bob{0%,100%{transform:translateY(6.5px)}50%{transform:translateY(-6.5px)}}
@keyframes v-crank{to{transform:rotate(360deg)}}
.lh .v-rise{animation:v-rise 10s linear infinite}
.lh .v-fumo{animation:v-fumo 7s ease-out infinite}
.lh .v-flame{transform-origin:50% 100%;animation:v-flame 1.1s ease-in-out infinite}
.lh .v-pulse{animation:v-pulse 6s ease-in-out infinite}
.lh .v-spin{animation:v-spin 90s linear infinite}
.lh .v-blink{animation:v-blink 1.8s ease-in-out infinite}
.lh .v-win{animation:v-blink 5s ease-in-out infinite}
.lh .v-ping{animation:v-ping 2s ease-out infinite}
.lh .v-flow{animation:v-flow 2.2s linear infinite}
.lh .v-road{animation:v-road 1.6s linear infinite}
.lh .v-truck{animation:v-drive 24s linear infinite}
.lh .v-beam{animation:v-beam 4.2s cubic-bezier(.45,0,.55,1) infinite}
.lh .v-bob{animation:v-bob 4.2s cubic-bezier(.45,0,.55,1) infinite}
.lh .v-crank{transform-box:fill-box;transform-origin:50% 100%;animation:v-crank 4.2s linear infinite}
@media(prefers-reduced-motion:reduce){.lh *{animation:none!important}}
/* ajuste de tamanho do login */
.lh{aspect-ratio:auto!important;height:190px!important;min-height:0!important;max-height:190px!important;max-width:440px!important;margin:16px auto 0!important;border-radius:12px}
.lh-sc{-webkit-mask-image:linear-gradient(to bottom,transparent 0,#000 38%);mask-image:linear-gradient(to bottom,transparent 0,#000 38%)}
.lh-sc svg{height:100%;width:100%}
.lh-tx{padding:12px 14px 0!important}
.lh-lg{font-size:14px;gap:8px}
.lh-lg i{width:24px;height:24px;border-radius:7px}
.lh-lg i svg{width:14px;height:14px}
.lh h2{font-size:clamp(15px,4vw,19px)!important;margin:10px 0 0!important}
.lh p{font-size:11.5px!important;margin:4px 0 0!important}
.lh-lc{max-width:440px!important;margin:12px auto 0!important;padding:0 0 24px!important}
@media(max-width:439px){.lh{margin:0!important;border-radius:0;max-width:none!important}.lh-lc{padding:0 12px 24px!important}}
/* interior no estilo da aplicacao */
#va header{background:#0d1014;border-bottom:1px solid #1d242d}
#va .mark{font-size:14px}
#va .sub{border-left-color:#2b3744}
#va .out{border-radius:8px;padding:5px 12px}
#va .unit{border-radius:12px;box-shadow:0 1px 2px rgba(16,24,32,.05)}
#va .tabs{border:0;gap:6px;background:#e9ecf0;padding:4px;border-radius:10px;margin-bottom:12px}
#va .tabs button{flex:1;border-radius:7px;margin:0;border:0;padding:8px 6px;font-size:12.5px}
#va .tabs button.on{background:#fff;color:var(--ink);box-shadow:0 1px 3px rgba(16,24,32,.12)}
#va .card{border-radius:12px;border-color:#e6e9ee;box-shadow:0 1px 2px rgba(16,24,32,.04),0 6px 18px rgba(16,24,32,.04)}
#va .card h1{font-size:15px;letter-spacing:-.01em}
#va .steps{background:#fff;border:1px solid #e6e9ee;border-radius:12px;padding:10px 12px}
#va .stp i{width:20px;height:20px;font-size:11px}
#va .stp.on i{background:var(--br);border-color:var(--br)}
#va .stp span{font-size:12px}
#va input,#va select{border-radius:8px;border-color:#d5dae1}
#va input:focus,#va select:focus{border-color:var(--br);box-shadow:0 0 0 3px rgba(217,83,30,.15)}
#va .btn{border-radius:8px}
#va .btn.g{border-color:#d5dae1}
#va .seg{border-radius:8px}
#va .seg button.on{background:var(--br)}
#va .err,#va .okm{border-radius:8px}
#va .kv{font-size:13px}
#va .log{background:#0d1014;color:#c9d2dc;border-radius:10px;padding:10px 12px}
#va .log div{border-top-color:#1d242d}
#va .gh h2{font-size:12.5px;text-transform:uppercase;letter-spacing:.06em;color:var(--mut)}
#va .chk{font-size:13px}
#va footer{font-size:11.5px}
/* SO_MOVEL */
body{font-size:14px;line-height:1.5;letter-spacing:.003em;text-rendering:optimizeLegibility}
h1{font-size:16.5px;font-weight:650;letter-spacing:-.012em}
p.s{font-size:13px;line-height:1.5;margin-bottom:14px}
.k{font-size:11px;font-weight:600;letter-spacing:.06em;margin:14px 0 6px}
input,select{height:44px;font-size:16px;border-radius:9px}
#cod{font-size:20px;letter-spacing:.14em}
.btn{height:44px;font-size:14px;border-radius:9px;letter-spacing:.005em;transition:background .15s,transform .05s}
.btn:active{transform:translateY(1px)}
#va header{height:52px;padding:0 18px;background:linear-gradient(180deg,#121a23,#0d1014);border-bottom:2px solid var(--br)}
#va .mark{font-size:15px;letter-spacing:.04em}
#va .sub{font-size:10.5px;letter-spacing:.14em}
#va main{padding-top:18px}
#va .card{padding:18px 18px 20px;border-radius:14px}
#va .unit{border-radius:14px}
#va .unit .k{font-size:10.5px}
#va .unit .v{font-size:15px}
#va .kv{padding:10px 0;font-size:13.5px}
#va .kv span:first-child{font-size:13px}
#va .tabs button{font-size:13px;padding:10px 6px;font-weight:500}
#va .tabs button.on{font-weight:650}
#va .steps{padding:12px 14px}
#va .stp span{font-size:12.5px;font-weight:500}
#va .gh h2{font-size:11.5px;letter-spacing:.08em}
.lh-lc .card{border-radius:14px;padding:20px 18px 22px}
@media(min-width:600px){main{max-width:560px}}
</style></head><body>

<div id="vl"><div class="lh"><div class="lh-sc" aria-hidden="true"><svg viewBox="0 0 800 1000" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="v-glow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ff6a1f" stop-opacity="0.42"/><stop offset="100%" stop-color="#ff6a1f" stop-opacity="0"/></radialGradient><linearGradient id="v-horizon" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ff6a1f" stop-opacity="0"/><stop offset="100%" stop-color="#ff6a1f" stop-opacity="0.2"/></linearGradient><linearGradient id="v-fade" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#120e0a" stop-opacity="0.55"/><stop offset="60%" stop-color="#120e0a" stop-opacity="0"/></linearGradient></defs><circle class="fx v-pulse" cx="640" cy="690" r="340" fill="url(#v-glow)"/><rect x="0" y="700" width="800" height="180" fill="url(#v-horizon)"/><g fill="none"><circle cx="600" cy="430" r="120" stroke="rgba(255,255,255,0.06)"/><circle cx="600" cy="430" r="190" stroke="rgba(255,255,255,0.05)"/><circle class="fx v-spin" cx="600" cy="430" r="155" stroke="rgba(255,140,60,0.38)" stroke-width="2" stroke-dasharray="2 12" stroke-linecap="round"/></g><g><path d="M311 580 L285 880 M319 580 L345 880 M311 580 H319 M307.75 617.5 H322.25 M304.5 655 H325.5 M301.25 692.5 H328.75 M298 730 H332 M294.75 767.5 H335.25 M291.5 805 H338.5 M288.25 842.5 H341.75 M285 880 H345 M311 580 L322.25 617.5 M319 580 L307.75 617.5 M307.75 617.5 L325.5 655 M322.25 617.5 L304.5 655 M304.5 655 L328.75 692.5 M325.5 655 L301.25 692.5 M301.25 692.5 L332 730 M328.75 692.5 L298 730 M298 730 L335.25 767.5 M332 730 L294.75 767.5 M294.75 767.5 L338.5 805 M335.25 767.5 L291.5 805 M291.5 805 L341.75 842.5 M338.5 805 L288.25 842.5 M288.25 842.5 L345 880 M341.75 842.5 L285 880" fill="none" stroke="rgba(255,150,70,0.3)" stroke-width="1.6"/><rect x="307" y="572" width="16" height="8" rx="2" fill="rgba(255,140,60,0.10)" stroke="rgba(255,150,70,0.6)" stroke-width="2"/><circle class="fx v-blink" cx="315" cy="566" r="3" fill="#ff4d4d"/></g><g stroke="rgba(255,150,70,0.6)" stroke-width="2" fill="rgba(255,140,60,0.10)" stroke-linejoin="round"><path d="M520 880 V600 Q520 580 537 580 Q554 580 554 600 V880 Z"/><path d="M570 880 V670 Q570 652 584 652 Q598 652 598 670 V880 Z"/><path d="M612 880 V730 Q612 712 632 712 Q652 712 652 730 V880 Z"/><path d="M520 640 H554 M520 700 H554 M520 760 H554 M520 820 H554 M570 710 H598 M570 770 H598 M570 830 H598 M612 770 H652 M612 825 H652" fill="none" stroke="rgba(255,150,70,0.3)" stroke-width="1.6"/><path d="M360 880 V832 Q400 812 440 832 V880 Z"/><path d="M452 880 V846 Q482 832 512 846 V880 Z"/><path d="M698 880 L700 566 H706 L708 880 Z"/><path d="M652 790 H703 M440 862 H520 M554 862 H570 M598 862 H612 M652 862 H698 M708 862 H780" fill="none" stroke="rgba(255,150,70,0.3)" stroke-width="2"/><rect x="730" y="838" width="52" height="42" rx="3"/></g><g fill="#ffb066" stroke="none"><rect class="v-win" x="738" y="850" width="8" height="8" rx="1" style="animation-delay:0s"/><rect class="v-win" x="753" y="850" width="8" height="8" rx="1" style="animation-delay:-1.7s"/><rect class="v-win" x="768" y="850" width="8" height="8" rx="1" style="animation-delay:-3.4s"/></g><circle class="fx v-pulse" cx="703" cy="540" r="70" fill="url(#v-glow)"/><g transform="translate(703 562)"><path class="fx v-flame" d="M0 0 C-11 -12 -9 -26 0 -44 C9 -26 11 -12 0 0 Z" fill="#ff6a1f"/><path class="fx v-flame" d="M0 0 C-5 -6 -4 -14 0 -24 C4 -14 5 -6 0 0 Z" fill="#ffd08a" style="animation-delay:-0.4s"/></g><g fill="rgba(255,190,140,0.5)"><circle class="fx v-fumo" cx="537" cy="572" r="9" style="animation-delay:0s"/><circle class="fx v-fumo" cx="537" cy="572" r="9" style="animation-delay:-2.4s"/><circle class="fx v-fumo" cx="537" cy="572" r="9" style="animation-delay:-4.8s"/><circle class="fx v-fumo" cx="584" cy="644" r="9" style="animation-delay:-1.3s"/><circle class="fx v-fumo" cx="584" cy="644" r="9" style="animation-delay:-3.7s"/><circle class="fx v-fumo" cx="584" cy="644" r="9" style="animation-delay:-6.1s"/><circle class="fx v-fumo" cx="632" cy="704" r="9" style="animation-delay:-2.6s"/><circle class="fx v-fumo" cx="632" cy="704" r="9" style="animation-delay:-5s"/><circle class="fx v-fumo" cx="632" cy="704" r="9" style="animation-delay:-7.4s"/></g><g transform="translate(350 870) scale(0.7)"><path class="v-rise" d="M0 -7 C4 -1 6 2 6 4.5 A6 6 0 0 1 -6 4.5 C-6 2 -4 -1 0 -7 Z" fill="#ff8a3d" style="animation-duration:8s;animation-delay:0s"/></g><g transform="translate(439 856) scale(1.05)"><circle class="v-rise" r="2" fill="#ffb066" style="animation-duration:9.7s;animation-delay:-1.9s"/></g><g transform="translate(528 842) scale(1.4)"><path class="v-rise" d="M0 -7 C4 -1 6 2 6 4.5 A6 6 0 0 1 -6 4.5 C-6 2 -4 -1 0 -7 Z" fill="#ff8a3d" style="animation-duration:11.4s;animation-delay:-3.8s"/></g><g transform="translate(617 828) scale(0.7)"><circle class="v-rise" r="2" fill="#ffb066" style="animation-duration:13.1s;animation-delay:-5.7s"/></g><g transform="translate(706 870) scale(1.05)"><path class="v-rise" d="M0 -7 C4 -1 6 2 6 4.5 A6 6 0 0 1 -6 4.5 C-6 2 -4 -1 0 -7 Z" fill="#ff8a3d" style="animation-duration:14.8s;animation-delay:-7.6s"/></g><g transform="translate(365 856) scale(1.4)"><circle class="v-rise" r="2" fill="#ffb066" style="animation-duration:8s;animation-delay:-9.5s"/></g><g transform="translate(454 842) scale(0.7)"><path class="v-rise" d="M0 -7 C4 -1 6 2 6 4.5 A6 6 0 0 1 -6 4.5 C-6 2 -4 -1 0 -7 Z" fill="#ff8a3d" style="animation-duration:9.7s;animation-delay:-11.4s"/></g><g transform="translate(543 828) scale(1.05)"><circle class="v-rise" r="2" fill="#ffb066" style="animation-duration:11.4s;animation-delay:-1.3s"/></g><g transform="translate(632 870) scale(1.4)"><path class="v-rise" d="M0 -7 C4 -1 6 2 6 4.5 A6 6 0 0 1 -6 4.5 C-6 2 -4 -1 0 -7 Z" fill="#ff8a3d" style="animation-duration:13.1s;animation-delay:-3.2s"/></g><g transform="translate(721 856) scale(0.7)"><circle class="v-rise" r="2" fill="#ffb066" style="animation-duration:14.8s;animation-delay:-5.1s"/></g><rect x="0" y="880" width="800" height="120" fill="rgba(0,0,0,0.38)"/><line x1="0" y1="880" x2="800" y2="880" stroke="rgba(255,150,70,0.3)" stroke-width="2"/><rect x="30" y="898" width="6" height="14" fill="rgba(255,150,70,0.3)"/><rect x="150" y="898" width="6" height="14" fill="rgba(255,150,70,0.3)"/><rect x="270" y="898" width="6" height="14" fill="rgba(255,150,70,0.3)"/><rect x="390" y="898" width="6" height="14" fill="rgba(255,150,70,0.3)"/><rect x="510" y="898" width="6" height="14" fill="rgba(255,150,70,0.3)"/><rect x="630" y="898" width="6" height="14" fill="rgba(255,150,70,0.3)"/><rect x="750" y="898" width="6" height="14" fill="rgba(255,150,70,0.3)"/><line x1="0" y1="898" x2="800" y2="898" stroke="rgba(255,140,60,0.35)" stroke-width="7" stroke-linecap="round"/><line class="v-flow" x1="0" y1="898" x2="800" y2="898" stroke="#ffb066" stroke-width="2" stroke-dasharray="10 14" opacity="0.85"/><rect x="0" y="930" width="800" height="70" fill="rgba(0,0,0,0.25)"/><line class="v-road" x1="0" y1="968" x2="800" y2="968" stroke="rgba(255,255,255,0.28)" stroke-width="2" stroke-dasharray="22 22"/><g transform="translate(85 880) scale(0.95)" stroke="rgba(255,150,70,0.6)" stroke-width="2.5" fill="rgba(255,140,60,0.10)" stroke-linejoin="round" stroke-linecap="round"><path d="M-18 0 L0 -75 L18 0" fill="none"/><path d="M-9 -38 H9" fill="none"/><rect x="-30" y="-5" width="60" height="5" rx="2"/><rect x="-68" y="-10" width="12" height="10" rx="2"/><circle cx="52" cy="-14" r="12"/><line class="v-crank" style="animation-delay:0s" x1="52" y1="-14" x2="52" y2="-24" fill="none"/><g transform="translate(0 -75)"><g class="v-beam" style="animation-delay:0s"><path d="M-60 -6 H52 V4 H-60 Z"/><path d="M-60 -12 Q-76 -2 -64 16 L-54 11 Q-62 0 -54 -6 Z"/><rect x="34" y="4" width="18" height="22" rx="3"/></g><g class="v-bob" style="animation-delay:0s"><line x1="-62" y1="14" x2="-62" y2="72" fill="none"/></g></g></g><g transform="translate(215 880) scale(0.7)" stroke="rgba(255,150,70,0.6)" stroke-width="2.5" fill="rgba(255,140,60,0.10)" stroke-linejoin="round" stroke-linecap="round"><path d="M-18 0 L0 -75 L18 0" fill="none"/><path d="M-9 -38 H9" fill="none"/><rect x="-30" y="-5" width="60" height="5" rx="2"/><rect x="-68" y="-10" width="12" height="10" rx="2"/><circle cx="52" cy="-14" r="12"/><line class="v-crank" style="animation-delay:-1.6s" x1="52" y1="-14" x2="52" y2="-24" fill="none"/><g transform="translate(0 -75)"><g class="v-beam" style="animation-delay:-1.6s"><path d="M-60 -6 H52 V4 H-60 Z"/><path d="M-60 -12 Q-76 -2 -64 16 L-54 11 Q-62 0 -54 -6 Z"/><rect x="34" y="4" width="18" height="22" rx="3"/></g><g class="v-bob" style="animation-delay:-1.6s"><line x1="-62" y1="14" x2="-62" y2="72" fill="none"/></g></g></g><g transform="translate(0 955)"><g class="v-truck"><g stroke="rgba(255,150,70,0.6)" stroke-width="2" fill="rgba(255,140,60,0.10)" stroke-linejoin="round"><rect x="0" y="-36" width="98" height="30" rx="15"/><path d="M26 -36 V-6 M50 -36 V-6 M74 -36 V-6" fill="none" stroke="rgba(255,150,70,0.3)"/><rect x="-2" y="-8" width="134" height="4" rx="2"/><path d="M104 -6 V-30 H120 L134 -16 V-6 Z"/><path d="M110 -26 H119 L127 -17 H110 Z" fill="rgba(255,200,140,0.35)" stroke="none"/><circle cx="18" cy="-5" r="7" fill="#17110c"/><circle cx="38" cy="-5" r="7" fill="#17110c"/><circle cx="112" cy="-5" r="7" fill="#17110c"/></g><text x="49" y="-16" text-anchor="middle" font-size="10" font-weight="700" fill="rgba(255,176,102,0.95)" style="letter-spacing:.08em">VICTORIA360</text><circle cx="122" cy="-38" r="3.5" fill="#ff6a1f"/><circle class="fx v-ping" cx="122" cy="-38" r="6" fill="none" stroke="#ff6a1f" stroke-width="1.5"/></g></g><rect x="0" y="0" width="800" height="1000" fill="url(#v-fade)"/></svg></div>
<div class="lh-tx"><div class="lh-lg"><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" x2="15" y1="22" y2="22"/><line x1="4" x2="14" y1="9" y2="9"/><path d="M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2a2 2 0 0 0 2-2V9.83a2 2 0 0 0-.59-1.42L18 5"/></svg></i><span>VICTORIA<b>360</b></span></div>
<h2>Configuração da unidade</h2><p>Instalação e associação do equipamento à plataforma.</p></div></div>
<div class="lh-lc"><div class="card">
<h1>Acesso ao equipamento</h1><p class="s">Autenticação de técnico autorizado.</p>
<div class="seg"><button type="button" id="s1" class="on" onclick="seg('tecnico')">Técnico de instalação</button><button type="button" id="s2" onclick="seg('admin')">Administrador</button></div>
<label class="k" for="lp">Palavra-passe</label>
<div class="lh-pw"><input id="lp" type="password" autocomplete="off" onkeydown="if(event.key==='Enter')entrar()"><button type="button" class="lh-eye" onclick="var i=document.getElementById('lp'),m=i.type==='password';i.type=m?'text':'password';this.textContent=m?'Ocultar':'Mostrar'">Mostrar</button></div>
<button class="btn" onclick="entrar()">Autenticar</button><div class="err" id="le" hidden></div></div>
<footer>Acesso restrito a pessoal autorizado · Webtec Solution</footer></div></div>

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
<footer>VICTORIA360 Setup v2.2 · Webtec Solution</footer></main></div>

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
 $('hmodo').innerHTML=st(({instalacao:'Instalação',operacao:'Operação',manutencao:'Manutenção',leitura:'Consulta'})[S.modo]||S.modo,S.modo==='operacao'?'ok':'wa');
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
function estLeit(){if(!S||S.modo!=='leitura')return;$('t_inst').hidden=true;$('t_man').hidden=true;if(tab==='inst'||tab==='man')tabs('diag')}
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
 h+=C('Sensores','',R('Nível',sv(c.nivel,S.nivel,v=>v.toFixed(0)+' %'))+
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
