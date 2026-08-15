import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import type { ApiError } from '../../api/client';
import { PasswordStrengthMeter } from '../../components/PasswordStrengthMeter';
import { ShieldCheck, Lock, Key, Eye, EyeOff, AlertCircle, CheckCircle2 } from 'lucide-react';

interface ResetPasswordPageProps {
  onNavigate: (view: string, params?: Record<string, string>) => void;
  initialToken?: string;
}

export const ResetPasswordPage: React.FC<ResetPasswordPageProps> = ({
  onNavigate,
  initialToken = '',
}) => {
  const { resetPassword } = useAuth();
  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!token.trim()) {
      setError('Please provide the reset token.');
      return;
    }

    if (!newPassword || newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    const passwordRegex =
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*[\d!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,}$/;
    if (!passwordRegex.test(newPassword)) {
      setError(
        'Password must be at least 8 characters long and contain uppercase, lowercase, and a number or symbol.'
      );
      return;
    }

    try {
      setIsSubmitting(true);
      await resetPassword({ token: token.trim(), newPassword });
      setSuccess(true);
    } catch (err) {
      const apiErr = err as ApiError;
      setError(
        apiErr.message ||
          'Failed to reset password. The token may be invalid or expired (10-minute limit).'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card glass-card">
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div
            style={{
              width: '56px',
              height: '56px',
              margin: '0 auto 1rem',
              borderRadius: '16px',
              background: 'var(--accent-gradient)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 8px 24px rgba(99, 102, 241, 0.4)',
            }}
          >
            <ShieldCheck size={28} color="#ffffff" />
          </div>
          <h2>Create New Password</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '0.35rem' }}>
            Set a new secure password for your account
          </p>
        </div>

        {error && (
          <div className="alert alert-danger">
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {success ? (
          <div>
            <div className="alert alert-success">
              <CheckCircle2 size={20} style={{ flexShrink: 0 }} />
              <div>
                <strong>Password Reset Successfully!</strong>
                <p style={{ marginTop: '0.25rem', fontSize: '0.85rem' }}>
                  You can now sign in with your new credentials.
                </p>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-block"
              onClick={() => onNavigate('login')}
              style={{ marginTop: '1.25rem' }}
            >
              Go to Sign In
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="reset-token">
                Reset Token
              </label>
              <div className="form-input-wrapper">
                <span className="input-icon-left">
                  <Key size={18} />
                </span>
                <input
                  id="reset-token"
                  type="text"
                  className="form-input form-input-with-icon"
                  placeholder="Paste your reset token here"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  disabled={isSubmitting}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reset-password">
                New Password
              </label>
              <div className="form-input-wrapper">
                <span className="input-icon-left">
                  <Lock size={18} />
                </span>
                <input
                  id="reset-password"
                  type={showPassword ? 'text' : 'password'}
                  className="form-input form-input-with-icon"
                  placeholder="••••••••••••"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  disabled={isSubmitting}
                  required
                />
                <span
                  className="input-icon-right"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </span>
              </div>
              <PasswordStrengthMeter password={newPassword} />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reset-confirm-password">
                Confirm New Password
              </label>
              <div className="form-input-wrapper">
                <span className="input-icon-left">
                  <Lock size={18} />
                </span>
                <input
                  id="reset-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  className="form-input form-input-with-icon"
                  placeholder="••••••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={isSubmitting}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-block"
              style={{ marginTop: '1rem', padding: '0.8rem' }}
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Updating Password...' : 'Save New Password'}
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-block"
              onClick={() => onNavigate('login')}
              style={{ marginTop: '0.75rem' }}
            >
              Back to Sign In
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
