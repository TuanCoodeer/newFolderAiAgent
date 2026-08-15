import React, { useState, useEffect, useRef } from 'react';
import { api } from '../../api/client';
import type { QuizSession, Question, SubmissionResult } from '../../types/quiz';
import {
  saveAttemptBackup,
  getAttemptBackup,
  clearAttemptBackup,
  useAutoBackup,
} from '../../lib/localBackup';
import { syncSubmissionToSupabase } from '../../lib/supabase';
import {
  Clock,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Send,
  Flag,
} from 'lucide-react';

interface QuizRunnerPageProps {
  quizId: string;
  onCompleted: (result: SubmissionResult) => void;
  onCancel: () => void;
}

export const QuizRunnerPage: React.FC<QuizRunnerPageProps> = ({
  quizId,
  onCompleted,
  onCancel,
}) => {
  const [session, setSession] = useState<QuizSession | null>(null);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState<boolean>(false);

  const timerRef = useRef<any>(null);
  const hasAutoSubmittedRef = useRef<boolean>(false);
  const initializedRef = useRef<boolean>(false);

  // 1. Initialize Quiz Session
  useEffect(() => {
    // Guard: prevent double-start in React 18 Strict Mode dev double-invocation
    if (initializedRef.current) return;
    initializedRef.current = true;

    const startSession = async () => {
      try {
        setIsLoading(true);
        setError(null);

        // Backend spreads result flat: { success, session_id, quiz_id, timeLimitSeconds, questions, ... }
        const data = await api.post<{
          success: boolean;
          session_id?: string;
          sessionId?: string;
          quiz_id?: string;
          quizId?: string;
          time_limit_seconds?: number;
          timeLimitSeconds?: number;
          started_at?: string;
          startedAt?: string;
          questions?: any[];
          // fallback: nested session object
          session?: QuizSession;
        }>(`/quizzes/${quizId}/start`);

        // Normalise: handle both flat and nested response shapes
        const normalizeQuestion = (q: any): Question => ({
          id: q.id,
          // backend sends `text`, renderer reads `content`
          content: q.content ?? q.text ?? '',
          // backend sends `questionType` or `question_type`, renderer reads `type`
          type: (q.type ?? q.questionType ?? q.question_type ?? 'multiple_choice') as Question['type'],
          explanation: q.explanation,
          options: (q.options ?? []).map((opt: any) => ({
            id: opt.id,
            // backend sends `text` or `option_text`, renderer reads `optionText`
            optionText: opt.optionText ?? opt.text ?? opt.option_text ?? '',
            orderIndex: opt.orderIndex ?? opt.option_order ?? opt.optionOrder ?? 0,
          })),
        });

        const sess: QuizSession = data.session ?? {
          id: (data.session_id ?? data.sessionId ?? '') as string,
          quizId: (data.quiz_id ?? data.quizId ?? quizId) as string,
          studentId: '',
          startedAt: (data.started_at ?? data.startedAt ?? new Date().toISOString()) as string,
          expiresAt: '',
          timeLimitSeconds: (data.time_limit_seconds ?? data.timeLimitSeconds ?? 0) as number,
          questions: (data.questions ?? []).map(normalizeQuestion),
        };

        if (!sess.id) {
          throw new Error('Server did not return a valid session ID.');
        }

        setSession(sess);

        // Check if there's a cached local backup
        const backup = getAttemptBackup(sess.id);
        if (backup && backup.quizId === quizId) {
          setAnswers(backup.answers || {});
          if (backup.remainingSeconds > 0) {
            setRemainingSeconds(backup.remainingSeconds);
          } else {
            setRemainingSeconds(sess.timeLimitSeconds);
          }
        } else {
          setRemainingSeconds(sess.timeLimitSeconds);
        }
      } catch (err: any) {
        setError(err.message || 'Failed to start quiz session.');
      } finally {
        setIsLoading(false);
      }
    };

    startSession();
  }, [quizId]);

  // 2. Auto-Backup to localStorage every 30s
  useAutoBackup(session?.id || '', quizId, answers, remainingSeconds, 30000);

  // 3. Countdown Timer
  useEffect(() => {
    if (!session || remainingSeconds <= 0) return;

    timerRef.current = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current!);
          if (!hasAutoSubmittedRef.current) {
            hasAutoSubmittedRef.current = true;
            handleAutoSubmitOnExpiry();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [session]);

  const handleAutoSubmitOnExpiry = async () => {
    await submitQuizAnswers();
  };

  const handleAnswerSelect = (questionId: string, value: string) => {
    setAnswers((prev) => {
      const updated = { ...prev, [questionId]: value };
      if (session) {
        saveAttemptBackup(session.id, quizId, updated, remainingSeconds);
      }
      return updated;
    });
  };

  const toggleFlag = (questionId: string) => {
    setFlagged((prev) => ({ ...prev, [questionId]: !prev[questionId] }));
  };

  const submitQuizAnswers = async () => {
    if (!session || isSubmitting) return;

    try {
      setIsSubmitting(true);
      setError(null);

      // Convert answers map to API payload array
      const answersPayload = session.questions.map((q) => ({
        questionId: q.id,
        studentAnswer: answers[q.id] || '',
      }));

      // Backend returns a flat result: { success, submission_id, score, passed, details, ... }
      const res = await api.post<{
        success: boolean;
        submission_id?: string;
        score?: number;
        passed?: boolean;
        time_spent_seconds?: number;
        attempt_number?: number;
        total_questions?: number;
        correct_count?: number;
        details?: any[];
        // fallback: nested submission object
        submission?: SubmissionResult;
      }>(
        `/quizzes/${quizId}/submit`,
        {
          sessionId: session.id,
          answers: answersPayload,
        }
      );

      // Normalise: handle both flat and nested response shapes
      const result: SubmissionResult = res.submission ?? {
        id: res.submission_id ?? '',
        submissionId: res.submission_id ?? '',
        quizId,
        score: res.score ?? 0,
        passed: res.passed ?? false,
        passingScore: 0,
        totalQuestions: res.total_questions ?? 0,
        correctQuestions: res.correct_count ?? 0,
        attemptNumber: res.attempt_number ?? 1,
        submittedAt: new Date().toISOString(),
        explanations: (res.details ?? []).map((d: any) => ({
          questionId: d.questionId ?? d.question_id ?? '',
          type: d.questionType ?? d.question_type ?? 'multiple_choice',
          isCorrect: d.isCorrect ?? d.is_correct ?? false,
          correctAnswer: d.correctAnswer ?? d.correct_answer ?? '',
          explanation: d.explanation ?? '',
          studentAnswer: d.submittedAnswer ?? d.student_answer ?? '',
        })),
      };

      // Clear backup upon successful grading
      clearAttemptBackup(session.id);

      // Async sync to Supabase Cloud Database (if configured)
      syncSubmissionToSupabase({
        quizId,
        studentId: session.studentId,
        sessionId: session.id,
        score: result.score,
        passed: result.passed,
        timeSpentSeconds: session.timeLimitSeconds - remainingSeconds,
        attemptNumber: result.attemptNumber,
        metadata: {
          totalQuestions: result.totalQuestions,
          correctQuestions: result.correctQuestions,
        },
      }).catch((err) => console.warn('[Supabase Sync Non-blocking]:', err));

      onCompleted(result);
    } catch (err: any) {
      setError(err.message || 'Failed to submit quiz. Please try again.');
      setIsSubmitting(false);
      setShowConfirmModal(false);
    }
  };

  if (isLoading) {
    return (
      <div className="auth-container">
        <div style={{ textAlign: 'center' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              border: '3px solid rgba(99, 102, 241, 0.2)',
              borderTopColor: 'var(--accent-primary)',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite',
              margin: '0 auto 1rem',
            }}
          />
          <h3>Loading Assessment Environment...</h3>
          <p style={{ color: 'var(--text-secondary)', marginTop: '0.35rem' }}>
            Preparing questions and synchronizing countdown clock
          </p>
        </div>
      </div>
    );
  }

  if (error && !session) {
    return (
      <div className="auth-container">
        <div className="auth-card glass-card" style={{ textAlign: 'center' }}>
          <AlertTriangle size={36} color="var(--danger)" style={{ margin: '0 auto 1rem' }} />
          <h3>Session Initialization Failed</h3>
          <p style={{ color: 'var(--text-secondary)', margin: '0.75rem 0 1.5rem' }}>{error}</p>
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  if (!session) return null;

  const currentQuestion: Question = session.questions[currentIndex];
  const answeredCount = Object.keys(answers).filter((k) => answers[k]?.trim()).length;
  const totalQuestions = session.questions.length;
  const isLastQuestion = currentIndex === totalQuestions - 1;

  // Format Timer string MM:SS
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  const isUrgentTimer = remainingSeconds < 60;

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto', padding: '1.5rem 1rem' }}>
      {/* Sticky Header with Timer & Progress */}
      <div
        className="glass-card"
        style={{
          padding: '1rem 1.5rem',
          marginBottom: '1.5rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
          position: 'sticky',
          top: '1rem',
          zIndex: 40,
        }}
      >
        <div>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            Assessment Session
          </span>
          <h3 style={{ fontSize: '1.15rem' }}>
            Question {currentIndex + 1} of {totalQuestions}
          </h3>
        </div>

        {/* Live Timer Clock */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.5rem 1.25rem',
            borderRadius: 'var(--radius-full)',
            background: isUrgentTimer ? 'rgba(239, 68, 68, 0.2)' : 'rgba(99, 102, 241, 0.15)',
            border: isUrgentTimer ? '1px solid rgba(239, 68, 68, 0.5)' : '1px solid rgba(99, 102, 241, 0.3)',
            animation: isUrgentTimer ? 'pulseGlow 1s infinite' : 'none',
          }}
        >
          <Clock size={18} color={isUrgentTimer ? 'var(--danger)' : 'var(--accent-secondary)'} />
          <span
            style={{
              fontFamily: 'monospace',
              fontSize: '1.25rem',
              fontWeight: 700,
              color: isUrgentTimer ? 'var(--danger)' : '#ffffff',
            }}
          >
            {formattedTime}
          </span>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            Answered: <strong>{answeredCount}</strong>/{totalQuestions}
          </span>
          <button
            type="button"
            className="btn btn-primary"
            style={{ padding: '0.5rem 1rem', fontSize: '0.875rem' }}
            onClick={() => setShowConfirmModal(true)}
            disabled={isSubmitting}
          >
            <Send size={15} /> Finish & Submit
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger">
          <AlertTriangle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Main Grid: Question Panel + Question Navigator */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 280px',
          gap: '1.5rem',
          alignItems: 'flex-start',
        }}
      >
        {/* Left: Active Question Card */}
        <div className="glass-card" style={{ padding: '2rem' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '1.25rem',
            }}
          >
            <span className="badge badge-primary">
              {currentQuestion.type.replace('_', ' ').toUpperCase()}
            </span>

            <button
              type="button"
              onClick={() => toggleFlag(currentQuestion.id)}
              style={{
                background: 'none',
                border: 'none',
                color: flagged[currentQuestion.id] ? 'var(--warning)' : 'var(--text-muted)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                cursor: 'pointer',
                fontSize: '0.85rem',
                fontWeight: 500,
              }}
            >
              <Flag size={15} fill={flagged[currentQuestion.id] ? 'var(--warning)' : 'none'} />
              {flagged[currentQuestion.id] ? 'Flagged for Review' : 'Flag Question'}
            </button>
          </div>

          <h2 style={{ fontSize: '1.35rem', lineHeight: '1.5', marginBottom: '2rem' }}>
            {currentQuestion.content}
          </h2>

          {/* Render Options by Question Type */}
          {currentQuestion.type === 'multiple_choice' && currentQuestion.options && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {currentQuestion.options.map((opt, idx) => {
                const isSelected = answers[currentQuestion.id] === opt.id;
                const letter = String.fromCharCode(65 + idx); // A, B, C, D

                return (
                  <div
                    key={opt.id}
                    onClick={() => handleAnswerSelect(currentQuestion.id, opt.id)}
                    style={{
                      padding: '1rem 1.25rem',
                      borderRadius: 'var(--radius-md)',
                      background: isSelected
                        ? 'rgba(99, 102, 241, 0.25)'
                        : 'rgba(15, 23, 42, 0.6)',
                      border: isSelected
                        ? '1.5px solid var(--accent-primary)'
                        : '1px solid var(--border-subtle)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '1rem',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '8px',
                        background: isSelected
                          ? 'var(--accent-primary)'
                          : 'rgba(255, 255, 255, 0.08)',
                        color: '#ffffff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.85rem',
                        fontWeight: 700,
                      }}
                    >
                      {letter}
                    </div>
                    <span style={{ fontSize: '0.95rem', color: isSelected ? '#ffffff' : 'var(--text-primary)' }}>
                      {opt.optionText}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {currentQuestion.type === 'true_false' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              {['True', 'False'].map((val) => {
                const isSelected = answers[currentQuestion.id] === val;

                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => handleAnswerSelect(currentQuestion.id, val)}
                    style={{
                      padding: '1.25rem',
                      borderRadius: 'var(--radius-md)',
                      background: isSelected
                        ? 'rgba(99, 102, 241, 0.3)'
                        : 'rgba(15, 23, 42, 0.6)',
                      border: isSelected
                        ? '2px solid var(--accent-primary)'
                        : '1px solid var(--border-subtle)',
                      color: isSelected ? '#ffffff' : 'var(--text-secondary)',
                      fontSize: '1.1rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {val}
                  </button>
                );
              })}
            </div>
          )}

          {currentQuestion.type === 'short_answer' && (
            <div>
              <label className="form-label" htmlFor="short-answer-input">
                Your Answer:
              </label>
              <textarea
                id="short-answer-input"
                className="form-input"
                rows={4}
                placeholder="Type your response here..."
                value={answers[currentQuestion.id] || ''}
                onChange={(e) => handleAnswerSelect(currentQuestion.id, e.target.value)}
                style={{ resize: 'vertical' }}
              />
            </div>
          )}

          {/* Prev / Next Question Actions */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginTop: '2.5rem',
              paddingTop: '1.5rem',
              borderTop: '1px solid var(--border-subtle)',
            }}
          >
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
              disabled={currentIndex === 0}
            >
              <ChevronLeft size={16} /> Previous
            </button>

            {isLastQuestion ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setShowConfirmModal(true)}
              >
                Review & Submit <Send size={16} />
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setCurrentIndex((prev) => Math.min(totalQuestions - 1, prev + 1))}
              >
                Next <ChevronRight size={16} />
              </button>
            )}
          </div>
        </div>

        {/* Right: Question Navigation Palette */}
        <div className="glass-card" style={{ padding: '1.5rem' }}>
          <h4 style={{ fontSize: '0.95rem', marginBottom: '1rem' }}>Questions Palette</h4>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(5, 1fr)',
              gap: '0.5rem',
              marginBottom: '1.5rem',
            }}
          >
            {session.questions.map((q, idx) => {
              const isAnswered = Boolean(answers[q.id]?.trim());
              const isCurrent = idx === currentIndex;
              const isFlag = flagged[q.id];

              let bg = 'rgba(255, 255, 255, 0.05)';
              let border = '1px solid var(--border-subtle)';
              let color = 'var(--text-muted)';

              if (isAnswered) {
                bg = 'rgba(99, 102, 241, 0.3)';
                border = '1px solid var(--accent-primary)';
                color = '#ffffff';
              }
              if (isCurrent) {
                border = '2px solid #06b6d4';
              }

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  style={{
                    aspectRatio: '1',
                    borderRadius: '8px',
                    background: bg,
                    border,
                    color,
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    position: 'relative',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {idx + 1}
                  {isFlag && (
                    <span
                      style={{
                        position: 'absolute',
                        top: '2px',
                        right: '2px',
                        width: '6px',
                        height: '6px',
                        borderRadius: '50%',
                        background: 'var(--warning)',
                      }}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div
            style={{
              fontSize: '0.75rem',
              color: 'var(--text-secondary)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.4rem',
              borderTop: '1px solid var(--border-subtle)',
              paddingTop: '1rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <div
                style={{
                  width: '12px',
                  height: '12px',
                  borderRadius: '3px',
                  background: 'rgba(99, 102, 241, 0.3)',
                  border: '1px solid var(--accent-primary)',
                }}
              />
              <span>Answered ({answeredCount})</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <div
                style={{
                  width: '12px',
                  height: '12px',
                  borderRadius: '3px',
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid var(--border-subtle)',
                }}
              />
              <span>Unanswered ({totalQuestions - answeredCount})</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <div
                style={{
                  width: '12px',
                  height: '12px',
                  borderRadius: '3px',
                  border: '2px solid #06b6d4',
                }}
              />
              <span>Current Question</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <div
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  background: 'var(--warning)',
                }}
              />
              <span>Flagged for Review</span>
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
            padding: '1rem',
          }}
        >
          <div className="auth-card glass-card" style={{ maxWidth: '440px' }}>
            <h3 style={{ marginBottom: '0.75rem' }}>Submit Assessment?</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1.25rem' }}>
              You have answered <strong>{answeredCount}</strong> out of <strong>{totalQuestions}</strong> questions.
              {totalQuestions - answeredCount > 0 && (
                <span style={{ display: 'block', color: 'var(--warning)', marginTop: '0.35rem' }}>
                  ⚠️ You still have {totalQuestions - answeredCount} unanswered questions!
                </span>
              )}
            </p>

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowConfirmModal(false)}
                disabled={isSubmitting}
              >
                Continue Answering
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => submitQuizAnswers()}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Grading...' : 'Yes, Submit Now'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
