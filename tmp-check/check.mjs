import { execSync, spawn } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const NEW = 'http://localhost:8787';
const OLD = 'http://127.0.0.1:4173';
const up = async (url) => {
  for (let i = 0; i < 60; i++) {
    try {
      await fetch(url);
      return;
    } catch {
      await new Promise((done) => setTimeout(done, 500));
    }
  }
  throw new Error(`${url} did not start`);
};
const serve = async (command, url) => {
  const child = spawn(command, {
    shell: true,
    detached: true,
    stdio: 'ignore',
  });
  await up(url);
  return async () => {
    process.kill(-child.pid, 'SIGKILL');
    for (let i = 0; i < 40; i++) {
      try {
        await fetch(url);
        await new Promise((done) => setTimeout(done, 250));
      } catch {
        return;
      }
    }
    throw new Error('server still up');
  };
};
const ok = (name) => console.log(`PASS ${name}`);

const startNew = () => serve('npx wrangler dev --port 8787', NEW);
let stopNew = await startNew();
await serve('npx vite preview --host 127.0.0.1 --port 4173', OLD);

const paths = [
  '/',
  '/index.html',
  '/sw.js',
  '/manifest.webmanifest',
  '/robots.txt',
  '/no-existe',
  ...readdirSync('dist/assets')
    .filter((file) => /\.(js|css)$/.test(file))
    .map((file) => `/assets/${file}`),
];
for (const path of paths) {
  const response = await fetch(NEW + path, { redirect: 'manual' });
  console.log(
    response.status,
    path,
    '|',
    response.headers.get('content-type'),
    '|',
    response.headers.get('cache-control'),
  );
  if (response.status === 200)
    assert.match(
      response.headers.get('cache-control'),
      /max-age=0, must-revalidate/,
    );
}
ok('headers');

const browser = await chromium.launch({ channel: 'chrome' });
console.log('chrome', browser.version());
const context = await browser.newContext({
  permissions: ['clipboard-read', 'clipboard-write'],
  viewport: { width: 1280, height: 900 },
});
const errors = [];
const open = async (url) => {
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.goto(url);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise((done) =>
        navigator.serviceWorker.addEventListener('controllerchange', done, {
          once: true,
        }),
      );
  });
  return page;
};
const ordenes = (page) =>
  page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('contarvotantes:v2'));
    return store.mesas
      .flatMap(({ tally }) => tally.entries.map(({ orden }) => orden))
      .sort((a, b) => a - b);
  });
const register = async (page, orden) => {
  await page.locator('body').click({ position: { x: 5, y: 500 } });
  await page.keyboard.type(String(orden));
  await page.keyboard.press('Enter');
  await page.waitForFunction(
    (n) => localStorage.getItem('contarvotantes:v2')?.includes(`"orden":${n},`),
    orden,
  );
};

const page = await open(NEW);
ok('service worker controls the page');
const cached = await page.evaluate(async () => {
  const urls = [];
  for (const name of await caches.keys())
    for (const { url } of await (await caches.open(name)).keys())
      urls.push(new URL(url).pathname);
  return urls.sort();
});
console.log('precached', cached.length, cached.join(' '));
assert(cached.includes('/index.html'));
await register(page, 12);
await register(page, 34);

await stopNew();
await page.reload();
await page.getByRole('heading', { level: 1 }).waitFor();
assert.deepEqual(await ordenes(page), [12, 34]);
await register(page, 56);
const deep = await context.newPage();
await deep.goto(`${NEW}/index.html`);
await deep.getByRole('heading', { level: 1 }).waitFor();
await deep.close();
await page.reload();
assert.deepEqual(await ordenes(page), [12, 34, 56]);
ok('opens, keeps the count and registers with the server down');

const old = await open(OLD);
assert.equal(
  await old.evaluate(
    () =>
      localStorage.getItem('contarvotantes:v2')?.includes('"orden"') ?? false,
  ),
  false,
);
ok('a second address does not see the first count');
await register(old, 7);
await register(old, 12);
await old.getByRole('button', { name: 'Copiar código de relevo' }).click();
await old.getByText('Código de relevo copiado').waitFor();
const code = await old.evaluate(() => navigator.clipboard.readText());
await page.bringToFront();
await page.getByRole('button', { name: 'Importar / combinar' }).click();
await page.getByLabel('Código de relevo o respaldo JSON').fill(code);
await page.getByText('1 nuevo votante, 1 ya registrado').waitFor();
await page.getByRole('button', { name: 'Combinar registros' }).click();
await page.getByText('Registros combinados.').waitFor();
assert.deepEqual(await ordenes(page), [7, 12, 34, 56]);
assert.deepEqual(await ordenes(old), [7, 12]);
ok('the handover code moves a count between addresses');

const source = readFileSync('src/copy.ts', 'utf8');
writeFileSync(
  'src/copy.ts',
  source.replace(
    "appName: 'Contarvotantes'",
    "appName: 'Contarvotantes nueva'",
  ),
);
execSync('npm run build');
stopNew = await startNew();
await page.reload();
await page.getByText('Hay una versión nueva disponible.').waitFor();
assert.equal(
  await page.getByRole('heading', { level: 1 }).innerText(),
  'Contarvotantes',
);
ok('after a deploy the app offers the new version');
await page.getByRole('button', { name: 'Actualizar' }).click();
await page
  .getByRole('heading', { level: 1, name: 'Contarvotantes nueva' })
  .waitFor();
assert.deepEqual(await ordenes(page), [7, 12, 34, 56]);
ok('updating keeps the count');

assert.deepEqual(errors, []);
await browser.close();
process.exit(0);
