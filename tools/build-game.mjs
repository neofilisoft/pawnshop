import { build } from 'vite';
import { renameSync } from 'node:fs';
await build({ configFile: 'vite.game.config.ts', logLevel: 'info' });
renameSync('dist-game/game.html', 'dist-game/pawnshop5-enhanced.html');
console.log('dist-game/pawnshop5-enhanced.html written');
