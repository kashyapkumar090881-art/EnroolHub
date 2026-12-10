import app from './app.js';
import { env } from './config/env.js';
import { database } from './config/database.js';

const server = app.listen(env.PORT, () => {
  console.log(`Admission API listening on port ${env.PORT}.`);
});

async function shutdown(signal: string): Promise<void> {
  console.log(`${signal} received; shutting down.`);
  try {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    await database.end();
  } catch (error) {
    console.error('Server shutdown failed:', error);
    process.exitCode = 1;
  }
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
