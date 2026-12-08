import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { config } from './config/env.js';
import authRouter from './routes/auth.js';
import profileRouter from './routes/profile.js';
import monitorRouter from './routes/monitor.js';
import evaluationRouter from './routes/evaluation.js';
import dashboardRouter from './routes/dashboard.js';

export const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: config.clientOrigin, credentials: true }));
app.use(express.json({ limit: '48kb' }));
app.use(cookieParser());
app.use('/api', rateLimit({ windowMs: 60_000, limit: 180, standardHeaders: 'draft-7', legacyHeaders: false }));
app.use('/api', (req, res, next) => {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    // Custom header + origin checks prevent browser form-based cross-site requests.
    if (req.get('X-App-Request') !== 'keyguard') return res.status(403).json({ error: 'Missing application request header' });
    if (req.get('Origin') && req.get('Origin') !== config.clientOrigin) {
      return res.status(403).json({ error: 'Origin not allowed' });
    }
  }
  next();
});
app.get('/api/health', (req, res) => res.json({ ok: true, service: 'keyguard' }));
app.use('/api/auth', authRouter);
app.use('/api/profile', profileRouter);
app.use('/api/monitor', monitorRouter);
app.use('/api/evaluation', evaluationRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api', (req, res) => res.status(404).json({ error: 'Endpoint not found' }));
app.use((err, req, res, next) => {
  if (err.code === 11000) return res.status(409).json({ error: 'This record already exists' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Payload too large' });
  if (err instanceof SyntaxError && 'body' in err) return res.status(400).json({ error: 'Invalid JSON' });
  const status = err.status || 500;
  if (status >= 500) console.error('API error:', err);
  res.status(status).json({ error: status >= 500 ? 'Internal server error' : err.message });
});
