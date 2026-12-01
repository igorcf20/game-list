// Gera extension/dist e o zip em public/extensao/ para download no site.
// Uso: BG_APP_URL=https://seu-site.vercel.app npm run build:extension
import { build } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const dist = join(root, 'dist');
const appUrl = (process.env.BG_APP_URL ?? process.env.APP_URL ?? 'http://localhost:3000').replace(/\/$/, '');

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
rmSync(zipPath, { force: true });
execSync(`zip -qr ${JSON.stringify(zipPath)} .`, { cwd: dist });
console.log(`extensão gerada para ${appUrl}: ${dist} e ${zipPath}`);
