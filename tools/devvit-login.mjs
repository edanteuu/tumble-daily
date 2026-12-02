// Slim Devvit login: uses the CLI's own OAuth plugin (copy-paste flow)
// without loading the full oclif CLI. Prints the Reddit auth URL, reads the
// pasted code from stdin, exchanges it, and stores the token via the CLI's
// AuthTokenStore (same file/format as `devvit login --copy-paste`).
import { getOAuthSvc } from '../node_modules/@devvit/cli/dist/util/auth.js';

const token = await getOAuthSvc().loginViaCopyPaste();
const res = await fetch('https://oauth.reddit.com/api/v1/me', {
  headers: { Authorization: `Bearer ${token.accessToken}`, 'User-Agent': 'devvit-cli' },
});
const me = await res.json();
console.log(`Logged in as ${me.name}`);
