// Подключает winter-main.js к только что запущенному Antigravity и сразу закрывает отладочный порт.
// Запуск: ELECTRON_RUN_AS_NODE=1 <Antigravity> attach.js <port> <path/to/winter-main.js>
'use strict';
const fs = require('fs');
const path = require('path');
const [port, target] = process.argv.slice(2);
const LOG = path.join(path.dirname(target), 'winter.log');
const log = (...a) => { try { fs.appendFileSync(LOG, `${new Date().toISOString()} [attach] ${a.join(' ')}\n`); } catch {} };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function findTarget() {
  for (let i = 0; i < 120; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      const list = await res.json();
      if (list.length && list[0].webSocketDebuggerUrl) return list[0].webSocketDebuggerUrl;
    } catch {}
    await sleep(500);
  }
  throw new Error('Antigravity не открыл порт за 60 секунд');
}

function rpc(ws) {
  let id = 0; const wait = new Map();
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && wait.has(msg.id)) { wait.get(msg.id)(msg); wait.delete(msg.id); }
  });
  return (method, params) => new Promise((resolve) => { const n = ++id; wait.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
}

(async () => {
  const url = await findTarget();
  const ws = new WebSocket(url);
  await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej); });
  const call = rpc(ws);
  const expr = `(() => {
    const req = process.getBuiltinModule('module').createRequire(${JSON.stringify(target)});
    req(${JSON.stringify(target)});
    return 'loaded';
  })()`;
  const r = await call('Runtime.evaluate', { expression: expr, returnByValue: true });
  if (r.result && r.result.exceptionDetails) log('ошибка подключения:', JSON.stringify(r.result.exceptionDetails).slice(0, 800));
  else log('winter-main.js:', r.result && r.result.result && r.result.result.value);
  await call('Runtime.evaluate', { expression: "setTimeout(() => process.getBuiltinModule('inspector').close(), 300); 'closing'" });
  await sleep(800);
  try { ws.close(); } catch {}
  try { await fetch(`http://127.0.0.1:${port}/json/list`); log('ВНИМАНИЕ: порт всё ещё открыт'); }
  catch { log('порт отладки закрыт'); }
  process.exit(0);
})().catch((e) => { log('сбой:', e && e.stack || e); process.exit(1); });
