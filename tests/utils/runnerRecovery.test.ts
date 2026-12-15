import { describe, expect, it } from 'vitest';
import { canRetryModuleLoad, errorDetails, freshRunnerURL, isModuleLoadError } from '../../utils/runnerRecovery';

describe('runner crash recovery', () => {
  const href = 'https://example.test/?lang=uk#start';
  const message = 'Importing a module script failed.';
  it('retains the Safari TypeError instead of serializing it as {}', () => {
    const err = new TypeError(message);
    expect(JSON.stringify(err)).toBe('{}');
    expect(errorDetails(err)).toEqual({ message: `TypeError: ${message}`, stack: err.stack });
    expect(errorDetails(new DOMException('The operation failed', 'AbortError')).message).toBe('AbortError: The operation failed');
  });

  it('retries browser module failures online once without losing the current URL context', () => {
    expect(isModuleLoadError('Failed to fetch dynamically imported module: /assets/scene.js')).toBe(true);
    expect(canRetryModuleLoad(message, href, true)).toBe(true);
    expect(freshRunnerURL(href, 123)).toBe('https://example.test/?lang=uk&_runner_boot=123#start');
    expect(canRetryModuleLoad(message, freshRunnerURL(href, 123), true)).toBe(false);
    expect(canRetryModuleLoad(message, href, false)).toBe(false);
    expect(canRetryModuleLoad('Out of memory', href, true)).toBe(false);
  });
});
