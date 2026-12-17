// Publishes the committed package folder as the root of the `whatsapp-mcp`
// branch on origin, so `npm install github:<owner>/<repo>#whatsapp-mcp`
// installs it. Each publish is a new commit on top of the previous one, so
// the branch only ever moves forward (no force push).
import { execFileSync } from 'node:child_process';

const BRANCH = process.env.WA_PUBLISH_BRANCH || 'whatsapp-mcp';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();

function remoteHead() {
  git('fetch', 'origin', BRANCH);
  return git('rev-parse', 'FETCH_HEAD');
}

// Run through `npm run publish-branch`, so the working dir is the package root.
function main() {
  const prefix = git('rev-parse', '--show-prefix').replace(/\/$/, '');
  const head = git('rev-parse', '--short', 'HEAD');
  const tree = git('rev-parse', `HEAD:${prefix}`);
  let parent = null;
  try {
    parent = remoteHead();
  } catch {
    console.error(`Branch ${BRANCH} does not exist on origin yet; creating it.`);
  }
  if (parent && git('rev-parse', `${parent}^{tree}`) === tree) {
    console.error(`${BRANCH} already has this version (${head}); nothing to publish.`);
    return;
  }
  const commit = git('commit-tree', tree, ...(parent ? ['-p', parent] : []), '-m', `Publish ${prefix} from ${head}`);
  git('push', 'origin', `${commit}:refs/heads/${BRANCH}`);
  console.error(`Published ${prefix} at ${head} to origin/${BRANCH} (${commit.slice(0, 7)}).`);
}

main();
