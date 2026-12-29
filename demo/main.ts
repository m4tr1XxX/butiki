/* PLUGINS */
import axe from 'axe-core';

/* COMPONENTS */
import { hunt } from '../src/hunt/index.ts';

/* UTILS */
import { ASSETS } from '../src/assets.ts';

/* TYPES */
import type { Hunt } from '../src/types/index.ts';

let butiki: Hunt | undefined;

function start() {
    butiki?.close();
    butiki = hunt({ assets: ASSETS, axe, should_focus: false });
}

document.querySelector('#start')!.addEventListener('click', start);
start();
