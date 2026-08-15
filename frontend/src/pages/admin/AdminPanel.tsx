import React, { useState, useEffect } from 'react';
import { api } from '../../api/client';
import type { Quiz, Question, AuditLogItem } from '../../types/quiz';
import {
  UploadCloud,
  FileText,
  Plus,
  Trash2,
  CheckCircle,
  Users,
  Shield,
  BookOpen,
  Sliders,
  AlertTriangle,
  History,
} from 'lucide-react';

export const AdminPanel: React.FC = () => {
  const [activeTab, setActiveTab] = useState<
    'questions' | 'quizzes' | 'students' | 'scores' | 'audit'
  >('questions');

  // ==========================================
  // 1. Question Bank State
  // ==========================================
  const [questions, setQuestions] = useState<Question[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [importText, setImportText] = useState('');
  const [duplicatePolicy, setDuplicatePolicy] = useState<'skip' | 'replace' | 'allow'>('skip');
  const [importResult, setImportResult] = useState<string | null>(null);

  // ==========================================
  // 2. Quiz Builder State
  // ==========================================
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [showCreateQuiz, setShowCreateQuiz] = useState(false);
  const [newQuizTitle, setNewQuizTitle] = useState('');
  const [newQuizDesc, setNewQuizDesc] = useState('');
  const [newQuizTime, setNewQuizTime] = useState<number>(30);
  const [newQuizPass, setNewQuizPass] = useState<number>(60);
  const [newQuizAccess, setNewQuizAccess] = useState<'public' | 'registered' | 'restricted'>('public');
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);

  // ==========================================
  // 3. Student Provisioning & Management State
  // ==========================================
  const [students, setStudents] = useState<any[]>([]);
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentEmail, setNewStudentEmail] = useState('');
  const [newStudentUsername, setNewStudentUsername] = useState('');
  const [newStudentPass, setNewStudentPass] = useState('');
  const [showDeleteModal, setShowDeleteModal] = useState<{ id: string; username: string } | null>(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteMode, setDeleteMode] = useState<'soft' | 'hard'>('soft');

  // ==========================================
  // 4. Score Adjustments State
  // ==========================================
  const [adjustSubId, setAdjustSubId] = useState('');
  const [adjustScoreVal, setAdjustScoreVal] = useState<number>(100);
  const [adjustReason, setAdjustReason] = useState('');
  const [adjustMsg, setAdjustMsg] = useState<string | null>(null);

  // ==========================================
  // 5. Audit Log State
  // ==========================================
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);

  // Generic loading & error
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchQuestions = async () => {
    try {
      const res = await api.get<{ questions: Question[] }>('/questions');
      setQuestions(res.questions || []);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const fetchQuizzes = async () => {
    try {
      const res = await api.get<{ quizzes: Quiz[] }>('/quizzes');
      setQuizzes(res.quizzes || []);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const fetchStudents = async () => {
    try {
      const res = await api.get<{ students: any[] }>('/admin/students');
      setStudents(res.students || []);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const fetchAuditLogs = async () => {
    try {
      const res = await api.get<{ auditLogs: AuditLogItem[] }>('/admin/audit-logs');
      setAuditLogs(res.auditLogs || []);
    } catch (err: any) {
      setError(err.message);
    }
  };

  useEffect(() => {
    if (activeTab === 'questions') fetchQuestions();
    if (activeTab === 'quizzes') {
      fetchQuizzes();
      fetchQuestions();
    }
    if (activeTab === 'students') fetchStudents();
    if (activeTab === 'audit') fetchAuditLogs();
  }, [activeTab]);

  // Handlers for Question Bank
  const handleImportText = async () => {
    if (!importText.trim()) return;
    try {
      setIsUploading(true);
      setError(null);
      const res = await api.post<{ importedCount: number; summary: string }>('/questions/import', {
        rawText: importText,
        duplicateAction: duplicatePolicy,
      });
      setImportResult(`Successfully imported ${res.importedCount ?? 0} questions!`);
      setImportText('');
      fetchQuestions();
    } catch (err: any) {
      setError(err.message || 'Import failed. Please check your TXT syntax.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    if (!window.confirm('Delete this question permanently?')) return;
    try {
      await api.delete(`/questions/${id}`);
      fetchQuestions();
    } catch (err: any) {
      alert(err.message);
    }
  };

  // Handlers for Quiz Builder
  const handleCreateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuizTitle.trim()) return;

    try {
      setIsLoading(true);
      await api.post('/quizzes', {
        title: newQuizTitle.trim(),
        description: newQuizDesc.trim(),
        timeLimitMinutes: Number(newQuizTime),
        passingScore: Number(newQuizPass),
        accessLevel: newQuizAccess,
        questionIds: selectedQuestionIds,
      });
      setShowCreateQuiz(false);
      setNewQuizTitle('');
      setNewQuizDesc('');
      setSelectedQuestionIds([]);
      fetchQuizzes();
    } catch (err: any) {
      alert(err.message || 'Failed to create quiz.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleTogglePublish = async (quiz: Quiz) => {
    try {
      await api.patch(`/quizzes/${quiz.id}/publish`, {
        isPublished: !quiz.isPublished,
      });
      fetchQuizzes();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDeleteQuiz = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this quiz?')) return;
    try {
      await api.delete(`/quizzes/${id}`);
      fetchQuizzes();
    } catch (err: any) {
      alert(err.message);
    }
  };

  // Handlers for Students
  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsLoading(true);
      await api.post('/admin/students', {
        fullName: newStudentName.trim(),
        email: newStudentEmail.trim(),
        username: newStudentUsername.trim(),
        password: newStudentPass.trim() || undefined,
      });
      setShowAddStudent(false);
      setNewStudentName('');
      setNewStudentEmail('');
      setNewStudentUsername('');
      setNewStudentPass('');
      fetchStudents();
    } catch (err: any) {
      alert(err.message || 'Failed to provision student.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleExecuteDeleteStudent = async () => {
    if (!showDeleteModal) return;
    if (deleteMode === 'hard' && deleteReason.trim().length < 5) {
      alert('Hard delete requires a justification reason of at least 5 characters.');
      return;
    }

    try {
      await api.delete(`/admin/students/${showDeleteModal.id}`, {
        mode: deleteMode,
        reason: deleteReason,
      });
      setShowDeleteModal(null);
      setDeleteReason('');
      fetchStudents();
    } catch (err: any) {
      alert(err.message || 'Failed to delete student.');
    }
  };

  // Handlers for Score Adjustments
  const handleAdjustScore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustSubId.trim() || adjustReason.trim().length < 5) {
      alert('Submission ID and a valid reason (>=5 chars) are required.');
      return;
    }

    try {
      setIsLoading(true);
      setAdjustMsg(null);
      await api.put(`/admin/submissions/${adjustSubId.trim()}/adjust-score`, {
        newScore: Number(adjustScoreVal),
        reason: adjustReason.trim(),
      });
      setAdjustMsg('Submission score adjusted successfully! Audit record created.');
      setAdjustSubId('');
      setAdjustReason('');
    } catch (err: any) {
      alert(err.message || 'Failed to adjust score.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '1.5rem 1rem' }}>
      {/* Admin Header */}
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
            <Shield size={12} /> Principal Administration Console
          </div>
          <h1 style={{ fontSize: '1.85rem' }}>
            System <span className="gradient-text">Management & Governance</span>
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '0.25rem' }}>
            Manage Question Banks, Build Quizzes, Provision Students, and Inspect Audit Logs.
          </p>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div
        style={{
          display: 'flex',
          gap: '0.5rem',
          marginBottom: '1.5rem',
          borderBottom: '1px solid var(--border-subtle)',
          paddingBottom: '0.75rem',
          overflowX: 'auto',
        }}
      >
        {[
          { id: 'questions', label: 'Question Bank (TXT)', icon: FileText },
          { id: 'quizzes', label: 'Quiz Builder', icon: BookOpen },
          { id: 'students', label: 'Student Management', icon: Users },
          { id: 'scores', label: 'Score Adjustments', icon: Sliders },
          { id: 'audit', label: 'Audit Logs', icon: History },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as any)}
              className={`btn ${isActive ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '0.5rem 1rem', fontSize: '0.875rem' }}
            >
              <Icon size={16} /> {tab.label}
            </button>
          );
        })}
      </div>

      {/* ========================================================= */}
      {/* TAB 1: QUESTION BANK & TXT IMPORT */}
      {/* ========================================================= */}
      {activeTab === 'questions' && (
        <div>
          {/* TXT Import Card */}
          <div className="glass-card" style={{ padding: '2rem', marginBottom: '2rem' }}>
            <h3 style={{ fontSize: '1.2rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <UploadCloud size={20} color="var(--accent-primary)" /> Import Questions via TXT Format
            </h3>

            {importResult && (
              <div className="alert alert-success">
                <CheckCircle size={16} />
                <span>{importResult}</span>
              </div>
            )}

            {error && (
              <div className="alert alert-danger">
                <AlertTriangle size={16} />
                <span>{error}</span>
              </div>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="txt-payload">
                Paste Question Content (SPEC §3 Format):
              </label>
              <textarea
                id="txt-payload"
                className="form-input"
                rows={6}
                placeholder={`1. What is the output of typeof null in JavaScript?\nA. "object"\nB. "null"\nC. "undefined"\nD. "boolean"\nCorrect: A\nExplanation: In JavaScript, typeof null returns "object" due to historical implementation.\n\n2. JavaScript is a compiled language.\nA. True\nB. False\nCorrect: B\nExplanation: JavaScript is an interpreted, just-in-time compiled scripting language.`}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                style={{ fontFamily: 'monospace', fontSize: '0.85rem' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Duplicate Action:</span>
                <select
                  value={duplicatePolicy}
                  onChange={(e) => setDuplicatePolicy(e.target.value as any)}
                  className="form-input"
                  style={{ width: 'auto', padding: '0.4rem 0.8rem' }}
                >
                  <option value="skip">Skip Existing</option>
                  <option value="replace">Replace Existing</option>
                  <option value="allow">Allow Duplicates</option>
                </select>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                onClick={handleImportText}
                disabled={isUploading || !importText.trim()}
              >
                <UploadCloud size={16} /> {isUploading ? 'Parsing & Importing...' : 'Import Questions'}
              </button>
            </div>
          </div>

          {/* Question List */}
          <div className="glass-card" style={{ padding: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h3>Available Questions ({questions.length})</h3>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {questions.map((q, idx) => (
                <div
                  key={q.id}
                  style={{
                    padding: '1rem 1.25rem',
                    borderRadius: 'var(--radius-md)',
                    background: 'rgba(15, 23, 42, 0.6)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '1rem',
                  }}
                >
                  <div>
                    <span className="badge badge-primary" style={{ marginBottom: '0.4rem' }}>
                      {q.type}
                    </span>
                    <p style={{ fontWeight: 600, color: '#ffffff', marginBottom: '0.5rem' }}>
                      {idx + 1}. {q.content}
                    </p>
                    {q.options && (
                      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                        {q.options.map((opt) => (
                          <span
                            key={opt.id}
                            style={{
                              fontSize: '0.8rem',
                              padding: '0.2rem 0.5rem',
                              borderRadius: '4px',
                              background: 'rgba(255, 255, 255, 0.05)',
                              color: 'var(--text-secondary)',
                            }}
                          >
                            {opt.optionText}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteQuestion(q.id)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--danger)',
                      cursor: 'pointer',
                      padding: '0.25rem',
                    }}
                    title="Delete Question"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 2: QUIZ BUILDER */}
      {/* ========================================================= */}
      {activeTab === 'quizzes' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1.25rem' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowCreateQuiz(true)}
            >
              <Plus size={16} /> Create New Quiz
            </button>
          </div>

          {/* Quizzes List */}
          <div className="glass-card" style={{ padding: '1.5rem' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-muted)' }}>
                  <th style={{ padding: '0.75rem 1rem' }}>Title</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Access Level</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Duration</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Passing Score</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Status</th>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {quizzes.map((quiz) => (
                  <tr key={quiz.id} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.04)' }}>
                    <td style={{ padding: '1rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {quiz.title}
                    </td>
                    <td style={{ padding: '1rem' }}>
                      <span className="badge badge-primary">{quiz.accessLevel}</span>
                    </td>
                    <td style={{ padding: '1rem', color: 'var(--text-secondary)' }}>
                      {quiz.timeLimitMinutes} min
                    </td>
                    <td style={{ padding: '1rem', color: 'var(--warning)', fontWeight: 600 }}>
                      {quiz.passingScore}%
                    </td>
                    <td style={{ padding: '1rem' }}>
                      <span className={`badge ${quiz.isPublished ? 'badge-success' : 'badge-danger'}`}>
                        {quiz.isPublished ? 'PUBLISHED' : 'DRAFT'}
                      </span>
                    </td>
                    <td style={{ padding: '1rem', textAlign: 'right' }}>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ padding: '0.3rem 0.65rem', fontSize: '0.78rem', marginRight: '0.5rem' }}
                        onClick={() => handleTogglePublish(quiz)}
                      >
                        {quiz.isPublished ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteQuiz(quiz.id)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--danger)',
                          cursor: 'pointer',
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Create Quiz Modal */}
          {showCreateQuiz && (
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
              <div className="glass-card" style={{ maxWidth: '680px', width: '100%', padding: '2rem', maxHeight: '90vh', overflowY: 'auto' }}>
                <h2 style={{ marginBottom: '1.25rem' }}>Create Quiz Blueprint</h2>
                <form onSubmit={handleCreateQuiz}>
                  <div className="form-group">
                    <label className="form-label">Quiz Title</label>
                    <input
                      type="text"
                      className="form-input"
                      value={newQuizTitle}
                      onChange={(e) => setNewQuizTitle(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Description</label>
                    <textarea
                      className="form-input"
                      rows={3}
                      value={newQuizDesc}
                      onChange={(e) => setNewQuizDesc(e.target.value)}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
                    <div className="form-group">
                      <label className="form-label">Time Limit (Mins)</label>
                      <input
                        type="number"
                        className="form-input"
                        value={newQuizTime}
                        onChange={(e) => setNewQuizTime(Number(e.target.value))}
                        min={1}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">Passing Score (%)</label>
                      <input
                        type="number"
                        className="form-input"
                        value={newQuizPass}
                        onChange={(e) => setNewQuizPass(Number(e.target.value))}
                        min={1}
                        max={100}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">Access Level</label>
                      <select
                        className="form-input"
                        value={newQuizAccess}
                        onChange={(e) => setNewQuizAccess(e.target.value as any)}
                      >
                        <option value="public">Public</option>
                        <option value="registered">Registered</option>
                        <option value="restricted">Restricted</option>
                      </select>
                    </div>
                  </div>

                  {/* Select Questions Section */}
                  <div className="form-group" style={{ marginTop: '1rem' }}>
                    <label className="form-label">
                      Select Linked Questions ({selectedQuestionIds.length} chosen):
                    </label>
                    <div
                      style={{
                        maxHeight: '180px',
                        overflowY: 'auto',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 'var(--radius-md)',
                        padding: '0.75rem',
                        background: 'rgba(15, 23, 42, 0.6)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.5rem',
                      }}
                    >
                      {questions.map((q) => {
                        const isChecked = selectedQuestionIds.includes(q.id);
                        return (
                          <label
                            key={q.id}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.6rem',
                              fontSize: '0.85rem',
                              cursor: 'pointer',
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedQuestionIds((prev) => [...prev, q.id]);
                                } else {
                                  setSelectedQuestionIds((prev) => prev.filter((id) => id !== q.id));
                                }
                              }}
                            />
                            <span>{q.content}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setShowCreateQuiz(false)}
                    >
                      Cancel
                    </button>
                    <button type="submit" className="btn btn-primary" disabled={isLoading}>
                      {isLoading ? 'Creating...' : 'Create Quiz'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 3: STUDENT MANAGEMENT */}
      {/* ========================================================= */}
      {activeTab === 'students' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1.25rem' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowAddStudent(true)}
            >
              <Plus size={16} /> Provision Student Account
            </button>
          </div>

          <div className="glass-card" style={{ padding: '1.5rem' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-muted)' }}>
                  <th style={{ padding: '0.75rem 1rem' }}>Full Name</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Username</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Email</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Active</th>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {students.map((st) => (
                  <tr key={st.id} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.04)' }}>
                    <td style={{ padding: '1rem', fontWeight: 600 }}>{st.fullName}</td>
                    <td style={{ padding: '1rem', color: 'var(--text-secondary)' }}>@{st.username}</td>
                    <td style={{ padding: '1rem', color: 'var(--text-secondary)' }}>{st.email}</td>
                    <td style={{ padding: '1rem' }}>
                      <span className={`badge ${st.isActive ? 'badge-success' : 'badge-danger'}`}>
                        {st.isActive ? 'Active' : 'Deactivated'}
                      </span>
                    </td>
                    <td style={{ padding: '1rem', textAlign: 'right' }}>
                      <button
                        type="button"
                        className="btn btn-danger"
                        style={{ padding: '0.3rem 0.65rem', fontSize: '0.78rem' }}
                        onClick={() => setShowDeleteModal({ id: st.id, username: st.username })}
                      >
                        Delete / Purge
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Add Student Modal */}
          {showAddStudent && (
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
              <div className="glass-card" style={{ maxWidth: '480px', width: '100%', padding: '2rem' }}>
                <h2 style={{ marginBottom: '1.25rem' }}>Provision Student</h2>
                <form onSubmit={handleCreateStudent}>
                  <div className="form-group">
                    <label className="form-label">Full Name</label>
                    <input
                      type="text"
                      className="form-input"
                      value={newStudentName}
                      onChange={(e) => setNewStudentName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Email</label>
                    <input
                      type="email"
                      className="form-input"
                      value={newStudentEmail}
                      onChange={(e) => setNewStudentEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Username</label>
                    <input
                      type="text"
                      className="form-input"
                      value={newStudentUsername}
                      onChange={(e) => setNewStudentUsername(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Temporary Password (Optional)</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Leave blank to auto-generate"
                      value={newStudentPass}
                      onChange={(e) => setNewStudentPass(e.target.value)}
                    />
                  </div>
                  <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setShowAddStudent(false)}
                    >
                      Cancel
                    </button>
                    <button type="submit" className="btn btn-primary" disabled={isLoading}>
                      {isLoading ? 'Creating...' : 'Provision'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Delete Modal (Soft vs Hard) */}
          {showDeleteModal && (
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
              <div className="glass-card" style={{ maxWidth: '480px', width: '100%', padding: '2rem' }}>
                <h3 style={{ marginBottom: '0.75rem', color: 'var(--danger)' }}>
                  Delete Student @{showDeleteModal.username}?
                </h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1rem' }}>
                  Choose deletion strategy per Data Governance & 90-day retention policies:
                </p>

                <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem' }}>
                  <button
                    type="button"
                    className={`badge ${deleteMode === 'soft' ? 'badge-primary' : 'badge-secondary'}`}
                    style={{ padding: '0.4rem 0.8rem', cursor: 'pointer' }}
                    onClick={() => setDeleteMode('soft')}
                  >
                    Soft Deactivate (90-day retention)
                  </button>
                  <button
                    type="button"
                    className={`badge ${deleteMode === 'hard' ? 'badge-danger' : 'badge-secondary'}`}
                    style={{ padding: '0.4rem 0.8rem', cursor: 'pointer' }}
                    onClick={() => setDeleteMode('hard')}
                  >
                    Hard Permanent Purge
                  </button>
                </div>

                {deleteMode === 'hard' && (
                  <div className="form-group">
                    <label className="form-label">Mandatory Audit Justification (&gt;=5 chars):</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. GDPR permanent erasure request"
                      value={deleteReason}
                      onChange={(e) => setDeleteReason(e.target.value)}
                      required
                    />
                  </div>
                )}

                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '1.25rem' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setShowDeleteModal(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={handleExecuteDeleteStudent}
                  >
                    Confirm Deletion
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 4: SCORE ADJUSTMENTS */}
      {/* ========================================================= */}
      {activeTab === 'scores' && (
        <div className="glass-card" style={{ padding: '2rem', maxWidth: '600px' }}>
          <h3 style={{ fontSize: '1.2rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Sliders size={20} color="var(--warning)" /> Manual Score Adjustment
          </h3>

          {adjustMsg && (
            <div className="alert alert-success">
              <CheckCircle size={16} />
              <span>{adjustMsg}</span>
            </div>
          )}

          <form onSubmit={handleAdjustScore}>
            <div className="form-group">
              <label className="form-label">Submission ID (UUID)</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. 550e8400-e29b-41d4-a716-446655440000"
                value={adjustSubId}
                onChange={(e) => setAdjustSubId(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">New Score (0 - 100)</label>
              <input
                type="number"
                className="form-input"
                value={adjustScoreVal}
                onChange={(e) => setAdjustScoreVal(Number(e.target.value))}
                min={0}
                max={100}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Mandatory Justification Reason (&gt;=5 chars)</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Instructor manual credit for technical glitch"
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" style={{ marginTop: '0.5rem' }}>
              Adjust Score & Log Audit
            </button>
          </form>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 5: AUDIT LOGS */}
      {/* ========================================================= */}
      {activeTab === 'audit' && (
        <div className="glass-card" style={{ padding: '1.5rem', overflowX: 'auto' }}>
          <h3 style={{ fontSize: '1.2rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <History size={20} color="var(--accent-secondary)" /> Immutable System Audit Trail
          </h3>

          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-muted)' }}>
                <th style={{ padding: '0.75rem 1rem' }}>Timestamp</th>
                <th style={{ padding: '0.75rem 1rem' }}>Action</th>
                <th style={{ padding: '0.75rem 1rem' }}>Resource</th>
                <th style={{ padding: '0.75rem 1rem' }}>Reason / Notes</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.map((log) => (
                <tr key={log.id} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.04)' }}>
                  <td style={{ padding: '0.75rem 1rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td style={{ padding: '0.75rem 1rem' }}>
                    <span className="badge badge-primary">{log.action}</span>
                  </td>
                  <td style={{ padding: '0.75rem 1rem', color: 'var(--text-secondary)' }}>
                    {log.resourceType} {log.resourceId ? `(${log.resourceId.slice(0, 8)}...)` : ''}
                  </td>
                  <td style={{ padding: '0.75rem 1rem', color: '#cbd5e1' }}>
                    {log.reason || JSON.stringify(log.changes || {})}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
