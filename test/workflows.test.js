// @vitest-environment node
// Pins the CI rules of spec env-branching-strategy to the workflow files.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

const workflow = (/** @type {string} */ name) => parse(readFileSync(join(import.meta.dirname, '..', '.github', 'workflows', name), 'utf8'));

describe('CI workflow', () => {
  const ci = workflow('ci.yml');

  it('checks every push and PR on the three environment branches', () => {
    expect(ci.on.push.branches).toEqual(['dev', 'test', 'main']);
    expect(ci.on.pull_request.branches).toEqual(['dev', 'test', 'main']);
    const runs = ci.jobs.checks.steps.map((/** @type {any} */ s) => s.run).filter(Boolean);
    for (const cmd of ['npm run lint', 'npm run typecheck', 'npm test', 'npm run build']) expect(runs).toContain(cmd);
  });

  it('offers the Test build only on pushes to test', () => {
    expect(ci.jobs['test-build'].if).toContain("refs/heads/test");
    expect(ci.jobs['test-build'].steps.some((/** @type {any} */ s) => s.run === 'npm run build:test')).toBe(true);
  });

  it('creates a draft release, uploads to the Chrome Web Store, and publishes only after upload succeeds', () => {
    const release = ci.jobs.release;
    expect(release.if).toContain('refs/heads/main');
    expect(release.needs).toBe('checks');
    const steps = release.steps;
    const pending = "steps.release.outputs.pending == 'true'";

    const prepareIndex = steps.findIndex((/** @type {any} */ s) => s.id === 'release');
    const prepare = steps[prepareIndex];
    expect(prepare.run).toContain('--draft');
    expect(prepare.run).toContain('isDraft');

    const auth = steps.find((/** @type {any} */ s) => String(s.uses).startsWith('google-github-actions/auth'));
    expect(auth.if).toContain(pending);
    expect(auth.with.access_token_scopes).toBe('https://www.googleapis.com/auth/chromewebstore');

    const uploadIndex = steps.findIndex((/** @type {any} */ s) => String(s.run).includes('scripts/cws-publish.mjs'));
    expect(steps[uploadIndex].if).toBe(pending);
    expect(uploadIndex).toBeGreaterThan(prepareIndex);

    const publishIndex = steps.findIndex((/** @type {any} */ s) => String(s.run).includes('gh release edit') && String(s.run).includes('--draft=false'));
    expect(publishIndex).toBeGreaterThan(uploadIndex);
    expect(steps[publishIndex].if).toBe(pending);
  });
});

describe('PR Guard', () => {
  it('allows only feature/* -> dev, dev -> test, test -> main', () => {
    const script = workflow('pr-guard.yml').jobs.guard.steps.find((/** @type {any} */ s) => s.name === 'Validate PR base/head').run;
    expect(script).toContain('main) [ "$HEAD" = "test" ]');
    expect(script).toContain('test) [ "$HEAD" = "dev" ]');
    expect(script).toContain('feature/*');
  });
});
