# Butiki

A house lizard that hunts the accessibility bugs on the page you are looking at.

![The butiki eats a moth, and a card explains the bug it sat on](docs/butiki.webp)

_Butiki_ is the Filipino word for the little gecko on every kitchen wall. It keeps a house free of insects. This one is a Chrome extension: click its icon on any website, and a moth lands on each bug it finds. Click a moth. The butiki runs over and eats it, and a card tells you in plain words what is wrong there, why it matters, and what to write instead.

- **It checks its own advice.** When text is too faint, it repaints it in the nearest colour that can be read, on your screen only, and measures it again. Everything goes back when you close it.
- **One moth for each cause.** Forty grey links are one mistake, so they get one moth. The worst six come first.
- **It keeps to itself.** No account, no server, no AI. It sends nothing anywhere and saves nothing. It can only see a page after you click its icon there.
- **Copy the list** turns everything it found into Markdown, ready for a GitHub issue.

It works from the keyboard. With reduced motion switched on, the butiki sits still and the moths are eaten where they are. Without WebGL it is a still picture, and the bugs are explained all the same.

## Try it

You need Chrome 120 or newer, on a computer.

1. Download [butiki.zip](https://github.com/m4tr1XxX/butiki/releases/latest/download/butiki.zip) and unzip it. Keep the folder: Chrome loads Butiki from there.
2. Open `chrome://extensions` and switch on **Developer mode**, at the top right.
3. Click **Load unpacked** and choose the unzipped folder.
4. Open any website, click the puzzle piece in Chrome's toolbar, and choose **Butiki**.
5. Click a moth. To send the butiki home, click its icon again.

### Build it yourself

You need Node 22.

```sh
npm ci
npm run build
```

Then load the folder `dist/extension` as in steps 2 and 3. Or open `dist/demo/index.html`: a made-up lamp shop with five bugs in it.

## What it can't do

A checker finds only some accessibility problems. It can see that a picture has no description, but not that the description is wrong. So a page with no moths is not a page with no bugs: a person should still try it with a keyboard and a screen reader. The card says how many places need a person to judge.

It does not look inside embedded frames, and Chrome lets no extension onto its own pages or the Web Store. To use it on a file on your computer, first switch on **Allow access to file URLs** in the extension's details.

## How it works

The bugs come from [axe-core](https://github.com/dequelabs/axe-core), with its rules for WCAG 2.2, levels A and AA. Everything else is written for this project in TypeScript, with no framework: nothing that could clash with the page it runs on.

**The hunt** (`src/hunt`)

| File         | What it does                                                                    |
| ------------ | ------------------------------------------------------------------------------- |
| `hunter.ts`  | Joins it all, from the first look at the page until it is closed                |
| `scan.ts`    | Runs axe-core, and groups what it finds by cause                                |
| `words.ts`   | Explains each rule in plain words, with the code to change                      |
| `flock.ts`   | Which moths are out, which still wait, and which one is hunted                  |
| `chase.ts`   | Sends the butiki after a moth, and lets the card explain it                     |
| `place.ts`   | Picks the copy that is easiest to see, and a free place beside it               |
| `colour.ts`  | Finds the nearest readable colour, by WCAG's formula                            |
| `repaint.ts` | Repaints faint text, checks it again, and puts it back                          |
| `layer.ts`   | The layer over the page. Its styles can't leak out, and the page's can't get in |
| `card.ts`    | The card and its buttons                                                        |
| `stage.ts`   | The canvas and its time: moves and draws everything on it                       |

**The butiki** (`src/butiki`)

| File                             | What it does                                                                                                                    |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `body.ts`, `feet.ts`             | The skeleton. The spine is a chain that follows the neck, and each foot holds its place on the page until the body has moved on |
| `mind.ts`, `moves.ts`, `bite.ts` | What it wants: rest, run, aim, lunge, hold, or drop its tail and flee                                                           |
| `skin.ts`, `net.ts`              | One flat picture cut into 4,016 triangles, bent to the skeleton with WebGL                                                      |
| `painter.ts`, `tongue.ts`        | The tongue, and the tail it dropped                                                                                             |

Some of it is true to life. A house gecko bites, because it has no long tongue to shoot. It has no eyelids, so it licks its eyes clean. And if you grab it (click on it), it drops its tail and grows a new one.

## Working on it

```sh
npx playwright install chromium   # once
npm run check                     # style, types, unit tests, build, and tests in a real browser
npm run pictures                  # remakes the pictures and the net of triangles from art/
npm run clip                      # films the demo page for this README
```

The browser tests install the real extension and press its real icon. They cover pages that are hard to work on: one that allows no scripts, one with 10,000 elements, one with a dialog open, and one that changes by itself.

## License

MIT. axe-core is included unchanged under its own license, the MPL-2.0.
