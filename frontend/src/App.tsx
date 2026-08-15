import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { VerifyEmailPage } from './pages/auth/VerifyEmailPage';
import { LogOut, BookOpen, Shield, GraduationCap } from 'lucide-react';

const AppContent: React.FC = () => {
  const { user, logout, isLoading } = useAuth();
  const [currentView, setCurrentView] = useState<string>('login');
  const [navParams, setNavParams] = useState<Record<string, string>>({});

  useEffect(() => {
    // Check URL params for verify-email or reset-password tokens
    const urlParams = new URLSearchParams(window.location.search);
    const verifyToken = urlParams.get('verify_token') || urlParams.get('token');
    const resetToken = urlParams.get('reset_token');

    if (window.location.pathname.includes('/verify-email') || verifyToken) {
      setCurrentView('verify-email');
      if (verifyToken) setNavParams({ token: verifyToken });
    } else if (window.location.pathname.includes('/reset-password') || resetToken) {
      setCurrentView('reset-password');
      if (resetToken) setNavParams({ token: resetToken });
    } else if (user) {
      setCurrentView('dashboard');
    }
  }, [user]);

  const handleNavigate = (view: string, params: Record<string, string> = {}) => {
    setNavParams(params);
    setCurrentView(view);
  };

  if (isLoading) {
    return (
      <div className="auth-container">
        <div style={{ textAlign: 'center' }}>
          <div
            style={{
              width: '40px',
              height: '40px',
              border: '3px solid rgba(99, 102, 241, 0.2)',
              borderTopColor: 'var(--accent-primary)',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite',
              margin: '0 auto 1rem',
            }}
          />
          <p style={{ color: 'var(--text-secondary)' }}>Loading Eurus Platform...</p>
        </div>
      </div>
    );
  }

  // Authenticated Application Shell
  if (user && currentView === 'dashboard') {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        {/* Top Navigation Bar */}
        <header
          style={{
            borderBottom: '1px solid var(--border-subtle)',
            backgroundColor: 'rgba(17, 24, 39, 0.8)',
            backdropFilter: 'blur(12px)',
            position: 'sticky',
            top: 0,
            zIndex: 50,
          }}
        >
          <div
            style={{
              maxWidth: '1200px',
              margin: '0 auto',
              padding: '0.85rem 1.5rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '10px',
                  background: 'var(--accent-gradient)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <GraduationCap size={20} color="#ffffff" />
              </div>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 800 }}>
                EURUS <span className="gradient-text">QUIZ</span>
              </h3>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span className="badge badge-primary">
                  {user.role === 'admin' && <Shield size={12} />}
                  {user.role}
                </span>
                <span style={{ fontSize: '0.9rem', fontWeight: 500 }}>
                  {user.fullName || user.username}
                </span>
              </div>

              <button
                type="button"
                className="btn btn-secondary"
                style={{ padding: '0.45rem 0.85rem', fontSize: '0.85rem' }}
                onClick={async () => {
                  await logout();
                  setCurrentView('login');
                }}
              >
                <LogOut size={15} /> Sign Out
              </button>
            </div>
          </div>
        </header>

        {/* Dashboard Landing Placeholder (Wired in Task 11) */}
        <main style={{ flex: 1, maxWidth: '1200px', margin: '0 auto', padding: '3rem 1.5rem', width: '100%' }}>
          <div className="glass-card" style={{ padding: '2.5rem', textAlign: 'center' }}>
            <div
              style={{
                width: '64px',
                height: '64px',
                margin: '0 auto 1.5rem',
                borderRadius: '20px',
                background: 'rgba(99, 102, 241, 0.15)',
                border: '1px solid rgba(99, 102, 241, 0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <BookOpen size={32} color="var(--accent-primary)" />
            </div>
            <h2>Welcome to Eurus Assessment Platform, {user.fullName}!</h2>
            <p style={{ color: 'var(--text-secondary)', maxWidth: '580px', margin: '0.75rem auto 1.75rem' }}>
              Authentication and security subsystems are online. Phase 2c frontend scaffold is operational.
            </p>
            <div style={{ display: 'inline-flex', gap: '1rem' }}>
              <div className="badge badge-success" style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}>
                JWT Auth Active
              </div>
              <div className="badge badge-success" style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}>
                Role: {user.role.toUpperCase()}
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // Authentication View Router
  switch (currentView) {
    case 'register':
      return <RegisterPage onNavigate={handleNavigate} />;
    case 'forgot-password':
      return <ForgotPasswordPage onNavigate={handleNavigate} />;
    case 'reset-password':
      return <ResetPasswordPage onNavigate={handleNavigate} initialToken={navParams.token} />;
    case 'verify-email':
      return <VerifyEmailPage onNavigate={handleNavigate} initialToken={navParams.token} />;
    case 'login':
    default:
      return <LoginPage onNavigate={handleNavigate} />;
  }
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
};

export default App;
