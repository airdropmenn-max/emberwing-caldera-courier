// EMBERWING — volcanic caldera updraft courier.
// Hand-in program: copies game/ and screenshots/ to the output directory and
// writes dossier.json with the kit library, byte for byte as the scorer does.
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Fail loudly here rather than hand in a dossier the gate would refuse.
const indexHtml = join(repoDir, 'game', 'index.html');
if (!existsSync(indexHtml)) throw new Error('EMBERWING: game/index.html is missing');
const shots = readdirSync(join(repoDir, 'screenshots')).filter((n) => /\.(jpe?g|png)$/i.test(n));
if (shots.length < 3 || shots.length > 4) {
  throw new Error(`EMBERWING: screenshots/ holds ${shots.length} images, the bounty wants 3 or 4`);
}

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });
cpSync(join(repoDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log('EMBERWING — volcanic caldera updraft courier (9 legs, 3 skins, 18 feats)');
console.log(`hand-in: game/ + ${shots.length} screenshots (${shots.sort().join(', ')})`);
console.log(`EMBERWING dossier written: ${dossier.length} bytes to ${outputDir}`);
