import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import type { ApiError } from '../../api/client';
import { KeyRound, Mail, AlertCircle, CheckCircle2, ArrowLeft } from 'lucide-react';

interface ForgotPasswordPageProps {
  onNavigate: (view: string, params?: Record<string, string>) => void;
}

export const ForgotPasswordPage: React.FC<ForgotPasswordPageProps> = ({ onNavigate }) => {
  const { forgotPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);
      await forgotPassword(email.trim());
      setSubmitted(true);
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to process request. Please try again.');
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
            <KeyRound size={28} color="#ffffff" />
          </div>
          <h2>Reset Password</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '0.35rem' }}>
            Enter your email and we'll send you instructions to reset your password
          </p>
        </div>

        {error && (
          <div className="alert alert-danger">
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {submitted ? (
          <div>
            <div className="alert alert-success">
              <CheckCircle2 size={20} style={{ flexShrink: 0 }} />
              <div>
                <strong>Check Your Inbox</strong>
                <p style={{ marginTop: '0.35rem', fontSize: '0.85rem' }}>
                  If an account matches <strong>{email}</strong>, a secure password reset link valid for 10 minutes has been dispatched.
                </p>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-primary btn-block"
              onClick={() => onNavigate('reset-password', { email })}
              style={{ marginTop: '1.25rem' }}
            >
              Have a Reset Token? Enter Here
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-block"
              onClick={() => onNavigate('login')}
              style={{ marginTop: '0.6rem' }}
            >
              Back to Sign In
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="forgot-email">
                Registered Email Address
              </label>
              <div className="form-input-wrapper">
                <span className="input-icon-left">
                  <Mail size={18} />
                </span>
                <input
                  id="forgot-email"
                  type="email"
                  className="form-input form-input-with-icon"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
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
              {isSubmitting ? 'Sending Instructions...' : 'Send Reset Link'}
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-block"
              onClick={() => onNavigate('login')}
              style={{ marginTop: '0.75rem' }}
            >
              <ArrowLeft size={16} /> Back to Sign In
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
