// "Run checks" on the test page: hovers each card with synthetic mouse events, which Largitude goes by on this page
// alone, loaded for testing, and lists what the popup showed. The results also go to window.largitudeChecks.
(() => {
  const DELAY = 300; // Largitude's hover delay, with "Wait before showing" at Normal
  const WARM_FOR = 1000; // how long after a popup closes the next image opens at once
  const WARM_DELAY = 90; // how long the pointer rests on the next image then before it opens
  const GRACE_MS = 150; // how long the popup stays as the pointer leaves its thumbnail
  const WHEEL_SETTLE = 150; // its pause that ends a wheel gesture
  // The wheel turned for the next image: the way that scrolls the page down.
  const NEXT = 120;
  const REVERSED = 'if "Reverse the mouse wheel in galleries" is on in Largitude\'s settings, turn it off for the checks';
  const WAIT = 'if "Wait before showing" isn\'t Normal in Largitude\'s settings, set it to Normal for the checks';
  const standalone = new URLSearchParams(location.search).has('standalone');
  // Whether Largitude goes by the checks' events here (background.js's isTesting). Elsewhere, only checkFakes runs.
  const believed = standalone || location.origin === 'http://127.0.0.1:8766';
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // With ?standalone, Largitude's scripts run in the page, so the animations they start can be seen: each element
  // animated, with its keyframes, from the latest.
  const animated = [];
  if (standalone) {
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (keyframes, options) {
      animated.unshift({ el: this, keyframes: JSON.stringify(keyframes) });
      return animate.call(this, keyframes, options);
    };
  }
  // The popup put where it's going at once: whatever it's in the middle of, growing, turning or sliding, finished.
  // A page out of sight may not move its animations on at all.
  function settled(doc) {
    const host = doc.querySelector('largitude-popup');
    if (!host) return;
    [host, ...host.shadowRoot.querySelectorAll('*')].forEach((el) =>
      el.getAnimations().forEach((animation) => animation.effect.getComputedTiming().iterations !== Infinity && animation.finish())
    );
  }
  // The transforms the popup is given while `act` runs and for a moment after: each it starts from or moves to.
  async function transformsDuring(act) {
    const host = document.querySelector('largitude-popup');
    const seen = [];
    const take = (style) => {
      const match = /(?:^|;)\s*transform:\s*([^;!]+)/.exec(style || '');
      if (match && seen[seen.length - 1] !== match[1].trim()) seen.push(match[1].trim());
    };
    const observer = host && new MutationObserver((records) => records.forEach((record) => take(record.oldValue)));
    if (host) observer.observe(host, { attributes: true, attributeFilter: ['style'], attributeOldValue: true });
    await act();
    await wait(50);
    if (observer) observer.disconnect();
    if (host) take(host.getAttribute('style'));
    return seen;
  }
  // The style attribute of the popup's box, as it was before each change while `act` runs, and as it is after.
  async function stylesDuring(act) {
    const host = document.querySelector('largitude-popup');
    const seen = [];
    const observer = host && new MutationObserver((records) => records.forEach((record) => seen.push(record.oldValue || '')));
    if (host) observer.observe(host, { attributes: true, attributeFilter: ['style'], attributeOldValue: true });
    await act();
    await wait(50);
    if (observer) observer.disconnect();
    if (host) seen.push(host.getAttribute('style') || '');
    return seen;
  }
  // A frame passing: Largitude looks under the pointer once a frame, before this.
  const frame = (doc = document) => new Promise((resolve) => doc.defaultView.requestAnimationFrame(() => resolve()));
  const results = document.getElementById('results');
  const lines = [];

  async function until(test, ms) {
    for (const end = Date.now() + ms; ; await wait(25)) {
      const value = test();
      if (value || Date.now() > end) return value;
    }
  }

  function report(ok, name, detail) {
    lines.push({ ok, name, detail });
    const line = document.createElement('div');
    line.className = ok ? 'pass' : 'fail';
    line.textContent = (ok ? 'PASS ' : 'FAIL ') + name + (!ok && detail ? ' — ' + detail : '');
    results.append(line);
    results.scrollTop = results.scrollHeight;
  }

  // What Largitude shows in a document: whether the popup is open, the file name of the full image or video in
  // it, the gallery counter ("2 / 3"), any note ("Saved"), where it is, the video, the line of keys under it and
  // the panel of keys ? opens. The popup's box comes first in its shadow root, then the line and the panel; in the
  // box, the thumbnail standing in for the full image comes first, the full image or video last.
  function popupIn(doc) {
    const host = doc.querySelector('largitude-popup');
    // Fading out (opacity 0), it counts as closed.
    if (!host || host.style.display === 'none' || host.style.opacity === '0' || !host.matches(':popover-open')) return { open: false };
    const [stage, hint, keys, info, aside] = host.shadowRoot.children;
    const children = [...stage.children];
    const media = children.filter((el) => el.localName === 'img' || el.localName === 'video');
    const full = media.length > 1 ? media[media.length - 1] : null;
    const src = full && full.style.display !== 'none' ? full.src.split('/').pop() : '';
    // Under a popup too small for them, the size, that it's loading and notes are in the place of the line of keys.
    const shown = (test) => [...children, aside].find((el) => el.style.display !== 'none' && test(el.textContent));
    const counter = shown((text) => /^\d+ \/ \d+$/.test(text));
    // The image's size, in the corner for a moment once it opens, and a note.
    const size = shown((text) => /^\d+ × \d+/.test(text));
    const toast = children[children.length - 1];
    const loading = shown((text) => /^Loading/.test(text));
    const note = shown((text) => /[a-z]/i.test(text) && !/^\d+ × \d+|^Loading/.test(text));
    // Where the popup is placed, which is where it is once it has grown or turned into place.
    const px = (side) => parseFloat(host.style.getPropertyValue(side)) || 0;
    const box = { left: px('left'), top: px('top'), width: px('width'), height: px('height') };
    Object.assign(box, { right: box.left + box.width, bottom: box.top + box.height });
    return {
      open: true,
      src,
      counter: counter ? counter.textContent : '',
      note: note ? note.textContent : '',
      size: size ? size.textContent : '',
      loading: loading ? loading.textContent : '',
      // The note at the bottom, whatever it says: "0:05 / 0:42" too.
      toast: toast.style.display !== 'none' ? toast.textContent : '',
      box,
      full,
      video: full && full.localName === 'video' ? full : null,
      hint: hint.style.display !== 'none' ? hint.textContent : '',
      hintBox: hint.getBoundingClientRect(),
      hintSeen: hint.style.display !== 'none' && hint.style.opacity !== '0',
      under: aside.style.display !== 'none' ? aside.textContent : '',
      underBox: aside.getBoundingClientRect(),
      keys: keys.style.display !== 'none' ? keys : null,
      info: info && info.style.display !== 'none' ? info : null,
      stage,
      // A video's corner, with its icons, and a gallery's dots.
      videoState: children.find((el) => el.querySelector('svg')),
      dots: children.find((el) => el.firstElementChild && el.firstElementChild.localName === 'span' && !el.textContent),
    };
  }

  function moveTo(doc, x, y, keys = {}) {
    const view = doc.defaultView;
    const target = doc.elementFromPoint(x, y) || doc.documentElement;
    target.dispatchEvent(new view.MouseEvent('mousemove', { clientX: x, clientY: y, bubbles: true, composed: true, view, ...keys }));
    return { x, y };
  }

  async function hover(doc, el) {
    el.scrollIntoView({ block: 'center' });
    await wait(100); // the scroll closes any popup first
    const rect = el.getBoundingClientRect();
    return moveTo(doc, Math.round(rect.left + rect.width / 2), Math.round(rect.top + rect.height / 2));
  }

  // The top left corner is page margin: nothing to show there. Largitude looks at where the pointer is once a
  // frame, so a frame passes too, or a move straight back would be the only one it sees.
  async function away(doc) {
    moveTo(doc, 2, 2);
    await new Promise((resolve) => doc.defaultView.requestAnimationFrame(() => resolve()));
    await until(() => !popupIn(doc).open, 1000);
  }

  // Off any image for long enough that the next one opens after the whole wait, not at once as just after a popup.
  async function afresh() {
    await away(document);
    await wait(WARM_FOR + 100);
  }

  // The popup of `el`, opened afresh and with its image in it, loaded or not. Answers with where the pointer is.
  async function openOn(el) {
    await afresh();
    const point = await hover(document, el);
    await until(() => popupIn(document).open && popupIn(document).full, 3000);
    return point;
  }

  // Something for the page to show at its end, until the check that made it removes it.
  function addBox(html) {
    const box = document.createElement('div');
    box.innerHTML = html;
    document.body.append(box);
    return box;
  }

  // The popup once it shows what `test` asks for, or null after a few seconds.
  const showing = (test) =>
    until(() => {
      const popup = popupIn(document);
      return popup.open && test(popup) ? popup : null;
    }, 3000);

  // The same, once a key pressed has moved it on, without the key reaching the page.
  async function step(key, test) {
    settled(document);
    const reached = pressReaches(key);
    return !reached && (await showing(test));
  }

  // The popup is inside the window and, unless it covers the window, beside the pointer rather than on it.
  function placement(doc, box, point) {
    const view = doc.documentElement;
    if (box.left < 0 || box.top < 0 || box.right > view.clientWidth + 1 || box.bottom > view.clientHeight + 1) {
      return 'it goes past the window';
    }
    const covers = point.x >= box.left && point.x < box.right && point.y >= box.top && point.y < box.bottom;
    const whole = box.width >= view.clientWidth * 0.6 || box.height >= view.clientHeight * 0.6;
    return covers && !whole ? 'it covers the pointer' : '';
  }

  // A gallery card: the hovered image opens with its counter, ← goes back to the first, → and the wheel go on to
  // the last, and past the last the wheel is left to the page. The page gets neither the keys nor the wheel.
  async function checkGallery(card) {
    const name = card.querySelector('h2').textContent;
    const files = card.dataset.gallery.split(' ');
    const last = files.length - 1;
    const el = card.querySelector('.target');
    const label = (i) => `${files[i]} as ${i + 1} / ${files.length}`;
    const showing = (i) => {
      const popup = popupIn(document);
      return popup.open && popup.src === files[i] && popup.counter === `${i + 1} / ${files.length}`;
    };
    const describe = () => {
      const popup = popupIn(document);
      return popup.open ? `it showed ${popup.src || 'no image yet'} as ${popup.counter || 'no counter'}` : 'nothing showed';
    };
    // Each returns whether Largitude kept the event from the page.
    const key = (name) => !document.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
    const wheel = (deltaY) =>
      !el.dispatchEvent(new WheelEvent('wheel', { deltaY, deltaMode: 0, bubbles: true, cancelable: true, clientX: point.x, clientY: point.y }));

    await away(document);
    const point = await hover(document, el);
    let at = Number(card.dataset.start) - 1;
    const opened = await until(() => showing(at), 3000);
    report(opened, `${name}: shows ${label(at)}`, describe());
    if (!opened) {
      await away(document);
      return;
    }
    let keysKept = true;
    while (at > 0) {
      keysKept = key('ArrowLeft') && keysKept;
      at -= 1;
      if (!(await until(() => showing(at), 2000))) break;
    }
    report(showing(0), `${name}: ← moves back to ${label(0)}`, describe());
    keysKept = key('ArrowRight') && keysKept;
    report(await until(() => showing(1), 2000), `${name}: → moves on to ${label(1)}`, describe());
    report(keysKept, `${name}: the page doesn't get the arrow keys`);
    for (let i = 2; i <= last; i++) {
      await wait(WHEEL_SETTLE + 100);
      const kept = wheel(NEXT);
      const moved = kept && (await until(() => showing(i), 2000));
      const why = kept ? describe() : `the page got the wheel (${REVERSED})`;
      report(moved, `${name}: scrolling down moves on to ${label(i)} without scrolling the page`, why);
    }
    await wait(WHEEL_SETTLE + 100);
    report(!wheel(NEXT) && showing(last), `${name}: past the last image, the wheel is left to the page`, describe());
    await wait(WHEEL_SETTLE + 100);
    wheel(-NEXT);
    report(await until(() => showing(last - 1), 2000), `${name}: scrolling up moves back to ${label(last - 1)}`, describe());
    await away(document);
  }

  // Whether a key pressed with the popup open reaches the page.
  function pressReaches(key, modifiers = {}) {
    let reached = false;
    const listener = () => (reached = true);
    document.addEventListener('keydown', listener);
    document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...modifiers }));
    document.removeEventListener('keydown', listener);
    return reached;
  }

  // S saves the image shown. Only with ?standalone, where nothing can be saved, so a run with the extension
  // doesn't fill the Downloads folder: the key must not reach the page, and the popup says it couldn't save.
  async function checkSaveKey() {
    const el = document.querySelector('.case .target');
    await away(document);
    await hover(document, el);
    await until(() => popupIn(document).open, 3000);
    const noteFor = async (pattern) => {
      pressReaches('s');
      return until(() => pattern.test(popupIn(document).note || ''), 1000);
    };
    animated.length = 0;
    const reached = pressReaches('s');
    // Run again, the page remembers it saved it the first time.
    if (await until(() => /^Already saved/.test(popupIn(document).note || ''), 300)) pressReaches('s');
    const noted = await until(() => /^Saved full-1600x1200\.svg$/.test(popupIn(document).note || ''), 1000);
    report(!reached && noted, 'S saves, without reaching the page, and the popup says so with the name it was saved under', reached ? 'the page got the key' : `note "${popupIn(document).note}"`);
    const flew = animated.some(({ el, keyframes }) => el.localName === 'canvas' && /translate\(/.test(keyframes));
    report(still || flew, "once saved, a small copy flies off to the top right, towards Firefox's downloads button", animated.map(({ el }) => el.localName).join(', ') || 'nothing animated');
    settled(document);
    await wait(100);
    const again = await noteFor(/^Already saved as full-1600x1200\.svg · S again for a copy$/);
    const note = popupIn(document).note;
    const copy = await noteFor(/^Saved full-1600x1200\.svg$/);
    report(again && copy, 'S again says it was saved already, and S once more saves a copy', `then "${note}", then "${popupIn(document).note}"`);
    await away(document);
  }

  // O opens the image in a new tab, C copies the image and Shift+C its address. Only with ?standalone, like S:
  // there's no background script to open a tab, so the popup says it couldn't, and the clipboard is stood in for.
  // C copies the popup's own image, or where a canvas can't read it, the file the background script fetches, stood
  // in for by a JPEG drawn from the popup's image and labeled as a PNG.
  async function checkOpenAndCopy() {
    const el = document.querySelector('.case .target');
    await away(document);
    await hover(document, el);
    await until(() => popupIn(document).open, 3000);
    let reached = pressReaches('o');
    const said = await until(() => /open/i.test(popupIn(document).note || ''), 1000);
    report(!reached && said, 'O opens it in a new tab, without reaching the page', reached ? 'the page got the key' : 'no note showed');
    let copied = '';
    navigator.clipboard.writeText = async (text) => {
      copied = text;
    };
    reached = pressReaches('C', { shiftKey: true });
    let noted = await until(() => /address copied/i.test(popupIn(document).note || ''), 1000);
    delete navigator.clipboard.writeText;
    let why = reached ? 'the page got the key' : `copied "${copied}", note "${popupIn(document).note}"`;
    report(!reached && noted && /full-1600x1200\.svg$/.test(copied), 'Shift+C copies the full-size address, without reaching the page', why);

    let image = null;
    navigator.clipboard.write = async (items) => {
      image = await items[0].getType('image/png');
    };
    // What C put on the clipboard: a PNG, by its first bytes, and its size.
    const copy = async (key) => {
      image = null;
      const kept = !pressReaches(key);
      await until(() => image, 2000);
      if (!image) return { kept, what: 'nothing' };
      const png = isPngData(new Uint8Array(await image.slice(0, 8).arrayBuffer()));
      const size = await createImageBitmap(image).then((bitmap) => `${bitmap.width}×${bitmap.height}`, () => 'unreadable');
      return { kept, what: `${png ? 'a PNG' : 'not a PNG'} ${size}` };
    };
    let result = await copy('c');
    noted = await until(() => /image copied/i.test(popupIn(document).note || ''), 1000);
    why = `${result.kept ? '' : 'the page got the key, '}copied ${result.what}, note "${popupIn(document).note}"`;
    report(result.kept && noted && result.what === 'a PNG 1600×1200', "C copies the popup's image as a PNG, without reaching the page", why);

    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [160, 120];
    canvas.getContext('2d').drawImage(popupIn(document).full, 0, 0, 160, 120);
    const jpeg = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg'));
    window.standaloneImage = async () => ({ type: 'image/png', bytes: await jpeg.arrayBuffer() });
    // The popup's canvas can't be read once, as for another site's image where Firefox doesn't allow it.
    const toBlob = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function () {
      HTMLCanvasElement.prototype.toBlob = toBlob;
      throw new DOMException('The canvas has been tainted', 'SecurityError');
    };
    result = await copy('c');
    HTMLCanvasElement.prototype.toBlob = toBlob;
    delete window.standaloneImage;
    delete navigator.clipboard.write;
    report(result.what === 'a PNG 160×120', "where the popup's image can't be read, C copies the fetched file, made a PNG by its bytes, not its label", `copied ${result.what}`);
    await away(document);
  }

  // Z shows the image at its actual size, filling the window, and the mouse looks around it; Z again goes back.
  async function checkActualSize() {
    const el = document.querySelector('.case .target');
    await away(document);
    const point = await hover(document, el);
    await until(() => popupIn(document).open, 3000);
    const fitted = popupIn(document).box;
    const view = document.documentElement;
    const reached = pressReaches('z');
    let popup = popupIn(document);
    const filled = popup.open && popup.box.left === 0 && popup.box.top === 0 && popup.box.width === view.clientWidth;
    const actual = !!popup.full && popup.full.style.width === '1600px' && popup.full.style.height === '1200px';
    report(!reached && filled && actual, 'Z shows the image at its actual size, filling the window', `box ${JSON.stringify(popup.box)}, image ${popup.full && popup.full.style.width}`);
    moveTo(document, 0, 0);
    const left = popup.full.style.left;
    moveTo(document, view.clientWidth - 1, view.clientHeight - 1);
    const right = popup.full.style.left;
    popup = popupIn(document);
    report(popup.open && left === '0px' && parseFloat(right) < -500, 'at actual size, moving the mouse looks around the image', `left ${left} then ${right}, open ${popup.open}`);
    moveTo(document, point.x, point.y);
    pressReaches('z');
    popup = popupIn(document);
    const back = popup.open && Math.round(popup.box.left) === Math.round(fitted.left) && Math.round(popup.box.width) === Math.round(fitted.width);
    report(back, 'Z again goes back to the fitted popup', `box ${JSON.stringify(popup.box)}`);
    await away(document);
  }

  // R turns the image a quarter turn and the popup turns in place, about its middle; four turns bring it back. At
  // actual size the mouse looks around the turned image, and Z goes back to the popup turned in place.
  async function checkTurn() {
    const el = document.querySelector('.case .target');
    await away(document);
    const point = await hover(document, el);
    await until(() => popupIn(document).open, 3000);
    const view = document.documentElement;
    const tall = (box) => Math.abs(box.height / box.width - 4 / 3) < 0.02;
    const upright = popupIn(document).box;
    const middle = (box) => [box.left + box.width / 2, box.top + box.height / 2];
    // The same middle, unless it had to move to stay inside the window, with room for the line of keys below.
    const sameMiddle = (box) => {
      const [x, y] = middle(box);
      const across = Math.abs(x - middle(upright)[0]) <= 1 || box.left === 8 || box.right === view.clientWidth - 8;
      const down = Math.abs(y - middle(upright)[1]) <= 1 || box.top === 8 || box.bottom === view.clientHeight - 40;
      return across && down;
    };
    const same = (box) => ['left', 'top', 'width', 'height'].every((side) => Math.abs(box[side] - upright[side]) < 1);
    let reached = false;
    const turning = await transformsDuring(() => (reached = pressReaches('r')));
    report(still || turning.some((value) => /rotate\(-0\.25turn\)/.test(value)), 'R is seen turning into place', `transforms ${turning.join(' → ')}`);
    settled(document);
    let popup = popupIn(document);
    let seen = popup.full ? popup.full.getBoundingClientRect() : null;
    const covered = !!seen && Math.abs(seen.width - popup.box.width) < 1 && Math.abs(seen.height - popup.box.height) < 1;
    report(!reached && popup.open && tall(popup.box) && sameMiddle(popup.box) && covered, 'R turns the image a quarter turn, the popup turning in place, without reaching the page', `box ${JSON.stringify(popup.box)} from ${JSON.stringify(upright)}, image ${JSON.stringify(seen)}`);
    ['r', 'r', 'r'].forEach(pressReaches);
    settled(document);
    popup = popupIn(document);
    report(popup.open && same(popup.box) && popup.full.style.transform === 'none', 'four turns bring it back upright, where it was', `box ${JSON.stringify(popup.box)}, ${popup.full && popup.full.style.transform}`);
    pressReaches('r');
    pressReaches('z');
    moveTo(document, 0, 0);
    const corner = popupIn(document).full.getBoundingClientRect();
    moveTo(document, view.clientWidth - 1, view.clientHeight - 1);
    seen = popupIn(document).full.getBoundingClientRect();
    const around = Math.round(corner.left) === 0 && Math.round(corner.top) === 0 && Math.round(seen.right) === view.clientWidth;
    report(around && Math.round(seen.width) === 1200 && Math.round(seen.height) === 1600, 'at actual size, the mouse looks around the turned image', `at the top left ${JSON.stringify(corner)}, at the bottom right ${JSON.stringify(seen)}`);
    moveTo(document, point.x, point.y);
    pressReaches('r');
    pressReaches('z');
    popup = popupIn(document);
    report(popup.open && same(popup.box), 'turned again at actual size, Z goes back to the popup turned in place: a half turn, where it was', `box ${JSON.stringify(popup.box)} from ${JSON.stringify(upright)}`);
    await away(document);
  }

  // F mirrors the image left to right, keeping the popup where it is; after F, R still turns it clockwise on the
  // screen (the unit tests check the turns that takes), and F and R again bring it back.
  async function checkFlip() {
    const el = document.querySelector('.case .target');
    await away(document);
    await hover(document, el);
    await until(() => popupIn(document).open, 3000);
    const upright = popupIn(document).box;
    const same = (box) => ['left', 'top', 'width', 'height'].every((side) => Math.abs(box[side] - upright[side]) < 1);
    const transform = () => popupIn(document).full.style.transform;
    let reached = false;
    const turning = await transformsDuring(() => (reached = pressReaches('f')));
    report(still || turning.some((value) => /rotateY/.test(value)), 'F is seen turning over, as a card does', `transforms ${turning.join(' → ')}`);
    let popup = popupIn(document);
    report(!reached && popup.open && same(popup.box) && transform() === 'scaleX(-1)', 'F flips the image left to right, the popup staying where it is, without reaching the page', `box ${JSON.stringify(popup.box)}, ${transform()}`);
    const steps = [];
    for (const key of ['r', 'f', 'r']) {
      pressReaches(key);
      steps.push(transform());
    }
    popup = popupIn(document);
    const expected = ['rotate(0.25turn) scaleX(-1)', 'rotate(0.75turn)', 'none'];
    report(popup.open && same(popup.box) && steps.join() === expected.join(), 'after F, R turns it; F and R again bring it back as it was', `${steps.join(' → ')}, box ${JSON.stringify(popup.box)}`);
    await away(document);
  }

  // A key typed in a web component's text box goes to the box, even with a gallery's popup open: the page sees the
  // key as coming from the component, so Largitude has to look for the focus inside it.
  async function checkTypingInComponent() {
    const card = document.querySelector('.case[data-gallery]');
    const box = document.querySelector('text-host').shadowRoot.querySelector('textarea');
    await away(document);
    await hover(document, card.querySelector('.target'));
    const before = await until(() => popupIn(document).counter, 3000);
    box.focus({ preventScroll: true });
    let reached = false;
    const listener = () => (reached = true);
    box.addEventListener('keydown', listener);
    const event = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, composed: true, cancelable: true });
    box.dispatchEvent(event);
    box.removeEventListener('keydown', listener);
    const after = popupIn(document).counter;
    box.blur();
    const kept = reached && !event.defaultPrevented && after === before;
    const why = !before ? 'no gallery showed' : `the box got the key ${reached}, kept from it ${event.defaultPrevented}, gallery at ${after}`;
    report(!!before && kept, 'a key typed in a web component\'s text box goes to the box, not the popup', why);
    await away(document);
  }

  // A video plays muted and looping, M and Space work on it without reaching the page, and closing the popup
  // stops it loading.
  async function checkVideo(card) {
    const name = card.querySelector('h2').textContent;
    await away(document);
    await hover(document, card.querySelector('.target'));
    const video = await until(() => popupIn(document).video, 3000);
    if (!video) {
      report(false, name + ': plays a video', 'no video showed');
      await away(document);
      return;
    }
    // A video playing on the page goes on in the popup from where it is, whether the popup plays the same file
    // or, for a streamed one, a file of it.
    const target = card.querySelector('.target');
    const pageVideo = target.localName === 'video' ? target : target.shadowRoot && target.shadowRoot.querySelector('video');
    if (pageVideo) {
      const gap = Math.abs(video.currentTime - pageVideo.currentTime);
      const together = gap < 0.25 || Math.abs(gap - pageVideo.duration) < 0.25;
      const times = `page at ${pageVideo.currentTime.toFixed(2)} s, popup at ${video.currentTime.toFixed(2)} s`;
      report(together, name + ": the popup goes on from where the page's video is", times);
    }

    const start = video.currentTime;
    const moving = await until(() => !video.paused && video.currentTime !== start, 2000);
    report(moving && video.muted && video.loop, name + ': the video plays, muted and looping', `paused ${video.paused}, muted ${video.muted}, loop ${video.loop}`);

    const mReached = pressReaches('m');
    const sound = await until(() => /sound/i.test(popupIn(document).note || ''), 1000);
    report(!mReached && sound, name + ': M turns the sound on or off, or says there is none', mReached ? 'the page got the key' : 'no note showed');

    report(pressReaches('c'), name + ": C is left to the page, since a video can't be copied");

    const spaceReached = pressReaches(' ');
    const paused = await until(() => video.paused, 1000);
    pressReaches(' ');
    const playing = await until(() => !video.paused, 1000);
    report(!spaceReached && paused && playing, name + ': Space pauses and plays again', spaceReached ? 'the page got the key' : `paused ${paused}, played again ${playing}`);

    await away(document);
    const stopped = video.paused && !video.getAttribute('src') && video.networkState === HTMLMediaElement.NETWORK_EMPTY;
    report(stopped, name + ': closing the popup stops the video loading', `paused ${video.paused}, src ${video.getAttribute('src')}, network state ${video.networkState}`);
  }

  async function checkCard(card) {
    if (card.dataset.gallery) return checkGallery(card);
    const name = card.querySelector('h2').textContent;
    const expect = (standalone && card.dataset.standaloneExpect) || card.dataset.expect;
    let doc = document;
    let el = card.querySelector('.target');
    const dialog = 'dialog' in card.dataset ? card.querySelector('dialog') : null;
    if (dialog) {
      dialog.showModal();
      el = dialog.querySelector('.target');
    }
    if ('frame' in card.dataset) {
      el.scrollIntoView({ block: 'center' });
      doc = el.contentDocument;
      if (!doc || !doc.querySelector('.target')) {
        report(false, name, "can't reach the frame: open this page through npm run serve");
        return;
      }
      el = doc.querySelector('.target');
    }
    await away(doc);
    const point = await hover(doc, el);
    if (expect === 'none') {
      await wait(DELAY + 700);
      const popup = popupIn(doc);
      report(!popup.open, name + ': shows nothing', 'it showed ' + (popup.src || 'a popup'));
    } else {
      const popup = await until(() => {
        const p = popupIn(doc);
        return p.open && p.src ? p : null;
      }, 3000);
      if (!popup) report(false, name + ': shows ' + expect, 'nothing showed');
      else if (popup.src !== expect) report(false, name + ': shows ' + expect, 'it showed ' + popup.src);
      else {
        const problem = placement(doc, popup.box, point);
        report(!problem, name + ': shows ' + expect + ', inside the window and beside the pointer', problem);
      }
    }
    await away(doc);
    if (dialog) dialog.close();
  }

  // Opening, closing and staying closed, on the first card.
  async function checkBehavior() {
    const el = document.querySelector('.case .target');
    const isOpen = () => popupIn(document).open;
    await afresh();
    let point = await hover(document, el);
    await wait(DELAY / 4);
    report(!isOpen(), 'waits for the pointer to rest before opening', WAIT);
    report(!!(await until(isOpen, 3000)), 'opens once the pointer has rested');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    report(!!(await until(() => !isOpen(), 500)), 'Escape closes it');
    moveTo(document, point.x + 3, point.y + 3);
    await wait(DELAY + 500);
    report(!isOpen(), 'after Escape, it stays closed while the pointer stays on the image');
    await away(document);
    point = await hover(document, el);
    report(!!(await until(isOpen, 3000)), 'after Escape, moving off and back opens it again');

    el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: point.x, clientY: point.y, buttons: 1 }));
    report(!!(await until(() => !isOpen(), 500)), 'a click closes it');
    await away(document);

    point = await hover(document, el);
    await until(isOpen, 3000);
    results.scrollTop = results.scrollTop ? 0 : results.scrollHeight;
    await wait(150);
    report(isOpen(), 'another box on the page scrolling leaves it open');
    window.scrollBy(0, 1);
    report(!!(await until(() => !isOpen(), 500)), 'scrolling the page closes it');
    await away(document);

    await hover(document, el);
    await until(isOpen, 3000);
    await away(document);
    report(!isOpen(), 'moving off the image closes it');
  }

  // A line under the popup shows a few keys, and ? (typed with Shift) shows them all over it.
  async function checkKeys() {
    const el = document.querySelector('.case .target');
    await away(document);
    await hover(document, el);
    await until(() => popupIn(document).open, 3000);
    settled(document);
    let popup = popupIn(document);
    const under = popup.hintBox.top >= popup.box.bottom && popup.hintBox.bottom <= document.documentElement.clientHeight;
    report(/save/.test(popup.hint) && /copy/.test(popup.hint) && /all keys/.test(popup.hint) && under, 'a line under the popup shows a few keys, and ? for all of them', `"${popup.hint}", line ${JSON.stringify(popup.hintBox)}, popup ${JSON.stringify(popup.box)}`);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', shiftKey: true, bubbles: true }));
    const reached = pressReaches('?');
    popup = popupIn(document);
    const listed = !!popup.keys && /Turn a quarter turn/.test(popup.keys.textContent);
    report(popup.open && !reached && listed, '? shows every key over the popup, without reaching the page', !popup.open ? 'Shift closed the popup' : reached ? 'the page got the key' : 'no keys showed');
    pressReaches('?');
    popup = popupIn(document);
    report(popup.open && !popup.keys, '? again hides them');
    await away(document);
  }

  // Only with ?standalone, where the checks stand in for the background script's settings: sets them, and tells
  // Largitude they changed.
  async function settle(settings) {
    window.standaloneSettings = settings;
    browser.storage.onChanged.listeners.forEach((listener) => listener({ options: {} }, 'sync'));
    // Largitude asks for them once the changes have settled, 50 ms on.
    await wait(150);
  }

  // The popup fades in and out, shows a checkerboard behind an image, and none behind a video.
  async function checkLook() {
    const el = document.querySelector('.case .target');
    await away(document);
    const host = document.querySelector('largitude-popup');
    const growing = await transformsDuring(async () => {
      await hover(document, el);
      await until(() => popupIn(document).open, 3000);
    });
    const fades = /opacity/.test(host.style.transition);
    const grew = still || growing.some((value) => /scale\(0\.\d+\)/.test(value));
    const checkered = /conic-gradient/.test(popupIn(document).stage.style.backgroundImage);
    const edges = [host, host.shadowRoot.children[1]].map((el) => el.style.boxShadow);
    report(edges.every((shadow) => /rgba\(255, 255, 255/.test(shadow)), 'the popup and the line of keys have a light edge, for dark pages', edges.join(' and '));
    report(fades && grew && checkered, 'the popup fades in, growing out of the thumbnail, with a checkerboard behind the image', `transition "${host.style.transition}", transforms ${growing.join(' → ')}, background "${popupIn(document).stage.style.backgroundImage.slice(0, 40)}"`);
    let gone = false;
    const shrinking = await transformsDuring(async () => {
      moveTo(document, 2, 2);
      gone = await until(() => host.style.display === 'none', 1000 + GRACE_MS * 2);
    });
    const shrank = still || shrinking.some((value) => /scale\(0\.\d+\)/.test(value));
    report(!popupIn(document).open && gone && shrank, 'moving off, it fades out, shrinking back into the thumbnail, and goes', `display ${host.style.display}, transforms ${shrinking.join(' → ')}`);
  }

  // A progressive JPEG, which arrives as a coarse version of itself first, from a server slow to send the rest: the
  // thumbnail shows, sharp, until all of it has come, and the image then takes over. Moved on from before that, the
  // thumbnail is what goes out.
  async function checkStandIn() {
    const slow = (after) => new URL(`images/progressive-1600x1200.jpg?first=20000&after=${after}&run=${Date.now()}`, location.href).href;
    const thumbnail = '<img src="images/thumb-200x150.svg" width="200" height="150" alt="">';
    const box = addBox(`<a href="${slow(2000)}">${thumbnail}</a> <a href="${slow(20000)}">${thumbnail}</a> <a href="images/full-1600x1200.svg">${thumbnail}</a>`);
    const [first, second] = box.querySelectorAll('img');
    const seen = () => {
      const { stage, full } = popupIn(document);
      const thumb = stage && stage.firstElementChild;
      const isSeen = (el) => !!el && el.style.display !== 'none' && el.style.visibility !== 'hidden';
      return { thumb: isSeen(thumb) && /thumb-200x150\.svg$/.test(thumb.src), filter: thumb ? thumb.style.filter : '', full: isSeen(full), loaded: !!full && full.complete };
    };
    try {
      await openOn(first);
      let now = seen();
      report(now.thumb && !now.filter && !now.full && !now.loaded, 'while the full image loads, the thumbnail shows, sharp, and not the coarse start of the image', JSON.stringify(now));
      const early = popupIn(document).loading || popupIn(document).size;
      const said = await until(() => popupIn(document).loading, 1500);
      await until(() => seen().full, 4000);
      const sized = popupIn(document).size;
      report(!early && said === 'Loading 1600 × 1200' && /^1600 × 1200/.test(sized) && !popupIn(document).loading, 'once that has taken a while, the corner says it is loading, and then gives the size', `at first "${early}", then "${said}", then "${sized}"`);
      settled(document);
      await until(() => !seen().thumb, 1000);
      now = seen();
      report(now.full && now.loaded && !now.thumb, 'once it has loaded, the full image takes over from the thumbnail', JSON.stringify(now));
      await openOn(second);
      settled(document);
      now = seen();
      pressReaches('ArrowRight');
      await until(() => popupIn(document).src === 'full-1600x1200.svg', 3000);
      // In the popup's box, the thumbnail comes first and the full image last, with what's going out between them.
      const images = () => [...popupIn(document).stage.children].filter((el) => el.localName === 'img');
      const out = images().slice(1, -1).map((el) => el.src.split('/').pop());
      settled(document);
      const gone = await until(() => images().length === 2, 2000);
      const after = popupIn(document).src;
      report(now.thumb && after === 'full-1600x1200.svg' && seen().full && (still || out.join() === 'thumb-200x150.svg') && gone, 'moved on from before it has loaded, its thumbnail goes out in its place', `${JSON.stringify(now)}, then ${after}, going out: ${out.join(', ') || 'nothing'}, ${images().length} images left`);
    } finally {
      await away(document);
      box.remove();
    }
  }

  // The thumbnail stands in too for a CSS background, whose size the page doesn't give, and for a long image, moving
  // with it; a placeholder of a pixel doesn't. A video that has run out of what has loaded says it's loading.
  async function checkStandInMore() {
    const run = Date.now();
    const slow = (file, first, after) => `images/${file}?first=${first}&after=${after}&run=${run}`;
    const pixel = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    const box = addBox(`
      <a href="${slow('progressive-1600x1200.jpg', 20000, 4000)}"><div style="width:200px;height:150px;background:url(images/thumb-200x150.svg) center / cover"></div></a>
      <a href="${slow('long-600x3000.jpg', 4000, 4000)}"><img src="images/tall-600x3000.svg" width="60" height="300" alt=""></a>
      <a href="${slow('square-800x800.jpg', 3000, 4000)}"><img src="${pixel}" width="150" height="150" alt=""></a>
      <a href="${slow('clip-long.webm', 50000, 2500)}"><img src="images/thumb-200x150.svg" width="200" height="150" alt=""></a>`);
    const [background, long, square, clip] = [...box.querySelectorAll('a')].map((a) => a.firstElementChild);
    const state = () => {
      const { stage, full } = popupIn(document);
      const thumb = stage && stage.firstElementChild;
      return { thumb: !!thumb && thumb.style.display !== 'none' ? thumb.src.split('/').pop().slice(0, 24) : '', hidden: !!full && full.style.visibility === 'hidden', loaded: !!full && full.complete };
    };
    try {
      await openOn(background);
      let now = state();
      report(now.thumb === 'thumb-200x150.svg' && now.hidden && !now.loaded, 'a CSS background stands in for its full image as it loads', JSON.stringify(now));
      const point = await openOn(long);
      now = state();
      const { full, stage } = popupIn(document);
      const tops = () => [stage.firstElementChild, full].map((el) => parseFloat(el.style.top));
      const middle = tops();
      moveTo(document, point.x, point.y + 60);
      const lower = tops();
      report(now.thumb === 'tall-600x3000.svg' && now.hidden && middle[0] === middle[1] && lower[0] === lower[1] && lower[0] < middle[0], "a long image's thumbnail stands in for it, and moves with the mouse as it does", `${JSON.stringify(now)}, tops ${middle} then ${lower}`);
      await openOn(square);
      now = state();
      report(!now.thumb && !now.hidden && !now.loaded, "a placeholder of one pixel doesn't stand in: the image fills in", JSON.stringify(now));
      // The first 50,000 bytes play at once; 15 seconds in is past them.
      await openOn(clip);
      const video = popupIn(document).full;
      const before = popupIn(document).loading;
      video.currentTime = 15;
      const said = await until(() => popupIn(document).loading, 1500);
      const went = await until(() => !popupIn(document).loading, 6000);
      report(video.localName === 'video' && !before && said === 'Loading' && went, "a video waiting for more of itself says it's loading, until it goes on", `a ${video.localName}, at first "${before}", then "${said}", gone ${went}`);
    } finally {
      await away(document);
      box.remove();
    }
  }

  // A GIF plays as it arrives, over its thumbnail, and the details opened meanwhile get its file's size once it's in.
  async function checkGif() {
    const box = addBox(`<a href="images/anim-480x360.gif?first=8000&after=2500&run=${Date.now()}"><img src="images/thumb-200x150.svg" width="160" height="120" alt=""></a>`);
    try {
      await openOn(box.querySelector('img'));
      const { full, stage } = popupIn(document);
      const early = { loaded: full.complete, hidden: full.style.visibility === 'hidden', thumb: stage.firstElementChild.style.display !== 'none' };
      pressReaches('i');
      const before = popupIn(document).info ? popupIn(document).info.textContent : '';
      await until(() => full.complete && stage.firstElementChild.style.display === 'none', 5000);
      const after = { thumb: stage.firstElementChild.style.display !== 'none' };
      report(!early.loaded && !early.hidden && early.thumb && !after.thumb, 'a GIF still loading shows over its thumbnail, playing what has come', `${JSON.stringify(early)}, then ${JSON.stringify(after)}`);
      const sized = await until(() => /File\d/.test((popupIn(document).info || {}).textContent || ''), 1000);
      report(/GIF/.test(before) && !/File/.test(before) && sized, "details opened while it loads get the file's size once it's in", `"${before}", then "${(popupIn(document).info || {}).textContent}"`);
      pressReaches('i');
    } finally {
      await away(document);
      box.remove();
    }
  }

  // A popup too small for the size or a note says it in the place of the line of keys, which then comes back; with
  // a text box in focus, that line says why keys don't work. Only with ?standalone, S is said to take a while, to
  // fail, and to be lost sight of.
  async function checkUnderneath() {
    const box = addBox(`<input type="text" aria-label="A text box"><input type="checkbox" aria-label="A checkbox">
      <a href="images/small-150x150.svg?run=${Date.now()}"><img src="images/thumb-48x48.svg" width="48" height="48" alt=""></a>`);
    const [text, checkbox] = box.querySelectorAll('input');
    const inWindow = (rect) => rect.width > 0 && rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight;
    try {
      await afresh();
      await hover(document, box.querySelector('img'));
      const said = await until(() => popupIn(document).under, 3000);
      settled(document);
      let popup = popupIn(document);
      const inside = [...popup.stage.children].some((el) => el.style.display !== 'none' && /×/.test(el.textContent));
      const back = await until(() => popupIn(document).hintSeen, 3000);
      report(said === '150 × 150 · 3.1× larger' && !inside && inWindow(popup.underBox) && back && !popupIn(document).under, 'a small popup says its size underneath, and then the keys come back', `"${said}", inside ${inside}, keys back ${back}`);

      // In a window that isn't the one in use, the browser moves the focus without an event.
      const move = (el, type) => {
        el[type === 'focusin' ? 'focus' : 'blur']();
        if (!document.hasFocus()) el.dispatchEvent(new FocusEvent(type, { bubbles: true, composed: true }));
      };
      const keys = popupIn(document).hint;
      move(text, 'focusin');
      const typing = popupIn(document).hint;
      const reached = pressReaches('s');
      move(checkbox, 'focusin');
      const field = popupIn(document).hint;
      move(checkbox, 'focusout');
      report(typing === 'Click outside the text box for keys' && field === 'Click outside the field for keys' && reached && popupIn(document).hint === keys && /save/.test(keys), 'while a text box has the focus, the line of keys says to click outside it', `"${typing}", "${field}", then "${popupIn(document).hint}"`);
      if (!standalone) return;

      const asked = [];
      let end = null;
      window.standaloneSave = (message) => {
        asked.push(message.type);
        return message.type === 'save' ? Promise.resolve({ result: 'saving', id: 5 }) : new Promise((resolve) => (end = resolve));
      };
      const noteIs = (words) => until(() => popupIn(document).note === words, 1500);
      pressReaches('s');
      const waiting = await noteIs('Saving…');
      pressReaches('s');
      end({ result: 'saving', id: 5 });
      await wait(50);
      const still = popupIn(document).note;
      end({ result: 'failed' });
      const failed = await noteIs("Couldn't save");
      report(waiting && still === 'Saving…' && failed && asked.join() === 'save,saveEnd,saveEnd', "S says it's saving until the download has ended, and that it failed when it did", `${asked.join()}, "${still}", then "${popupIn(document).note}"`);
      pressReaches('s');
      await noteIs('Saving…');
      end({ result: 'unknown' });
      const unknown = await noteIs("Firefox's downloads show whether it saved");
      pressReaches('s');
      await noteIs('Saving…');
      end({ result: 'saved', name: 'small(1).svg' });
      const done = await noteIs('Saved small(1).svg');
      pressReaches('s');
      const again = await noteIs('Already saved as small(1).svg · S again for a copy');
      popup = popupIn(document);
      report(unknown && done && again && popup.under === popup.note && inWindow(popup.underBox), 'the name Firefox gave the file, and notes too long for a small popup, show underneath', `"${popup.under}", ${JSON.stringify(popup.underBox)}`);
    } finally {
      delete window.standaloneSave;
      await away(document);
      box.remove();
    }
  }

  // The share of a canvas's pixels with something drawn on them, from 0 to 1.
  function shareDrawn(canvas) {
    const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    let drawn = 0;
    for (let i = 3; i < data.length; i += 4) drawn += data[i] ? 1 : 0;
    return drawn / (data.length / 4);
  }

  // Only with ?standalone, where the clipboard can be stood in for. C on an image still loading copies it once it has
  // loaded, all of it, and S sends its thumbnail flying meanwhile.
  async function checkCopyWhileLoading() {
    const box = addBox(`<a href="images/progressive-1600x1200.jpg?first=20000&after=2500&run=${Date.now()}"><img src="images/thumb-200x150.svg" width="200" height="150" alt=""></a>`);
    let image = null;
    navigator.clipboard.write = async (items) => {
      image = await items[0].getType('image/png');
    };
    try {
      await openOn(box.querySelector('img'));
      const loaded = popupIn(document).full.complete;
      pressReaches('c');
      await wait(100);
      const [early, first] = [!!image, popupIn(document).note];
      // S meanwhile: what flies off is the thumbnail, not a blank.
      pressReaches('s');
      const flying = await until(() => document.querySelector('largitude-popup').shadowRoot.querySelector('canvas'), 1000);
      const drawn = flying ? shareDrawn(flying) : 0;
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      report(!popupIn(document).full.complete && (still || drawn === 1), 'S on an image still loading sends its thumbnail flying', `${flying ? Math.round(drawn * 100) + '% drawn' : 'nothing flew'}`);
      // The browser may take several seconds to make the PNG: Chromium does it when it has nothing else to do.
      const noted = await until(() => image && /image copied/i.test(popupIn(document).note || ''), 20000);
      let seen = 0;
      if (image) {
        const bitmap = await createImageBitmap(image);
        const canvas = document.createElement('canvas');
        [canvas.width, canvas.height] = [bitmap.width, bitmap.height];
        canvas.getContext('2d').drawImage(bitmap, 0, 0);
        seen = shareDrawn(canvas);
      }
      report(!loaded && !early && first === 'Copying…' && noted && seen === 1, 'C on an image still loading copies all of it once it has loaded', `loaded ${loaded}, copied at once ${early}, note "${first}", then ${noted}, ${Math.round(seen * 100)}% of it there`);
    } finally {
      delete navigator.clipboard.write;
      await away(document);
      box.remove();
    }
  }

  // Once it opens, the image's size shows in the corner for a moment; I shows details over the popup, and ? and I
  // take turns.
  async function checkSizeAndInfo() {
    const el = document.querySelector('.case .target');
    await away(document);
    await hover(document, el);
    await until(() => popupIn(document).open, 3000);
    const size = await until(() => popupIn(document).size, 500);
    report(/^1600 × 1200( · [\d.]+× larger)?$/.test(size || ''), "once it opens, the image's size shows in its corner", `"${size || ''}"`);
    const gone = await until(() => !popupIn(document).size, 3000);
    report(gone, 'and goes after a moment', `still "${popupIn(document).size}"`);
    const reached = pressReaches('i');
    let popup = popupIn(document);
    const text = popup.info ? popup.info.textContent : '';
    report(!reached && /Namefull-1600x1200\.svg/.test(text) && /Size1600 × 1200/.test(text) && /TypeSVG/.test(text) && /From/.test(text), 'I shows the name, size, type and where it comes from, without reaching the page', reached ? 'the page got the key' : `"${text}"`);
    pressReaches('?');
    popup = popupIn(document);
    report(!!popup.keys && !popup.info, '? over I shows the keys instead');
    pressReaches('i');
    popup = popupIn(document);
    report(!popup.keys && !!popup.info, 'and I over ? the details');
    pressReaches('i');
    report(!popupIn(document).info, 'I again hides them');
    await away(document);
  }

  // With ?standalone, where its animations can be seen: the key pressed lights up in the line of keys; a gallery's
  // next image slides in from the side it's coming from; past the last, the image nudges and springs back.
  async function checkMotion() {
    const card = [...document.querySelectorAll('.case')].find((c) => /^X post with photos$/.test(c.querySelector('h2').textContent));
    await away(document);
    await hover(document, card.querySelector('.target'));
    await until(() => popupIn(document).counter === '2 / 3', 3000);
    const showing = (counter) => until(() => popupIn(document).counter === counter && popupIn(document).src === `gallery-${counter[0]}.svg`, 2000);
    animated.length = 0;
    const styles = await stylesDuring(async () => {
      pressReaches('ArrowRight');
      await showing('3 / 3');
    });
    const lit = animated.some(({ el }) => el.localName === 'b' && el.textContent === '← →');
    report(lit, 'the key pressed lights up in the line of keys', animated.map(({ el }) => el.localName).join(', ') || 'nothing animated');
    const full = popupIn(document).full;
    const slid = animated.some(({ el, keyframes }) => el === full && /translateX\(30%\)/.test(keyframes));
    const out = animated.some(({ el, keyframes }) => el !== full && /translateX\(-30%\)/.test(keyframes));
    report(still || (slid && out), "a gallery's next image slides in from the right as the one shown slides out to the left", animated.map(({ el, keyframes }) => `${el.localName} ${keyframes.slice(0, 60)}`).join('; '));
    // Photo 2 is upright and photo 3 wide: the popup changes shape, the one going out kept centered as it does.
    const reshaped = styles.some((style) => /transition:[^;]*width \d+ms/.test(style));
    const centered = animated.some(({ el, keyframes }) => el !== full && /translateX\(-30%\)/.test(keyframes) && /^calc\(50%/.test(el.style.left));
    report(still || (reshaped && centered), "between an upright and a wide image, the popup changes shape rather than snap", `width moving ${reshaped}, the last image centered ${centered}`);
    settled(document);
    // Past the post's last photo, → goes on to the page's next one, here a quoted post's, and ← comes back.
    pressReaches('ArrowRight');
    const quoted = await until(() => popupIn(document).src === 'full-1600x1200.svg' && !popupIn(document).counter, 3000);
    const after = popupIn(document).src || 'nothing';
    settled(document);
    pressReaches('ArrowLeft');
    const back = await showing('3 / 3');
    report(quoted && back, "past a post's last photo, → goes on to the page's next photo and ← comes back", `then ${after}, then ${popupIn(document).src} ${popupIn(document).counter}`);
    // Past the page's last one, the page scrolls on for more, and with none coming, the image nudges and springs
    // back. The popup stays open while the page scrolls.
    settled(document);
    pressReaches('ArrowRight');
    await until(() => popupIn(document).src === 'full-1600x1200.svg', 3000);
    settled(document);
    animated.length = 0;
    pressReaches('ArrowRight');
    const stage = popupIn(document).stage;
    const bumped = await until(() => animated.some(({ el, keyframes }) => el === stage && /translateX\(-16px\)/.test(keyframes)), 4000);
    report(still || (bumped && popupIn(document).open), 'past the last image, it nudges and springs back', `open ${popupIn(document).open}, ${animated.map(({ el }) => el.localName).join(', ') || 'nothing animated'}`);
    await away(document);
  }

  // Just after a popup closes as the pointer moves on, the next thumbnail like it opens without the usual wait;
  // once the page scrolls, the next one waits again.
  async function checkWarm() {
    const [first, second, third] = document.querySelectorAll('.case .target');
    const isOpen = () => popupIn(document).open;
    const middle = (el) => {
      const rect = el.getBoundingClientRect();
      return [Math.round(rect.left + rect.width / 2), Math.round(rect.top + rect.height / 2)];
    };
    await afresh();
    await hover(document, first);
    await until(isOpen, 3000);
    // Off to the page's margin long enough for it to close, then on to the next.
    moveTo(document, 2, 2);
    await frame();
    await until(() => !isOpen(), 1000);
    moveTo(document, ...middle(second));
    await frame();
    const quick = await until(isOpen, WARM_DELAY + 60);
    report(!!quick, 'just after a popup, the next thumbnail opens without the usual wait', WAIT);
    scrollBy(0, 1);
    await until(() => !isOpen(), 1000);
    moveTo(document, ...middle(third));
    await frame();
    await wait(WARM_DELAY + 40);
    const waited = !isOpen();
    report(waited && !!(await until(isOpen, 3000)), 'once the page scrolls, the next one waits as usual', WAIT);
    scrollBy(0, -1);
    await away(document);
  }

  // The full image starts loading while the pointer rests, before the popup opens. Its address is new, so it isn't
  // in the cache.
  async function checkLoadAhead() {
    const address = new URL(`images/full-1600x1200.svg?ahead=${Date.now()}`, location.href).href;
    const box = addBox(`<a href="${address}"><img src="images/thumb-200x150.svg" width="200" height="150" alt=""></a>`);
    await afresh();
    await hover(document, box.querySelector('img'));
    const opened = await until(() => popupIn(document).open, 3000);
    const at = performance.now();
    const entry = performance.getEntriesByName(address)[0];
    const ahead = entry ? Math.round(at - entry.startTime) : 0;
    report(!!opened && ahead > DELAY / 6, 'the full image starts loading while the pointer rests, before the popup opens', entry ? `${ahead} ms before it opened` : 'it never loaded');
    await away(document);
    box.remove();
  }

  // Moving fast back and forth across an image, for longer than the wait, is passing over it: no popup. Stopped
  // on it, the popup opens sooner than the whole wait.
  async function checkSpeed() {
    const el = document.querySelector('.case .target');
    const isOpen = () => popupIn(document).open;
    await afresh();
    el.scrollIntoView({ block: 'center' });
    await wait(100);
    const rect = el.getBoundingClientRect();
    const y = Math.round(rect.top + rect.height / 2);
    const xs = [Math.round(rect.left + 30), Math.round(rect.right - 30)];
    moveTo(document, xs[0], y);
    await frame();
    let opened = false;
    for (let i = 1, end = performance.now() + DELAY + 300; performance.now() < end; i++) {
      moveTo(document, xs[i % 2], y);
      await wait(16);
      opened = opened || isOpen();
    }
    report(!opened, "moving fast across an image, for longer than the wait, doesn't open it", WAIT);
    const stopped = performance.now();
    const shown = await until(isOpen, 3000);
    const took = Math.round(performance.now() - stopped);
    report(!!shown && took < DELAY - 40, 'once the pointer stops on it, it opens sooner than the whole wait', shown ? `${took} ms after it stopped` : 'it never opened');
    await away(document);
  }

  // Straight from one thumbnail to the next like it along a row, the popup stays and changes to it, without the
  // usual wait, moving over as it changes shape, to the side the pointer is moving away from. Slipping just off
  // the thumbnail leaves it open. The images are small, so either side of the pointer shows them whole.
  async function checkCarry() {
    const row = document.createElement('div');
    row.style.cssText = 'display: flex; justify-content: center; gap: 10px; padding: 24px 0';
    const files = ['exact-200x150.svg?row=1', 'thumb-200x150.svg?row=2', `exact-200x150.svg?row=3&run=${Date.now()}`];
    row.innerHTML = files.map((file) => `<a href="images/${file}"><img src="images/thumb-200x150.svg" width="60" height="45" alt=""></a>`).join('');
    document.body.append(row);
    const [a, b] = row.querySelectorAll('img');
    await afresh();
    await hover(document, a);
    const first = await until(() => popupIn(document).src === files[0], 3000);
    const [ra, rb] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
    const target = { x: Math.round(rb.left + rb.width / 2), y: Math.round(rb.top + rb.height / 2) };
    let quick = false;
    const styles = await stylesDuring(async () => {
      // Across the gap, then onto the next.
      moveTo(document, Math.round(ra.right + 5), target.y);
      await frame();
      moveTo(document, target.x, target.y);
      await frame();
      quick = !!(await until(() => popupIn(document).src === files[1], DELAY - 80));
    });
    const closed = styles.some((style) => /opacity:\s*0\s*!/.test(style) || /display:\s*none/.test(style));
    report(!!first && quick && !closed, 'moving straight on to the next thumbnail like it, the popup stays and changes to it without the usual wait', `first ${!!first}, changed ${quick}, closed between ${closed}`);
    const along = new URL('images/' + files[2], location.href).href;
    const ahead = await until(() => performance.getEntriesByName(along).length > 0, 1000);
    report(ahead, 'and the next thumbnail along that way starts loading before the pointer reaches it', 'it never loaded');
    const popup = popupIn(document);
    const reshaped = styles.some((style) => /transition:[^;]*left \d+ms/.test(style));
    report(reshaped && popup.open && popup.box.right <= target.x, 'it moves over as it changes, to the side the pointer is moving away from', `box ${JSON.stringify(popup.box)}, pointer at ${target.x}, moved over ${reshaped}`);
    moveTo(document, target.x, Math.round(rb.bottom + 8));
    await frame();
    await wait(GRACE_MS + 150);
    report(popupIn(document).src === files[1], 'slipping just off the thumbnail, onto nothing else, leaves it open');
    await away(document);
    row.remove();
  }

  // A tall image opens wide enough to read, from its top; moving down the strip moves down the image, with a bar
  // at the right showing where.
  async function checkTall() {
    const card = [...document.querySelectorAll('.case')].find((c) => /^Tall image$/.test(c.querySelector('h2').textContent));
    const el = card.querySelector('.target');
    await away(document);
    el.scrollIntoView({ block: 'center' });
    await wait(100);
    const rect = el.getBoundingClientRect();
    const at = (share) => moveTo(document, Math.round(rect.left + rect.width / 2), Math.round(rect.top + rect.height * share));
    at(0.05);
    const opened = await until(() => popupIn(document).src === 'tall-600x3000.svg', 3000);
    settled(document);
    const popup = popupIn(document);
    const top = () => parseFloat(popupIn(document).full.style.top) || 0;
    const height = opened ? parseFloat(popup.full.style.height) : 0;
    // Whole, it would be a fifth as wide as tall.
    const wide = !!opened && popup.box.width >= popup.box.height * 0.5 && height > popup.box.height * 2;
    report(wide && top() === 0, 'a tall image opens wide enough to read, from its top', opened ? `box ${JSON.stringify(popup.box)}, image ${height} tall, at ${top()}` : 'it didn\'t open');
    if (!opened) return;
    at(0.95);
    const bottom = top();
    at(0.5);
    const middle = top();
    const end = -(height - popup.box.height);
    const bar = [...popup.stage.children].some((child) => child.style.right === '3px' && child.style.display !== 'none');
    report(Math.abs(bottom - end) <= 1 && middle < 0 && middle > end && bar, 'moving down the strip moves down the image, with a bar showing where', `at the bottom ${bottom} (the end ${end}), halfway ${middle}, bar ${bar}`);
    await away(document);
  }

  // ← → on an image in no gallery go on to the page's next image like it, scrolled into view, and back. After the
  // cropped thumbnail, that's the tall strip, shown from its top.
  async function checkPageSteps() {
    const card = [...document.querySelectorAll('.case')].find((c) => /^Cropped thumbnail$/.test(c.querySelector('h2').textContent));
    await away(document);
    await hover(document, card.querySelector('.target'));
    await until(() => popupIn(document).src === 'wide-2400x800.svg', 3000);
    const hint = popupIn(document).hint;
    const reachedNext = pressReaches('ArrowRight');
    const moved = await until(() => popupIn(document).src === 'tall-600x3000.svg', 3000);
    const next = popupIn(document);
    const fromTop = !!next.full && (parseFloat(next.full.style.top) || 0) === 0;
    settled(document);
    const reachedBack = pressReaches('ArrowLeft');
    const back = await until(() => popupIn(document).src === 'wide-2400x800.svg', 3000);
    report(/← → next/.test(hint) && !reachedNext && !reachedBack && moved && fromTop && !next.counter && back, "← → on an image go on to the page's next image like it, and back", `keys "${hint}", then ${next.src || 'nothing'} (from the top ${fromTop}), then ${popupIn(document).src}`);
    await away(document);
  }

  // On Reddit's feed, ← → go on from post to post: from a picture to a video, which they skip through, going
  // back near its start and on near its end, then into a gallery at its first image, and on to the next post,
  // which loads before they get there; coming back, into the gallery at its last. A nudge of the mouse after
  // them leaves the popup open.
  async function checkRedditFeed() {
    const feed = document.getElementById('reddit-feed');
    const posts = feed.querySelectorAll('shreddit-post');
    const first = posts[0].querySelector('img:not(.post-background-image-filter)');
    const last = posts[3].querySelector('img');
    // The last picture at a new address, so it isn't in the cache from a run before.
    const ahead = `mid-800x600.svg?feed=4&run=${Date.now()}`;
    last.srcset = `images/${ahead} 800w`;
    await afresh();
    const point = await hover(document, first);
    const picture = await showing((p) => p.src === 'full-1600x1200.svg?feed=1');
    // The popup's video starts where the page's is: near its start, so it hasn't played to its end.
    const pageVideo = posts[1].querySelector('shreddit-player').shadowRoot.querySelector('video');
    pageVideo.currentTime = 2;
    const video = await step('ArrowRight', (p) => p.src === 'clip-long.webm' && p.video && p.video.duration > 20);
    report(!!picture && !!video, "on Reddit's feed, → goes on from a post's picture to the next post's video", `then ${popupIn(document).src || 'nothing'}`);
    if (!video) return away(document);
    const clip = video.video;
    clip.currentTime = 6;
    await until(() => !clip.seeking, 1000);
    const skipped = !pressReaches('ArrowRight') && (await until(() => clip.currentTime >= 10.5, 1000));
    const stayed = popupIn(document).video === clip;
    report(/← → skip/.test(video.hint) && !!skipped && stayed, 'in the video, → skips 5 seconds', `keys "${video.hint}", at ${clip.currentTime.toFixed(1)} s, ${stayed ? 'still the video' : 'moved on'}`);
    clip.currentTime = 1;
    await until(() => !clip.seeking, 1000);
    const back = await step('ArrowLeft', (p) => p.src === 'full-1600x1200.svg?feed=1');
    const again = back && (await step('ArrowRight', (p) => p.src === 'clip-long.webm' && p.video));
    report(!!back && !!again, 'near its start, ← goes back to the picture before', `then ${popupIn(document).src || 'nothing'}`);
    if (!again) return away(document);
    again.video.currentTime = again.video.duration - 2;
    await until(() => !again.video.seeking, 1000);
    const into = await step('ArrowRight', (p) => p.counter === '1 / 3' && p.src === 'gallery-1.svg?feed');
    report(!!into, 'near its end, → goes on to the next post, a gallery, at its first image', `then ${popupIn(document).src || 'nothing'} ${popupIn(document).counter}`);
    const end = into && (await step('ArrowRight', (p) => p.counter === '2 / 3')) && (await step('ArrowRight', (p) => p.counter === '3 / 3'));
    const loaded = !!end && (await until(() => performance.getEntriesByName(new URL('images/' + ahead, location.href).href).length > 0, 1000));
    const onto = end && (await step('ArrowRight', (p) => p.src === ahead && !p.counter));
    report(loaded && !!onto, "at the gallery's last image, the next post's picture loads in advance, and → goes on to it", `loaded ${loaded}, then ${popupIn(document).src || 'nothing'}`);
    if (!onto) return away(document);
    // The pointer is where it was, over something else since the page scrolled: a nudge leaves the popup open.
    moveTo(document, point.x + 6, point.y + 4);
    await frame();
    await wait(GRACE_MS + 200);
    report(popupIn(document).src === ahead, 'after ← →, nudging the mouse a little leaves the popup open', `then ${popupIn(document).src || 'nothing'}`);
    const end3 = await step('ArrowLeft', (p) => p.counter === '3 / 3' && p.src === 'gallery-3.svg?feed');
    report(!!end3, 'coming back, ← goes into the gallery at its last image', `then ${popupIn(document).src || 'nothing'} ${popupIn(document).counter}`);
    await away(document);
  }

  // On Bluesky's feed, ← → go on through the posts' images, a post of two as a gallery, past the profile pictures.
  async function checkBlueskyFeed() {
    const feed = document.getElementById('bluesky-feed');
    await afresh();
    await hover(document, feed.querySelector('button img'));
    const first = await showing((p) => p.src === 'full-1600x1200.svg?bsky=1');
    const pair = first && (await step('ArrowRight', (p) => p.counter === '1 / 2' && p.src === 'gallery-1.svg?bsky'));
    const second = pair && (await step('ArrowRight', (p) => p.counter === '2 / 2'));
    const third = second && (await step('ArrowRight', (p) => p.src === 'mid-800x600.svg?bsky=3' && !p.counter));
    const back = third && (await step('ArrowLeft', (p) => p.counter === '2 / 2'));
    report(!!back, "on Bluesky's feed, ← → go on through the posts' images, past the profile pictures", `then ${popupIn(document).src || 'nothing'} ${popupIn(document).counter}`);
    await away(document);
  }

  // A video's corner shows while its sound is off and while it's paused; M and Space change it.
  async function checkVideoState() {
    const card = [...document.querySelectorAll('.case')].find((c) => /^Link to a video file$/.test(c.querySelector('h2').textContent));
    await away(document);
    await hover(document, card.querySelector('.target'));
    await until(() => popupIn(document).video, 3000);
    const icons = () => {
      const corner = popupIn(document).videoState;
      if (!corner || corner.style.display === 'none') return 'none';
      const [muted, paused] = corner.children;
      return [muted.style.display !== 'none' && 'muted', paused.style.display !== 'none' && 'paused'].filter(Boolean).join(' ') || 'none';
    };
    const start = icons();
    pressReaches('m');
    const sound = await until(() => icons() === 'none', 1000);
    pressReaches(' ');
    const paused = await until(() => icons() === 'paused', 1000);
    report(start === 'muted' && sound && paused, "a video's corner shows its sound off, then nothing once M turns it on, then paused after Space", `at first ${start}, then ${icons()}`);
    // This clip is shorter than a skip: ← → go on to the page's next image instead, and with none, it stays.
    const video = popupIn(document).video;
    const hint = popupIn(document).hint;
    video.currentTime = 0;
    const kept = !pressReaches('ArrowRight') && !pressReaches('ArrowLeft');
    await wait(300);
    const after = popupIn(document);
    const skipped = /^\d+:\d\d \/ \d+:\d\d$/.test(after.toast);
    report(kept && after.video === video && !skipped && /← → next/.test(hint), "in a clip shorter than a skip, ← → don't skip, and don't reach the page", `keys "${hint}", ${after.video === video ? 'still the clip' : 'moved on'}, note "${after.toast}"`);
    await away(document);
  }

  // A gallery shows a dot for each image, the one shown brighter.
  async function checkDots() {
    const card = [...document.querySelectorAll('.case')].find((c) => /^X post with photos$/.test(c.querySelector('h2').textContent));
    await away(document);
    await hover(document, card.querySelector('.target'));
    await until(() => popupIn(document).counter, 3000);
    const dots = popupIn(document).dots;
    const lit = dots ? [...dots.children].map((dot) => (dot.style.background === 'rgb(255, 255, 255)' || dot.style.background === '#fff' ? 'on' : 'off')).join(' ') : '';
    report(!!dots && dots.style.display !== 'none' && lit === 'off on off', 'a gallery shows a dot for each image, the one shown brighter', `"${popupIn(document).counter}", dots ${lit || 'none'}`);
    await away(document);
  }

  // Where the image or video stops loading once shown, the popup stays, and says so.
  async function checkLateError() {
    const el = document.querySelector('.case .target');
    await away(document);
    await hover(document, el);
    await until(() => popupIn(document).open, 3000);
    popupIn(document).full.dispatchEvent(new Event('error'));
    const noted = await until(() => /rest of it/i.test(popupIn(document).note || ''), 1000);
    report(popupIn(document).open && noted, "an image that stops loading once shown stays, with a note", `open ${popupIn(document).open}, note "${popupIn(document).note}"`);
    await away(document);
  }

  // On http pages, which have no clipboard to write to, the line of keys leaves C out and C says why, and Shift+C
  // copies the address through the Copy command. Only with ?standalone, where the clipboard can be taken away.
  async function checkCopyWithoutClipboard() {
    const el = document.querySelector('.case .target');
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    const execCommand = document.execCommand;
    let copied = '';
    let pageHeard = false;
    const pageListener = () => (pageHeard = true);
    document.addEventListener('copy', pageListener);
    // The Copy command, as Firefox runs it: a copy event, whose clipboardData goes on the clipboard.
    document.execCommand = (command) => {
      const data = new DataTransfer();
      document.dispatchEvent(new ClipboardEvent('copy', { clipboardData: data, bubbles: true, cancelable: true }));
      copied = data.getData('text/plain');
      return command === 'copy';
    };
    try {
      await away(document);
      await hover(document, el);
      await until(() => popupIn(document).open, 3000);
      const popup = popupIn(document);
      report(/save/.test(popup.hint) && !/copy/.test(popup.hint), 'on http pages, the line of keys leaves C out', `"${popup.hint}"`);
      pressReaches('c');
      const said = await until(() => /https pages only/i.test(popupIn(document).note || ''), 1000);
      report(said, 'on http pages, C says images can be copied on https pages only', `note "${popupIn(document).note}"`);
      pressReaches('C', { shiftKey: true });
      const noted = await until(() => /address copied/i.test(popupIn(document).note || ''), 1000);
      report(noted && /full-1600x1200\.svg$/.test(copied) && !pageHeard, 'on http pages, Shift+C copies the address through the Copy command, out of the page\'s hearing', `copied "${copied}", the page heard it ${pageHeard}, note "${popupIn(document).note}"`);
    } finally {
      delete navigator.clipboard;
      document.execCommand = execCommand;
      document.removeEventListener('copy', pageListener);
      await away(document);
    }
  }

  // With "Show keys under the popup" off, there's no line of keys.
  async function checkKeysSetting() {
    const el = document.querySelector('.case .target');
    await away(document);
    await settle({ keysUnder: false });
    await hover(document, el);
    await until(() => popupIn(document).open, 3000);
    const popup = popupIn(document);
    report(popup.open && !popup.hint, 'with "Show keys under the popup" off, no line of keys', `"${popup.hint}"`);
    await away(document);
    await settle(null);
  }

  // With "Wait before showing" at Long, the popup waits 700 ms rather than 300.
  async function checkDelaySetting() {
    const el = document.querySelector('.case .target');
    const isOpen = () => popupIn(document).open;
    await away(document);
    await settle({ delay: 700 });
    // At Normal, it would be open by now, stopped on the image or not.
    await hover(document, el);
    await wait(330);
    const early = isOpen();
    const opened = await until(isOpen, 3000);
    report(!early && opened, 'with "Wait before showing" at Long, the popup waits longer', `open at 330 ms ${early}, then ${!!opened}`);
    await away(document);
    await settle(null);
  }

  // The mouse and keys a page makes up do nothing, or any page could open the popup and press S and O in the user's
  // place. With ?standalone, Largitude is told for a while that this isn't the test page. With the extension, that's
  // what the same page at another address is, such as http://localhost:8766/test/test-page.html; the popup to try the
  // keys on is then opened by hand, which also shows that Largitude is there.
  async function checkFakes() {
    const el = document.querySelector('.case[data-gallery] .target');
    const isOpen = () => popupIn(document).open;
    const asked = [];
    const send = standalone && browser.runtime.sendMessage;
    if (standalone) {
      await afresh();
      await settle({ testing: false });
      browser.runtime.sendMessage = (message) => {
        if (message.type !== 'settings') asked.push(message.type);
        return send(message);
      };
    }
    try {
      const point = await hover(document, el);
      report(!(await until(isOpen, DELAY + 1000)), 'a hover the page makes up opens nothing', 'the popup opened');
      if (standalone) {
        await settle(null);
        await hover(document, el);
        await until(() => popupIn(document).counter, 3000);
        await settle({ testing: false });
      } else if (!isOpen()) {
        const line = document.createElement('div');
        line.textContent = 'Now rest the mouse on the picture outlined in red, and leave it there.';
        // The page has scrolled to the picture, past the results.
        line.style.cssText = 'position: fixed; bottom: 16px; left: 16px; padding: 10px 14px; border-radius: 6px; background: #b00020; color: #fff; font: bold 16px system-ui';
        document.body.append(line);
        el.style.outline = '4px solid red';
        await until(() => popupIn(document).counter, 60000);
        el.style.outline = '';
        line.remove();
      }
      const before = await until(() => popupIn(document).counter, isOpen() ? 3000 : 0);
      if (!before) {
        report(false, 'a real hover opens the popup', 'none showed: is Largitude installed, and on for this site?');
        return;
      }
      const taken = ['s', 'o', 'ArrowRight', 'Escape'].filter((key) => !pressReaches(key));
      const wheel = new WheelEvent('wheel', { deltaY: NEXT, deltaMode: 0, bubbles: true, cancelable: true, clientX: point.x, clientY: point.y });
      if (!el.dispatchEvent(wheel)) taken.push('the wheel');
      await wait(400);
      let popup = popupIn(document);
      report(!taken.length && !asked.length && popup.counter === before && !popup.note, 'S, O, →, Escape and the wheel, made up by the page, do nothing', `Largitude took ${taken.join(', ') || 'none'}, asked for ${asked.join(', ') || 'nothing'}, popup ${popup.open ? `at ${popup.counter}, note "${popup.note}"` : 'closed'}`);
      el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: point.x, clientY: point.y, buttons: 1 }));
      document.documentElement.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: null }));
      moveTo(document, 2, 2);
      await wait(400);
      popup = popupIn(document);
      report(popup.counter === before, "a click, moving away and leaving the window, made up by the page, don't close the popup", 'it closed');
    } finally {
      if (standalone) {
        browser.runtime.sendMessage = send;
        await settle(null);
        await away(document);
      }
    }
  }

  async function checkAll() {
    for (const card of document.querySelectorAll('.case')) await checkCard(card);
    for (const card of document.querySelectorAll('.case[data-video]')) await checkVideo(card);
    await checkBehavior();
    await checkTypingInComponent();
    await checkActualSize();
    await checkTurn();
    await checkFlip();
    await checkKeys();
    if (standalone) await checkKeysSetting();
    if (standalone) await checkDelaySetting();
    if (standalone) await checkSaveKey();
    if (standalone) await checkOpenAndCopy();
    if (standalone) await checkCopyWithoutClipboard();
    await checkLateError();
    await checkLook();
    await checkStandIn();
    await checkStandInMore();
    await checkGif();
    await checkUnderneath();
    if (standalone) await checkCopyWhileLoading();
    await checkSizeAndInfo();
    await checkWarm();
    await checkLoadAhead();
    await checkSpeed();
    await checkCarry();
    await checkTall();
    await checkPageSteps();
    await checkRedditFeed();
    await checkBlueskyFeed();
    if (standalone) await checkMotion();
    await checkVideoState();
    await checkDots();
    if (standalone) await checkFakes();
  }

  async function run() {
    const button = document.getElementById('run');
    button.disabled = true;
    results.replaceChildren();
    lines.length = 0;
    window.largitudeChecks = { done: false, lines };
    await (believed ? checkAll() : checkFakes());
    const failed = lines.filter((line) => !line.ok).length;
    const summary = document.createElement('div');
    summary.className = failed ? 'fail' : 'pass';
    summary.textContent = failed ? `${failed} of ${lines.length} checks failed.` : `All ${lines.length} checks passed.`;
    if (failed && believed && !document.querySelector('largitude-popup')) {
      summary.textContent += ' Largitude never showed a popup here: is it loaded as a temporary add-on? The one from Firefox Add-ons ignores these checks. (Or add ?standalone to the address.)';
    }
    results.append(summary);
    window.largitudeChecks = { done: true, failed, lines };
    button.disabled = false;
  }

  document.getElementById('run').addEventListener('click', run);
})();
