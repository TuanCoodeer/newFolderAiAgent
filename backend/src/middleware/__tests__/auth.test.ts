import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { authenticate, requireRole } from '../auth';
import { jwtConfig } from '../../config/jwt';
import { User } from '../../models/User';

jest.mock('../../models/User', () => ({
  User: { findByPk: jest.fn() },
}));

const mockedFindByPk = User.findByPk as jest.Mock;

const makeReq = (overrides: Partial<Request> = {}): Request =>
  ({ headers: {}, ...overrides } as Request);

const makeRes = (): Response =>
  ({ status: jest.fn().mockReturnThis(), json: jest.fn() } as unknown as Response);

const makeNext = (): jest.Mock => jest.fn();

const signToken = (sub: string, role: 'student' | 'admin' = 'student'): string =>
  jwt.sign({ username: 'alice', role }, jwtConfig.accessSecret, { subject: sub });

describe('authenticate', () => {
  beforeEach(() => {
    mockedFindByPk.mockReset();
  });

  it('rejects with 401 when the Authorization header is missing', async () => {
    const req = makeReq();
    const res = makeRes();
    const next = makeNext();

    await authenticate(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err.status).toBe(401);
    expect(err.code).toBe('AUTH_REQUIRED');
  });

  it('rejects with 401 when the token is invalid', async () => {
    const req = makeReq({
      headers: { authorization: 'Bearer not-a-real-token' },
    });
    const res = makeRes();
    const next = makeNext();

    await authenticate(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err.status).toBe(401);
    expect(err.code).toBe('TOKEN_INVALID');
  });

  it('rejects with 401 when the user no longer exists', async () => {
    mockedFindByPk.mockResolvedValue(null);
    const req = makeReq({
      headers: { authorization: `Bearer ${signToken('missing-user')}` },
    });
    const res = makeRes();
    const next = makeNext();

    await authenticate(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err.status).toBe(401);
    expect(err.code).toBe('USER_NOT_FOUND');
  });

  it('rejects with 401 when the account is inactive', async () => {
    mockedFindByPk.mockResolvedValue({ id: 'u1', isActive: false });
    const req = makeReq({
      headers: { authorization: `Bearer ${signToken('u1')}` },
    });
    const res = makeRes();
    const next = makeNext();

    await authenticate(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err.code).toBe('USER_INACTIVE');
  });

  it('attaches req.user and calls next for a valid active user', async () => {
    mockedFindByPk.mockResolvedValue({
      id: 'u1',
      username: 'alice',
      role: 'admin',
      isActive: true,
    });
    const req = makeReq({
      headers: { authorization: `Bearer ${signToken('u1', 'admin')}` },
    });
    const res = makeRes();
    const next = makeNext();

    await authenticate(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next.mock.calls[0][0]).toBeUndefined();
    expect(req.user).toEqual({ id: 'u1', username: 'alice', role: 'admin' });
  });
});

describe('requireRole', () => {
  it('rejects with 401 when no user is attached', () => {
    const req = makeReq();
    const res = makeRes();
    const next = makeNext();

    requireRole('admin')(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err.status).toBe(401);
    expect(err.code).toBe('AUTH_REQUIRED');
  });

  it('rejects with 403 when the role is not allowed', () => {
    const req = makeReq({ user: { id: 'u1', username: 'alice', role: 'student' } });
    const res = makeRes();
    const next = makeNext();

    requireRole('admin')(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err.status).toBe(403);
    expect(err.code).toBe('FORBIDDEN');
  });

  it('calls next() for an allowed role', () => {
    const req = makeReq({ user: { id: 'u1', username: 'alice', role: 'admin' } });
    const res = makeRes();
    const next = makeNext();

    requireRole('admin')(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next.mock.calls[0][0]).toBeUndefined();
  });
});
