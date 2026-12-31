// Runs the site as a normal long-running server (your computer, Render, Railway, a VPS).
// On Vercel, api/index.js uses the same app without listening on a port.
import app, { init } from './app.js';
import { config } from './config.js';
import { sequelize } from './db.js';

const server = app.listen(config.port, () => console.log(`Server listening on http://localhost:${config.port}, connecting to the database...`));
// Cuts off clients that send their request very slowly to tie up connections.
server.headersTimeout = 20000;
server.requestTimeout = 60000;
server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE' ? `Port ${config.port} is already in use. Stop the other copy of the server first.` : error.message);
  process.exit(1);
});

process.on('unhandledRejection', (error) => console.error('Unhandled error:', error));
// After an unexpected crash the process state cannot be trusted: exit and let the host restart it.
process.on('uncaughtException', (error) => { console.error('Fatal error:', error); process.exit(1); });
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    server.close(() => sequelize.close().finally(() => process.exit(0)));
    setTimeout(() => process.exit(0), 5000).unref();
  });
}

// The database may be waking up or briefly unreachable, so keep trying instead of giving up.
for (let attempt = 1; ; attempt += 1) {
  try {
    await init();
    break;
  } catch (error) {
    console.error(`Database not ready (attempt ${attempt}): ${error.message}`);
    console.error('Check that PostgreSQL is reachable and DATABASE_URL in server/.env is correct.');
    await new Promise((resolve) => setTimeout(resolve, Math.min(attempt * 2000, 30000)));
  }
}
console.log('API ready.');
