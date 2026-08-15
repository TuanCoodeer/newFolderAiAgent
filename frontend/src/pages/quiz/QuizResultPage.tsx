import React from 'react';
import type { SubmissionResult } from '../../types/quiz';
import {
  Trophy,
  XCircle,
  CheckCircle2,
  HelpCircle,
  ArrowRight,
  BarChart3,
} from 'lucide-react';

interface QuizResultPageProps {
  result: SubmissionResult;
  onNavigateDashboard: () => void;
  onNavigateHistory: () => void;
}

export const QuizResultPage: React.FC<QuizResultPageProps> = ({
  result,
  onNavigateDashboard,
  onNavigateHistory,
}) => {
  const accuracy = Math.round((result.correctQuestions / (result.totalQuestions || 1)) * 100);

  return (
    <div style={{ maxWidth: '960px', margin: '0 auto', padding: '1.5rem 1rem' }}>
      {/* Result Hero Banner */}
      <div
        className="glass-card"
        style={{
          padding: '3rem 2rem',
          textAlign: 'center',
          marginBottom: '2rem',
          position: 'relative',
          overflow: 'hidden',
          background: result.passed
            ? 'linear-gradient(135deg, rgba(6, 78, 59, 0.6) 0%, rgba(15, 23, 42, 0.9) 100%)'
            : 'linear-gradient(135deg, rgba(127, 29, 29, 0.6) 0%, rgba(15, 23, 42, 0.9) 100%)',
          border: result.passed
            ? '1px solid rgba(16, 185, 129, 0.4)'
            : '1px solid rgba(239, 68, 68, 0.4)',
        }}
      >
        <div
          style={{
            width: '72px',
            height: '72px',
            borderRadius: '24px',
            background: result.passed ? 'var(--success-bg)' : 'var(--danger-bg)',
            border: result.passed
              ? '1px solid rgba(16, 185, 129, 0.5)'
              : '1px solid rgba(239, 68, 68, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 1.25rem',
          }}
        >
          {result.passed ? (
            <Trophy size={36} color="var(--success)" />
          ) : (
            <XCircle size={36} color="var(--danger)" />
          )}
        </div>

        <span className={`badge ${result.passed ? 'badge-success' : 'badge-danger'}`} style={{ marginBottom: '0.75rem' }}>
          {result.passed ? 'ASSESSMENT PASSED' : 'ASSESSMENT FAILED'}
        </span>

        <h1 style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>
          Your Score: <span className="gradient-text">{result.score}%</span>
        </h1>

        <p style={{ color: 'var(--text-secondary)', maxWidth: '520px', margin: '0.5rem auto 1.5rem', fontSize: '0.95rem' }}>
          {result.passed
            ? `Outstanding performance! You achieved the required passing mark of ${result.passingScore}%.`
            : `You scored ${result.score}%, which is below the required passing threshold of ${result.passingScore}%. Review the explanations below to improve.`}
        </p>

        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
          <button type="button" className="btn btn-primary" onClick={onNavigateDashboard}>
            Explore More Quizzes
          </button>
          <button type="button" className="btn btn-secondary" onClick={onNavigateHistory}>
            View Quiz History <ArrowRight size={15} />
          </button>
        </div>
      </div>

      {/* Metric Cards Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '1rem',
          marginBottom: '2rem',
        }}
      >
        <div className="glass-card" style={{ padding: '1.25rem 1.5rem', textAlign: 'center' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            Final Grade
          </span>
          <h2 style={{ fontSize: '1.8rem', marginTop: '0.25rem', color: result.passed ? 'var(--success)' : 'var(--danger)' }}>
            {result.score}%
          </h2>
        </div>

        <div className="glass-card" style={{ padding: '1.25rem 1.5rem', textAlign: 'center' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            Correct Questions
          </span>
          <h2 style={{ fontSize: '1.8rem', marginTop: '0.25rem', color: '#ffffff' }}>
            {result.correctQuestions} / {result.totalQuestions}
          </h2>
        </div>

        <div className="glass-card" style={{ padding: '1.25rem 1.5rem', textAlign: 'center' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            Accuracy
          </span>
          <h2 style={{ fontSize: '1.8rem', marginTop: '0.25rem', color: 'var(--accent-secondary)' }}>
            {accuracy}%
          </h2>
        </div>

        <div className="glass-card" style={{ padding: '1.25rem 1.5rem', textAlign: 'center' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            Passing Requirement
          </span>
          <h2 style={{ fontSize: '1.8rem', marginTop: '0.25rem', color: 'var(--warning)' }}>
            {result.passingScore}%
          </h2>
        </div>
      </div>

      {/* Detailed Review Section */}
      <div className="glass-card" style={{ padding: '2rem' }}>
        <h3 style={{ fontSize: '1.25rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <BarChart3 size={20} color="var(--accent-primary)" /> Question Review & Explanations
        </h3>

        {result.explanations && result.explanations.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {result.explanations.map((exp, idx) => (
              <div
                key={exp.questionId || idx}
                style={{
                  padding: '1.25rem',
                  borderRadius: 'var(--radius-md)',
                  background: exp.isCorrect
                    ? 'rgba(16, 185, 129, 0.08)'
                    : 'rgba(239, 68, 68, 0.08)',
                  border: exp.isCorrect
                    ? '1px solid rgba(16, 185, 129, 0.25)'
                    : '1px solid rgba(239, 68, 68, 0.25)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                    Question {idx + 1}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    {exp.isCorrect ? (
                      <span className="badge badge-success">
                        <CheckCircle2 size={13} /> Correct
                      </span>
                    ) : (
                      <span className="badge badge-danger">
                        <XCircle size={13} /> Incorrect
                      </span>
                    )}
                  </div>
                </div>

                <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
                  <strong>Your Answer:</strong>{' '}
                  <span style={{ color: exp.isCorrect ? 'var(--success)' : 'var(--danger)', fontWeight: 600 }}>
                    {exp.studentAnswer || '(No answer submitted)'}
                  </span>
                </div>

                {!exp.isCorrect && exp.correctAnswer && (
                  <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
                    <strong>Correct Answer:</strong>{' '}
                    <span style={{ color: 'var(--success)', fontWeight: 600 }}>
                      {exp.correctAnswer}
                    </span>
                  </div>
                )}

                {exp.explanation && (
                  <div
                    style={{
                      marginTop: '0.75rem',
                      padding: '0.75rem 1rem',
                      borderRadius: 'var(--radius-sm)',
                      background: 'rgba(15, 23, 42, 0.6)',
                      fontSize: '0.85rem',
                      color: '#cbd5e1',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '0.5rem',
                    }}
                  >
                    <HelpCircle size={16} color="var(--accent-secondary)" style={{ flexShrink: 0, marginTop: '2px' }} />
                    <div>
                      <strong>Explanation:</strong> {exp.explanation}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p style={{ color: 'var(--text-secondary)' }}>
            Explanations and detailed review items are recorded in your history ledger.
          </p>
        )}
      </div>
    </div>
  );
};
