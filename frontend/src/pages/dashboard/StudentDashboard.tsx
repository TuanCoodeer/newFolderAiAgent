import React, { useState, useEffect } from 'react';
import { api } from '../../api/client';
import type { Quiz } from '../../types/quiz';
import { BookOpen, Clock, Award, Play, Search, Sparkles, Filter, AlertCircle } from 'lucide-react';

interface StudentDashboardProps {
  onStartQuiz: (quizId: string) => void;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  onStartQuiz,
}) => {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [accessFilter, setAccessFilter] = useState<string>('all');

  const fetchQuizzes = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await api.get<{ success: boolean; quizzes: Quiz[] }>('/quizzes');
      setQuizzes(data.quizzes || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load available quizzes.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchQuizzes();
  }, []);

  const filteredQuizzes = quizzes.filter((quiz) => {
    const matchesSearch =
      quiz.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (quiz.description && quiz.description.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesAccess =
      accessFilter === 'all' || quiz.accessLevel === accessFilter;
    return matchesSearch && matchesAccess;
  });

  return (
    <div>
      {/* Header Banner */}
      <div
        className="glass-card"
        style={{
          padding: '2rem 2.5rem',
          marginBottom: '2rem',
          position: 'relative',
          overflow: 'hidden',
          background: 'linear-gradient(135deg, rgba(30, 27, 75, 0.6) 0%, rgba(15, 23, 42, 0.8) 100%)',
          border: '1px solid rgba(99, 102, 241, 0.25)',
        }}
      >
        <div style={{ maxWidth: '650px' }}>
          <div className="badge badge-primary" style={{ marginBottom: '0.75rem' }}>
            <Sparkles size={12} /> Student Assessment Portal
          </div>
          <h1 style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>
            Available <span className="gradient-text">Quizzes & Exams</span>
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
            Select an assessment below to challenge your knowledge. Your answers are automatically saved every 30 seconds and graded instantly upon submission.
          </p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div
        style={{
          display: 'flex',
          gap: '1rem',
          marginBottom: '1.75rem',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', gap: '0.75rem', flex: '1', minWidth: '280px', maxWidth: '450px' }}>
          <div className="form-input-wrapper" style={{ width: '100%' }}>
            <span className="input-icon-left">
              <Search size={16} />
            </span>
            <input
              type="text"
              className="form-input form-input-with-icon"
              placeholder="Search quizzes by title or topic..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ padding: '0.65rem 1rem 0.65rem 2.4rem' }}
            />
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <Filter size={15} color="var(--text-muted)" />
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Access:</span>
          {(['all', 'public', 'registered', 'restricted'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              className={`badge ${accessFilter === lvl ? 'badge-primary' : 'badge-secondary'}`}
              style={{
                cursor: 'pointer',
                border: accessFilter === lvl ? '1px solid var(--accent-primary)' : '1px solid var(--border-subtle)',
                background: accessFilter === lvl ? 'rgba(99, 102, 241, 0.25)' : 'transparent',
                color: accessFilter === lvl ? '#ffffff' : 'var(--text-secondary)',
                padding: '0.35rem 0.75rem',
              }}
              onClick={() => setAccessFilter(lvl)}
            >
              {lvl.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="alert alert-danger">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {isLoading ? (
        <div style={{ textAlign: 'center', padding: '4rem 1rem' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              border: '3px solid rgba(99, 102, 241, 0.2)',
              borderTopColor: 'var(--accent-primary)',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite',
              margin: '0 auto 1rem',
            }}
          />
          <p style={{ color: 'var(--text-secondary)' }}>Loading quizzes...</p>
        </div>
      ) : filteredQuizzes.length === 0 ? (
        <div className="glass-card" style={{ textAlign: 'center', padding: '3.5rem 1.5rem' }}>
          <BookOpen size={40} color="var(--text-muted)" style={{ margin: '0 auto 1rem' }} />
          <h3>No Quizzes Found</h3>
          <p style={{ color: 'var(--text-secondary)', marginTop: '0.35rem' }}>
            {searchQuery
              ? 'No quizzes match your current search criteria.'
              : 'There are no active published quizzes available right now.'}
          </p>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
            gap: '1.5rem',
          }}
        >
          {filteredQuizzes.map((quiz) => (
            <div
              key={quiz.id}
              className="glass-card"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                padding: '1.75rem',
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                  <span className="badge badge-primary">
                    {quiz.accessLevel.toUpperCase()}
                  </span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {quiz.questionCount ?? 0} Questions
                  </span>
                </div>

                <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>{quiz.title}</h3>
                <p
                  style={{
                    color: 'var(--text-secondary)',
                    fontSize: '0.875rem',
                    marginBottom: '1.25rem',
                    display: '-webkit-box',
                    WebkitLineClamp: 3,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  {quiz.description || 'No description provided.'}
                </p>
              </div>

              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.75rem 0',
                    borderTop: '1px solid var(--border-subtle)',
                    marginBottom: '1rem',
                    fontSize: '0.85rem',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Clock size={15} color="var(--accent-secondary)" />
                    <span>{quiz.timeLimitMinutes} min</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Award size={15} color="var(--warning)" />
                    <span>Pass: {quiz.passingScore}%</span>
                  </div>
                </div>

                <button
                  type="button"
                  className="btn btn-primary btn-block"
                  onClick={() => onStartQuiz(quiz.id)}
                >
                  <Play size={16} fill="#ffffff" /> Start Quiz
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
