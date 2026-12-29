import axe from 'axe-core';
import { assets } from '../src/assets.ts';
import { hunt } from '../src/hunt/index.ts';
import type { Hunt } from '../src/types.ts';

let butiki: Hunt | undefined;

function start() {
  butiki?.close();
  butiki = hunt({ assets, axe, follow: true });
}

document.querySelector('#start')!.addEventListener('click', start);
start();
