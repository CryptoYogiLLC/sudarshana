// Fails if any tracked file lies outside the paths this repository is meant to hold,
// or if any tracked file is a symlink. Run in CI and locally: npm run check:paths
const { execSync } = require('child_process');
const ALLOWED = [
  /^(index\.html|404\.html|[a-z]+\.js|worker\.mjs|site\.webmanifest|favicon\.ico)$/, /^images\/[\w-]+\.(png|jpg|webp|svg)$/,
  /^vendor\/[\w.-]+\.js$/, /^data\/[\w.-]+\.txt$/, /^fonts\/[\w.-]+\.(woff2|txt)$/,
  /^tests\/[\w.-]+\.js$/, /^tests\/fixtures\/[\w.-]+\.json$/,
  /^tools\/[\w.-]+\.(js|py|sh)$/,
  /^docs\/[\w./-]+\.(md|png)$/,
  /^\.github\/[\w./-]+\.(yml|md)$/, /^\.github\/CODEOWNERS$/,
  /^(README|CONTRIBUTING|CODE_OF_CONDUCT|SECURITY|CHANGELOG|AGENTS)\.md$/,
  /^(LICENSE|NOTICE)$/, /^(package\.json|package-lock\.json|\.gitignore|\.gitattributes|\.editorconfig|\.pre-commit-config\.yaml|\.gitleaks\.toml|wrangler\.jsonc)$/,
];
const files = execSync('git ls-files -s', { encoding: 'utf8' }).trim().split('\n').filter(Boolean)
  .map(l => ({ mode: l.slice(0, 6), path: l.split('\t')[1] }));
const bad = files.filter(f => f.mode === '120000' || !ALLOWED.some(r => r.test(f.path)));
if (bad.length) { console.error('Files outside the allowed paths:\n' + bad.map(f => '  ' + f.path).join('\n')); process.exit(1); }
console.log(`paths ok (${files.length} tracked files)`);
