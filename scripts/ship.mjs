// One command to check, build and publish.   Run:  npm run ship
// Optional message:  npm run ship -- "Add NMN vs NR article"
import { spawnSync } from 'node:child_process';

// Only npm needs a shell on Windows (it is npm.cmd). node and git must NOT use one:
// a shell splits the commit message at its spaces and Git then fails with "pathspec ... did not match".
const sh = (cmd, args, quiet = false) =>
  spawnSync(cmd, args, { stdio: quiet ? 'pipe' : 'inherit', shell: process.platform === 'win32' && cmd === 'npm', encoding: 'utf8' });
const step = (title) => console.log(`\n▶ ${title}`);
const stop = (msg) => { console.log(`\n✗ Stopped: ${msg}\n  Nothing was published.\n`); process.exit(1); };

const message = process.argv.slice(2).filter((a) => !a.startsWith('--')).join(' ') || `Update articles ${new Date().toISOString().slice(0, 10)}`;
const skipLive = process.argv.includes('--skip-live');

step('1/4  Checking the articles (wording, maths, links in the text)');
if (sh('node', ['scripts/check-articles.mjs']).status !== 0) stop('fix the ✗ items above, then run  npm run ship  again.');

if (!skipLive) {
  step('2/4  Checking live pages, certificates and prices (safe fixes are applied automatically)');
  if (sh('node', ['scripts/check-live.mjs', '--fix']).status !== 0) stop('fix the ✗ items above, then run  npm run ship  again.');
} else console.log('\n▶ 2/4  Skipped live checks (--skip-live)');

step('3/4  Building the site');
if (sh('npm', ['run', 'build']).status !== 0) stop('the build failed. Copy the red message above and send it to me.');

step('4/4  Publishing to GitHub (Cloudflare then updates the site by itself)');
if (sh('git', ['rev-parse', '--is-inside-work-tree'], true).status !== 0) stop('this folder is not a Git project.');
sh('git', ['add', '-A']);
const changed = sh('git', ['diff', '--cached', '--quiet'], true).status !== 0;
if (changed && sh('git', ['commit', '-m', message]).status !== 0) {
  stop('Git could not save the change. If it asks who you are, run  git config --global user.name "Your Name"  and  git config --global user.email "you@example.com"  then try again.');
}
let pushed = sh('git', ['push']).status === 0;
if (!pushed) pushed = sh('git', ['push', '-u', 'origin', 'HEAD']).status === 0; // first push of a branch
if (!pushed) {
  console.log('\n✗ Your change is saved on your computer but could not be sent to GitHub. Check your internet and GitHub login, then run  npm run ship  again.\n');
  process.exit(1);
}
console.log(changed
  ? '\n✓ Published. Open Cloudflare > your project > Deployments to watch it go live (1 to 3 minutes).\n'
  : '\nNothing new to publish. Everything is already on GitHub.\n');
