#!/usr/bin/env bash
set -euo pipefail

BRANCH="security/deps-audit-remediation"
echo "=== Safe Dependency Security Upgrade (No blind --force) ==="

if ! git diff --quiet || ! git diff --cached --quiet; then
  echo "ERROR: Working tree is dirty. Commit or stash changes before running."
  exit 1
fi

git checkout -b "$BRANCH"

echo "--- Current installed versions ---"
npm ls drizzle-orm next-intl postcss argon2 --depth=0 || true

echo "--- Step 1: Upgrade flagged dependencies to patched versions ---"
npm install drizzle-orm@^0.45.4 next-intl@^4.17.5
npm pkg set overrides.postcss="^8.5.23"
npm install

echo "--- Step 2: Run full safety verification ---"
npm run typecheck
npm run lint
npm test
NODE_ENV=production npm run build

echo "--- Step 3: Check remaining audit advisories ---"
npm audit --omit=dev --audit-level=high || true

echo "=== SUCCESS on branch $BRANCH ==="
