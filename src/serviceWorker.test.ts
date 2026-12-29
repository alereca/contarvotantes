// @vitest-environment node
import { readFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createContext, runInContext } from 'node:vm';
import { build } from 'vite';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

const ORIGIN = 'https://app.test';
let dist: string;
let page: string;

beforeAll(async () => {
  vi.stubEnv('NODE_ENV', 'production');
  dist = await mkdtemp(join(tmpdir(), 'contarvotantes-'));
  await build({ logLevel: 'silent', build: { outDir: dist } });
  page = readFileSync(join(dist, 'index.html'), 'utf8');
}, 60_000);

afterAll(async () => {
  vi.unstubAllEnvs();
  await rm(dist, { recursive: true, force: true });
});

const scriptOf = (html: string) => html.match(/\/assets\/index-[\w-]+\.js/)![0];

/**
 * Installs the built service worker while the server gives `servedPage` as the
 * page and this build's copy of every other file. Returns what it saved.
 */
async function install(servedPage: string) {
  const saved = new Map<string, Response>();
  const urlOf = (request: Request | string) =>
    typeof request === 'string' ? request : request.url;
  const cache = {
    match: async (request: Request | string) => saved.get(urlOf(request)),
    put: async (request: Request | string, response: Response) =>
      saved.set(urlOf(request), response),
  };
  const serve = async ({ url, integrity }: Request) => {
    const { pathname } = new URL(url);
    const body =
      pathname === '/index.html'
        ? Buffer.from(servedPage)
        : readFileSync(join(dist, pathname));
    // A data URL lets the real fetch check the integrity, as a browser does.
    const data = `data:;base64,${body.toString('base64')}`;
    const response = await fetch(data, { integrity });
    return new Response(await response.arrayBuffer());
  };

  let onInstall: ((event: object) => void) | undefined;
  const worker = createContext({
    URL,
    Headers,
    Request,
    Response,
    setTimeout,
    ExtendableEvent: Event,
    FetchEvent: Event,
    location: new URL('/sw.js', ORIGIN),
    registration: { scope: `${ORIGIN}/` },
    caches: { open: async () => cache, match: cache.match },
    fetch: serve,
    addEventListener(type: string, listener: (event: object) => void) {
      if (type === 'install') onInstall = listener;
    },
  });
  worker.self = worker;
  const run = (file: string) =>
    runInContext(readFileSync(join(dist, file), 'utf8'), worker);
  worker.importScripts = (url: string) => run(new URL(url).pathname);
  run('sw.js');
  await vi.waitUntil(() => onInstall);

  let installed: Promise<unknown> | undefined;
  onInstall!({
    type: 'install',
    waitUntil: (done: Promise<unknown>) => (installed = done),
  });
  await installed;
  return new Map(
    await Promise.all(
      [...saved].map(
        async ([url, response]) =>
          [new URL(url).pathname, await response.text()] as const,
      ),
    ),
  );
}

it('saves a page that can open without a connection', async () => {
  const saved = await install(page);
  expect(saved.get('/index.html')).toBe(page);
  expect(saved.has(scriptOf(page))).toBe(true);
});

it('does not save the page of another version', async () => {
  // While a deploy spreads, the server can still answer with the old page. Its
  // script is not in the new version, so a phone that saved it would open
  // blank until the next deploy.
  const old = page.replace(scriptOf(page), '/assets/index-previous.js');
  await expect(install(old)).rejects.toMatchObject({
    cause: { message: 'integrity mismatch' },
  });
});
