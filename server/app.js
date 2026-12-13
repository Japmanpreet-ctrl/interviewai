import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import authRouter from './routes/auth.route.js';
import userRouter from './routes/user.route.js';
import interviewRouter from './routes/interview.route.js';
import paymentRouter from './routes/payment.route.js';

export const createApp = () => {
  const app = express();
  const configuredOrigin = process.env.CLIENT_ORIGIN;
  const allowedOrigins = new Set(
    [
      configuredOrigin,
      ...(process.env.NODE_ENV === 'production'
        ? []
        : ['http://localhost:5173', 'http://127.0.0.1:5173']),
    ].filter(Boolean),
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) return callback(null, true);
        return callback(new Error('Origin is not allowed by CORS.'));
      },
      credentials: true,
    }),
  );
  app.use((req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || !req.get('origin')) return next();
    if (allowedOrigins.has(req.get('origin'))) return next();
    return res.status(403).json({ message: 'This origin is not allowed.' });
  });
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.get('/healthz', (_req, res) => res.status(200).json({ status: 'ok' }));
  app.use('/api/auth', authRouter);
  app.use('/api/user', userRouter);
  app.use('/api/interview', interviewRouter);
  app.use('/api/payment', paymentRouter);
  app.use((_req, res) => res.status(404).json({ message: 'Route not found.' }));

  app.use((error, _req, res, _next) => {
    if (error?.message === 'Origin is not allowed by CORS.') {
      return res.status(403).json({ message: 'This origin is not allowed.' });
    }
    if (error?.type === 'entity.too.large')
      return res.status(413).json({ message: 'Request body is too large.' });
    if (error?.code === 'LIMIT_FILE_SIZE')
      return res.status(413).json({ message: 'Resume PDFs are limited to 5 MB.' });
    if (error?.message === 'Only PDF resumes are accepted.')
      return res.status(400).json({ message: error.message });
    console.error('Unhandled API error:', error?.message || error);
    return res.status(500).json({ message: 'An unexpected server error occurred.' });
  });
  return app;
};
