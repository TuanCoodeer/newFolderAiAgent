import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import type { ApiError } from '../../api/client';
import { MailCheck, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';

interface VerifyEmailPageProps {
  onNavigate: (view: string, params?: Record<string, string>) => void;
  initialToken?: string;
}

export const VerifyEmailPage: React.FC<VerifyEmailPageProps> = ({
  onNavigate,
  initialToken = '',
}) => {
  const { verifyEmail } = useAuth();
  const [token, setToken] = useState(initialToken);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const executeVerification = async (verifyToken: string) => {
    if (!verifyToken.trim()) return;

    try {
      setIsVerifying(true);
      setError(null);
      await verifyEmail(verifyToken.trim());
      setVerified(true);
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Verification token is invalid or expired.');
    } finally {
      setIsVerifying(false);
    }
  };

  useEffect(() => {
    if (initialToken) {
      executeVerification(initialToken);
    }
  }, [initialToken]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim()) {
      setError('Please provide a verification token.');
      return;
    }
    executeVerification(token);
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
            <MailCheck size={28} color="#ffffff" />
          </div>
          <h2>Email Verification</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '0.35rem' }}>
            Verify your email address to activate your full account features
          </p>
        </div>

        {error && (
          <div className="alert alert-danger">
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {verified ? (
          <div>
            <div className="alert alert-success">
              <CheckCircle2 size={20} style={{ flexShrink: 0 }} />
              <div>
                <strong>Email Successfully Verified!</strong>
                <p style={{ marginTop: '0.25rem', fontSize: '0.85rem' }}>
                  Your account is now fully active.
                </p>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-block"
              onClick={() => onNavigate('login')}
              style={{ marginTop: '1.25rem' }}
            >
              Sign In to Your Account
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="verify-token">
                Verification Token
              </label>
              <input
                id="verify-token"
                type="text"
                className="form-input"
                placeholder="Enter verification token"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                disabled={isVerifying}
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-block"
              style={{ marginTop: '1rem', padding: '0.8rem' }}
              disabled={isVerifying}
            >
              {isVerifying ? (
                <>
                  <RefreshCw size={16} className="spin" /> Verifying...
                </>
              ) : (
                'Verify Email'
              )}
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
