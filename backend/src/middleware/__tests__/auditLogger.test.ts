import { EventEmitter } from 'events';
import { Response } from 'express';
import { audit, writeAuditLog } from '../auditLogger';
import { AuditLog } from '../../models/AuditLog';

jest.mock('../../models/AuditLog', () => ({
  AuditLog: { create: jest.fn() },
}));

const mockedCreate = AuditLog.create as jest.Mock;

const makeRes = (statusCode: number): Response => {
  const res = new EventEmitter() as unknown as Response;
  res.statusCode = statusCode;
  res.locals = {};
  return res;
};

describe('writeAuditLog', () => {
  it('persists the audit entry', async () => {
    mockedCreate.mockResolvedValue(undefined);
    const entry = {
      actorId: 'u1',
      action: 'DELETE_ACCOUNT',
      resourceType: 'user',
      resourceId: 'u2',
      changes: { is_active: false },
      reason: 'Duplicate account',
    };

    await writeAuditLog(entry);

    expect(mockedCreate).toHaveBeenCalledWith(entry);
  });
});

describe('audit middleware', () => {
  beforeEach(() => {
    mockedCreate.mockReset();
    mockedCreate.mockResolvedValue(undefined);
  });

  it('logs after a successful response', async () => {
    const req = {
      user: { id: 'admin-1', username: 'admin', role: 'admin' },
      headers: {},
    } as any;
    const res = makeRes(201);
    res.locals.createdUserId = 'student-99';
    const next = jest.fn();

    const middleware = audit({
      action: 'CREATE_USER',
      resourceType: 'user',
      getResourceId: (_req, r) => r.locals.createdUserId,
    });

    middleware(req, res, next);
    res.emit('finish');
    await new Promise((resolve) => setImmediate(resolve));

    expect(mockedCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: 'admin-1',
        action: 'CREATE_USER',
        resourceType: 'user',
        resourceId: 'student-99',
        changes: {},
      })
    );
  });

  it('does not log when the response is an error', async () => {
    const req = { user: { id: 'admin-1' }, headers: {} } as any;
    const res = makeRes(400);
    res.locals.createdUserId = 'student-99';
    const next = jest.fn();

    audit({
      action: 'CREATE_USER',
      resourceType: 'user',
      getResourceId: (_req, r) => r.locals.createdUserId,
    })(req, res, next);

    res.emit('finish');
    await new Promise((resolve) => setImmediate(resolve));

    expect(mockedCreate).not.toHaveBeenCalled();
  });

  it('does not log when the actor or resource id is missing', async () => {
    const req = { headers: {} } as any;
    const res = makeRes(201);
    const next = jest.fn();

    audit({
      action: 'CREATE_USER',
      resourceType: 'user',
      getResourceId: () => undefined,
    })(req, res, next);

    res.emit('finish');
    await new Promise((resolve) => setImmediate(resolve));

    expect(mockedCreate).not.toHaveBeenCalled();
  });
});
