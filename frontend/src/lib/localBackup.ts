import { useEffect } from 'react';

export interface QuizAttemptBackup {
  sessionId: string;
  quizId: string;
  answers: Record<string, string>;
  remainingSeconds: number;
  lastSavedAt: string;
}

const STORAGE_PREFIX = 'eurus_quiz_backup_';

export const saveAttemptBackup = (
  sessionId: string,
  quizId: string,
  answers: Record<string, string>,
  remainingSeconds: number
): void => {
  try {
    const backup: QuizAttemptBackup = {
      sessionId,
      quizId,
      answers,
      remainingSeconds,
      lastSavedAt: new Date().toISOString(),
    };
    localStorage.setItem(`${STORAGE_PREFIX}${sessionId}`, JSON.stringify(backup));
  } catch (err) {
    console.warn('Failed to save quiz attempt backup to localStorage', err);
  }
};

export const getAttemptBackup = (sessionId: string): QuizAttemptBackup | null => {
  try {
    const data = localStorage.getItem(`${STORAGE_PREFIX}${sessionId}`);
    if (!data) return null;
    return JSON.parse(data) as QuizAttemptBackup;
  } catch {
    return null;
  }
};

export const clearAttemptBackup = (sessionId: string): void => {
  try {
    localStorage.removeItem(`${STORAGE_PREFIX}${sessionId}`);
  } catch {
    // ignore
  }
};

export const useAutoBackup = (
  sessionId: string,
  quizId: string,
  answers: Record<string, string>,
  remainingSeconds: number,
  intervalMs = 30000
): void => {
  useEffect(() => {
    if (!sessionId || !quizId) return;

    // Immediate save on mount / change
    saveAttemptBackup(sessionId, quizId, answers, remainingSeconds);

    const interval = setInterval(() => {
      saveAttemptBackup(sessionId, quizId, answers, remainingSeconds);
    }, intervalMs);

    return () => clearInterval(interval);
  }, [sessionId, quizId, answers, remainingSeconds, intervalMs]);
};
