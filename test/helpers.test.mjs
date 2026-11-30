// Unit tests for extension/helpers.js, loaded the way the extension loads it: as a plain script, whose
// function declarations become globals.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const context = vm.createContext({ URL });
vm.runInContext(readFileSync(new URL('../extension/helpers.js', import.meta.url), 'utf8'), context, { filename: 'helpers.js' });
const {
  hostOf,
  entriesOf,
  isExcluded,
  pageHostOf,
  listWithSite,
  listWithoutSite,
  parseSrcset,
  largestCandidate,
  isImageFileUrl,
  isVideoFileUrl,
  addSite,
  fullSizeUrls,
  fileNameFor,
  colorAlpha,
  placePopup,
  isWorthShowing,
  unturnedBox,
  turnInPlace,
  viewTransform,
  turnsOnceFlipped,
  similarSize,
  readableSize,
  panOffset,
  sideAway,
  isNear,
  speedOf,
  isPngData,
  hoverDelayOf,
  rebasedList,
  extensionForType,
  hasMediaExtension,
  withExtension,
  shortened,
  growTransform,
  turnTransform,
  sizeFactor,
  sizeLabel,
  formatBytes,
  formatTime,
  kindOfFile,
  seekTime,
  videoArrowMoves,
  nextAlong,
} = context;
// Objects made inside the context have its own Object prototype, which deepEqual tells apart.
const plain = (value) => JSON.parse(JSON.stringify(value));

test('hostOf keeps only the host name of an entry', () => {
  assert.equal(hostOf('  Example.com '), 'example.com');
  assert.equal(hostOf('https://www.example.com:8080/page?x=1#top'), 'www.example.com');
  assert.equal(hostOf('*.example.com'), 'example.com');
});

test('isExcluded matches a site and its subdomains, not look-alikes', () => {
  const list = 'example.com\nhttps://news.test/page, *.cdn.org';
  assert.equal(isExcluded(list, 'https://example.com/a'), true);
  assert.equal(isExcluded(list, 'https://img.example.com/a'), true);
  assert.equal(isExcluded(list, 'https://notexample.com/a'), false);
  assert.equal(isExcluded(list, 'http://news.test/other'), true);
  assert.equal(isExcluded(list, 'https://a.cdn.org/x'), true);
  assert.equal(isExcluded('', 'https://example.com/'), false);
  assert.equal(isExcluded(list, 'about:blank'), false);
  assert.equal(isExcluded(list, 'not a url'), false);
});

test('pageHostOf gives the host of web pages only', () => {
  assert.equal(pageHostOf('https://www.example.com/a?b'), 'www.example.com');
  assert.equal(pageHostOf('http://localhost:8766/test/'), 'localhost');
  assert.equal(pageHostOf('about:addons'), '');
  assert.equal(pageHostOf('file:///Users/someone/photo.jpg'), '');
  assert.equal(pageHostOf('moz-extension://abc/options.html'), '');
  assert.equal(pageHostOf(undefined), '');
});

test('the toolbar button adds the site of a page to the list, without www.', () => {
  assert.equal(listWithSite('', 'https://www.example.com/page'), 'example.com');
  assert.equal(listWithSite('a.org\n\n', 'https://news.example.com/'), 'a.org\nnews.example.com');
  assert.equal(listWithSite(undefined, 'https://example.com/'), 'example.com');
  // Already left alone, or not a web page: the list stays as it is.
  assert.equal(listWithSite('example.com', 'https://img.example.com/'), 'example.com');
  assert.equal(listWithSite('a.org', 'about:blank'), 'a.org');
  assert.equal(isExcluded(listWithSite('a.org', 'https://www.example.com/'), 'https://example.com/'), true);
});

test('the toolbar button, clicked again, takes off every entry that covers the page', () => {
  const list = 'a.org\nexample.com, https://www.example.com/page\n*.cdn.net';
  assert.equal(listWithoutSite(list, 'https://www.example.com/other'), 'a.org\n*.cdn.net');
  assert.equal(isExcluded(listWithoutSite(list, 'https://www.example.com/'), 'https://www.example.com/'), false);
  assert.equal(listWithoutSite(list, 'https://x.cdn.net/'), 'a.org\nexample.com\nhttps://www.example.com/page');
  assert.equal(listWithoutSite('', 'https://example.com/'), '');
});

test('parseSrcset reads width and density descriptors', () => {
  assert.deepEqual(plain(parseSrcset('a.jpg 200w, b.jpg 800w')), [
    { url: 'a.jpg', w: 200 },
    { url: 'b.jpg', w: 800 },
  ]);
  assert.deepEqual(plain(parseSrcset('a.jpg, b.jpg 2x,c.jpg 1.5x')), [{ url: 'a.jpg' }, { url: 'b.jpg', x: 2 }, { url: 'c.jpg', x: 1.5 }]);
});

test('parseSrcset keeps commas that are part of an address', () => {
  assert.deepEqual(plain(parseSrcset('https://res.cloudinary.com/x/image/upload/w_400,c_fill/p.jpg 400w, /w_800,c_fill/p.jpg 800w')), [
    { url: 'https://res.cloudinary.com/x/image/upload/w_400,c_fill/p.jpg', w: 400 },
    { url: '/w_800,c_fill/p.jpg', w: 800 },
  ]);
  assert.deepEqual(plain(parseSrcset('data:image/png;base64,iVBORw0KGgo= 1x, big.png 2x')), [
    { url: 'data:image/png;base64,iVBORw0KGgo=', x: 1 },
    { url: 'big.png', x: 2 },
  ]);
});

test('parseSrcset copes with odd spacing, trailing commas and empty input', () => {
  assert.deepEqual(plain(parseSrcset('  a.jpg   100w ,  b.jpg,,  c.jpg 300w  ')), [
    { url: 'a.jpg', w: 100 },
    { url: 'b.jpg' },
    { url: 'c.jpg', w: 300 },
  ]);
  assert.deepEqual(plain(parseSrcset('')), []);
  assert.deepEqual(plain(parseSrcset(null)), []);
  // Unknown descriptors are ignored; a comma inside parentheses doesn't end the candidate.
  assert.deepEqual(plain(parseSrcset('a.jpg 100w 50h, b.jpg future(1, 2) 200w')), [
    { url: 'a.jpg', w: 100 },
    { url: 'b.jpg', w: 200 },
  ]);
});

test('largestCandidate prefers width, then density', () => {
  assert.equal(largestCandidate(plain(parseSrcset('a 200w, b 1600w, c 800w'))).url, 'b');
  assert.equal(largestCandidate(plain(parseSrcset('a, b 3x, c 2x'))).url, 'b');
  // With both kinds, only candidates with a width compete.
  assert.equal(largestCandidate(plain(parseSrcset('a 3x, b 400w'))).url, 'b');
  assert.equal(largestCandidate([]), null);
});

test('isImageFileUrl goes by the extension of the path', () => {
  assert.equal(isImageFileUrl('https://example.com/photos/cat.JPG'), true);
  assert.equal(isImageFileUrl('https://example.com/cat.webp?w=200#x'), true);
  assert.equal(isImageFileUrl('http://example.com/a.svg'), true);
  assert.equal(isImageFileUrl('https://example.com/cat.jpg.html'), false);
  assert.equal(isImageFileUrl('https://example.com/gallery/'), false);
  assert.equal(isImageFileUrl('ftp://example.com/cat.jpg'), false);
  assert.equal(isImageFileUrl('nonsense'), false);
  assert.equal(isImageFileUrl('https://example.com/clip.mp4'), false);
});

test('isVideoFileUrl goes by the extension of the path, for the types Firefox plays', () => {
  assert.equal(isVideoFileUrl('https://example.com/clips/cat.MP4'), true);
  assert.equal(isVideoFileUrl('https://video.twimg.com/tweet_video/GaBcDeF.mp4?tag=12'), true);
  assert.equal(isVideoFileUrl('https://example.com/a.webm'), true);
  assert.equal(isVideoFileUrl('https://example.com/a.m4v'), true);
  assert.equal(isVideoFileUrl('https://example.com/a.ogv'), true);
  // GIFV is a page that plays a video, not a video; a site rule knows the file behind it.
  assert.equal(isVideoFileUrl('https://i.imgur.com/AbC.gifv'), false);
  assert.equal(isVideoFileUrl('https://example.com/cat.jpg'), false);
  assert.equal(isVideoFileUrl('blob:https://example.com/1234'), false);
  assert.equal(isVideoFileUrl('nonsense'), false);
});

// The real sites' rules are tried in sites.test.mjs; these made-up ones try the way they're run.
test('fullSizeUrls runs every rule that matches, in order, without repeats or unchanged addresses', () => {
  const small = /^https:\/\/a\.test\/small\/(\w+)\.jpg$/;
  addSite({
    name: 'A',
    larger: [
      [small, 'https://a.test/large/$1.jpg'],
      [small, (match, name) => 'https://a.test/original/' + name + '.png'],
    ],
  });
  addSite({
    name: 'B',
    larger: [
      [/^(https:\/\/a\.test\/)small\/(\w+\.jpg)$/, '$1large/$2'],
      [/^https:\/\/a\.test\/small\//, (match) => match],
    ],
  });
  addSite({ name: 'C, galleries only', gallery: () => null });
  assert.deepEqual(plain(fullSizeUrls('https://a.test/small/cat.jpg')), ['https://a.test/large/cat.jpg', 'https://a.test/original/cat.png']);
  assert.deepEqual(plain(fullSizeUrls('https://b.test/small/cat.jpg')), []);
  assert.deepEqual(plain(fullSizeUrls(undefined)), []);
});

test('fileNameFor names a saved image after its address', () => {
  assert.equal(fileNameFor('https://i.redd.it/abc123def.png'), 'abc123def.png');
  assert.equal(fileNameFor('https://preview.redd.it/my-setup-v0-x9y8.jpg?width=1080&format=pjpg&s=1'), 'my-setup-v0-x9y8.jpg');
  // X gives the type in ?format=, or after the name with its size: photo.jpg:large.
  assert.equal(fileNameFor('https://pbs.twimg.com/media/GaBcDeF?format=jpg&name=orig'), 'GaBcDeF.jpg');
  assert.equal(fileNameFor('https://pbs.twimg.com/media/GaBcDeF?format=webp&name=orig'), 'GaBcDeF.webp');
  assert.equal(fileNameFor('https://pbs.twimg.com/media/GaBcDeF.jpg:large'), 'GaBcDeF.jpg');
  assert.equal(fileNameFor('https://example.com/photos/sunset%20at%20sea.JPG?w=200'), 'sunset at sea.JPG');
});

test('fileNameFor leaves the name to Firefox when the address has none, and cleans odd characters', () => {
  assert.equal(fileNameFor('https://example.com/'), '');
  assert.equal(fileNameFor('https://example.com/image?id=4'), 'image');
  assert.equal(fileNameFor('not a url'), '');
  assert.equal(fileNameFor('https://example.com/a%3Cb%3E%22c%22.png'), 'a_b_c_.png');
  assert.equal(fileNameFor('https://example.com/..hidden.png'), 'hidden.png');
  const long = fileNameFor('https://example.com/' + 'x'.repeat(300) + '.png');
  assert.equal(long.length, 120);
  assert.ok(long.endsWith('.png'));
});

test("fileNameFor gives no name for data: and blob: addresses, and keeps names Firefox would refuse out", () => {
  assert.equal(fileNameFor('data:image/png;base64,iVBORw0KGgo='), '');
  assert.equal(fileNameFor('blob:https://example.com/8f1c2d3e-0000-4000-8000-000000000000'), '');
  // A no-break space and other kinds become plain spaces; direction marks and other invisible characters go.
  assert.equal(fileNameFor('https://example.com/a%C2%A0b%E2%80%83c.jpg'), 'a b c.jpg');
  assert.equal(fileNameFor('https://example.com/photo%E2%80%AEgpj.exe.png'), 'photogpj.exe.png');
  assert.equal(fileNameFor('https://example.com/zero%E2%80%8Bwidth%C2%85.png'), 'zerowidth_.png');
});

test('withExtension adds the type the server gives to a name without one', () => {
  assert.equal(extensionForType('image/jpeg'), 'jpg');
  assert.equal(extensionForType('Image/PNG; charset=binary'), 'png');
  assert.equal(extensionForType('image/svg+xml'), 'svg');
  assert.equal(extensionForType('video/mp4'), 'mp4');
  assert.equal(extensionForType('text/html'), '');
  assert.equal(extensionForType(''), '');
  assert.equal(withExtension('AbCdEf123=s0', 'image/webp'), 'AbCdEf123=s0.webp');
  assert.equal(withExtension('image', 'image/png'), 'image.png');
  // A name with its type already, a type that isn't an image's or video's, or no name: as they are.
  assert.equal(withExtension('photo.JPG', 'image/png'), 'photo.JPG');
  assert.equal(withExtension('clip.webm', 'video/webm'), 'clip.webm');
  assert.equal(withExtension('page', 'text/html'), 'page');
  assert.equal(withExtension('', 'image/png'), '');
  assert.ok(hasMediaExtension('a.avif') && hasMediaExtension('b.m4v') && !hasMediaExtension('c.pdf') && !hasMediaExtension(''));
});

test('a site to leave alone written with letters beyond a to z matches its pages', () => {
  assert.equal(hostOf('Bücher.de'), 'xn--bcher-kva.de');
  assert.equal(hostOf('https://www.bücher.de/page'), 'www.xn--bcher-kva.de');
  assert.ok(isExcluded('bücher.de', 'https://bücher.de/'));
  assert.ok(isExcluded('bücher.de', 'https://shop.xn--bcher-kva.de/'));
  assert.ok(isExcluded('xn--bcher-kva.de', 'https://bücher.de/'));
  assert.ok(!isExcluded('bücher.de', 'https://bucher.de/'));
});

test('rebasedList saves an edit on top of the changes made meanwhile elsewhere', () => {
  // Nothing changed elsewhere: the edit as it is, one per line, without repeats.
  assert.equal(rebasedList('a.example\nb.example', 'a.example, c.example c.example', 'a.example\nb.example'), 'a.example\nc.example');
  // Elsewhere, d.example went on and b.example came off, while the edit took a.example off and added e.example.
  assert.equal(rebasedList('a.example\nb.example\nc.example', 'b.example\nc.example\ne.example', 'a.example\nc.example\nd.example'), 'c.example\ne.example\nd.example');
  // An edit made before anything was shown keeps what's stored too.
  assert.equal(rebasedList('', 'x.example', 'a.example'), 'x.example\na.example');
  assert.equal(rebasedList('a.example', '', 'a.example\nb.example'), 'b.example');
});

test('colorAlpha reads the opacity of the colors getComputedStyle gives', () => {
  assert.equal(colorAlpha('rgb(255, 255, 255)'), 1);
  assert.equal(colorAlpha('rgba(0, 0, 0, 0)'), 0);
  assert.equal(colorAlpha('rgba(0, 0, 0, 0.3)'), 0.3);
  assert.equal(colorAlpha('rgb(1 2 3 / 25%)'), 0.25);
  // Newer syntaxes, which the browser doesn't turn into rgb().
  assert.equal(colorAlpha('oklch(0.98 0 0)'), 1);
  assert.equal(colorAlpha('oklch(0.98 0 0 / 0.4)'), 0.4);
  assert.equal(colorAlpha('color(display-p3 1 1 1)'), 1);
  assert.equal(colorAlpha('color(srgb 0.5 0.5 0.5 / 50%)'), 0.5);
  assert.equal(colorAlpha('lab(50 20 30 / none)'), 0);
  assert.equal(colorAlpha('transparent'), 0);
  assert.equal(colorAlpha(''), 0);
  assert.equal(colorAlpha(undefined), 0);
});

const view = { width: 1200, height: 800 };
const within = (box) => box.left >= 0 && box.top >= 0 && box.left + box.width <= view.width && box.top + box.height <= view.height;
const covers = (box, p) => p.x >= box.left && p.x < box.left + box.width && p.y >= box.top && p.y < box.top + box.height;

test('placePopup shows a small image at its own size, beside the pointer', () => {
  const pointer = { x: 300, y: 400 };
  const box = placePopup({ width: 400, height: 300 }, pointer, view);
  assert.equal(box.side, 'right');
  assert.equal(box.width, 400);
  assert.equal(box.height, 300);
  assert.equal(box.left, 316);
  assert.equal(box.top, 250);
  assert.ok(within(box) && !covers(box, pointer));
});

test('placePopup picks the side with the most room', () => {
  const nearRight = placePopup({ width: 1600, height: 1200 }, { x: 1100, y: 400 }, view);
  assert.equal(nearRight.side, 'left');
  assert.ok(within(nearRight) && !covers(nearRight, { x: 1100, y: 400 }));
  // A wide image fits better above or below.
  const wide = placePopup({ width: 2400, height: 600 }, { x: 600, y: 100 }, view);
  assert.equal(wide.side, 'below');
  assert.ok(within(wide));
  assert.equal(wide.top, 116);
});

test('placePopup takes a preferred side that shows the image nearly as large, and no other', () => {
  // A small image fits whole on either side: the left one, asked for, is taken over the right.
  const left = placePopup({ width: 400, height: 300 }, { x: 640, y: 400 }, view, null, 0, 'left');
  assert.equal(left.side, 'left');
  assert.equal(left.left + left.width, 640 - 16);
  // A large one near the left edge shows far smaller on the left: the right stays.
  assert.equal(placePopup({ width: 1600, height: 1200 }, { x: 300, y: 400 }, view, null, 0, 'left').side, 'right');
  // No preference: the right, as before.
  assert.equal(placePopup({ width: 400, height: 300 }, { x: 640, y: 400 }, view).side, 'right');
});

test('placePopup keeps the shape and stays inside the window near its edges', () => {
  const pointer = { x: 50, y: 790 };
  const box = placePopup({ width: 1000, height: 1000 }, pointer, view);
  assert.ok(within(box) && !covers(box, pointer));
  assert.ok(Math.abs(box.width - box.height) <= 1);
});

test('placePopup covers the window when no side has room enough', () => {
  // The pointer in the middle leaves each side under two thirds of what the whole window allows.
  const pointer = { x: 600, y: 400 };
  const box = placePopup({ width: 1600, height: 1200 }, pointer, view);
  assert.equal(box.side, 'cover');
  assert.ok(within(box));
  assert.equal(box.height, 784);
});

test("placePopup covers the window when only that shows the image clearly bigger than the page", () => {
  // A 730 px wide image on the page and a 1080 px original. With the pointer in the middle, the best side (below)
  // has room for 756 px, under 20% more than the page shows, while the whole window fits all 1080.
  const natural = { width: 1080, height: 608 };
  const shown = { width: 730, height: 411 };
  const wide = { width: 1440, height: 820 };
  const box = placePopup(natural, { x: 720, y: 370 }, wide, shown);
  assert.equal(box.side, 'cover');
  assert.equal(box.width, 1080);
  // Without the page's size to go by, the side with the most room is kept.
  const unsized = placePopup(natural, { x: 720, y: 370 }, wide);
  assert.equal(unsized.side, 'below');
  assert.equal(unsized.width, 756);
  // Wherever the pointer is on the image, the popup shows it clearly bigger.
  for (const x of [400, 720, 1040]) {
    for (const y of [180, 370, 560]) {
      const placed = placePopup(natural, { x, y }, wide, shown);
      assert.ok(isWorthShowing(placed, shown), `pointer at ${x},${y}: ${placed.side} ${placed.width}×${placed.height}`);
    }
  }
});

test('placePopup has nowhere to go in a window too small', () => {
  assert.equal(placePopup({ width: 100, height: 100 }, { x: 5, y: 5 }, { width: 10, height: 10 }), null);
});

test('placePopup keeps room under the popup, between it and the pointer when it goes above', () => {
  const view = { width: 1280, height: 800 };
  const under = 32;
  // Beside the pointer, a tall image is fitted shorter, and the room under it stays inside the window.
  const beside = placePopup({ width: 1000, height: 2000 }, { x: 200, y: 400 }, view, null, under);
  assert.equal(beside.side, 'right');
  assert.equal(beside.height, 800 - 16 - under);
  assert.ok(beside.top + beside.height + under <= 800 - 8);
  // Below the pointer, the same.
  const below = placePopup({ width: 2400, height: 1200 }, { x: 640, y: 100 }, view, null, under);
  assert.equal(below.side, 'below');
  assert.ok(below.top + below.height + under <= 800 - 8);
  // Above the pointer, the room is between the popup and the pointer.
  const above = placePopup({ width: 2400, height: 1200 }, { x: 640, y: 700 }, view, null, under);
  assert.equal(above.side, 'above');
  assert.equal(above.top + above.height + under, 700 - 16);
  // Covering the window, centered with the room counted in.
  const cover = placePopup({ width: 1600, height: 1200 }, { x: 600, y: 400 }, { width: 1200, height: 800 }, null, under);
  assert.equal(cover.side, 'cover');
  assert.equal(cover.height, 800 - 16 - under);
  assert.equal(cover.top, Math.round((800 - under - cover.height) / 2));
  // Without room asked for, nothing changes.
  assert.deepEqual(plain(placePopup({ width: 1000, height: 2000 }, { x: 200, y: 400 }, view, null, 0)), plain(placePopup({ width: 1000, height: 2000 }, { x: 200, y: 400 }, view)));
});

test('isWorthShowing wants the popup clearly bigger than the page shows it', () => {
  assert.equal(isWorthShowing({ width: 400, height: 300 }, { width: 200, height: 150 }), true);
  assert.equal(isWorthShowing({ width: 210, height: 160 }, { width: 200, height: 150 }), false);
  // A square crop of a wide image: the popup is much wider.
  assert.equal(isWorthShowing({ width: 450, height: 150 }, { width: 150, height: 150 }), true);
  // Nothing on the page to compare with, as for a text link.
  assert.equal(isWorthShowing({ width: 100, height: 100 }, null), true);
});

test('unturnedBox swaps the sides for a quarter turn, keeping the middle', () => {
  const box = { left: 0, top: 0, width: 400, height: 300 };
  assert.deepEqual(plain(unturnedBox(box, 1)), { left: 50, top: -50, width: 300, height: 400 });
  assert.deepEqual(plain(unturnedBox(box, 3)), { left: 50, top: -50, width: 300, height: 400 });
  assert.deepEqual(plain(unturnedBox(box, 2)), box);
  assert.deepEqual(plain(unturnedBox(box, 0)), box);
  // At actual size, the part of the window the turned image takes: off the window's left and top.
  assert.deepEqual(plain(unturnedBox({ left: -200, top: -800, width: 1200, height: 1600 }, 1)), { left: -400, top: -600, width: 1600, height: 1200 });
});

test('turnInPlace turns the popup about its middle, keeping its size', () => {
  const view = { width: 1200, height: 800 };
  const box = { left: 300, top: 200, width: 400, height: 300 };
  assert.deepEqual(plain(turnInPlace(box, 1, view)), { left: 350, top: 150, width: 300, height: 400 });
  assert.deepEqual(plain(turnInPlace(box, 3, view)), { left: 350, top: 150, width: 300, height: 400 });
  // A half turn, and four, leave it as it was.
  assert.deepEqual(plain(turnInPlace(box, 2, view)), box);
  assert.deepEqual(plain(turnInPlace(box, 0, view)), box);
});

test('turnInPlace shrinks the popup to fit the window, and moves it only to stay inside', () => {
  const view = { width: 1200, height: 800 };
  // Wide and filling the window's width: turned, it's too tall, so it shrinks, keeping its shape and middle.
  const wide = { left: 8, top: 175, width: 1184, height: 450 };
  const turned = turnInPlace(wide, 1, view);
  assert.equal(turned.height, 784);
  assert.ok(Math.abs(turned.width - (784 * 450) / 1184) <= 1);
  assert.equal(turned.top, 8);
  assert.ok(Math.abs(turned.left + turned.width / 2 - 600) <= 1);
  // Near the window's right edge: moved left, just inside.
  const edge = turnInPlace({ left: 1000, top: 300, width: 192, height: 300 }, 1, view);
  assert.equal(edge.left + edge.width, 1200 - 8);
  assert.equal(edge.width, 300);
  assert.equal(edge.top, 354);
  // With room kept below for the line of keys.
  const low = turnInPlace({ left: 100, top: 500, width: 400, height: 292 }, 1, view, 32);
  assert.ok(low.top + low.height + 32 <= 800 - 8);
});

test('hoverDelayOf gives the wait for each choice, and the usual one for anything else', () => {
  assert.equal(hoverDelayOf('short'), 100);
  assert.equal(hoverDelayOf('normal'), 300);
  assert.equal(hoverDelayOf('long'), 700);
  for (const other of [undefined, '', 'slow', 'constructor', 500]) assert.equal(hoverDelayOf(other), 300);
});

test('viewTransform mirrors first, then turns', () => {
  assert.equal(viewTransform(0, false), 'none');
  assert.equal(viewTransform(1, false), 'rotate(0.25turn)');
  assert.equal(viewTransform(0, true), 'scaleX(-1)');
  // CSS applies the last step first.
  assert.equal(viewTransform(3, true), 'rotate(0.75turn) scaleX(-1)');
});

test('turnsOnceFlipped mirrors what is shown left to right on the screen, however it was turned', () => {
  // What viewTransform shows, as a matrix on the screen (y down, so a positive angle turns clockwise).
  const times = (a, b) =>
    [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3]].map((n) => n || 0);
  const turn = (quarters) => [[1, 0, 0, 1], [0, -1, 1, 0], [-1, 0, 0, -1], [0, 1, -1, 0]][quarters];
  const mirror = [-1, 0, 0, 1];
  const shown = (turns, flipped) => (flipped ? times(turn(turns), mirror) : turn(turns));
  for (const flipped of [false, true]) {
    for (let turns = 0; turns < 4; turns++) {
      // F mirrors the screen's view, and R then still turns it clockwise on the screen.
      assert.deepEqual(shown(turnsOnceFlipped(turns), !flipped), times(mirror, shown(turns, flipped)));
      assert.deepEqual(shown((turnsOnceFlipped(turns) + 1) % 4, !flipped), times(turn(1), times(mirror, shown(turns, flipped))));
    }
  }
});

test('entriesOf reads a list of sites one per line, or separated by spaces or commas', () => {
  assert.deepEqual(plain(entriesOf(' example.com,news.example.org\n\nhttps://other.net/page  *.wiki.org ')), [
    'example.com',
    'news.example.org',
    'https://other.net/page',
    '*.wiki.org',
  ]);
  assert.deepEqual(plain(entriesOf('')), []);
  assert.deepEqual(plain(entriesOf(undefined)), []);
});

test("isPngData knows a PNG by its first bytes, whatever it's called", () => {
  assert.equal(isPngData(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0])), true);
  // A JPEG, and a file too short to tell.
  assert.equal(isPngData(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0])), false);
  assert.equal(isPngData(Uint8Array.from([0x89, 0x50])), false);
});

test('shortened cuts a long name from the middle, keeping its end and type', () => {
  assert.equal(shortened('photo.jpg', 40), 'photo.jpg');
  assert.equal(shortened('a-very-long-file-name-from-somewhere-on-the-web.jpeg', 21), 'a-very-lon…e-web.jpeg');
  assert.equal(shortened('a-very-long-file-name-from-somewhere-on-the-web.jpeg', 21).length, 21);
  // Letters beyond one UTF-16 unit aren't split.
  assert.equal(shortened('😀😀😀😀😀😀😀😀😀😀', 5), '😀😀…😀😀');
});

test('growTransform fits the popup inside the thumbnail, on its middle; turnTransform turns it back onto where it was', () => {
  // A 800 × 600 popup at (300, 100), from a 200 × 100 thumbnail at (40, 60): half as tall, so 1/6 of the popup.
  assert.equal(growTransform({ left: 40, top: 60, width: 200, height: 100 }, { left: 300, top: 100, width: 800, height: 600 }), 'translate(-560.0px, -290.0px) scale(0.1667)');
  assert.equal(growTransform({ left: 0, top: 0, width: 0, height: 0 }, { left: 0, top: 0, width: 10, height: 10 }), '');
  assert.equal(growTransform(null, { left: 0, top: 0, width: 10, height: 10 }), '');
  // Turned in place, it starts a quarter turn back, at the same size.
  assert.equal(turnTransform({ left: 100, top: 200, width: 800, height: 600 }, { left: 200, top: 100, width: 600, height: 800 }), 'translate(0.0px, 0.0px) rotate(-0.25turn) scale(1.0000)');
  // Shrunk to fit the window when turned, it starts bigger.
  assert.equal(turnTransform({ left: 0, top: 0, width: 800, height: 400 }, { left: 300, top: 0, width: 200, height: 400 }), 'translate(0.0px, 0.0px) rotate(-0.25turn) scale(2.0000)');
});

test('sizeFactor compares with the thumbnail file, or as shown on a sharper screen, and sizeLabel says it', () => {
  assert.equal(sizeFactor({ width: 1600, height: 1200 }, { width: 400, height: 300 }, { width: 200, height: 150 }, 2), 4);
  assert.equal(sizeFactor({ width: 1600, height: 1200 }, null, { width: 200, height: 150 }, 2), 4);
  // Cut to a square on the page: as much bigger as its height grew.
  assert.equal(sizeFactor({ width: 1600, height: 1000 }, null, { width: 250, height: 250 }), 4);
  assert.equal(sizeFactor({ width: 1600, height: 1000 }, null, null), 0);
  assert.equal(sizeLabel({ width: 1600, height: 1200 }, 4), '1600 × 1200 · 4× larger');
  assert.equal(sizeLabel({ width: 1600, height: 1200 }, 3.33), '1600 × 1200 · 3.3× larger');
  assert.equal(sizeLabel({ width: 4000, height: 3000 }, 12.6), '4000 × 3000 · 13× larger');
  assert.equal(sizeLabel({ width: 640, height: 480 }, 1.1), '640 × 480');
  assert.equal(sizeLabel({ width: 640, height: 480 }, 0), '640 × 480');
});

test('formatBytes and formatTime read as people say them', () => {
  assert.deepEqual([0, 640, 1000, 8200, 820000, 999960, 2400000, 3.2e9].map(formatBytes), ['', '640 bytes', '1 KB', '8.2 KB', '820 KB', '1 MB', '2.4 MB', '3.2 GB']);
  assert.deepEqual([0, 7.9, 65, 754, 3723, NaN].map(formatTime), ['0:00', '0:07', '1:05', '12:34', '1:02:03', '0:00']);
});

test('kindOfFile names the type from the file name, or a data: address', () => {
  assert.equal(kindOfFile('https://example.com/a/photo.jpeg?w=10'), 'JPEG');
  assert.equal(kindOfFile('https://example.com/clip.webm'), 'WEBM');
  assert.equal(kindOfFile('https://pbs.twimg.com/media/AbC?format=png&name=orig'), 'PNG');
  assert.equal(kindOfFile('data:image/svg+xml;base64,PHN2Zz4='), 'SVG');
  assert.equal(kindOfFile('https://lh3.googleusercontent.com/AbCd=s0'), '');
  assert.equal(kindOfFile('blob:https://example.com/1234'), '');
});

test('seekTime stays between the start and just before the end', () => {
  assert.equal(seekTime(10, 5, 60), 15);
  assert.equal(seekTime(2, -5, 60), 0);
  assert.equal(seekTime(58, 5, 60), 59.75);
  assert.equal(seekTime(10, 5, NaN), 15);
  assert.equal(seekTime(10, 5, Infinity), 15);
});

test('in a video, ← → skip, and go to the next or previous image near its ends', () => {
  // A minute long, skipping 5 seconds.
  assert.equal(videoArrowMoves(10, 60, 1, 5, false), false);
  assert.equal(videoArrowMoves(55, 60, 1, 5, false), false);
  assert.equal(videoArrowMoves(55.5, 60, 1, 5, false), true);
  assert.equal(videoArrowMoves(60, 60, 1, 5, false), true);
  // Once it has played to its end, even if it has started again since, → goes on.
  assert.equal(videoArrowMoves(1, 60, 1, 5, true), true);
  assert.equal(videoArrowMoves(10, 60, -1, 5, false), false);
  assert.equal(videoArrowMoves(5, 60, -1, 5, false), false);
  assert.equal(videoArrowMoves(4.9, 60, -1, 5, true), true);
  // A clip shorter than a skip: always.
  assert.equal(videoArrowMoves(0, 3, 1, 5, false), true);
  assert.equal(videoArrowMoves(2, 3, -1, 5, false), true);
  // A live stream, or one whose length isn't known yet, can't skip.
  assert.equal(videoArrowMoves(10, Infinity, 1, 5, false), true);
  assert.equal(videoArrowMoves(10, NaN, -1, 5, false), true);
});

test('the next thumbnail along is the one about as far again the way the pointer came', () => {
  const square = (left, top) => ({ left, top, width: 100, height: 100 });
  const row = [square(0, 0), square(120, 0), square(240, 0), square(120, 120)];
  // From the first to the second: the third.
  assert.equal(nextAlong({ x: 50, y: 50 }, { x: 170, y: 50 }, row), 2);
  // Back from the third to the second: the first.
  assert.equal(nextAlong({ x: 290, y: 50 }, { x: 170, y: 50 }, row), 0);
  // Down from the second: nothing below the one under it.
  assert.equal(nextAlong({ x: 170, y: 50 }, { x: 170, y: 170 }, row), -1);
  // A row of thumbnails of different widths: near enough.
  assert.equal(nextAlong({ x: 50, y: 50 }, { x: 170, y: 50 }, [square(0, 0), square(120, 0), { left: 250, top: 0, width: 160, height: 100 }]), 2);
  // Too far on, or not moving, or not there: none.
  assert.equal(nextAlong({ x: 50, y: 50 }, { x: 170, y: 50 }, [square(400, 0)]), -1);
  assert.equal(nextAlong({ x: 50, y: 50 }, { x: 50, y: 50 }, row), -1);
  assert.equal(nextAlong({ x: 50, y: 50 }, { x: 170, y: 50 }, [null, square(240, 0)]), 1);
});

test('two images are alike in size when neither side is more than twice the other', () => {
  assert.equal(similarSize({ width: 500, height: 280 }, { width: 250, height: 140 }), true);
  assert.equal(similarSize({ width: 500, height: 280 }, { width: 40, height: 40 }), false);
  assert.equal(similarSize({ width: 200, height: 150 }, { width: 500, height: 150 }), false);
  assert.equal(similarSize({ width: 200, height: 150 }, { width: 500, height: 150 }, 3), true);
  assert.equal(similarSize(null, { width: 10, height: 10 }), false);
  assert.equal(similarSize({ width: 0, height: 10 }, { width: 10, height: 10 }), false);
});

test('a tall image too narrow to read whole is placed half as tall again as it is wide', () => {
  // A phone screenshot, fitted whole at 160 of its 1170 px.
  assert.deepEqual(plain(readableSize({ width: 1170, height: 5000 }, { width: 160, height: 684 })), { width: 1170, height: 1755 });
  // Not tall enough, or wide enough whole.
  assert.equal(readableSize({ width: 1000, height: 1800 }, { width: 200, height: 360 }), null);
  assert.equal(readableSize({ width: 400, height: 1200 }, { width: 250, height: 750 }), null);
  assert.equal(readableSize({ width: 0, height: 100 }, null), null);
});

test('a tall image moves up as the pointer moves down its thumbnail', () => {
  const natural = { width: 600, height: 3000 };
  const rect = { top: 100, height: 300 };
  // Shown 300 wide, it's 1500 tall: 1100 more than a popup 400 tall.
  assert.equal(panOffset(natural, 300, 400, 100, rect), 0);
  assert.equal(panOffset(natural, 300, 400, 130, rect), 0);
  assert.equal(panOffset(natural, 300, 400, 250, rect), -550);
  assert.equal(panOffset(natural, 300, 400, 370, rect), -1100);
  assert.equal(panOffset(natural, 300, 400, 900, rect), -1100);
  // All of it in view, or no thumbnail to go by.
  assert.equal(panOffset(natural, 60, 400, 250, rect), 0);
  assert.equal(panOffset(natural, 300, 400, 250, null), 0);
});

test('moving on along a row, the next popup goes on the side the pointer is moving away from', () => {
  assert.equal(sideAway({ x: 100, y: 300 }, { x: 260, y: 305 }, 'right'), 'left');
  assert.equal(sideAway({ x: 260, y: 300 }, { x: 100, y: 290 }, 'left'), 'right');
  // Down a column, or barely moving, it stays where it was, if that was beside the pointer.
  assert.equal(sideAway({ x: 100, y: 100 }, { x: 110, y: 260 }, 'right'), 'right');
  assert.equal(sideAway({ x: 100, y: 100 }, { x: 104, y: 100 }, 'left'), 'left');
  assert.equal(sideAway({ x: 100, y: 100 }, { x: 110, y: 260 }, 'below'), null);
  assert.equal(sideAway(null, { x: 100, y: 100 }, null), null);
});

test('a point is near a box on it or within the margin past its edges', () => {
  const rect = { left: 100, top: 100, right: 160, bottom: 400 };
  assert.equal(isNear(rect, { x: 130, y: 200 }, 12), true);
  assert.equal(isNear(rect, { x: 170, y: 200 }, 12), true);
  assert.equal(isNear(rect, { x: 130, y: 410 }, 12), true);
  assert.equal(isNear(rect, { x: 175, y: 200 }, 12), false);
  assert.equal(isNear(null, { x: 130, y: 200 }, 12), false);
});

test("the pointer's speed comes from its last moves", () => {
  const moves = [
    { x: 0, y: 0, t: 0 },
    { x: 10, y: 0, t: 16 },
    { x: 40, y: 0, t: 32 },
    { x: 100, y: 0, t: 48 },
  ];
  // Over the last 80 ms: 100 px in 48 ms.
  assert.equal(speedOf(moves, 48).toFixed(2), (100 / 48).toFixed(2));
  // Over the last 20 ms, only the latest is in them: from the one before, 60 px in 16 ms.
  assert.equal(speedOf(moves, 48, 20), 60 / 16);
  // A move after a long rest is slow.
  assert.ok(speedOf([{ x: 0, y: 0, t: 0 }, { x: 30, y: 0, t: 1000 }], 1000) < 0.1);
  // Back and forth, ending where it started, is still fast: 3 × 100 px in 48 ms.
  const wobble = [
    { x: 0, y: 0, t: 0 },
    { x: 100, y: 0, t: 16 },
    { x: 0, y: 0, t: 32 },
    { x: 100, y: 0, t: 48 },
  ];
  assert.equal(speedOf(wobble, 48), 300 / 48);
  assert.equal(speedOf([{ x: 0, y: 0, t: 0 }], 0), 0);
  assert.equal(speedOf([], 0), 0);
});
