import { Op } from 'sequelize';
import bcryptjs from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/User';
import { jwtConfig } from '../config/jwt';
import { createAppError } from '../middleware/errorHandler';

export interface RegisterDto {
  fullName: string;
  email: string;
  username: string;
  password: string;
  confirmPassword?: string;
}

export interface LoginDto {
  usernameOrEmail?: string;
  username?: string;
  email?: string;
  password: string;
}

export interface ResetPasswordDto {
  token: string;
  newPassword: string;
  confirmPassword?: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface UserResponse {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: string;
  emailVerified: boolean;
}

export class AuthService {
  /**
   * Validate password complexity:
   * - At least 8 characters
   * - At least 1 lowercase letter
   * - At least 1 uppercase letter
   * - At least 1 number or special character
   */
  private static validatePasswordStrength(password: string): void {
    if (!password || password.length < 8) {
      throw createAppError(
        400,
        'WEAK_PASSWORD',
        'Password must be at least 8 characters long'
      );
    }
    const hasLower = /[a-z]/.test(password);
    const hasUpper = /[A-Z]/.test(password);
    const hasNumberOrSpecial = /[\d\W_]/.test(password);

    if (!hasLower || !hasUpper || !hasNumberOrSpecial) {
      throw createAppError(
        400,
        'WEAK_PASSWORD',
        'Password must contain lowercase, uppercase, and a number or special character'
      );
    }
  }

  /**
   * Register a new student account
   */
  public static async register(dto: RegisterDto): Promise<{
    user: UserResponse;
    verificationToken: string;
  }> {
    const { fullName, email, username, password, confirmPassword } = dto;

    if (!fullName || !email || !username || !password) {
      throw createAppError(
        400,
        'VALIDATION_ERROR',
        'Full name, email, username, and password are required'
      );
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
      throw createAppError(
        400,
        'PASSWORDS_DO_NOT_MATCH',
        'Password and confirm password do not match'
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      throw createAppError(400, 'INVALID_EMAIL', 'Invalid email format');
    }

    if (username.length < 3 || username.length > 50) {
      throw createAppError(
        400,
        'INVALID_USERNAME',
        'Username must be between 3 and 50 characters'
      );
    }

    this.validatePasswordStrength(password);

    // Check uniqueness
    const existingEmail = await User.findOne({ where: { email } });
    if (existingEmail) {
      throw createAppError(
        409,
        'EMAIL_ALREADY_EXISTS',
        'An account with this email already exists'
      );
    }

    const existingUsername = await User.findOne({ where: { username } });
    if (existingUsername) {
      throw createAppError(
        409,
        'USERNAME_ALREADY_EXISTS',
        'This username is already taken'
      );
    }

    const passwordHash = await bcryptjs.hash(password, 10);

    const user = await User.create({
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      username: username.trim(),
      passwordHash,
      role: 'student',
      emailVerified: false,
      isActive: true,
    });

    const verificationToken = jwt.sign(
      { sub: user.id, purpose: 'email_verification' },
      jwtConfig.accessSecret,
      { expiresIn: '24h' }
    );

    return {
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        emailVerified: user.emailVerified,
      },
      verificationToken,
    };
  }

  /**
   * Authenticate a user and generate tokens
   */
  public static async login(dto: LoginDto): Promise<{
    tokens: AuthTokens;
    user: UserResponse;
  }> {
    const identifier = dto.usernameOrEmail || dto.username || dto.email;
    const password = dto.password;

    if (!identifier || !password) {
      throw createAppError(
        400,
        'VALIDATION_ERROR',
        'Username/email and password are required'
      );
    }

    const user = await User.findOne({
      where: {
        [Op.or]: [
          { username: identifier },
          { email: identifier.toLowerCase() },
        ],
      },
    });

    if (!user) {
      throw createAppError(
        401,
        'INVALID_CREDENTIALS',
        'Invalid username or password'
      );
    }

    if (!user.isActive) {
      throw createAppError(
        401,
        'USER_INACTIVE',
        'Account has been deactivated. Please contact support.'
      );
    }

    const isMatch = await user.validatePassword(password);
    if (!isMatch) {
      throw createAppError(
        401,
        'INVALID_CREDENTIALS',
        'Invalid username or password'
      );
    }

    const accessToken = jwt.sign(
      { sub: user.id, username: user.username, role: user.role },
      jwtConfig.accessSecret,
      { expiresIn: jwtConfig.accessExpiry as jwt.SignOptions['expiresIn'] }
    );

    const refreshToken = jwt.sign(
      { sub: user.id, role: user.role },
      jwtConfig.refreshSecret,
      { expiresIn: jwtConfig.refreshExpiry as jwt.SignOptions['expiresIn'] }
    );

    return {
      tokens: { accessToken, refreshToken },
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        emailVerified: user.emailVerified,
      },
    };
  }

  /**
   * Refresh expired access token using valid refresh token
   */
  public static async refreshToken(token: string): Promise<AuthTokens> {
    if (!token) {
      throw createAppError(400, 'TOKEN_REQUIRED', 'Refresh token is required');
    }

    let payload: { sub: string; role: string };
    try {
      payload = jwt.verify(
        token,
        jwtConfig.refreshSecret
      ) as { sub: string; role: string };
    } catch {
      throw createAppError(
        401,
        'TOKEN_INVALID',
        'Invalid or expired refresh token'
      );
    }

    const user = await User.findByPk(payload.sub);
    if (!user) {
      throw createAppError(401, 'USER_NOT_FOUND', 'User no longer exists');
    }

    if (!user.isActive) {
      throw createAppError(401, 'USER_INACTIVE', 'User account is inactive');
    }

    const accessToken = jwt.sign(
      { sub: user.id, username: user.username, role: user.role },
      jwtConfig.accessSecret,
      { expiresIn: jwtConfig.accessExpiry as jwt.SignOptions['expiresIn'] }
    );

    const refreshToken = jwt.sign(
      { sub: user.id, role: user.role },
      jwtConfig.refreshSecret,
      { expiresIn: jwtConfig.refreshExpiry as jwt.SignOptions['expiresIn'] }
    );

    return { accessToken, refreshToken };
  }

  /**
   * Verify email via token
   */
  public static async verifyEmail(token: string): Promise<UserResponse> {
    if (!token) {
      throw createAppError(400, 'TOKEN_REQUIRED', 'Verification token is required');
    }

    let payload: { sub: string; purpose?: string };
    try {
      payload = jwt.verify(token, jwtConfig.accessSecret) as {
        sub: string;
        purpose?: string;
      };
    } catch {
      throw createAppError(400, 'TOKEN_INVALID', 'Invalid or expired verification token');
    }

    if (payload.purpose !== 'email_verification') {
      throw createAppError(400, 'TOKEN_INVALID', 'Invalid token purpose');
    }

    const user = await User.findByPk(payload.sub);
    if (!user) {
      throw createAppError(404, 'USER_NOT_FOUND', 'User not found');
    }

    user.emailVerified = true;
    await user.save();

    return {
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      emailVerified: user.emailVerified,
    };
  }

  /**
   * Initiate forgot password flow
   */
  public static async forgotPassword(
    email: string
  ): Promise<{ message: string; resetToken?: string }> {
    if (!email) {
      throw createAppError(400, 'VALIDATION_ERROR', 'Email is required');
    }

    const user = await User.findOne({
      where: { email: email.toLowerCase().trim() },
    });

    if (!user) {
      // Don't leak whether email exists
      return {
        message:
          'If an account with that email exists, a password reset link has been sent.',
      };
    }

    const resetToken = jwt.sign(
      { sub: user.id, purpose: 'password_reset' },
      jwtConfig.accessSecret,
      { expiresIn: '10m' } // 10 minute expiration per SPEC §4.1
    );

    return {
      message:
        'If an account with that email exists, a password reset link has been sent.',
      resetToken,
    };
  }

  /**
   * Reset password with valid reset token
   */
  public static async resetPassword(dto: ResetPasswordDto): Promise<void> {
    const { token, newPassword, confirmPassword } = dto;

    if (!token || !newPassword) {
      throw createAppError(
        400,
        'VALIDATION_ERROR',
        'Reset token and new password are required'
      );
    }

    if (confirmPassword !== undefined && newPassword !== confirmPassword) {
      throw createAppError(
        400,
        'PASSWORDS_DO_NOT_MATCH',
        'Password and confirm password do not match'
      );
    }

    this.validatePasswordStrength(newPassword);

    let payload: { sub: string; purpose?: string };
    try {
      payload = jwt.verify(token, jwtConfig.accessSecret) as {
        sub: string;
        purpose?: string;
      };
    } catch {
      throw createAppError(
        400,
        'TOKEN_INVALID',
        'Password reset link is invalid or has expired (10 min limit)'
      );
    }

    if (payload.purpose !== 'password_reset') {
      throw createAppError(400, 'TOKEN_INVALID', 'Invalid token purpose');
    }

    const user = await User.findByPk(payload.sub);
    if (!user) {
      throw createAppError(404, 'USER_NOT_FOUND', 'User not found');
    }

    user.passwordHash = await bcryptjs.hash(newPassword, 10);
    await user.save();
  }
}
