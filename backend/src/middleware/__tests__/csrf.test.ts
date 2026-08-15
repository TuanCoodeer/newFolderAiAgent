import { Request, Response } from 'express';
import { csrfProtection } from '../csrf';

const makeReq = (overrides: Partial<Request> = {}): Request =>
  ({ headers: {}, method: 'GET', ...overrides } as Request);

const makeRes = (): Response =>
  ({ status: jest.fn().mockReturnThis(), json: jest.fn() } as unknown as Response);

const makeNext = (): jest.Mock => jest.fn();

describe('csrfProtection', () => {
  it('allows safe methods (GET)', () => {
    const req = makeReq({ method: 'GET' });
    const res = makeRes();
    const next = makeNext();

    csrfProtection(req, res, next);

    expect(next).toHaveBeenCalledWith();
  });

  it('allows HEAD and OPTIONS', () => {
    for (const method of ['HEAD', 'OPTIONS']) {
      const next = makeNext();
      csrfProtection(makeReq({ method }), makeRes(), next);
      expect(next).toHaveBeenCalledWith();
    }
  });

  it('skips the check for bearer-token authenticated mutations', () => {
    const req = makeReq({
      method: 'POST',
      headers: { authorization: 'Bearer some.jwt.token' },
    });
    const res = makeRes();
    const next = makeNext();

    csrfProtection(req, res, next);

    expect(next).toHaveBeenCalledWith();
  });

  it('rejects with 403 when the CSRF header is missing', () => {
    const req = makeReq({
      method: 'POST',
      headers: { cookie: '_csrf=abc123' },
    });
    const res = makeRes();
    const next = makeNext();

    csrfProtection(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err.status).toBe(403);
    expect(err.code).toBe('CSRF_INVALID');
  });

  it('rejects with 403 when the CSRF header does not match the cookie', () => {
    const req = makeReq({
      method: 'POST',
      headers: { cookie: '_csrf=abc123', 'x-csrf-token': 'different' },
    });
    const res = makeRes();
    const next = makeNext();

    csrfProtection(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err.status).toBe(403);
    expect(err.code).toBe('CSRF_INVALID');
  });

  it('allows the mutation when the header matches the cookie', () => {
    const req = makeReq({
      method: 'POST',
      headers: { cookie: '_csrf=abc123', 'x-csrf-token': 'abc123' },
    });
    const res = makeRes();
    const next = makeNext();

    csrfProtection(req, res, next);

    expect(next).toHaveBeenCalledWith();
  });
});
