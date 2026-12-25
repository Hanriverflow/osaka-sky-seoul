// 이 폴더를 작은 서버로 열고, 화면 없는 크롬으로 실제로 돌려 본다.
//   node tests/check.mjs          아래 아홉 가지를 동시에 (약 1분)
//   node tests/check.mjs speed    재생 속도만 따로 (약 1분, 컴퓨터가 한가할 때)
//   node tests/check.mjs data     첫 1분 동안 인터넷에서 받는 양만 따로 (약 1분 반)
//   node tests/check.mjs gift     하나만 골라서 (empty, gift, places, lost, sound, phone, night, flash, plane, speed, data)
// 앞에 PAGE=주소 를 붙이면 이 폴더 대신 인터넷에 올라간 페이지를 연다.
// 찍은 화면은 tests/out/ 에 남는다. 크롬이 다른 곳에 있으면 앞에 CHROME=경로 를 붙인다. Node 22 이상이 필요하다.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { serve } from './serve.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(here, 'out');
const { server, url } = await serve(0), PAGE = process.env.PAGE || url;
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (who, what, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? '통과' : '실패'}  [${who}] ${what}${detail ? ` (${detail})` : ''}`);
};

// ---------------------------------------------------------------------
//  크롬 조종
// ---------------------------------------------------------------------
async function connect(url) {
  const ws = new WebSocket(url), waiting = new Map(), errors = [];
  let id = 0;
  await new Promise((ok, no) => {
    ws.onopen = ok;
    ws.onerror = no;
  });
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data), d = m.params;
    if (m.id) {
      waiting.get(m.id)?.(m);
      waiting.delete(m.id);
    } else if (m.method === 'Runtime.exceptionThrown') {
      errors.push(d.exceptionDetails.exception?.description || d.exceptionDetails.text);
    } else if (m.method === 'Runtime.consoleAPICalled' && d.type === 'error') {
      errors.push(d.args.map((a) => a.value || a.description || '').join(' '));
    } else if (m.method === 'Log.entryAdded' && d.entry.level === 'error') {
      errors.push(`${d.entry.text} ${d.entry.url || ''}`);
    }
  };
  const send = (method, params = {}) =>
    new Promise((r) => {
      waiting.set(++id, r);
      ws.send(JSON.stringify({ id, method, params }));
    });
  return { ws, send, errors };
}

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'osaka-sky-'));
const chrome = spawn(CHROME, [
  '--headless=new',
  '--remote-debugging-port=0',
  `--user-data-dir=${profile}`,
  '--hide-scrollbars',
  '--no-first-run',
  '--no-default-browser-check',
  '--mute-audio',
  ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []),
  'about:blank',
], { stdio: 'ignore' });
chrome.on('error', (e) => {
  console.error('크롬을 열지 못했습니다:', e.message);
  process.exit(1);
});

let port, browser;
async function start() {
  for (let i = 0; i < 100 && !port; i++) {
    await sleep(150);
    try {
      port = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0];
    } catch { /* 아직 켜지는 중 */ }
  }
  if (!port) throw Error('크롬이 켜지지 않았습니다');
  browser = await connect((await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()).webSocketDebuggerUrl);
}

// 한 화면이 받은 양을 센다. 땅 사진은 일꾼(워커)들이 받으므로 일꾼마다 따로 붙어야 보인다
async function traffic(p) {
  const got = { bytes: 0, count: 0, missing: 0 };
  let id = 1e6;
  const tell = (method, sessionId) => p.ws.send(JSON.stringify({ id: ++id, method, params: {}, sessionId }));
  p.ws.addEventListener('message', (e) => {
    const { method, params } = JSON.parse(e.data);
    if (method === 'Target.attachedToTarget') {
      tell('Network.enable', params.sessionId);
      tell('Runtime.runIfWaitingForDebugger', params.sessionId);
    } else if (method === 'Network.responseReceived') {
      got.count++;
      if (params.response.status === 404) got.missing++;
    } else if (method === 'Network.loadingFinished') got.bytes += params.encodedDataLength;
  });
  await p.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true });
  await p.send('Network.enable');
  return got;
}

async function open({ width = 1512, height = 813, scale = 2, mobile = false } = {}) {
  // 시험마다 저장 공간을 따로 써서, 한쪽에서 바꾼 시각이나 사진이 다른 쪽에 섞이지 않게 한다
  const { browserContextId } = (await browser.send('Target.createBrowserContext')).result;
  // 창이 찍을 화면보다 작으면 크롬이 가끔 같은 그림을 바둑판처럼 되풀이해 찍으므로, 넉넉한 창을 연다
  const { targetId } = (await browser.send('Target.createTarget', {
    url: 'about:blank',
    browserContextId,
    newWindow: true,
    width: width + 40,
    height: height + 140,
  })).result;
  const p = await connect(`ws://127.0.0.1:${port}/devtools/page/${targetId}`);
  for (const d of ['Runtime', 'Page', 'Log']) await p.send(`${d}.enable`);
  await p.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile });
  if (mobile) await p.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

  p.run = async (code) => {
    const r = await p.send('Runtime.evaluate', {
      expression: `(async()=>{${code}})()`,
      awaitPromise: true,
      returnByValue: true,
    });
    if (r.result?.exceptionDetails) {
      throw Error(r.result.exceptionDetails.exception?.description || '페이지 안에서 오류');
    }
    return r.result?.result?.value;
  };
  // 첫 화면에 필요한 자료를 다 받을 때까지 기다린다
  const ready = async () => {
    for (let i = 0; i < 120; i++) {
      await sleep(400);
      if (await p.run('return window.__trip && !window.__old ? __trip.waiting : 99') === 0) return true;
    }
    return false;
  };
  p.go = async (url) => {
    await p.run('window.__old = 1');
    await p.send('Page.navigate', { url });
    return ready();
  };
  p.reload = async () => {
    await p.run('window.__old = 1');
    await p.send('Page.reload');
    return ready();
  };
  p.at = async (t, ms) => {
    await p.run(`__trip.seek(${t})`);
    await sleep(ms);
  };
  p.set = (id, value) =>
    p.run(
      `const e = document.getElementById('${id}'); e.value = ${
        JSON.stringify(value)
      }; e.dispatchEvent(new Event('input', { bubbles: true }));`,
    );
  p.shot = async (name) => {
    const jpg = Buffer.from(
      (await p.send('Page.captureScreenshot', { format: 'jpeg', quality: 85 })).result.data,
      'base64',
    );
    fs.writeFileSync(path.join(OUT, name), jpg);
    if (jpg.length < 25000) check('사진', `${name} 이 비어 있지 않음`, false, `${(jpg.length / 1024).toFixed(0)}KB`); // 한 가지 색으로만 찍히면 10KB 안팎이다
  };
  p.click = async (sel) => {
    const [x, y] = await p.run(
      `const e = document.querySelector('${sel}'); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]`,
    );
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
      await p.send('Input.dispatchMouseEvent', {
        type,
        x,
        y,
        button: type === 'mouseMoved' ? 'none' : 'left',
        clickCount: type === 'mouseMoved' ? 0 : 1,
      });
    }
  };
  return p;
}
const noErrors = (who, p) => check(who, '오류 없음', !p.errors.length, p.errors.slice(0, 3).join(' / ').slice(0, 400));

// 화면에 나오는 모든 글: 탑승권, 자막 전부, 도착 편지
const texts = (p) =>
  p.run(
    `return [document.title, document.getElementById('board').textContent, ...__trip.SHOTS.flatMap(s => s.c.map(([, f]) => f())), document.getElementById('end').textContent].join('\\n')`,
  );
const broken = /undefined|NaN|null|\[object|Invalid/;
// 끝까지 건너뛰어 도착 편지를 기다린다
async function arrive(p) {
  await p.at(5392, 1500);
  for (let i = 0; i < 90; i++) {
    if (await p.run('return document.getElementById("end").classList.contains("on")')) return true;
    await sleep(500);
  }
  return false;
}

// ---------------------------------------------------------------------
//  시험
// ---------------------------------------------------------------------
const tests = {
  // 비행기 설명 페이지: 비행 페이지에서 건너가고, 적어 둔 이름이 비행기에 나오고, 열 장이 모두 열린다
  async plane() {
    const p = await open(), up = async (code, ms = 15000) => {
      for (let t = 0; t < ms; t += 200) {
        if (await p.run(`return !!(${code})`).catch(() => false)) return true;
        await sleep(200);
      }
      return false;
    };
    check('설명', '비행 페이지', await p.go(PAGE));
    check('설명', '설명 페이지로 가는 길 둘', await p.run(`return [...document.querySelectorAll('.how')].filter((a) => !a.hidden && a.getAttribute('href') === 'plane3d.html').length`) === 2);
    await p.shot('plane-link.jpg');
    const asks = [];
    for (const name of ['', '하늘']) {
      await p.run(`localStorage.setItem('osaka-sky-seoul', JSON.stringify({ name: '${name}', date: '' }))`);
      await p.send('Page.navigate', { url: new URL('plane3d.html', PAGE).href });
      asks.push(await up('window.__plane3d && __plane3d.frames > 3') && await p.run('return JSON.stringify([__plane3d.gift.name, __plane3d.gift.date])'));
    }
    check('설명', '이름이 없으면 비워 두고, 적으면 그 이름이 나옴', asks[0] === '["",""]' && asks[1] === '["하늘",""]', asks.join(' → '));
    let opened = 0;
    for (let i = 0; i < 10; i++) {
      await p.run(`__plane3d.goTo(${i})`);
      if (await up(`__plane3d.ch === ${i} && __plane3d.wt[${i}] === 1`)) opened++;
    }
    check('설명', '열 장이 모두 열림', opened === 10, `${opened}장`);
    await p.shot('plane.jpg');
    check('설명', '비행 페이지로 돌아가는 길', await p.run(`return [...document.querySelectorAll('a[href="index.html"]')].length`) === 2);
    noErrors('설명', p);
  },
  // 아무것도 적지 않고 바로 타도 어색한 곳이 없는지
  async empty() {
    const p = await open({ width: 1200, height: 700, scale: 1 });
    check('빈칸', '첫 화면', await p.go(PAGE));
    check(
      '빈칸',
      '적힌 것이 없음',
      await p.run(
        `return ['name', 'date', 'time', 'letter', 'from'].every(k => !document.getElementById(k).value) && !__trip.gift.places.length && !__trip.gift.photos.length`,
      ),
    );
    await p.shot('empty-boarding.jpg');
    await p.click('#go');
    await sleep(1500);
    check('빈칸', '한 번 눌러서 출발', await p.run('return __trip.fly.on && __trip.fly.play'));
    check('빈칸', '도착하면 편지가 열림', await arrive(p));
    await sleep(1600);
    await p.shot('empty-letter.jpg');
    const t = await texts(p),
      end = await p.run(
        `return [...document.querySelectorAll('#end p, #end h2')].filter(e => e.offsetParent).map(e => e.textContent)`,
      );
    check(
      '빈칸',
      '빈 이름이 글에 섞이지 않음',
      !broken.test(t) && !/(^|\s)(에게|이의|의 하늘길)/.test(t),
      t.match(broken)?.[0],
    );
    check('빈칸', '편지는 모두에게', end[0]?.includes('우리에게'), end[0]);
    noErrors('빈칸', p);
  },

  // 이름, 날짜, 여행지, 사진, 편지를 넣고, 다시 열어도 남는지, 선물 파일에 그대로 담기는지
  async gift() {
    const p = await open({ width: 1200, height: 700, scale: 1 }),
      letter = '줄 하나\n따옴표 "큰" \'작은\' </script> $& $1 끝';
    check('선물', '첫 화면', await p.go(PAGE));
    await p.set('name', '하늘이');
    await p.run(`document.getElementById('more').open = true`);
    for (const [k, v] of [['date', '2025-04-05'], ['time', '15:30'], ['letter', letter], ['from', '바다']]) {
      await p.set(k, v);
    }
    for (const n of ['나라', '도톤보리', '오사카성']) {
      await p.run(`[...document.querySelectorAll('#spots button')].find(b => b.textContent === '${n}').click()`);
    }
    await p.run(`const box = new DataTransfer(), colors = ['#f4a261', '#2a9d8f', '#457b9d'];
      for (let i = 0; i < 3; i++) { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = i === 2 ? 900 : 1400; c.height = i === 2 ? 1300 : 950; g.fillStyle = colors[i]; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.font = '200px sans-serif'; g.fillText('사진' + (i + 1), 200, 500); box.items.add(new File([await new Promise(r => c.toBlob(r, 'image/jpeg', .9))], i + '.jpg', { type: 'image/jpeg' })); }
      const f = document.getElementById('file'); f.files = box.files; f.dispatchEvent(new Event('change', { bubbles: true }));`);
    await sleep(1500);
    await p.reload();
    const kept = await p.run(
      `return [document.getElementById('name').value, document.getElementById('date').value, document.querySelectorAll('#photos .ph').length, [...document.querySelectorAll('#spots [aria-pressed=true]')].map(b => b.textContent).join()].join('|')`,
    );
    check('선물', '다시 열어도 그대로 남음', kept === '하늘이|2025-04-05|3|오사카성,도톤보리,나라', kept);
    await p.run(`document.getElementById('more').open = true`);
    await p.shot('gift-form.jpg');
    // 컴퓨터에 내려받는 대신, 만들어진 파일의 내용을 가로챈다
    await p.run(
      `const make = URL.createObjectURL; URL.createObjectURL = b => { if (b.type === 'text/html') window.__gift = b; return make.call(URL, b); }; HTMLAnchorElement.prototype.click = function () { window.__name = this.download; };`,
    );
    await p.click('#gift');
    await sleep(900);
    const html = await p.run('return window.__gift ? await __gift.text() : ""'),
      name = await p.run('return window.__name'),
      file = path.join(OUT, 'gift.html');
    check('선물', '선물 파일 만들기', html.length > 200000 && name === '하늘이의 하늘길.html', name);
    check('선물', '선물 파일도 글꼴을 기다리지 않고 열림', html.includes(`media="print" onload="this.media='all'"`));
    fs.writeFileSync(file, html);
    check('선물', '선물 파일 열기', await p.go(pathToFileURL(file).href));
    const g = await p.run(
      `return { letter: __trip.gift.letter, photos: __trip.gift.photos.length, places: __trip.gift.places.length, fixed: document.getElementById('name').readOnly, editable: !!document.getElementById('more').offsetParent, told: document.getElementById('told').textContent, ok: __trip.stats().netOK, bad: __trip.stats().netBad }`,
    );
    check('선물', '사진 3장, 여행지 3곳, 편지가 그대로', g.photos === 3 && g.places === 3 && g.letter === letter);
    check('선물', '받은 사람 화면에는 고치는 칸이 없음', g.fixed && !g.editable, g.told);
    check('선물', '파일로 열어도 땅 사진이 나옴', g.ok > 20 && !g.bad, `받음 ${g.ok}, 실패 ${g.bad}`);
    await p.shot('gift-boarding.jpg');
    await p.click('#go');
    await sleep(1000);
    await p.at(2030, 6000);
    await p.shot('gift-photos.jpg');
    check('선물', '도착하면 편지가 열림', await arrive(p));
    await sleep(1600);
    await p.shot('gift-letter.jpg');
    const t = await texts(p);
    check(
      '선물',
      '이름과 여행지가 글에 나옴',
      t.includes('하늘이에게') && t.includes('다녀온 곳: 오사카성, 도톤보리, 나라') && !broken.test(t),
      t.match(broken)?.[0],
    );
    noErrors('선물', p);
  },

  // 고른 여행지가 하늘에서 금빛 이름표로 보이는지, 이름표끼리 겹치지 않는지
  async places() {
    const p = await open({ width: 1512, height: 813, scale: 1 }),
      all = [
        '오사카성',
        '도톤보리',
        '유니버설 스튜디오',
        '가이유칸',
        '우메다 공중정원',
        '신세카이',
        '아베노 하루카스',
        '교토',
        '나라',
        '고베',
        '히메지성',
        '아리마 온천',
      ];
    check('여행지', '첫 화면', await p.go(PAGE));
    await p.run(`document.querySelectorAll('#spots button').forEach(b => b.click())`);
    check('여행지', '열두 곳을 모두 고름', (await p.run('return __trip.gift.places.join()')) === all.join());
    await p.click('#go');
    await sleep(1200);
    let seen = new Set(), clash = '';
    for (const t of [158, 170, 185, 201, 300, 500]) {
      await p.at(t, 2600);
      const lb = await p.run(
        `return [...document.querySelectorAll('.lb')].filter(e => +e.style.opacity > .5).map(e => { const r = e.firstElementChild.getBoundingClientRect(); return [e.textContent, e.classList.contains('gold'), r.left, r.top, r.right, r.bottom]; })`,
      );
      for (const a of lb) {
        if (a[1]) seen.add(a[0]);
        for (const b of lb) {
          if (a[0] < b[0] && a[2] < b[4] - 1 && b[2] < a[4] - 1 && a[3] < b[5] - 3 && b[3] < a[5] - 3) {
            clash ||= `${t}초 ${a[0]}, ${b[0]}`;
          }
        }
      }
      await p.shot(`places-${t}.jpg`);
    }
    check('여행지', '열두 곳이 모두 금빛 이름표로 보임', all.every((n) => seen.has(n)), `${seen.size}곳`);
    check('여행지', '이름표가 겹치지 않음', !clash, clash);
    noErrors('여행지', p);
  },

  // 땅 사진 일부가 막혀도 성긴 그림으로 메워서 빈 땅이 보이지 않는지
  async lost() {
    const p = await open({ width: 1200, height: 700, scale: 1 });
    await p.send('Network.enable');
    await p.send('Network.setBlockedURLs', {
      urls: ['*map/8/*', '*map/9/*1.webp', '*map/11/*', '*map/12/*3.webp', '*cyberjapandata*'],
    });
    await p.go(PAGE);
    await p.click('#go');
    await sleep(1000);
    await p.run('__trip.seek(300); __trip.setPlay(false)');
    await sleep(12000);
    const s = await p.run('return __trip.stats()');
    await p.shot('lost-akashi.jpg');
    check(
      '막힘',
      '못 받은 땅 사진을 성긴 그림으로 메움',
      s.netBad > 3 && s.flat === 0,
      `못 받은 것 ${s.netBad}, 빈 땅 ${s.flat}`,
    );
  },

  // 소리가 나는지, 너무 커서 찢어지지 않는지, 끄면 조용한지
  async sound() {
    const p = await open({ width: 1200, height: 700, scale: 1 });
    await p.send('Page.addScriptToEvaluateOnNewDocument', {
      source:
        `{ const link = AudioNode.prototype.connect; AudioNode.prototype.connect = function (to, ...rest) { if (to instanceof AudioDestinationNode && !window.__ear) { const a = this.context.createAnalyser(); a.fftSize = 8192; link.call(this, a); window.__ear = a; } return link.call(this, to, ...rest); }; }`,
    });
    const level = () =>
      p.run(
        `const a = window.__ear; if (!a) return [-999, 0]; const d = new Float32Array(a.fftSize); let top = 0, sum = 0, n = 0; for (let i = 0; i < 12; i++) { a.getFloatTimeDomainData(d); for (const v of d) { top = Math.max(top, Math.abs(v)); sum += v * v; n++; } await new Promise(r => setTimeout(r, 170)); } return [Math.round(200 * Math.log10(Math.sqrt(sum / n) + 1e-9)) / 10, Math.round(top * 100) / 100]`,
      );
    check('소리', '첫 화면', await p.go(PAGE));
    await p.click('#go');
    await sleep(3500);
    for (const [name, t, ms] of [['활주', null, 0], ['객실', 815, 2500], ['도착', 5380, 9000]]) {
      if (t !== null) await p.at(t, ms);
      const [db, top] = await level();
      check('소리', name, db > -45 && top < 1, `평균 ${db}dB, 최고 ${top}`);
    }
    await p.click('#snd');
    await sleep(900);
    const [db] = await level();
    check('소리', '끄면 조용함', db < -80, `${db}dB`);
    noErrors('소리', p);
  },

  async phone() {
    const p = await open({ width: 390, height: 844, scale: 2, mobile: true });
    check('휴대폰', '첫 화면', await p.go(PAGE));
    await p.shot('phone-boarding.jpg');
    const wide = () =>
      p.run(
        'return Math.max(document.documentElement.scrollWidth, document.getElementById("board").scrollWidth) <= innerWidth',
      );
    check('휴대폰', '가로로 넘치지 않음', await wide());
    await p.run('document.getElementById("more").open = true; document.getElementById("more").scrollIntoView()');
    await sleep(500);
    await p.shot('phone-form.jpg');
    check('휴대폰', '여행 이야기 칸을 펴도 넘치지 않음', await wide());
    await p.run('document.getElementById("go").click()');
    await sleep(2500);
    await p.at(815, 5000);
    await p.shot('phone-window.jpg');
    await p.at(5388, 19500);
    await p.shot('phone-fireworks.jpg');
    let letter = false;
    for (let i = 0; i < 40 && !letter; i++) {
      await sleep(500);
      letter = await p.run('return document.getElementById("end").classList.contains("on")');
    }
    await sleep(1600);
    await p.shot('phone-letter.jpg');
    check('휴대폰', '도착하면 편지가 열림', letter);
    noErrors('휴대폰', p);
  },

  async night() {
    const p = await open();
    check('밤', '첫 화면', await p.go(PAGE));
    await p.set('time', '19:10');
    await sleep(400);
    await p.click('#go');
    await sleep(1500);
    for (const [name, t, ms] of [['osaka', 188, 6500], ['window', 4462, 6000], ['approach', 5222, 6000]]) {
      await p.at(t, ms);
      await p.shot(`night-${name}.jpg`);
    }
    check('밤', '비행이 이어짐', await p.run('return __trip.fly.t') > 5225);
    noErrors('밤', p);
  },

  // 느린 기기에서는 해상도를 스스로 낮춘다. 그때나 창 크기가 바뀔 때 빈 화면이 한 장이라도 번쩍이면 안 된다
  async flash() {
    const p = await open({ width: 900, height: 560, scale: 1 });
    check('깜빡임', '첫 화면', await p.go(PAGE));
    await p.run('document.getElementById("go").click()');
    await sleep(1500);
    // 페이지가 한 장을 그린 바로 뒤에, 화면에 나갈 그림이 비어 있는지 본다. slow 를 켜면 한 장에 적어도 30ms 가 걸리게 해서 느린 기기를 흉내 낸다
    await p.run(
      `const c = document.querySelector('canvas'), g = Object.assign(document.createElement('canvas'), { width: 8, height: 8 }).getContext('2d', { willReadFrequently: true });
      window.__seen = { drawn: 0, blank: 0, sizes: 0, slow: true }; let was = c.width + 'x' + c.height, end = performance.now(); __trip.stats().RS.skip = 0;
      (function next() { requestAnimationFrame(() => { next(); const now = c.width + 'x' + c.height; if (now !== was) { was = now; __seen.sizes++; }
        g.clearRect(0, 0, 8, 8); g.drawImage(c, 0, 0, 8, 8); __seen.drawn++; if (g.getImageData(0, 0, 8, 8).data.every((v, i) => i % 4 === 3 || v < 3)) __seen.blank++;
        while (__seen.slow && performance.now() - end < 30); end = performance.now(); }); })();`,
    );
    let slow;
    for (let i = 0; i < 90 && !(slow?.sizes > 1); i++) {
      await sleep(500);
      slow = await p.run('return { ...__seen }');
    }
    check(
      '깜빡임',
      '느린 기기에서 해상도를 바꿀 때',
      slow.sizes > 1 && !slow.blank,
      `${slow.sizes}번 바꾸는 동안 ${slow.drawn}장 가운데 빈 화면 ${slow.blank}장`,
    );
    await p.run('Object.assign(__seen, { drawn: 0, blank: 0, sizes: 0, slow: false })');
    for (const [w, h] of [[760, 500], [500, 700], [900, 560], [640, 640]]) {
      await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
      await sleep(500);
    }
    const size = await p.run('return { ...__seen }');
    check(
      '깜빡임',
      '창 크기를 바꿀 때',
      size.sizes > 3 && !size.blank,
      `${size.sizes}번 바꾸는 동안 ${size.drawn}장 가운데 빈 화면 ${size.blank}장`,
    );
    noErrors('깜빡임', p);
  },

  // 브라우저가 스스로 돌리는 그대로, 화면이 바뀌는 간격을 잰다
  async speed() {
    const p = await open();
    check('속도', '첫 화면', await p.go(PAGE));
    await p.click('#go');
    await p.run(
      'window.__ticks = []; (function f(t) { __ticks.push(t); requestAnimationFrame(f); })(performance.now());',
    );
    for (
      const [name, t] of [
        ['오사카', 154],
        ['히메지', 454],
        ['창가', 804],
        ['다이센산', 1066],
        ['종이학', 1564],
        ['무지개', 4444],
        ['인천공항', 4704],
        ['착륙 접근', 5180],
      ]
    ) {
      await p.at(t, 600);
      await p.run('__ticks.length = 0');
      await sleep(4000);
      const [fps, longest] = await p.run(
        'const a = __ticks, d = a.slice(1).map((x, i) => x - a[i]); return [1000 * d.length / (a[a.length - 1] - a[0]), Math.max(...d)]',
      );
      check('속도', name, fps > 50, `초당 ${fps.toFixed(1)}장, 가장 긴 장면 ${longest.toFixed(0)}ms`);
    }
    noErrors('속도', p);
  },

  // 이륙부터 오사카 상공까지 1분 동안 받는 양. 사진이 없는 바다를 자꾸 묻거나 땅을 너무 잘게 나누면 여기서 드러난다
  async data() {
    await Promise.all(
      [['컴퓨터', {}, 55], ['휴대폰', { width: 390, height: 844, scale: 3, mobile: true }, 22]].map(
        async ([who, size, most]) => {
          const p = await open(size), got = await traffic(p);
          check('받는 양', `${who} 첫 화면`, await p.go(PAGE), `${(got.bytes / 1048576).toFixed(1)}MB`);
          await p.run('document.getElementById("go").click()');
          await sleep(60000);
          check(
            '받는 양',
            `${who} 첫 1분`,
            got.bytes / 1048576 < most,
            `${(got.bytes / 1048576).toFixed(1)}MB, 기준 ${most}MB`,
          );
          check(
            '받는 양',
            `${who} 없는 사진을 묻는 비율`,
            got.missing < got.count * .1,
            `${got.count}번 가운데 ${got.missing}번`,
          );
          noErrors('받는 양', p);
        },
      ),
    );
  },
};

// ---------------------------------------------------------------------
const wanted = process.argv.slice(2),
  names = wanted.length ? wanted : ['empty', 'gift', 'places', 'lost', 'sound', 'phone', 'night', 'flash', 'plane'];
try {
  const unknown = names.filter((n) => !tests[n]);
  if (unknown.length) {
    throw Error(`없는 시험: ${unknown.join(', ')} (고를 수 있는 것: ${Object.keys(tests).join(', ')})`);
  }
  fs.mkdirSync(OUT, { recursive: true });
  await start();
  await Promise.all(names.map((n) => tests[n]().catch((e) => check(n, '끝까지 돌리기', false, e.message))));
  console.log(failed ? `\n실패 ${failed}건` : '\n모두 통과', `· 찍은 화면: ${OUT}`);
} catch (e) {
  failed++;
  console.error(e.message);
} finally {
  server.close();
  const closed = new Promise((r) => chrome.once('exit', r));
  chrome.kill();
  await Promise.race([closed, sleep(5000)]);
  fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  process.exit(failed ? 1 : 0);
}
