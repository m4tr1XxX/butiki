import { createButiki, type Butiki } from '../butiki/index.ts';
import type { Box, Bug, Hunt, Options } from '../types.ts';
import { createCard } from './card.ts';
import { createMoth, drawMoth, moveMoth, type Moth } from './moth.ts';
import { boxOf, inWindow, place } from './place.ts';
import { createRepaint } from './repaint.ts';
import { report } from './report.ts';
import { createScanner } from './scan.ts';
import { words } from './words.ts';

/** Moths let out at one time. More would cover the page. */
const ROUND = 6;

const kinds = (n: number) => `${n} ${n === 1 ? 'kind' : 'kinds'} of bugs`;

/** Checks the page, lets out a moth for each cause it finds, and sends the butiki after the ones that are clicked. */
export function hunt({ assets, axe, follow }: Options): Hunt {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const over = new AbortController();
  const card = createCard({ eat, copy, again: look, still: holdStill, close }, over.signal);
  const scanner = createScanner(axe, card.stepOut);
  const { repaint, restore } = createRepaint(scanner);
  const focused = document.activeElement as HTMLElement | null;
  const ctx = card.canvas.getContext('2d')!;

  let butiki: Butiki;
  let wings: ImageBitmap;
  let trunk: ImageBitmap;
  let sits = calm; // it stays at the edge of the window, and the moths are eaten where they are
  let still = calm;
  let time = 0;
  let last = 0;

  let found: Bug[] = [];
  let judge = 0;
  let waiting: Bug[] = [];
  let moths: Moth[] = [];
  let round = 0; // how many were let out together
  let eaten = 0;
  let lost = false; // the page has taken some of them away
  let prey: Moth | null = null;
  let queue: Moth[] = [];
  let shown: Moth | null = null; // the one the card talks about
  let pause = 0; // time to read the card before the next one

  function close() {
    if (over.signal.aborted) return false;
    over.abort();
    clearTimeout(pause);
    restore();
    const inside = card.root.activeElement;
    card.host.remove();
    if (inside) focused?.focus({ preventScroll: true }); // back to where it was
    butiki?.close();
    return true;
  }

  const view = (): Box => ({ x: scrollX, y: scrollY, w: innerWidth, h: innerHeight });

  function fit() {
    const ratio = Math.min(devicePixelRatio, 2);
    card.canvas.width = innerWidth * ratio;
    card.canvas.height = innerHeight * ratio;
    ctx.imageSmoothingQuality = 'high';
    butiki.fit(view());
  }

  async function start() {
    looking();
    card.stay();
    if (!follow) card.focus(); // someone clicked the icon; the demo page starts by itself, and must not take the focus
    let gecko: ImageBitmap;
    [gecko, wings, trunk] = await Promise.all([assets.gecko, assets.wings, assets.trunk].map((bytes) => createImageBitmap(new Blob([bytes], { type: 'image/webp' }))));
    if (over.signal.aborted) return;
    butiki = createButiki(ctx, assets.mesh, gecko, follow, swallow);
    sits ||= !butiki.bends;
    still = sits;
    fit();
    butiki.enter(view());

    const listen = <Type extends keyof WindowEventMap>(type: Type, act: (event: WindowEventMap[Type]) => void) => addEventListener(type, act, { passive: true, capture: true, signal: over.signal });
    listen('resize', fit);
    listen('pointermove', (event) => {
      if (event.target !== card.host) butiki.notice({ x: event.pageX, y: event.pageY }, time);
    });
    listen('pointerdown', (event) => {
      const control = event.target instanceof Element && event.target.closest('a, button, input, select, textarea, label, summary, [role=button]');
      if (!still && !control) butiki.grab({ x: event.pageX, y: event.pageY }, view());
    });
    requestAnimationFrame(frame);
    look();
  }

  function holdStill(on: boolean) {
    still = on;
    if (!on || !prey) return;
    butiki.leave();
    swallow();
  }

  function looking() {
    card.tell({ title: 'Looking at this page…' });
    card.update({ count: '', eat: '', copy: false, again: false, still: false });
  }

  /** Checks the page from the start. */
  async function look() {
    const restored = restore();
    for (const moth of moths) moth.button.remove();
    [found, waiting, moths, queue] = [[], [], [], []];
    clearTimeout(pause);
    [judge, eaten, lost, prey, shown] = [0, 0, false, null, null];
    butiki.leave();
    looking();
    // A huge page can take seconds to check, and nothing is painted meanwhile. So first be sure that the card is.
    await Promise.all([restored, new Promise((painted) => requestAnimationFrame(() => setTimeout(painted)))]);
    try {
      if (!over.signal.aborted) ({ bugs: found, judge } = await scanner.page());
    } catch (error) {
      card.tell({ title: 'The butiki tripped', why: `It could not check this page: ${(error as Error).message}` });
      card.update({ count: '', eat: '', copy: false, again: true, still: false });
      return;
    }
    if (over.signal.aborted) return;
    waiting = found;
    if (found.length) letOut();
    else card.tell({ title: 'Nothing to eat here', why: 'No clear failures. A checker finds only some problems, so a person should still try the page.' });
    update();
  }

  function letOut() {
    const places = place(waiting.slice(0, ROUND));
    lost ||= places.length < Math.min(waiting.length, ROUND);
    waiting = waiting.slice(ROUND);
    moths = places.map((one, order) => {
      const button = card.addMoth(`${words(one.bug, one.copy).title}. Send the butiki.`, () => send(moth));
      const moth = createMoth(one, order, button);
      button.onfocus = () => reveal(moth);
      return moth;
    });
    round = moths.length;
    shown = null;
    if (moths.length) card.tell({ title: eaten ? 'More bugs' : 'This page has bugs', why: 'Each moth sits on one. Click it, and the butiki will tell you what is wrong there and how to mend it.' });
    else changed();
  }

  function changed() {
    card.tell({ title: 'This page has changed', why: 'The moths left with the things they sat on.' });
  }

  function update() {
    const total = eaten + moths.length + waiting.length;
    const all = `Let it eat ${moths.length === 1 ? 'it' : 'them all'}`;
    const rest = `Eat the other ${moths.length === 1 ? 'one' : moths.length}`;
    card.update({
      count: [
        total && (eaten ? `${eaten} of ${kinds(total)} eaten` : `${kinds(total)} on this page`),
        judge && `${judge} ${total ? 'more ' : ''}${judge === 1 ? 'place needs' : 'places need'} a person to judge`,
      ].filter(Boolean).join('. '),
      eat: moths.length ? (moths.length === round ? all : rest) : waiting.length ? `Let out the next ${Math.min(waiting.length, ROUND)}` : '',
      copy: found.length > 0,
      again: lost || total === eaten,
      still: !sits && found.length > 0,
    });
  }

  function eat() {
    if (!moths.length) {
      letOut();
      update();
      return;
    }
    queue = moths.filter((moth) => moth !== prey);
    if (!prey) next();
  }

  function next() {
    const moth = queue.shift();
    if (moth) send(moth);
  }

  function send(moth: Moth) {
    if (moth === prey) return;
    queue = queue.filter((other) => other !== moth);
    if (prey) {
      queue.unshift(moth);
      return;
    }
    prey = shown = moth;
    reveal(moth);
    if (still) swallow();
    else {
      butiki.hunt(moth);
      setTimeout(aside, 600); // when the page has scrolled to it
    }
  }

  /** The card never lies on the thing it talks about. */
  function aside() {
    if (shown) card.aside(boxOf(shown.mark));
  }

  /** Scrolls the page to where the moth sits. In a narrow window the card needs the lower half, so there it goes to the top. */
  function reveal(moth: Moth) {
    const box = boxOf(moth.mark);
    const narrow = innerWidth < 700;
    if (box && !inWindow(box, 90, narrow ? innerHeight * 0.65 : 60)) moth.copy.el.scrollIntoView({ block: narrow ? 'start' : 'center', inline: 'nearest', behavior: still ? 'instant' : 'smooth' });
  }

  /** The butiki has eaten it, so now the card explains it. */
  async function swallow() {
    const { bug, copy } = prey!;
    const said = words(bug, copy);
    const many = bug.copies.length > 1 ? ` Found in ${bug.copies.length} places.` : '';
    card.tell({ ...said, why: said.why + many, url: bug.url });
    eaten++;
    remove(prey!);
    aside();
    clearTimeout(pause);
    pause = setTimeout(next, still ? 2200 : 2600);
    const talk = shown;
    const note = await repaint(bug);
    if (shown === talk) card.note(note ?? 'Nothing was changed. This one is for whoever builds the page.');
  }

  function remove(moth: Moth) {
    const under = card.root.activeElement === moth.button;
    moth.button.remove();
    moths = moths.filter((other) => other !== moth);
    queue = queue.filter((other) => other !== moth);
    if (prey === moth) {
      prey = null;
      butiki.leave();
    }
    update();
    if (under) card.focus();
  }

  /** The page took away what the moth sat on. It moves to another copy if there is one. */
  function move(moth: Moth) {
    const [other] = place([moth.bug]);
    if (other) {
      Object.assign(moth, other);
      return;
    }
    lost = true;
    const hunted = moth === prey;
    remove(moth);
    if (!moths.length) changed();
    else if (hunted) next();
  }

  function copy() {
    const list = report(found, location.href);
    const write = (event: ClipboardEvent) => {
      event.stopImmediatePropagation(); // some pages add their own words to what is copied
      event.preventDefault();
      event.clipboardData!.clearData();
      event.clipboardData!.setData('text/plain', list);
    };
    // The newer navigator.clipboard is missing on http pages, and a page can forbid it.
    addEventListener('copy', write, { capture: true, once: true });
    if (document.execCommand('copy')) card.copied();
    removeEventListener('copy', write, { capture: true });
  }

  function frame(now: number) {
    if (over.signal.aborted) return;
    const seconds = Math.min(0.033, (now - last) / 1000);
    const window = view();
    last = now;
    card.stay();
    if (sits) butiki.sit(window);
    else if (!still) {
      time += seconds;
      butiki.step(seconds, time, window, moths.filter((moth) => moth.state === 'sitting'));
    }
    const grip = butiki.grip();
    if (prey && grip) Object.assign(prey, { state: 'caught', x: grip.x, y: grip.y, grip });
    for (const moth of moths) {
      if (moth.state === 'caught' || moth.copy.el.isConnected) moveMoth(moth, seconds, time, still);
      else move(moth);
    }
    card.ring(shown && shown.copy.el.isConnected ? boxOf(shown.mark) : null);
    draw(seconds, window);
    requestAnimationFrame(frame);
  }

  function draw(seconds: number, window: Box) {
    const ratio = card.canvas.width / window.w;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, window.w, window.h);
    ctx.translate(-window.x, -window.y);
    const paint = (moth: Moth) => drawMoth(ctx, moth, wings, trunk, time, still, moth === prey);
    moths.filter((moth) => moth.state !== 'flying').forEach(paint);
    butiki.draw(still ? 0 : seconds, window);
    moths.filter((moth) => moth.state === 'flying').forEach(paint);
  }

  start();
  return { close };
}
