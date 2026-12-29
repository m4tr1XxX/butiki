import type { Bug, Hunt, Options } from '../types.ts';
import { createCard } from './card.ts';
import { createMoth, moveMoth, type Moth } from './moth.ts';
import { boxOf, inWindow, place } from './place.ts';
import { createRepaint } from './repaint.ts';
import { report } from './report.ts';
import { createScanner } from './scan.ts';
import { words } from './words.ts';

/** Moths let out at one time. More would cover the page. */
const ROUND = 6;

const kinds = (n: number) => `${n} ${n === 1 ? 'kind' : 'kinds'} of bugs`;

/** Checks the page, lets out a moth for each cause it finds, and sends the butiki after the ones that are clicked. */
export function hunt({ axe }: Options): Hunt {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const over = new AbortController();
  const scanner = createScanner(axe);
  const { repaint, restore } = createRepaint(scanner);
  const card = createCard({ eat, copy, again: look, still: (on) => { still = on; }, close });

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
    card.host.remove();
    return true;
  }

  /** Checks the page from the start. */
  async function look() {
    restore();
    for (const moth of moths) moth.button.remove();
    [found, waiting, moths, queue] = [[], [], [], []];
    clearTimeout(pause);
    [judge, eaten, lost, prey, shown] = [0, 0, false, null, null];
    card.tell({ title: 'Looking at this page…' });
    card.update({ count: '', eat: '', copy: false, again: false, still: false });
    // A huge page can take seconds to check, and nothing is painted meanwhile. So first be sure that the card is.
    await new Promise((painted) => requestAnimationFrame(() => setTimeout(painted)));
    try {
      if (!over.signal.aborted) ({ bugs: found, judge } = await scanner.page());
    } catch (error) {
      card.tell({ title: 'The butiki tripped', why: `It could not check this page: ${(error as Error).message}` });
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
      still: !calm && found.length > 0,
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
    swallow();
  }

  function reveal(moth: Moth) {
    const box = boxOf(moth.mark);
    if (box && !inWindow(box, 90, 60)) moth.copy.el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: still ? 'instant' : 'smooth' });
  }

  /** The butiki has eaten it, so now the card explains it. */
  async function swallow() {
    const { bug, copy } = prey!;
    const said = words(bug, copy);
    const many = bug.copies.length > 1 ? ` Found in ${bug.copies.length} places.` : '';
    card.tell({ ...said, why: said.why + many, url: bug.url });
    eaten++;
    remove(prey!);
    card.aside(boxOf(shown!.mark));
    clearTimeout(pause);
    pause = setTimeout(next, 2200);
    const talk = shown;
    const note = await repaint(bug);
    if (shown === talk) card.note(note ?? 'Nothing was changed. This one is for whoever builds the page.');
  }

  function remove(moth: Moth) {
    const focused = card.root.activeElement === moth.button;
    moth.button.remove();
    moths = moths.filter((other) => other !== moth);
    queue = queue.filter((other) => other !== moth);
    if (prey === moth) prey = null;
    update();
    if (!focused) return;
    if (moths.length) moths[0].button.focus();
    else card.focus();
  }

  /** The page took away what the moth sat on. It moves to another copy if there is one. */
  function move(moth: Moth) {
    const [other] = place([moth.bug]);
    if (other) {
      Object.assign(moth, other);
      return;
    }
    lost = true;
    remove(moth);
    if (!moths.length) changed();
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
    last = now;
    if (!still) time += seconds;
    card.stay();
    for (const moth of moths) {
      if (moth.copy.el.isConnected) moveMoth(moth, seconds, time, still);
      else move(moth);
    }
    card.ring(shown && shown.copy.el.isConnected ? boxOf(shown.mark) : null);
    requestAnimationFrame(frame);
  }

  card.stay();
  look();
  requestAnimationFrame(frame);
  return { close };
}
