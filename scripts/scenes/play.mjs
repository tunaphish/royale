// Plays a scene in a hidden Chrome of its own and takes pictures, to check it without sitting through it.
//
//   node scripts/scenes/play.mjs cutscene <enemy> <cutscene> [seconds,seconds,...]   what changes when, and a picture at each time in the song (below 0: before it)
//   node scripts/scenes/play.mjs story <story>                                       taps through it (first choices), a picture of every line
//
// The dev server has to be up (`npm run dev`). Pictures and `sheet.png`, all of them side by side, go in a new folder it prints.
// It's muted, and uses a save of its own. Google Chrome on a Mac; elsewhere set CHROME to its path. Nothing to install.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [kind, name, cutscene, times] = process.argv.slice(2);
if (!name || !['cutscene', 'story'].includes(kind) || (kind === 'cutscene' && !cutscene)) {
  console.error('node scripts/scenes/play.mjs cutscene <enemy> <cutscene> [seconds,...]\nnode scripts/scenes/play.mjs story <story>');
  process.exit(1);
}
const GAME = 'http://localhost:5173/royale/';
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const LONGEST_MS = 180_000;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
if (!(await fetch(GAME).then((r) => r.ok, () => false))) {
  console.error(`nothing at ${GAME}: run "npm run dev" first`);
  process.exit(1);
}

const out = mkdtempSync(join(tmpdir(), `scene-${name}-`));
const profile = mkdtempSync(join(tmpdir(), 'scene-profile-'));
const port = 9300 + Math.floor(Math.random() * 600);
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
let tab;
for (let i = 0; i < 60 && !tab; i++) {
  await sleep(250);
  tab = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((tabs) => tabs.find((t) => t.type === 'page'), () => undefined);
}
if (!tab) throw new Error('Chrome did not start');
const socket = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((resolve) => { socket.onopen = resolve; });
const waiting = new Map();
let calls = 0;
socket.onmessage = ({ data }) => {
  const { id, result, method, params } = JSON.parse(data);
  if (id) waiting.get(id)?.(result);
  else if (method === 'Runtime.exceptionThrown') console.log('ERROR', params.exceptionDetails.exception?.description?.slice(0, 400));
  else if (method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(params.type)) console.log(params.type, params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300));
};
const send = (method, params = {}) => new Promise((resolve) => { waiting.set(++calls, resolve); socket.send(JSON.stringify({ id: calls, method, params })); });
const run = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true }))?.result?.value;
const pictures = [];
const picture = async (label) => {
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(out, `${String(pictures.length).padStart(2, '0')}.png`), Buffer.from(data, 'base64'));
  pictures.push({ label, data });
};
const phone = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
await send('Runtime.enable');
await send('Page.enable');
await phone(430, 900);
await send('Page.navigate', { url: GAME + (kind === 'story' ? `?scene=Dialogue&storyKey=${name}` : `?scene=Battle&enemy=${name}&cutscene=${cutscene}`) });

const began = Date.now();
const inTime = () => Date.now() - began < LONGEST_MS;
const scene = kind === 'story' ? 'Dialogue' : 'Battle';
const look = async () => JSON.parse((await run(`(() => {
  const s = window.royale?.game.scene.getScene('${scene}');
  if (!s?.player || !s.scene.isActive()) return 'null';
  const { store, stage, waiting, holding } = s.player;
  return JSON.stringify({ at: s.songClock?.at, still: store.still ?? store.portrait?.character ?? 'nobody', text: store.message?.text ?? '',
    typing: !!store.typing, moving: stage.shot.at < stage.shot.ms, choices: !!store.choices, playing: store.playing, held: !!waiting || holding, fight: !!s.duel, leaving: s.exit.leaving });
})()`)) ?? 'null');

if (kind === 'cutscene') {
  const want = (times ?? '').split(',').filter(Boolean).map(Number).sort((a, b) => a - b);
  let last = '';
  while (inTime()) {
    const now = await look();
    if (now?.at === undefined) { await sleep(20); continue; }
    const { at, still, text, typing, moving, fight } = now;
    const line = `${still.padEnd(18)} ${typing ? 'typing' : '      '} ${moving ? 'camera' : '      '} ${text}`;
    if (line !== last) { console.log((at / 1000).toFixed(2).padStart(6), line); last = line; }
    if (want.length && at >= want[0] * 1000) await picture(`${want.shift()}s`);
    if (fight) { console.log((at / 1000).toFixed(2).padStart(6), 'the fight starts'); break; }
    await sleep(10);
  }
} else {
  let seen = false;
  while (inTime()) {
    const now = await look();
    if (!now?.playing) { if (seen) break; await sleep(50); continue; }
    seen = true;
    if (now.typing || now.held || now.moving) { await sleep(50); continue; }
    // what fades in with a line has had time to
    await sleep(400);
    console.log(`${String(pictures.length).padStart(2, '0')} ${now.still.padEnd(18)} ${now.choices ? '(choices) ' : ''}${now.text}`);
    await picture(`${pictures.length}: ${now.still}`);
    await run(`(() => { const p = window.royale.game.scene.getScene('Dialogue').player; if (p.store.choices) p.selectChoice(p.store.choices[0]); else p.advance(); })()`);
    await sleep(60);
  }
}
if (!inTime()) console.log(`stopped after ${LONGEST_MS / 1000}s`);

if (pictures.length) {
  const across = Math.min(6, pictures.length);
  const cells = pictures.map(({ label, data }) => `<figure><img src="data:image/png;base64,${data}"><figcaption>${label}</figcaption></figure>`).join('');
  await send('Page.navigate', { url: 'about:blank' });
  await phone(across * 300, Math.ceil(pictures.length / across) * 652);
  await run(`document.body.innerHTML = ${JSON.stringify(`<style>body{margin:0;background:#222;display:grid;grid-template-columns:repeat(${across},300px)}figure{margin:0;height:652px}img{width:300px;height:628px;display:block}figcaption{color:#fff;font:14px sans-serif;padding:3px 6px}</style>${cells}`)}`);
  await sleep(500);
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(out, 'sheet.png'), Buffer.from(data, 'base64'));
}
console.log(pictures.length ? join(out, 'sheet.png') : 'no pictures asked for');
const gone = new Promise((resolve) => { chrome.once('exit', resolve); });
chrome.kill();
await gone;
rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
process.exit(0);
