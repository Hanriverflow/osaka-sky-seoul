// 항로 둘레의 위성 지도를 만든다:  node tools/make-map.mjs [가장 깊은 단계 4~13, 기본 13]
//   scenes.json  쓸 장면(앞에 있을수록 먼저)과 색 배율      tiles.json  만들 그림의 번호(단계 → 세로:가로)
// 만든 그림은 map/단계/가로-세로.webp 에 놓인다. 한 장이 512×512 이다.
// 원자료는 AWS 에서 받아 tools/cache/ 에 두고 다시 쓴다. 9단계까지 약 400MB, 13단계까지는 약 1.7GB 를 더 받는다.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { Cog, height, href, latOf, lonOf, low, N, net, SPAN, ss, utm } from './sentinel.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), PX = 512;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DATA = [32.25, 41.2, 122.75, 139.6]; // 위성 장면이 있는 범위(남, 북, 서, 동)

// ---------------------------------------------------------------------
//  색: 반사율 → 화면에 맞는 밝기 → sRGB
// ---------------------------------------------------------------------
const curve = (v) => v * (1.65 + .6 * Math.exp(-v / .035)) + ss(.165, .2, v) * .09; // 숲은 조금 더 밝히고, 하얗게 날아간 지붕은 살린다
const TO = Uint8Array.from({ length: 8193 }, (_, i) => {
  const v = i / 8192;
  return Math.round(255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055));
});
const enc = (v) => TO[Math.max(0, Math.min(8192, v * 8192 | 0))];
const DEC = Float32Array.from({ length: 256 }, (_, i) => {
  const v = i / 255;
  return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
});
const SEA = [.012, .034, .044], LAND = [.022, .036, .020].map(curve);
// 물: 근적외선을 거의 되비치지 않고 녹색이 더 강하다. 갯벌은 근적외선이 0.05 이상이고 붉은 기가 있어 땅으로 남는다
const wetOf = (r, g, n) => ss(.02, .2, (g - n) / Math.max(.004, g + n)) * (1 - ss(.075, .125, n));
// 먼바다는 구름이나 햇빛 반사가 섞이기 쉬워 한 가지 색으로 칠한다. 다만 고도 자료에 아직 없는 섬(간사이공항)과
// 갯벌이 있는 앞바다(인천)는 사진을 그대로 믿는다. 가장자리는 서서히 섞는다
const span = (v, a, b, m) => ss(a - m, a + m, v) * (1 - ss(b - m, b + m, v));
const mud = (o, a) => span(o, 125.9, 127.7, .35) * span(a, 36.9, 38.3, .3),
  trust = (o, a) => Math.max(mud(o, a), span(o, 134.95, 135.7, .1) * span(a, 34.3, 34.9, .08));

// ---------------------------------------------------------------------
//  그림 한 장
// ---------------------------------------------------------------------
let scenes, sea;
const store = new Map(),
  scene = async (s) => {
    let p = store.get(s.id);
    if (!p) {
      store.set(s.id, p = low(s.id));
      if (store.size > 60) store.delete(store.keys().next().value);
    }
    return p;
  };
const files = new Map(),
  tif = (name) => {
    let c = files.get(name);
    if (!c) {
      files.set(name, c = new Cog(name));
      if (files.size > 40) files.delete(files.keys().next().value);
    }
    return c.open();
  };
const bases = new Map(); // 장면의 왼쪽 위 좌표: 칸 이름만으로 정해지므로 한 번만 읽는다
async function corner(s) {
  const k = s.id.split('_')[1];
  if (!bases.has(k)) {
    const { x0, y0 } = await scene(s);
    bases.set(k, [x0, y0]);
  }
  return bases.get(k);
}

async function draw(L, x, y) {
  const n = PX * PX,
    C = new Float32Array(n * 3),
    left = new Float32Array(n).fill(1),
    wet = new Float32Array(n),
    veg = new Float32Array(n),
    out = new Uint8Array(n * 3);
  const lon = (i) => lonOf(L, x + i / PX),
    lat = (j) => latOf(L, y + j / PX),
    mid = [lat(PX / 2), lon(PX / 2)],
    G = 32,
    M = PX / G + 1;
  const far = new Float32Array(n);
  let coast = false, deep = 0;
  for (let j = 0; j < PX; j += 4) {
    for (let i = 0; i < PX; i += 4) {
      const o = lon(i + 2), a = lat(j + 2), f = (1 - trust(o, a)) * sea.far(o, a);
      if (sea.h(o, a) < 12) coast = true;
      if (f > .97) deep++;
      if (f > .004) { for (let v = 0; v < 4; v++) far.fill(f, (j + v) * PX + i, (j + v) * PX + i + 4); }
    }
  }
  if (deep < (PX / 4) ** 2 && mid[0] > DATA[0] - 1 && mid[0] < DATA[1] + 1) {
    for (const s of scenes) {
      if (Math.abs(mid[1] - (s.zone * 6 - 183)) > 5.2) continue;
      const [bx, by] = await corner(s), E = new Float64Array(M * M), Q = new Float64Array(M * M);
      let hit = false;
      for (let j = 0; j < M; j++) {
        for (let i = 0; i < M; i++) {
          const [e, q] = utm(lat(j * G), lon(i * G), s.zone);
          E[j * M + i] = e - bx;
          Q[j * M + i] = by - q;
        }
      }
      const u0 = Math.min(...E), u1 = Math.max(...E), v0 = Math.min(...Q), v1 = Math.max(...Q);
      if (u1 < 0 || v1 < 0 || u0 > SPAN || v0 > SPAN) continue;
      const S = await scene(s),
        k = N / SPAN,
        xy = (i, j) => {
          const p = i / G,
            q = j / G,
            a = Math.min(M - 2, p | 0),
            b = Math.min(M - 2, q | 0),
            f = p - a,
            g = q - b,
            m = b * M + a,
            l = (A) => (A[m] * (1 - f) + A[m + 1] * f) * (1 - g) + (A[m + M] * (1 - f) + A[m + M + 1] * f) * g;
          return [l(E), l(Q)];
        };
      const cover = (e, q) => {
        const a = e * k - .5, b = q * k - .5, i = Math.floor(a), j = Math.floor(b), f = a - i, g = b - j;
        if (i < 0 || j < 0 || i >= N - 1 || j >= N - 1) return 0;
        const m = j * N + i, w = S.w;
        return ((w[m] * (1 - f) + w[m + 1] * f) * (1 - g) + (w[m + N] * (1 - f) + w[m + N + 1] * f) * g) / 255;
      };
      // 정말 쓰일 자리만 골라 그 칸만 받는다
      const spots = [];
      for (let j = 8; j < PX; j += 16) {
        for (let i = 8; i < PX; i += 16) {
          const m = j * PX + i;
          if (far[m] > .97 || left[m] < .03) continue;
          const [e, q] = xy(i, j);
          if (cover(e, q) > .01) spots.push([e, q]);
        }
      }
      if (!spots.length) continue;
      const open = async (name, res) => {
        const F = await tif(`${href(s.id)}${name}.tif`),
          lv = F.pick(res),
          l = F.levels[lv],
          pad = 24 * (156543 * Math.cos(mid[0] * Math.PI / 180) / 2 ** L / 2),
          use = new Set();
        let a = 1e9, b = 1e9, c = -1, d = -1;
        for (const [e, q] of spots) {
          for (const dx of [-pad, pad]) {
            for (const dy of [-pad, pad]) {
              const p = Math.max(0, Math.min(l.w - 1, (e + dx) / l.res | 0)),
                r = Math.max(0, Math.min(l.h - 1, (q + dy) / l.res | 0));
              use.add((p / l.tw | 0) + ',' + (r / l.th | 0));
              a = Math.min(a, p);
              b = Math.min(b, r);
              c = Math.max(c, p);
              d = Math.max(d, r);
            }
          }
        }
        return { ...await F.window(lv, a, b, c, d, (i, j) => use.has(i + ',' + j)), res: l.res };
      };
      const small = (a, ch) => ({ a, x0: 0, y0: 0, w: N, h: N, ch, res: SPAN / N });
      const T = L <= 9 ? small(S.t, 3) : await open('TCI', L < 12 ? 40 : L === 12 && mid[1] > 131 ? 20 : 10),
        R = L <= 9 || !coast ? small(S.n, 1) : await open('B08', L === 13 ? 20 : 40),
        kn = R.a instanceof Uint16Array ? 1e-4 : .004;
      for (let j = 0; j < PX; j++) {
        for (let i = 0; i < PX; i++) {
          const m = j * PX + i;
          if (left[m] < .008) continue;
          const [e, q] = xy(i + .5, j + .5), w = cover(e, q);
          if (w < .004) continue;
          let a = e / T.res - .5 - T.x0, b = q / T.res - .5 - T.y0, p = Math.floor(a), r = Math.floor(b);
          if (p < 0 || r < 0 || p >= T.w - 1 || r >= T.h - 1) {
            p = Math.max(0, Math.min(T.w - 2, p));
            r = Math.max(0, Math.min(T.h - 2, r));
            a = Math.max(p, Math.min(p + 1, a));
            b = Math.max(r, Math.min(r + 1, b));
          }
          const f = a - p,
            g = b - r,
            o = (r * T.w + p) * 3,
            d = T.w * 3,
            W0 = (1 - f) * (1 - g),
            W1 = f * (1 - g),
            W2 = (1 - f) * g,
            W3 = f * g,
            A = T.a,
            z = .2 / 255,
            r0 = (A[o] * W0 + A[o + 3] * W1 + A[o + d] * W2 + A[o + d + 3] * W3) * z,
            g0 = (A[o + 1] * W0 + A[o + 4] * W1 + A[o + d + 1] * W2 + A[o + d + 4] * W3) * z,
            b0 = (A[o + 2] * W0 + A[o + 5] * W1 + A[o + d + 2] * W2 + A[o + d + 5] * W3) * z;
          if (r0 + g0 + b0 < .002) continue;
          let a2 = e / R.res - .5 - R.x0,
            b2 = q / R.res - .5 - R.y0,
            p2 = Math.max(0, Math.min(R.w - 2, Math.floor(a2))),
            r2 = Math.max(0, Math.min(R.h - 2, Math.floor(b2)));
          const f2 = Math.max(0, Math.min(1, a2 - p2)),
            g2 = Math.max(0, Math.min(1, b2 - r2)),
            o2 = r2 * R.w + p2,
            I = R.a,
            ir =
              ((I[o2] * (1 - f2) + I[o2 + 1] * f2) * (1 - g2) + (I[o2 + R.w] * (1 - f2) + I[o2 + R.w + 1] * f2) * g2) *
              kn;
          const t = left[m] * w;
          C[m * 3] += t * r0 * s.g[0];
          C[m * 3 + 1] += t * g0 * s.g[1];
          C[m * 3 + 2] += t * b0 * s.g[2];
          wet[m] += t * wetOf(r0, g0, ir);
          veg[m] += t * ss(.15, .4, (ir - r0) / Math.max(.01, ir + r0));
          left[m] -= t;
        }
      }
      let max = 0;
      for (let i = 0; i < n; i += 7) if (far[i] < .97 && left[i] > max) max = left[i];
      if (max < .03) break;
    }
  }
  for (let j = 0; j < PX; j++) {
    const a = lat(j + .5);
    for (let i = 0; i < PX; i++) {
      const m = j * PX + i, o = m * 3, k = 1 - left[m];
      let c = null, wt = 0;
      if (k > .004) {
        c = [curve(C[o] / k), curve(C[o + 1] / k), curve(C[o + 2] / k)];
        wt = wet[m] / k;
        if (wt > .004) {
          const top = Math.max(c[1], c[2]), q = [Math.min(c[0], top / 1.85), c[1], c[2]];
          q[2] = Math.max(q[2], q[0] + .02);
          {
            const l = q[0] * .3 + q[1] * .6 + q[2] * .1, f = Math.min(1, .078 / l), t = mud(lon(i), a);
            for (let h = 0; h < 3; h++) q[h] *= f + (1 - f) * t;
          }
          for (let h = 0; h < 3; h++) c[h] += (q[h] - c[h]) * wt;
        }
      }
      const f = far[m] * (k > .004 ? 1 - veg[m] / k : 1),
        under = far[m] > .5 || k > .99 || sea.h(lon(i), a) < 0 ? SEA : LAND;
      for (let h = 0; h < 3; h++) {
        let v = c ? c[h] * k + under[h] * (1 - k) : under[h];
        v += (SEA[h] - v) * f;
        out[o + h] = enc(v);
      }
    }
  }
  return out;
}

// 넷을 절반으로 줄여 한 장으로 합친다
function join(kids) {
  const out = new Uint8Array(PX * PX * 3), H = PX / 2;
  kids.forEach((K, k) => {
    const ox = (k & 1) * H, oy = (k >> 1) * H;
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < H; i++) {
        for (let h = 0; h < 3; h++) {
          const o = (j * 2 * PX + i * 2) * 3 + h;
          out[((oy + j) * PX + ox + i) * 3 + h] = enc(
            (DEC[K[o]] + DEC[K[o + 3]] + DEC[K[o + PX * 3]] + DEC[K[o + PX * 3 + 3]]) / 4,
          );
        }
      }
    }
  });
  return out;
}
const eights = new Map();
async function coarse(L, x, y) { // 8단계 이하: 8단계에서 만든 것을 거듭 줄인다
  const out = lonOf(L, x + 1) < DATA[2] || lonOf(L, x) > DATA[3] || latOf(L, y) < DATA[0] || latOf(L, y + 1) > DATA[1];
  if (L < 8 && !out) {
    return join(await Promise.all([0, 1, 2, 3].map((i) => coarse(L + 1, x * 2 + (i & 1), y * 2 + (i >> 1)))));
  }
  const key = `${L}/${x}/${y}`;
  if (!eights.has(key)) eights.set(key, draw(L, x, y));
  return eights.get(key);
}

if (!isMainThread) {
  const { dir } = workerData;
  scenes = JSON.parse(fs.readFileSync(path.join(here, 'scenes.json'))).map(([id, ...g]) => ({
    id,
    g,
    zone: +id.split('_')[1].slice(0, 2),
  }));
  sea = await height();
  const raw = (L, x, y) => path.join(dir, `${L}-${x}-${y}.rgb`);
  parentPort.on('message', async ({ L, x, y, merge }) => {
    try {
      fs.writeFileSync(
        raw(L, x, y),
        merge
          ? join([0, 1, 2, 3].map((i) => fs.readFileSync(raw(L + 1, x * 2 + (i & 1), y * 2 + (i >> 1)))))
          : await (L <= 8 ? coarse : draw)(L, x, y),
      );
      parentPort.postMessage({ net });
    } catch (e) {
      parentPort.postMessage({ net, error: `${L}/${x}/${y} ${e.message}` });
    }
  });
  parentPort.postMessage({ ready: true });
}

// ---------------------------------------------------------------------
//  나눠 맡기고, 크롬으로 WebP 로 바꾼다
// ---------------------------------------------------------------------
async function webp(dir, list, out) {
  const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    queue = [...list],
    prof = fs.mkdtempSync(path.join(os.tmpdir(), 'map-chrome-'));
  let size = 0, end;
  const done = new Promise((r) => {
    end = r;
  });
  const page =
    `<script type=module>const run=async()=>{for(;;){const r=await fetch('/next');if(r.status===204)return;const a=new Uint8Array(await r.arrayBuffer()),c=new OffscreenCanvas(${PX},${PX}),g=c.getContext('2d'),I=g.createImageData(${PX},${PX});for(let i=0,o=0;i<a.length;i+=3,o+=4){I.data[o]=a[i];I.data[o+1]=a[i+1];I.data[o+2]=a[i+2];I.data[o+3]=255}g.putImageData(I,0,0);const b=await c.convertToBlob({type:'image/webp',quality:.62});await fetch('/save?'+r.headers.get('x-id')+'&'+b.type,{method:'POST',body:b})}};await Promise.all([...Array(8)].map(run));await fetch('/end')</script>`;
  const server = http.createServer(async (q, r) => {
    if (q.url === '/next') {
      const t = queue.shift();
      if (!t) {
        r.writeHead(204).end();
        return;
      }
      r.writeHead(200, { 'x-id': `${t.L}/${t.x}-${t.y}` });
      r.end(fs.readFileSync(path.join(dir, `${t.L}-${t.x}-${t.y}.rgb`)));
    } else if (q.url.startsWith('/save?')) {
      const [id, type] = q.url.slice(6).split('&'), b = [];
      for await (const c of q) b.push(c);
      const all = Buffer.concat(b);
      if (type !== 'image/webp') {
        console.error('WebP 로 바꾸지 못했습니다:', type);
        process.exitCode = 1;
      }
      fs.mkdirSync(path.join(out, id.split('/')[0]), { recursive: true });
      fs.writeFileSync(path.join(out, `${id}.webp`), all);
      size += all.length;
      r.end();
    } else if (q.url === '/end') {
      r.end();
      end();
    } else {
      r.setHeader('content-type', 'text/html');
      r.end(page);
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const chrome = spawn(CHROME, [
      '--headless=new',
      `--user-data-dir=${prof}`,
      '--no-first-run',
      '--remote-debugging-port=0',
      `http://127.0.0.1:${server.address().port}/`,
    ], { stdio: 'ignore' }),
    gone = new Promise((r) => chrome.once('exit', r));
  chrome.on('error', (e) => {
    console.error('크롬을 열지 못했습니다:', e.message);
    process.exit(1);
  });
  await done;
  chrome.kill();
  await Promise.race([gone, sleep(4000)]);
  server.close();
  fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  return size;
}

if (isMainThread) {
  const deepest = Math.max(4, Math.min(13, +process.argv[2] || 13)),
    only = process.argv[3] ? new Set(process.argv[3].split(',').map(Number)) : null,
    t0 = Date.now(),
    sec = () => `${((Date.now() - t0) / 1000).toFixed(0)}초`;
  const plan = JSON.parse(fs.readFileSync(path.join(here, 'tiles.json'))), has = new Set(), list = [];
  for (const [l, rows] of Object.entries(plan)) {
    for (const row of rows.split(' ')) {
      const [y, xs] = row.split(':');
      for (const r of xs.split(',')) {
        const [a, b = a] = r.split('-').map(Number);
        for (let x = a; x <= b; x++) {
          if (+l <= deepest) {
            has.add(`${l}/${x}/${y}`);
            list.push({ L: +l, x, y: +y });
          }
        }
      }
    }
  }
  for (const t of list) {
    t.merge = t.L > 9 && [0, 1, 2, 3].every((i) => has.has(`${t.L + 1}/${t.x * 2 + (i & 1)}/${t.y * 2 + (i >> 1)}`));
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'osaka-map-')), out = path.join(here, '..', 'map'), errors = [];
  let bytes = 0;
  // 가까운 그림끼리 한 일꾼에게 맡기면 같은 조각을 두 번 풀지 않는다. 8단계 이하는 한 일꾼이 모두 만든다
  const wanted = only ? list.filter((t) => only.has(t.L)) : list, groups = new Map();
  for (const t of wanted.filter((t) => !t.merge)) {
    const s = Math.max(0, t.L - 9), k = t.L <= 8 ? 'low' : `${t.L}/${t.x >> s}/${t.y >> s}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(t);
  }
  const jobs = [...groups.values()].sort((a, b) => b.length - a.length),
    merges = wanted.filter((t) => t.merge).sort((a, b) => b.L - a.L),
    pool = [];
  let made = 0;
  const ask = (w, t) =>
    new Promise((r) => {
      w.once('message', (m) => {
        if (m.error) errors.push(m.error);
        w.net = m.net.bytes;
        bytes = pool.reduce((s, p) => s + (p.net || 0), 0);
        made++;
        r();
      });
      w.postMessage(t);
    });
  for (let i = 0; i < Math.min(8, Math.max(2, os.cpus().length - 2)); i++) {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { dir } });
    pool.push(w);
    await new Promise((r) => w.once('message', r));
  }
  const tick = setInterval(
    () => console.log(`${made}/${wanted.length}장, 받은 양 ${(bytes / 1048576).toFixed(0)}MB, ${sec()}`),
    15000,
  );
  await Promise.all(pool.map(async (w) => {
    for (let g; (g = jobs.shift());) for (const t of g) await ask(w, t);
  }));
  for (const t of merges) await ask(pool[0], t);
  clearInterval(tick);
  for (const w of pool) w.terminate();
  if (errors.length) {
    console.error(`만들지 못한 그림 ${errors.length}장:`, errors.slice(0, 5).join(' / '));
    process.exitCode = 1;
  }
  const good = wanted.filter((t) => fs.existsSync(path.join(dir, `${t.L}-${t.x}-${t.y}.rgb`))),
    size = await webp(dir, good, out);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(
    `그림 ${good.length}장, ${(size / 1048576).toFixed(1)}MB → ${out} (새로 받은 양 ${
      (bytes / 1048576).toFixed(0)
    }MB, ${sec()})`,
  );
}
