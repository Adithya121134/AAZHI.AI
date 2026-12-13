import { app } from './app.js';
import { config } from './config/index.js';
import { logger } from './observability/logger.js';
import { closePool } from './db/pool.js';

const server = app.listen(config.port, config.host, () => {
  logger.info(`AAZHI API Gateway operational on http://${config.host}:${config.port} (${config.env})`);
});

// Graceful shutdown handling
async function gracefulShutdown(signal: string) {
  logger.info(`Received ${signal}. Initiating graceful shutdown of API Gateway...`);

  server.close(async () => {
    logger.info('HTTP server closed.');
    try {
      await closePool();
    } catch (err: any) {
      logger.error('Error closing database connection pool', { error: err.message });
    }
    logger.info('Exiting process cleanly.');
    process.exit(0);
  });

  setTimeout(() => {
    logger.error('Forceful shutdown triggered after 10s timeout.');
    process.exit(1);
  }, 10000).unref();
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

export { server };
