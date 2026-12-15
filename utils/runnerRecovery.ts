export const RUNNER_RETRY_PARAM = '_runner_boot';

export function errorDetails(value: unknown): { message: string; stack?: string } {
  if (value && typeof value === 'object') {
    const { name, message, stack } = value as { name?: unknown; message?: unknown; stack?: unknown };
    if (typeof message === 'string' && message) {
      return {
        message: typeof name === 'string' && name && name !== 'Error' ? `${name}: ${message}` : message,
        ...(typeof stack === 'string' ? { stack } : {}),
      };
    }
  }
  if (typeof value === 'object' && value !== null) {
    try { return { message: JSON.stringify(value) }; } catch { /* circular object */ }
  }
  return { message: String(value) };
}

export function isModuleLoadError(message: string): boolean {
  return /importing a module script failed|failed to fetch dynamically imported module|error loading dynamically imported module|failed to load module script|loading chunk .+ failed/i.test(message);
}

export function freshRunnerURL(href: string, token = Date.now()): string {
  const url = new URL(href);
  url.searchParams.set(RUNNER_RETRY_PARAM, String(token));
  return url.href;
}

export function canRetryModuleLoad(message: string, href: string, online: boolean): boolean {
  return online && isModuleLoadError(message) && !new URL(href).searchParams.has(RUNNER_RETRY_PARAM);
}
