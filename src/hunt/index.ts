import type { Hunt, Options } from '../types.ts';

export function hunt(_options: Options): Hunt {
  const host = document.createElement('butiki-app');
  document.documentElement.append(host);
  return {
    close() {
      const open = host.isConnected;
      host.remove();
      return open;
    },
  };
}
