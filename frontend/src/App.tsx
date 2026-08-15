import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { VerifyEmailPage } from './pages/auth/VerifyEmailPage';
import { StudentDashboard } from './pages/dashboard/StudentDashboard';
import { QuizRunnerPage } from './pages/quiz/QuizRunnerPage';
import { QuizResultPage } from './pages/quiz/QuizResultPage';
import { HistoryPage } from './pages/history/HistoryPage';
import { ProfilePage } from './pages/profile/ProfilePage';
import { AdminPanel } from './pages/admin/AdminPanel';
import type { SubmissionResult } from './types/quiz';
import {
  LogOut,
  BookOpen,
  Shield,
  GraduationCap,
  History,
  User,
  Sliders,
} from 'lucide-react';

const AppContent: React.FC = () => {
  const { user, logout, isLoading } = useAuth();
  const [currentView, setCurrentView] = useState<string>('login');
  const [navParams, setNavParams] = useState<Record<string, string>>({});
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<SubmissionResult | null>(null);

  useEffect(() => {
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
    } else {
      setCurrentView('login');
    }
  }, [user]);

  const handleNavigate = (view: string, params: Record<string, string> = {}) => {
    setNavParams(params);
    setCurrentView(view);
  };

  const handleStartQuiz = (quizId: string) => {
    setActiveQuizId(quizId);
    setCurrentView('runner');
  };

  const handleQuizCompleted = (result: SubmissionResult) => {
    setLastResult(result);
    setCurrentView('results');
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
  if (user && currentView !== 'login' && currentView !== 'register' && currentView !== 'forgot-password' && currentView !== 'reset-password' && currentView !== 'verify-email') {
    const isStaff = user.role === 'admin' || user.role === 'teacher';

    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        {/* Persistent Top Navigation Bar */}
        <header
          style={{
            borderBottom: '1px solid var(--border-subtle)',
            backgroundColor: 'rgba(17, 24, 39, 0.85)',
            backdropFilter: 'blur(16px)',
            position: 'sticky',
            top: 0,
            zIndex: 50,
          }}
        >
          <div
            style={{
              maxWidth: '1280px',
              margin: '0 auto',
              padding: '0.75rem 1.5rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '1rem',
            }}
          >
            {/* Logo */}
            <div
              style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer' }}
              onClick={() => setCurrentView('dashboard')}
            >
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

            {/* Navigation Tabs */}
            <nav style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <button
                type="button"
                className={`btn ${currentView === 'dashboard' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '0.45rem 0.9rem', fontSize: '0.85rem' }}
                onClick={() => setCurrentView('dashboard')}
              >
                <BookOpen size={15} /> Quizzes
              </button>

              <button
                type="button"
                className={`btn ${currentView === 'history' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '0.45rem 0.9rem', fontSize: '0.85rem' }}
                onClick={() => setCurrentView('history')}
              >
                <History size={15} /> History
              </button>

              <button
                type="button"
                className={`btn ${currentView === 'profile' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '0.45rem 0.9rem', fontSize: '0.85rem' }}
                onClick={() => setCurrentView('profile')}
              >
                <User size={15} /> Profile
              </button>

              {isStaff && (
                <button
                  type="button"
                  className={`btn ${currentView === 'admin' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{
                    padding: '0.45rem 0.9rem',
                    fontSize: '0.85rem',
                    border: '1px solid rgba(99, 102, 241, 0.4)',
                  }}
                  onClick={() => setCurrentView('admin')}
                >
                  <Sliders size={15} /> Admin Console
                </button>
              )}
            </nav>

            {/* Profile Pill & Logout */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.35rem 0.75rem',
                  borderRadius: 'var(--radius-full)',
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <span className="badge badge-primary" style={{ padding: '0.15rem 0.5rem' }}>
                  {user.role === 'admin' && <Shield size={11} />}
                  {user.role}
                </span>
                <span style={{ fontSize: '0.85rem', fontWeight: 500 }}>
                  {user.fullName || user.username}
                </span>
              </div>

              <button
                type="button"
                className="btn btn-secondary"
                style={{ padding: '0.4rem 0.75rem', fontSize: '0.85rem' }}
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

        {/* Main Routed View */}
        <main style={{ flex: 1, padding: '2rem 1rem' }}>
          {currentView === 'dashboard' && (
            <StudentDashboard
              onStartQuiz={handleStartQuiz}
            />
          )}

          {currentView === 'runner' && activeQuizId && (
            <QuizRunnerPage
              quizId={activeQuizId}
              onCompleted={handleQuizCompleted}
              onCancel={() => setCurrentView('dashboard')}
            />
          )}

          {currentView === 'results' && lastResult && (
            <QuizResultPage
              result={lastResult}
              onNavigateDashboard={() => setCurrentView('dashboard')}
              onNavigateHistory={() => setCurrentView('history')}
            />
          )}

          {currentView === 'history' && <HistoryPage />}

          {currentView === 'profile' && <ProfilePage />}

          {currentView === 'admin' && isStaff && <AdminPanel />}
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
