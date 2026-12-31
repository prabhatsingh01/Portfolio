// Runs after the client build on Vercel.
import fs from 'node:fs';

fs.renameSync('client/dist/index.html', 'server/page.html');
// The starting screenshots are served as ordinary static files.
fs.mkdirSync('client/dist/uploads', { recursive: true });
for (const name of fs.readdirSync('server/uploads')) {
  if (name.startsWith('seed-')) fs.copyFileSync(`server/uploads/${name}`, `client/dist/uploads/${name}`);
}
