// 이 폴더를 http://localhost:8080 으로 연다:  node tests/serve.mjs [번호]
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.json': 'application/json',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

// 깃허브 페이지처럼 다른 곳에서 연 선물 파일도 그림을 읽을 수 있게 한다(Access-Control-Allow-Origin)
export const serve = (port) =>
  new Promise((ok, no) => {
    const server = http.createServer((q, r) => {
      const file = path.join(
        root,
        path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/\/$/, '/index.html'),
      );
      fs.readFile(file, (e, b) => {
        if (e || !file.startsWith(root)) {
          r.writeHead(404, { 'access-control-allow-origin': '*' }).end();
          return;
        }
        r.writeHead(200, {
          'content-type': TYPES[path.extname(file)] || 'application/octet-stream',
          'access-control-allow-origin': '*',
          'cache-control': 'no-store',
        }).end(b);
      });
    });
    server.on('error', no);
    server.listen(port, '127.0.0.1', () => ok({ server, url: `http://localhost:${server.address().port}/` }));
  });
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { url } = await serve(+process.argv[2] || 8080);
  console.log(`${url} 에서 열려 있습니다. 끝내려면 Ctrl+C`);
}
