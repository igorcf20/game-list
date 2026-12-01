// Gera extension/dist e o zip em public/extensao/ para download no site.
// Uso: BG_APP_URL=https://seu-site.vercel.app npm run build:extension
import { build } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { zipSync } from 'fflate';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const dist = join(root, 'dist');
const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined;
const configured = process.env.BG_APP_URL || process.env.APP_URL || vercelUrl;
if (!configured && process.env.VERCEL) {
  throw new Error('Defina APP_URL: a extensão precisa saber o endereço do site.');
}
const appUrl = (configured ?? 'http://localhost:3000').replace(/\/$/, '');

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

await build({
  entryPoints: ['background', 'popup', 'connect'].map((n) => join(root, 'src', `${n}.ts`)),
  outdir: dist,
  bundle: true,
  format: 'esm',
  target: 'chrome120',
  minify: true,
  define: { __APP_URL__: JSON.stringify(appUrl) },
});

const manifest = readFileSync(join(root, 'manifest.json'), 'utf8').replaceAll('__APP_URL__', appUrl);
writeFileSync(join(dist, 'manifest.json'), manifest);
for (const f of ['popup.html', 'popup.css']) cpSync(join(root, f), join(dist, f));
cpSync(join(root, 'icons'), join(dist, 'icons'), { recursive: true });

const zipDir = join(root, '..', 'public', 'extensao');
mkdirSync(zipDir, { recursive: true });
const zipPath = join(zipDir, 'biblioteca-global-extensao.zip');
const files = {};
const walk = (dir, prefix = '') => {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, `${prefix}${name}/`);
    else files[`${prefix}${name}`] = readFileSync(full);
  }
};
walk(dist);
writeFileSync(zipPath, zipSync(files, { level: 9 }));
console.log(`extensão gerada para ${appUrl}: ${dist} e ${zipPath}`);
