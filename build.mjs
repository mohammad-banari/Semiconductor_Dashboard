import { readFile, mkdir, writeFile, copyFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';

const read = file => readFile('src/' + file, 'utf8');
const [page, style, core, ui] = await Promise.all(
  ['index.html', 'style.css', 'core.ts', 'app.ts'].map(read)
);

// A single local HTML file works even on file://, with no toolchain at runtime.
// Replace just the UI's one static import; both sources share a module scope.
const app = ui.replace(/^import\s*\{[^}]+\}\s*from '\.\/core\.ts';/m, '');
if (ui === app) throw Error('Expected the UI to import core.ts');
const js = stripTypeScriptTypes(core + '\n' + app)
  .split('\n').map(line => line.trimEnd()).join('\n');
const output = page.replace('/* STYLES */', () => style).replace('/* MODULE */', () => js);
await mkdir('dist', { recursive: true });
await writeFile('dist/WaferScope.html', output);
if (process.argv.includes('--release')) await copyFile('dist/WaferScope.html', 'WaferScope.html');
console.log('Open dist/WaferScope.html in a browser');
