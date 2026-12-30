// Minimal static server for the test page: npm run serve, then open
// http://127.0.0.1:8766/test/test-page.html
import { createServer } from 'node:http';
import { readFile, realpath } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const port = Number(process.env.PORT) || 8766;
const hostname = process.env.HOST || '127.0.0.1';
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
};
// Only the extension and the test files. The rest of the repo (.git, local notes, node_modules) stays private.
const isServed = (file) => /^(extension|test)[/\\]/.test(file) && !file.split(/[/\\]/).some((part) => part.startsWith('.'));

// Sends `part`, which starts at byte `start` of its file. With ?first=20000&after=1500 in the address, the file's first
// 20,000 bytes go at once, and the rest 1.5 seconds later, as from a slow site.
function send(res, part, start, query) {
  const first = Number(query.get('first'));
  const now = first > 0 ? Math.max(0, first - start) : part.length;
  if (now >= part.length) {
    res.end(part);
    return;
  }
  if (now) res.write(part.subarray(0, now));
  setTimeout(() => res.end(part.subarray(now)), Number(query.get('after')) || 0);
}

createServer(async (req, res) => {
  let path = '';
  let query = new URLSearchParams();
  try {
    const url = new URL(req.url, 'http://x');
    query = url.searchParams;
    path = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
  } catch (err) {
    res.writeHead(400, { 'content-type': 'text/plain' }).end('Bad request');
    return;
  }
  const file = path || 'test/test-page.html';
  try {
    if (!isServed(file)) throw new Error('not served');
    const body = await readFile(join(root, file));
    // A link without a file extension (test/images/clip-no-extension) is served as the file it points to, as a
    // site would serve a video at such an address.
    const real = await realpath(join(root, file));
    const headers = { 'content-type': types[extname(real)] || 'application/octet-stream', 'cache-control': 'no-store', 'accept-ranges': 'bytes' };
    // A part of the file, as a video asks for to seek: served whole, it only plays from the start.
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (range && (range[1] || range[2])) {
      const size = body.length;
      const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
      const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
      if (start > end) {
        res.writeHead(416, { 'content-range': `bytes */${size}` }).end();
        return;
      }
      res.writeHead(206, { ...headers, 'content-range': `bytes ${start}-${end}/${size}` });
      send(res, body.subarray(start, end + 1), start, query);
      return;
    }
    res.writeHead(200, headers);
    send(res, body, 0, query);
  } catch (err) {
    res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
  }
}).listen(port, hostname, () => console.log(`Serving on http://127.0.0.1:${port}/test/test-page.html`));
