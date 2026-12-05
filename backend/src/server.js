import { createApp } from './app.js';
import { env } from './config/env.js';
import { checkDatabaseConnection } from './config/db.js';
import { initDatabase } from './db/initDb.js';

const app = createApp();

async function start() {
  try {
    if (process.env.AUTO_INIT_DB === 'true') {
      await initDatabase({ reset: false });
    }
    await checkDatabaseConnection();
    console.log(`[DB] Connected to MySQL (${env.db.host}:${env.db.port}/${env.db.name})`);
  } catch (error) {
    console.warn(`[DB] Initial MySQL check failed: ${error.message}`);
  }

  app.listen(env.port, () => {
    console.log(`[API] Maati Ka server running at http://localhost:${env.port}`);
  });
}

start();
