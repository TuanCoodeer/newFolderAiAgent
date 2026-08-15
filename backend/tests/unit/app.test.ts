import express from 'express';

jest.mock('../../src/routes/auth.routes', () => express.Router());
jest.mock('../../src/routes/question.routes', () => express.Router());
jest.mock('../../src/routes/quiz.routes', () => express.Router());
jest.mock('../../src/routes/submission.routes', () => express.Router());
jest.mock('../../src/routes/student.routes', () => express.Router());
jest.mock('../../src/routes/admin.routes', () => express.Router());

jest.mock('../../src/config/database', () => ({
  sequelize: {
    authenticate: jest.fn().mockResolvedValue(true),
    sync: jest.fn().mockResolvedValue(true),
  },
}));

jest.mock('../../src/config/logger', () => ({
  logger: {
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
  },
}));

import { app, startServer } from '../../src/index';
import { sequelize } from '../../src/config/database';
import { logger } from '../../src/config/logger';

describe('Task 9: App Route Wiring & Health Checks', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('exports valid express app instance with router stack configured', () => {
    expect(app).toBeDefined();
    expect((app as any)._router).toBeDefined();
    expect((app as any)._router.stack.length).toBeGreaterThan(5);
  });

  it('contains health check route at /api/v1/health', () => {
    const routes = (app as any)._router.stack
      .filter((layer: any) => layer.route)
      .map((layer: any) => layer.route.path);

    expect(routes).toContain('/api/v1/health');
  });

  it('invokes startServer and authenticates database connection', async () => {
    await startServer();
    expect(sequelize.authenticate).toHaveBeenCalled();
    expect(logger.info).toHaveBeenCalledWith('Database connection established successfully');
  });

  it('handles database connection failure gracefully during startup', async () => {
    (sequelize.authenticate as jest.Mock).mockRejectedValueOnce(
      new Error('DB Connection Failed')
    );

    await startServer();
    expect(logger.error).toHaveBeenCalledWith(
      'Failed to start server:',
      expect.any(Error)
    );
  });
});
