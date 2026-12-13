import 'dotenv/config';
import { createApp } from './app.js';
import connectDb from './config/connectDb.js';

const start = async () => {
  const app = createApp();
  const port = Number(process.env.PORT || 6000);
  await connectDb();
  app.listen(port, () => console.log(`API listening on port ${port}`));
};

if (process.env.NODE_ENV === 'production' && !process.env.CLIENT_ORIGIN) {
  throw new Error('CLIENT_ORIGIN must be configured in production.');
}

start().catch((error) => {
  console.error('API startup failed:', error.message);
  process.exitCode = 1;
});
