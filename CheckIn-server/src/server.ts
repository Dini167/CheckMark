import { env } from './config/env';
import { createApp } from './app';
import { prisma } from './common/prisma';
import { startPushScheduler } from './modules/push/push.service'; // תוספת של Claude

const app = createApp();

const stopPushScheduler = startPushScheduler(); // תוספת של Claude: שולח את בדיקות הזמינות כהתראה בזמן

const server = app.listen(env.PORT, () => {
  console.log(`✅ Server running on port ${env.PORT}`);
  console.log(`📘 Swagger: http://localhost:${env.PORT}/api-docs`);
});

async function shutdown(signal: string) {
  console.log(`${signal} received, shutting down...`);
  stopPushScheduler();
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
