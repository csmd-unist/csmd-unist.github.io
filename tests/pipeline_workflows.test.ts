import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { parse } from 'yaml';

const WORKFLOW_DIR = '.github/workflows';
const WRITE_PERMISSIONS: Record<string, string> = { pages: 'write', 'id-token': 'write' };

interface Step {
  uses?: string;
  run?: string;
  with?: Record<string, unknown>;
}

interface Workflow {
  on: Record<string, unknown>;
  permissions: Record<string, string>;
  jobs: Record<string, { uses?: string; needs?: string | string[]; if?: string; permissions?: Record<string, string>; steps?: Step[] }>;
}

const workflows = readdirSync(WORKFLOW_DIR).map((name) => {
  const source = readFileSync(`${WORKFLOW_DIR}/${name}`, 'utf8');
  return { name, source, data: parse(source) as Workflow };
});

for (const { name, source, data } of workflows) {
  const steps = Object.values(data.jobs).flatMap((job) => job.steps ?? []);

  test(`${name}: read-only by default, writing only for the Pages job`, () => {
    assert.deepEqual(data.permissions, { contents: 'read' });
    for (const [job_name, { permissions }] of Object.entries(data.jobs)) {
      const expected = job_name === 'deploy' ? WRITE_PERMISSIONS : { contents: 'read' };
      if (permissions || job_name === 'deploy') assert.deepEqual(permissions, expected, job_name);
    }
  });

  test(`${name}: every action is fixed to a commit with its version in a comment`, () => {
    for (const line of source.split('\n').filter((item) => /^\s*(- )?uses:/.test(item))) {
      assert.match(line, /uses: (\.\/\.github\/workflows\/[a-z]+\.yml|[\w-]+\/[\w-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+)$/);
    }
  });

  test(`${name}: no secrets, no pull_request_target, no stored credentials, no expression in a script`, () => {
    assert.ok(!('pull_request_target' in data.on) && !('workflow_run' in data.on));
    assert.doesNotMatch(source, /\$\{\{[^}]*secrets/);
    for (const step of steps) {
      assert.doesNotMatch(step.run ?? '', /\$\{\{/);
      if (step.uses?.startsWith('actions/checkout@')) assert.equal(step.with?.['persist-credentials'], false);
    }
  });
}

test('the check job runs every command before the site is kept', () => {
  const steps = workflows.find(({ name }) => name === 'check.yml')?.data.jobs.check?.steps ?? [];
  const commands = steps.flatMap(({ run }) => run ?? []).filter((run) => run.startsWith('npm'));
  assert.deepEqual(commands, ['npm ci --no-audit --no-fund', 'npm run check', 'npm run typecheck', 'npm test', 'npm run build', 'npm run check:dist']);
});

test('the site is published only after the checks and the release check', () => {
  const { release, deploy } = workflows.find(({ name }) => name === 'deploy.yml')?.data.jobs ?? {};
  assert.deepEqual(deploy?.needs, ['check', 'release']);
  assert.equal(deploy?.if, release?.if);
  assert.equal(release?.needs, 'check');
  const release_scripts = (release?.steps ?? []).map(({ run }) => run ?? '');
  assert.ok(release_scripts.includes('npm run check:release'));
  // The files are checked again where no package is installed, and only for the latest commit.
  assert.ok(release_scripts.some((run) => run.includes('npm run check:dist')));
  assert.ok(release_scripts.some((run) => run.includes('git ls-remote origin refs/heads/main') && run.includes('$GITHUB_SHA')));
  assert.ok(!release_scripts.some((run) => /npm (ci|install)/.test(run)));
  assert.ok(deploy?.steps?.every(({ run }) => run === undefined));
});

test('every folder of CODEOWNERS exists and has an owner', () => {
  const lines = readFileSync('.github/CODEOWNERS', 'utf8').split('\n').filter((line) => line && !line.startsWith('#'));
  assert.match(lines[0] ?? '', /^\*\s+@/);
  for (const line of lines) {
    const [pattern = '', ...owners] = line.split(/\s+/);
    assert.ok(owners.length > 0 && owners.every((owner) => /^@[\w-]+(\/[\w-]+)?$/.test(owner)), line);
    if (pattern !== '*') assert.ok(existsSync(pattern.slice(1)), pattern);
  }
});

test('every package comes from the npm registry with a checksum', () => {
  const { packages } = JSON.parse(readFileSync('package-lock.json', 'utf8')) as { packages: Record<string, { resolved?: string; integrity?: string }> };
  for (const [path, { resolved, integrity }] of Object.entries(packages).filter(([name]) => name !== '')) {
    assert.ok(resolved?.startsWith('https://registry.npmjs.org/'), path);
    assert.match(integrity ?? '', /^sha512-/, path);
  }
});
