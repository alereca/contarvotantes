import { readFileSync } from 'node:fs';
import { screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const [, code] = readFileSync('index.html', 'utf8').match(
  /<script>(.*?)<\/script>/s,
)!;
const reload = vi.fn();
new Function('location', code)({ origin: location.origin, reload });

beforeEach(() => {
  vi.useFakeTimers();
  reload.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
});

const failScript = (src: string) => {
  document.body.innerHTML = `<div id="root"></div><script type="module" src="${src}"></script>`;
  document.querySelector('script')!.dispatchEvent(new Event('error'));
};

it('explains and reloads when the script of the app is gone', () => {
  failScript('/assets/index-previous.js');
  expect(screen.getByRole('alert')).toHaveTextContent(
    'no borres los datos del navegador',
  );
  expect(reload).not.toHaveBeenCalled();
  vi.advanceTimersByTime(5000);
  expect(reload).toHaveBeenCalledOnce();
});

it('leaves the app alone when the script of an extension fails', () => {
  failScript('chrome-extension://some-extension/content.js');
  vi.advanceTimersByTime(5000);
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(reload).not.toHaveBeenCalled();
});
