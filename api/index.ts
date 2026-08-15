import { app, startServer } from '../backend/src/index';

// Initialize DB connection once for serverless function execution
let isInitialized = false;

export default async function handler(req: any, res: any) {
  if (!isInitialized) {
    try {
      await startServer();
    } catch (e) {
      console.warn('[Vercel Serverless DB Init]:', e);
    }
    isInitialized = true;
  }
  return app(req, res);
}
