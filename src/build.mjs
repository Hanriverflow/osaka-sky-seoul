// 소스를 합쳐 index.html 하나로 만든다:  node src/build.mjs [다른 출력 경로]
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
const parts = fs.readdirSync(here).filter((f) => /^\d\d_.*\.js$/.test(f)).sort();
let app = parts.map((f) => read(here, f).trim()).join('\n\n');
app = fill(app, '/*BLUENOISE*/', read(here, 'bluenoise.b64').trim());
app = fill(app, '/*MAP_LIST*/', JSON.stringify(list));
app = fill(app, '/*SITE*/', site);
let html = fill(fill(read(here, 'shell.html'), '/*FLIGHT_CORE*/', read(here, 'flight.js').trim()), '/*APP*/', app);
html = fill(
  html,
  '<!--SHARE-->\n',
  site
    ? `<meta property="og:url" content="${site}">\n<meta property="og:image" content="${site}assets/share.jpg">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<link rel="canonical" href="${site}">\n`
    : '',
);

// 문법이 틀리면 여기서 멈춘다. 있던 index.html 은 그대로 남는다
const tmp = path.join(os.tmpdir(), `osaka-sky-${process.pid}.mjs`);
fs.writeFileSync(tmp, app);
const ok = spawnSync(process.execPath, ['--check', tmp], { stdio: 'inherit' }).status === 0;
fs.rmSync(tmp);
if (!ok) {
  console.error('문법 오류가 있어 만들지 않았습니다.');
  process.exit(1);
}

fs.writeFileSync(out, html);
console.log(
  `소스 ${parts.length}개, 땅 사진 ${count}장(가장 깊은 단계 ${
    Math.max(...Object.keys(list))
  }) → ${out} (${html.length.toLocaleString()}자)${
    site ? '' : '\n공개 주소가 아직 없습니다. 정해지면 site.json 에 적고 다시 만들어 주세요.'
  }`,
);
