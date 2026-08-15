import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../api/client';
import type { StudentHistoryItem, AttemptDetail } from '../../types/quiz';
import {
  History,
  Download,
  CheckCircle2,
  Eye,
  Calendar,
  AlertCircle,
  X,
  FileText,
} from 'lucide-react';

export const HistoryPage: React.FC = () => {
  const { user } = useAuth();
  const [history, setHistory] = useState<StudentHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [selectedAttempt, setSelectedAttempt] = useState<AttemptDetail | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState(false);

  const fetchHistory = async (targetPage = 1) => {
    if (!user) return;
    try {
      setIsLoading(true);
      setError(null);
      const data = await api.get<{
        success: boolean;
        history: StudentHistoryItem[];
        pagination: { page: number; totalPages: number; total: number };
      }>(`/students/${user.id}/quiz-history?page=${targetPage}&limit=10`);

      setHistory(data.history || []);
      setPage(data.pagination?.page || 1);
      setTotalPages(data.pagination?.totalPages || 1);
    } catch (err: any) {
      setError(err.message || 'Failed to load quiz history.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory(page);
  }, [user, page]);

  const viewAttemptDetails = async (attemptId: string) => {
    if (!user) return;
    try {
      const data = await api.get<{ success: boolean; attempt: AttemptDetail }>(
        `/students/${user.id}/quiz-history/${attemptId}`
      );
      setSelectedAttempt(data.attempt);
    } catch (err: any) {
      alert(err.message || 'Failed to load attempt details.');
    }
  };

  const handleExportData = async () => {
    if (!user) return;
    try {
      setIsExporting(true);
      const data = await api.get(`/students/${user.id}/export`);

      // Create and trigger download
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `eurus_quiz_data_export_${user.username}_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setExportSuccess(true);
      setTimeout(() => setExportSuccess(false), 4000);
    } catch (err: any) {
      alert(err.message || 'Failed to export GDPR data package.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto', padding: '1.5rem 1rem' }}>
      {/* Header Banner */}
      <div
        className="glass-card"
        style={{
          padding: '2rem',
          marginBottom: '2rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <div className="badge badge-primary" style={{ marginBottom: '0.5rem' }}>
            <History size={12} /> Personal Learning Ledger
          </div>
          <h1 style={{ fontSize: '1.85rem' }}>
            Quiz & Assessment <span className="gradient-text">History</span>
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '0.25rem' }}>
            Review past scores, server-side decrypted answers, and exercise GDPR Article 20 data portability.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={handleExportData}
          disabled={isExporting}
          style={{ whiteSpace: 'nowrap' }}
        >
          <Download size={16} /> {isExporting ? 'Exporting Bundle...' : 'Export My Data (GDPR)'}
        </button>
      </div>

      {exportSuccess && (
        <div className="alert alert-success">
          <CheckCircle2 size={18} />
          <span>GDPR Archive successfully generated and downloaded!</span>
        </div>
      )}

      {error && (
        <div className="alert alert-danger">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* History Table */}
      <div className="glass-card" style={{ padding: '1.5rem', overflowX: 'auto' }}>
        {isLoading ? (
          <div style={{ textAlign: 'center', padding: '3rem 1rem' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                border: '3px solid rgba(99, 102, 241, 0.2)',
                borderTopColor: 'var(--accent-primary)',
                borderRadius: '50%',
                animation: 'spin 1s linear infinite',
                margin: '0 auto 1rem',
              }}
            />
            <p style={{ color: 'var(--text-secondary)' }}>Loading history records...</p>
          </div>
        ) : history.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem 1rem' }}>
            <FileText size={36} color="var(--text-muted)" style={{ margin: '0 auto 0.75rem' }} />
            <h3>No Quiz Attempts Recorded</h3>
            <p style={{ color: 'var(--text-secondary)', marginTop: '0.35rem' }}>
              Take your first quiz from the dashboard to start tracking your performance.
            </p>
          </div>
        ) : (
          <div>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-muted)' }}>
                  <th style={{ padding: '0.75rem 1rem' }}>Quiz Title</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Attempt #</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Date Taken</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Score</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Status</th>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {history.map((item) => (
                  <tr
                    key={item.id}
                    style={{
                      borderBottom: '1px solid rgba(255, 255, 255, 0.04)',
                      transition: 'background 0.15s ease',
                    }}
                  >
                    <td style={{ padding: '1rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {item.quizTitle}
                    </td>
                    <td style={{ padding: '1rem', color: 'var(--text-secondary)' }}>
                      Attempt {item.attemptNumber}
                    </td>
                    <td style={{ padding: '1rem', color: 'var(--text-secondary)' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <Calendar size={14} color="var(--text-muted)" />
                        {new Date(item.submittedAt).toLocaleDateString()}
                      </span>
                    </td>
                    <td style={{ padding: '1rem', fontWeight: 700, color: item.passed ? 'var(--success)' : 'var(--danger)' }}>
                      {item.score}%
                    </td>
                    <td style={{ padding: '1rem' }}>
                      <span className={`badge ${item.passed ? 'badge-success' : 'badge-danger'}`}>
                        {item.passed ? 'PASSED' : 'FAILED'}
                      </span>
                    </td>
                    <td style={{ padding: '1rem', textAlign: 'right' }}>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                        onClick={() => viewAttemptDetails(item.id)}
                      >
                        <Eye size={14} /> Review
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: '1.5rem',
                  paddingTop: '1rem',
                  borderTop: '1px solid var(--border-subtle)',
                }}
              >
                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  Page {page} of {totalPages}
                </span>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Attempt Review Modal with Decrypted Answers */}
      {selectedAttempt && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.8)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
            padding: '1.5rem',
          }}
        >
          <div
            className="glass-card"
            style={{
              maxWidth: '750px',
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '2rem',
              position: 'relative',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
              <div>
                <span className={`badge ${selectedAttempt.passed ? 'badge-success' : 'badge-danger'}`}>
                  {selectedAttempt.passed ? 'PASSED' : 'FAILED'} — {selectedAttempt.score}%
                </span>
                <h2 style={{ fontSize: '1.5rem', marginTop: '0.4rem' }}>{selectedAttempt.quizTitle}</h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                  Attempt #{selectedAttempt.attemptNumber} • Taken on {new Date(selectedAttempt.submittedAt).toLocaleString()}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedAttempt(null)}
                style={{
                  background: 'rgba(255, 255, 255, 0.08)',
                  border: 'none',
                  borderRadius: '50%',
                  width: '32px',
                  height: '32px',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {selectedAttempt.answers.map((ans, idx) => (
                <div
                  key={ans.questionId || idx}
                  style={{
                    padding: '1.25rem',
                    borderRadius: 'var(--radius-md)',
                    background: ans.isCorrect
                      ? 'rgba(16, 185, 129, 0.06)'
                      : 'rgba(239, 68, 68, 0.06)',
                    border: ans.isCorrect
                      ? '1px solid rgba(16, 185, 129, 0.2)'
                      : '1px solid rgba(239, 68, 68, 0.2)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                    <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>Question {idx + 1}</span>
                    <span className={`badge ${ans.isCorrect ? 'badge-success' : 'badge-danger'}`}>
                      {ans.isCorrect ? 'Correct' : 'Incorrect'}
                    </span>
                  </div>

                  <p style={{ color: '#ffffff', marginBottom: '0.75rem', fontSize: '0.95rem' }}>
                    {ans.questionText}
                  </p>

                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                    <strong>Your Submitted Answer (Decrypted):</strong>{' '}
                    <span style={{ color: ans.isCorrect ? 'var(--success)' : 'var(--danger)', fontWeight: 600 }}>
                      {ans.studentAnswer || '(None)'}
                    </span>
                  </div>

                  {ans.explanation && (
                    <div
                      style={{
                        marginTop: '0.5rem',
                        padding: '0.65rem 0.85rem',
                        borderRadius: 'var(--radius-sm)',
                        background: 'rgba(15, 23, 42, 0.6)',
                        fontSize: '0.82rem',
                        color: '#cbd5e1',
                      }}
                    >
                      <strong>Explanation:</strong> {ans.explanation}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div style={{ marginTop: '1.75rem', textAlign: 'right' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSelectedAttempt(null)}
              >
                Close Review
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
