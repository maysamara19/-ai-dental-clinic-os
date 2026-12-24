import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'src/db/migrations');

function main() {
  if (!fs.existsSync(MIGRATIONS_DIR)) {
    throw new Error(`Migrations directory not found: ${MIGRATIONS_DIR}`);
  }

  const files = fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort();
  const forward = files.filter((f) => !f.includes('rollback'));
  const rollbacks = new Set(files.filter((f) => f.includes('rollback')));

  if (forward.length === 0) {
    throw new Error('No forward SQL migrations found.');
  }

  const issues = [];
  const manifest = [];

  for (let i = 0; i < forward.length; i += 1) {
    const file = forward[i];
    const match = file.match(/^(\d{4})_(.+)\.sql$/);
    if (!match) {
      issues.push(`Invalid migration filename format: ${file}`);
      continue;
    }
    const seq = Number(match[1]);
    if (seq !== i) {
      issues.push(`Migration sequence gap/mismatch: expected ${String(i).padStart(4, '0')}, got ${match[1]} (${file})`);
    }

    const expectedRollback = `${match[1]}_rollback_${match[2]}.sql`;
    if (!rollbacks.has(expectedRollback)) {
      issues.push(`Missing rollback migration for ${file}: expected ${expectedRollback}`);
    }

    const fullPath = path.join(MIGRATIONS_DIR, file);
    const content = fs.readFileSync(fullPath, 'utf8');
    const sha256 = crypto.createHash('sha256').update(content, 'utf8').digest('hex');

    if (/GRANT\s+.*BYPASSRLS/i.test(content) || /ALTER\s+ROLE\s+app_user\s+.*BYPASSRLS/i.test(content)) {
      issues.push(`SECURITY VIOLATION in ${file}: BYPASSRLS must never be granted to app_user`);
    }

    manifest.push({ file, sha256, bytes: Buffer.byteLength(content, 'utf8') });
  }

  if (issues.length > 0) {
    console.error('Migration verification FAILED:');
    for (const issue of issues) {
      console.error(`  - ${issue}`);
    }
    process.exit(1);
  }

  console.log(`Migration verification PASSED (${manifest.length} forward migrations):`);
  for (const entry of manifest) {
    console.log(`  OK ${entry.file} (${entry.bytes} bytes, sha256:${entry.sha256.slice(0, 12)})`);
  }
}

main();
