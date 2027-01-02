import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const html = readFileSync('index.html', 'utf8');
const vercel = JSON.parse(readFileSync('vercel.json', 'utf8')) as { headers: { headers: { key: string; value: string }[] }[] };
const csp = vercel.headers.flatMap(h => h.headers).find(h => h.key === 'Content-Security-Policy')!.value;
const scriptSrc = csp.split(';').map(s => s.trim()).find(s => s.startsWith('script-src'))!;

describe('production CSP script-src', () => {
    it('has no unsafe-eval / unsafe-inline', () => {
        expect(scriptSrc).not.toContain("'unsafe-eval'");
        expect(scriptSrc).not.toContain("'unsafe-inline'");
    });

    it('allows exactly the inline scripts present in index.html via sha256 hashes', () => {
        const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]!);
        expect(inline.length).toBeGreaterThan(0);
        for (const body of inline) {
            const hash = `'sha256-${createHash('sha256').update(body).digest('base64')}'`;
            expect(scriptSrc, 'update the hash in vercel.json after editing the inline script').toContain(hash);
        }
    });
});
