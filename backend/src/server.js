import { createApp, logger } from './app.js';
import { config } from './config/env.js';
import { closePool } from './database/db.js';

const app = createApp();
const server = app.listen(config.port, config.host, () => {
  logger.info(`DentFlow SaaS API listening on http://${config.host}:${config.port}`);
});

function shutdown(signal) {
  logger.info({ signal }, 'Shutting down API server');
  server.close(async () => {
    await closePool();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
