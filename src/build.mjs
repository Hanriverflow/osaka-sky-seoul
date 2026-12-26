// 소스를 합쳐 페이지를 만든다:  node src/build.mjs [index.html 의 다른 출력 경로]
//   index.html    ← src/ 의 번호 붙은 소스 + 함께 쓰는 비행기 소스(SHARED) + shell.html
//   plane3d.html  ← src/plane3d/ 의 번호 붙은 소스 + 그 폴더의 shell.html. index.html 과 같은 폴더에 만든다
//   땅 사진은 map/ 폴더에 따로 있고, 여기서는 어떤 그림이 있는지 목록만 넣는다.
//   site.json 에 공개 주소를 적으면 링크 미리보기 그림과, 파일로 열었을 때 땅 사진을 가져올 주소로 쓴다.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..'), MAP = path.join(root, 'map');
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');
const out = path.resolve(process.argv[2] || path.join(root, 'index.html'));

const site = JSON.parse(read(root, 'site.json')).url.replace(/\/*$/, (m) => m ? '/' : '');
if (site && !/^https:\/\/[^"'<>\s]+\/$/.test(site)) {
  console.error('site.json 의 url 은 https:// 로 시작하고 / 로 끝나야 합니다.');
  process.exit(1);
}

// 그림 목록: 단계 → "세로:가로1-가로2,가로3 …"
const list = {};
let count = 0;
for (const z of fs.readdirSync(MAP).filter((f) => /^\d+$/.test(f)).sort((a, b) => a - b)) {
  const rows = new Map();
  for (const f of fs.readdirSync(path.join(MAP, z))) {
    const m = f.match(/^(\d+)-(\d+)\.webp$/);
    if (!m) continue;
    count++;
    if (!rows.has(+m[2])) rows.set(+m[2], []);
    rows.get(+m[2]).push(+m[1]);
  }
  list[z] = [...rows].sort((a, b) => a[0] - b[0]).map(([y, xs]) => {
    xs.sort((a, b) => a - b);
    const r = [];
    for (const x of xs) {
      const l = r.at(-1);
      if (l && l[1] === x - 1) l[1] = x;
      else r.push([x, x]);
    }
    return y + ':' + r.map(([a, b]) => a === b ? a : `${a}-${b}`).join(',');
  }).join(' ');
}
if (!list[4]) {
  console.error('map/ 폴더에 그림이 없습니다. node tools/make-map.mjs 로 먼저 만들어 주세요.');
  process.exit(1);
}

const fill = (s, mark, text) => {
  if (!s.includes(mark)) throw Error(`${mark} 자리가 없습니다`);
  return s.replace(mark, () => text);
};
const SHARED = ['06_parts.js', '06_plane.js']; // 비행기의 모양. 설명 페이지의 소스(plane3d/)를 그대로 쓴다
const own = fs.readdirSync(here).filter((f) => /^\d\d_.*\.js$/.test(f)), twice = own.filter((f) => SHARED.includes(f));
if (twice.length) throw Error(`plane3d/ 와 겹치는 소스가 있습니다: ${twice.join(', ')}`);
const parts = [...own, ...SHARED].sort();
let app = parts.map((f) => read(SHARED.includes(f) ? path.join(here, 'plane3d') : here, f).trim()).join('\n\n');
app = fill(app, '/*BLUENOISE*/', read(here, 'bluenoise.b64').trim());
app = fill(app, '/*MAP_LIST*/', JSON.stringify(list));
app = fill(app, '/*SITE*/', site);
let html = fill(fill(read(here, 'shell.html'), '/*FLIGHT_CORE*/', read(here, 'flight.js').trim()), '/*APP*/', app);
const share = (page) =>
  site
    ? `<meta property="og:url" content="${site}${page}">\n<meta property="og:image" content="${site}assets/share.jpg">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<link rel="canonical" href="${site}${page}">\n`
    : '';
html = fill(html, '<!--SHARE-->\n', share(''));

// 비행기 설명 페이지
const PLANE = path.join(here, 'plane3d'), planeOut = path.join(path.dirname(out), 'plane3d.html');
const planeParts = fs.readdirSync(PLANE).filter((f) => /^\d\d_.*\.js$/.test(f)).sort();
const planeApp = planeParts.map((f) => read(PLANE, f).trim()).join('\n\n');
const planeHtml = fill(fill(read(PLANE, 'shell.html'), '/*APP*/', planeApp), '<!--SHARE-->\n', share('plane3d.html'));

// 문법이 틀리면 여기서 멈춘다. 있던 페이지는 둘 다 그대로 남는다
for (const [name, code] of [['index', app], ['plane3d', planeApp]]) {
  const tmp = path.join(os.tmpdir(), `osaka-sky-${name}-${process.pid}.mjs`);
  fs.writeFileSync(tmp, code);
  const ok = spawnSync(process.execPath, ['--check', tmp], { stdio: 'inherit' }).status === 0;
  fs.rmSync(tmp);
  if (!ok) {
    console.error(`${name}.html 에 문법 오류가 있어 만들지 않았습니다.`);
    process.exit(1);
  }
}

fs.writeFileSync(out, html);
fs.writeFileSync(planeOut, planeHtml);
console.log(
  `소스 ${parts.length}개, 땅 사진 ${count}장(가장 깊은 단계 ${
    Math.max(...Object.keys(list))
  }) → ${out} (${html.length.toLocaleString()}자)${
    site ? '' : '\n공개 주소가 아직 없습니다. 정해지면 site.json 에 적고 다시 만들어 주세요.'
  }`,
);
console.log(`소스 ${planeParts.length}개 → ${planeOut} (${planeHtml.length.toLocaleString()}자)`);
