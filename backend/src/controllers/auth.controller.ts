import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service';

export class AuthController {
  /**
   * POST /api/v1/auth/register
   */
  public static async register(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const {
        full_name,
        fullName,
        email,
        username,
        password,
        confirm_password,
        confirmPassword,
      } = req.body;

      const result = await AuthService.register({
        fullName: fullName || full_name,
        email,
        username,
        password,
        confirmPassword: confirmPassword || confirm_password,
      });

      res.status(201).json({
        success: true,
        message: 'Registration successful. Please verify your email.',
        user_id: result.user.id,
        user: result.user,
        verification_token: result.verificationToken,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /api/v1/auth/login
   */
  public static async login(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const {
        username_or_email,
        usernameOrEmail,
        username,
        email,
        password,
      } = req.body;

      const result = await AuthService.login({
        usernameOrEmail: usernameOrEmail || username_or_email,
        username,
        email,
        password,
      });

      res.status(200).json({
        success: true,
        message: 'Login successful',
        access_token: result.tokens.accessToken,
        refresh_token: result.tokens.refreshToken,
        user_id: result.user.id,
        role: result.user.role,
        name: result.user.fullName,
        username: result.user.username,
        email: result.user.email,
        user: result.user,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /api/v1/auth/refresh
   */
  public static async refresh(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { refresh_token, refreshToken } = req.body;
      const token = refreshToken || refresh_token;

      const tokens = await AuthService.refreshToken(token);

      res.status(200).json({
        success: true,
        access_token: tokens.accessToken,
        refresh_token: tokens.refreshToken,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /api/v1/auth/logout
   */
  public static async logout(
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      res.status(200).json({
        success: true,
        message: 'Successfully logged out',
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /api/v1/auth/verify-email or GET /api/v1/auth/verify-email?token=...
   */
  public static async verifyEmail(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const token = (req.query.token as string) || req.body.token;
      const user = await AuthService.verifyEmail(token);

      res.status(200).json({
        success: true,
        message: 'Email verified successfully',
        user,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /api/v1/auth/forgot-password
   */
  public static async forgotPassword(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { email } = req.body;
      const result = await AuthService.forgotPassword(email);

      res.status(200).json({
        success: true,
        message: result.message,
        reset_token: result.resetToken,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /api/v1/auth/reset-password
   */
  public static async resetPassword(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const {
        token,
        new_password,
        newPassword,
        confirm_password,
        confirmPassword,
      } = req.body;

      await AuthService.resetPassword({
        token,
        newPassword: newPassword || new_password,
        confirmPassword: confirmPassword || confirm_password,
      });

      res.status(200).json({
        success: true,
        message: 'Password has been successfully reset',
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /api/v1/auth/me
   */
  public static async getProfile(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      res.status(200).json({
        success: true,
        user: req.user,
      });
    } catch (err) {
      next(err);
    }
  }
}
