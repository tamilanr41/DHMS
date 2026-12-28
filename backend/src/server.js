import { createApp, logger } from './app.js';
import { config } from './config/env.js';
import { closePool } from './database/db.js';
import { ensureBootstrapAccounts } from './database/ensureBootstrap.js';

const app = createApp();
const server = app.listen(config.port, config.host, () => {
  logger.info(`DentFlow SaaS API listening on http://${config.host}:${config.port}`);
  ensureBootstrapAccounts().catch((err) => logger.warn({ err: err.message }, 'Bootstrap check failed'));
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
