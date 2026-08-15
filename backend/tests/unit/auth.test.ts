import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { AuthService } from '../../src/services/auth.service';
import { AuthController } from '../../src/controllers/auth.controller';
import { User } from '../../src/models/User';
import { jwtConfig } from '../../src/config/jwt';

jest.mock('../../src/models/User', () => ({
  User: {
    findOne: jest.fn(),
    findByPk: jest.fn(),
    create: jest.fn(),
  },
}));

const mockedFindOne = User.findOne as jest.Mock;
const mockedFindByPk = User.findByPk as jest.Mock;
const mockedCreate = User.create as jest.Mock;

const makeReq = (overrides: Partial<Request> = {}): Request =>
  ({
    body: {},
    query: {},
    params: {},
    headers: {},
    ...overrides,
  } as unknown as Request);

const makeRes = (): {
  res: Response;
  statusMock: jest.Mock;
  jsonMock: jest.Mock;
} => {
  const statusMock = jest.fn().mockReturnThis();
  const jsonMock = jest.fn().mockReturnThis();
  const res = {
    status: statusMock,
    json: jsonMock,
  } as unknown as Response;
  return { res, statusMock, jsonMock };
};

const makeNext = (): jest.Mock => jest.fn();

describe('Task 3: AuthService & AuthController Unit Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('AuthService.register', () => {
    it('successfully registers a user with valid inputs and strong password', async () => {
      mockedFindOne.mockResolvedValue(null);
      mockedCreate.mockResolvedValue({
        id: 'u-100',
        username: 'johndoe',
        email: 'john@example.com',
        fullName: 'John Doe',
        role: 'student',
        emailVerified: false,
      });

      const result = await AuthService.register({
        fullName: 'John Doe',
        email: 'john@example.com',
        username: 'johndoe',
        password: 'Password123!',
        confirmPassword: 'Password123!',
      });

      expect(mockedCreate).toHaveBeenCalledTimes(1);
      expect(result.user.id).toBe('u-100');
      expect(result.user.email).toBe('john@example.com');
      expect(result.verificationToken).toBeDefined();

      const decoded = jwt.verify(
        result.verificationToken,
        jwtConfig.accessSecret
      ) as { sub: string; purpose: string };
      expect(decoded.sub).toBe('u-100');
      expect(decoded.purpose).toBe('email_verification');
    });

    it('throws 400 when required fields are missing', async () => {
      await expect(
        AuthService.register({
          fullName: '',
          email: 'test@example.com',
          username: 'test',
          password: 'Password123!',
        })
      ).rejects.toMatchObject({
        status: 400,
        code: 'VALIDATION_ERROR',
      });
    });

    it('throws 400 when confirmPassword does not match', async () => {
      await expect(
        AuthService.register({
          fullName: 'Test User',
          email: 'test@example.com',
          username: 'testuser',
          password: 'Password123!',
          confirmPassword: 'MismatchPassword1!',
        })
      ).rejects.toMatchObject({
        status: 400,
        code: 'PASSWORDS_DO_NOT_MATCH',
      });
    });

    it('throws 400 on invalid email format', async () => {
      await expect(
        AuthService.register({
          fullName: 'Test User',
          email: 'invalid-email',
          username: 'testuser',
          password: 'Password123!',
        })
      ).rejects.toMatchObject({
        status: 400,
        code: 'INVALID_EMAIL',
      });
    });

    it('throws 400 on weak password (less than 8 characters)', async () => {
      await expect(
        AuthService.register({
          fullName: 'Test User',
          email: 'test@example.com',
          username: 'testuser',
          password: 'P1a',
        })
      ).rejects.toMatchObject({
        status: 400,
        code: 'WEAK_PASSWORD',
      });
    });

    it('throws 400 on weak password without digits or uppercase', async () => {
      await expect(
        AuthService.register({
          fullName: 'Test User',
          email: 'test@example.com',
          username: 'testuser',
          password: 'passwordonly',
        })
      ).rejects.toMatchObject({
        status: 400,
        code: 'WEAK_PASSWORD',
      });
    });

    it('throws 409 when email already exists', async () => {
      mockedFindOne.mockResolvedValueOnce({ id: 'existing-user' });

      await expect(
        AuthService.register({
          fullName: 'Test User',
          email: 'duplicate@example.com',
          username: 'testuser',
          password: 'Password123!',
        })
      ).rejects.toMatchObject({
        status: 409,
        code: 'EMAIL_ALREADY_EXISTS',
      });
    });

    it('throws 409 when username already exists', async () => {
      mockedFindOne
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: 'existing-username' });

      await expect(
        AuthService.register({
          fullName: 'Test User',
          email: 'test@example.com',
          username: 'duplicateuser',
          password: 'Password123!',
        })
      ).rejects.toMatchObject({
        status: 409,
        code: 'USERNAME_ALREADY_EXISTS',
      });
    });
  });

  describe('AuthService.login', () => {
    it('successfully logs in with valid username and password', async () => {
      const mockUser = {
        id: 'u-1',
        username: 'alice',
        email: 'alice@example.com',
        fullName: 'Alice Smith',
        role: 'student',
        isActive: true,
        emailVerified: true,
        validatePassword: jest.fn().mockResolvedValue(true),
      };
      mockedFindOne.mockResolvedValue(mockUser);

      const result = await AuthService.login({
        username: 'alice',
        password: 'Password123!',
      });

      expect(result.tokens.accessToken).toBeDefined();
      expect(result.tokens.refreshToken).toBeDefined();
      expect(result.user.username).toBe('alice');

      const decoded = jwt.verify(
        result.tokens.accessToken,
        jwtConfig.accessSecret
      ) as { sub: string; role: string };
      expect(decoded.sub).toBe('u-1');
      expect(decoded.role).toBe('student');
    });

    it('throws 401 on non-existent username/email', async () => {
      mockedFindOne.mockResolvedValue(null);

      await expect(
        AuthService.login({
          username: 'unknown',
          password: 'Password123!',
        })
      ).rejects.toMatchObject({
        status: 401,
        code: 'INVALID_CREDENTIALS',
      });
    });

    it('throws 401 on inactive user', async () => {
      const mockUser = {
        id: 'u-inactive',
        username: 'banned',
        email: 'banned@example.com',
        isActive: false,
      };
      mockedFindOne.mockResolvedValue(mockUser);

      await expect(
        AuthService.login({
          username: 'banned',
          password: 'Password123!',
        })
      ).rejects.toMatchObject({
        status: 401,
        code: 'USER_INACTIVE',
      });
    });

    it('throws 401 on incorrect password', async () => {
      const mockUser = {
        id: 'u-1',
        username: 'alice',
        email: 'alice@example.com',
        isActive: true,
        validatePassword: jest.fn().mockResolvedValue(false),
      };
      mockedFindOne.mockResolvedValue(mockUser);

      await expect(
        AuthService.login({
          username: 'alice',
          password: 'WrongPassword!',
        })
      ).rejects.toMatchObject({
        status: 401,
        code: 'INVALID_CREDENTIALS',
      });
    });
  });

  describe('AuthService.refreshToken', () => {
    it('successfully generates new tokens with valid refresh token', async () => {
      const validRefreshToken = jwt.sign(
        { sub: 'u-1', role: 'student' },
        jwtConfig.refreshSecret
      );
      mockedFindByPk.mockResolvedValue({
        id: 'u-1',
        username: 'alice',
        role: 'student',
        isActive: true,
      });

      const result = await AuthService.refreshToken(validRefreshToken);

      expect(result.accessToken).toBeDefined();
      expect(result.refreshToken).toBeDefined();
    });

    it('throws 401 on tampered or invalid refresh token', async () => {
      await expect(
        AuthService.refreshToken('invalid.token.here')
      ).rejects.toMatchObject({
        status: 401,
        code: 'TOKEN_INVALID',
      });
    });
  });

  describe('AuthService.verifyEmail', () => {
    it('updates emailVerified to true on valid verification token', async () => {
      const token = jwt.sign(
        { sub: 'u-1', purpose: 'email_verification' },
        jwtConfig.accessSecret
      );
      const mockSave = jest.fn().mockResolvedValue(true);
      mockedFindByPk.mockResolvedValue({
        id: 'u-1',
        username: 'alice',
        email: 'alice@example.com',
        fullName: 'Alice Smith',
        role: 'student',
        emailVerified: false,
        save: mockSave,
      });

      const result = await AuthService.verifyEmail(token);
      expect(mockSave).toHaveBeenCalledTimes(1);
      expect(result.emailVerified).toBe(true);
    });

    it('throws 400 when token purpose is not email_verification', async () => {
      const wrongPurposeToken = jwt.sign(
        { sub: 'u-1', purpose: 'password_reset' },
        jwtConfig.accessSecret
      );

      await expect(
        AuthService.verifyEmail(wrongPurposeToken)
      ).rejects.toMatchObject({
        status: 400,
        code: 'TOKEN_INVALID',
      });
    });
  });

  describe('AuthService.forgotPassword and resetPassword', () => {
    it('returns generic message for non-existent email without disclosing existence', async () => {
      mockedFindOne.mockResolvedValue(null);

      const result = await AuthService.forgotPassword('nonexistent@example.com');
      expect(result.message).toContain('If an account with that email exists');
      expect(result.resetToken).toBeUndefined();
    });

    it('generates 10-minute reset token for registered email', async () => {
      mockedFindOne.mockResolvedValue({
        id: 'u-1',
        email: 'alice@example.com',
      });

      const result = await AuthService.forgotPassword('alice@example.com');
      expect(result.resetToken).toBeDefined();

      const decoded = jwt.verify(
        result.resetToken!,
        jwtConfig.accessSecret
      ) as { sub: string; purpose: string };
      expect(decoded.sub).toBe('u-1');
      expect(decoded.purpose).toBe('password_reset');
    });

    it('successfully resets password with valid token and strong password', async () => {
      const resetToken = jwt.sign(
        { sub: 'u-1', purpose: 'password_reset' },
        jwtConfig.accessSecret,
        { expiresIn: '10m' }
      );

      const mockSave = jest.fn().mockResolvedValue(true);
      mockedFindByPk.mockResolvedValue({
        id: 'u-1',
        passwordHash: 'oldHash',
        save: mockSave,
      });

      await AuthService.resetPassword({
        token: resetToken,
        newPassword: 'NewSecurePassword123!',
        confirmPassword: 'NewSecurePassword123!',
      });

      expect(mockSave).toHaveBeenCalledTimes(1);
    });

    it('throws 400 when reset token purpose is incorrect', async () => {
      const invalidPurposeToken = jwt.sign(
        { sub: 'u-1', purpose: 'email_verification' },
        jwtConfig.accessSecret
      );

      await expect(
        AuthService.resetPassword({
          token: invalidPurposeToken,
          newPassword: 'NewPassword123!',
        })
      ).rejects.toMatchObject({
        status: 400,
        code: 'TOKEN_INVALID',
      });
    });
  });

  describe('AuthController Handler Unit Tests', () => {
    it('register handler returns 201 with standardized response body', async () => {
      mockedFindOne.mockResolvedValue(null);
      mockedCreate.mockResolvedValue({
        id: 'u-200',
        username: 'bob',
        email: 'bob@example.com',
        fullName: 'Bob Smith',
        role: 'student',
        emailVerified: false,
      });

      const req = makeReq({
        body: {
          fullName: 'Bob Smith',
          email: 'bob@example.com',
          username: 'bob',
          password: 'Password123!',
          confirmPassword: 'Password123!',
        },
      });
      const { res, statusMock, jsonMock } = makeRes();
      const next = makeNext();

      await AuthController.register(req, res, next);

      expect(statusMock).toHaveBeenCalledWith(201);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          user_id: 'u-200',
          verification_token: expect.any(String),
        })
      );
    });

    it('login handler returns 200 with tokens and user info', async () => {
      mockedFindOne.mockResolvedValue({
        id: 'u-200',
        username: 'bob',
        email: 'bob@example.com',
        fullName: 'Bob Smith',
        role: 'student',
        isActive: true,
        emailVerified: true,
        validatePassword: jest.fn().mockResolvedValue(true),
      });

      const req = makeReq({
        body: {
          username: 'bob',
          password: 'Password123!',
        },
      });
      const { res, statusMock, jsonMock } = makeRes();
      const next = makeNext();

      await AuthController.login(req, res, next);

      expect(statusMock).toHaveBeenCalledWith(200);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          access_token: expect.any(String),
          refresh_token: expect.any(String),
          user_id: 'u-200',
        })
      );
    });

    it('logout handler returns 200 message', async () => {
      const req = makeReq();
      const { res, statusMock, jsonMock } = makeRes();
      const next = makeNext();

      await AuthController.logout(req, res, next);

      expect(statusMock).toHaveBeenCalledWith(200);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: 'Successfully logged out',
        })
      );
    });

    it('refresh handler returns 200 with rotated tokens', async () => {
      const validRefreshToken = jwt.sign(
        { sub: 'u-200', role: 'student' },
        jwtConfig.refreshSecret
      );
      mockedFindByPk.mockResolvedValue({
        id: 'u-200',
        username: 'bob',
        role: 'student',
        isActive: true,
      });

      const req = makeReq({
        body: {
          refreshToken: validRefreshToken,
        },
      });
      const { res, statusMock, jsonMock } = makeRes();
      const next = makeNext();

      await AuthController.refresh(req, res, next);

      expect(statusMock).toHaveBeenCalledWith(200);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          access_token: expect.any(String),
          refresh_token: expect.any(String),
        })
      );
    });

    it('getProfile handler returns current authenticated req.user', async () => {
      const req = makeReq({
        user: {
          id: 'u-200',
          username: 'bob',
          role: 'student',
        },
      });
      const { res, statusMock, jsonMock } = makeRes();
      const next = makeNext();

      await AuthController.getProfile(req, res, next);

      expect(statusMock).toHaveBeenCalledWith(200);
      expect(jsonMock).toHaveBeenCalledWith({
        success: true,
        user: {
          id: 'u-200',
          username: 'bob',
          role: 'student',
        },
      });
    });
  });
});
