import mongoose from 'mongoose';
import { config } from './config/env.js';
import { app } from './app.js';

try {
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10000 });
  const server = app.listen(config.port, () => {
    console.log(`KeyGuard API listening on http://localhost:${config.port}`);
  });
  const shutdown = async () => { server.close(); await mongoose.disconnect(); process.exit(0); };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
} catch (error) {
  console.error('MongoDB connection failed:', error.message);
  process.exit(1);
}
