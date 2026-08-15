export type QuestionType = 'multiple_choice' | 'true_false' | 'short_answer';
export type AccessLevel = 'public' | 'registered' | 'restricted';

export interface QuestionOption {
  id: string;
  optionText: string;
  orderIndex: number;
}

export interface Question {
  id: string;
  type: QuestionType;
  content: string;
  explanation?: string;
  options?: QuestionOption[];
  isCorrect?: boolean;
}

export interface Quiz {
  id: string;
  title: string;
  description?: string;
  timeLimitMinutes: number;
  passingScore: number;
  accessLevel: AccessLevel;
  isPublished: boolean;
  questionCount?: number;
  questions?: Question[];
  createdAt: string;
}

export interface QuizSession {
  id: string;
  quizId: string;
  studentId: string;
  startedAt: string;
  expiresAt: string;
  timeLimitSeconds: number;
  questions: Question[];
}

export interface SubmissionExplanation {
  questionId: string;
  type: QuestionType;
  isCorrect: boolean;
  correctAnswer?: string;
  explanation?: string;
  studentAnswer: string;
}

export interface SubmissionResult {
  id: string;
  submissionId?: string;
  quizId: string;
  score: number;
  passed: boolean;
  passingScore: number;
  totalQuestions: number;
  correctQuestions: number;
  attemptNumber: number;
  submittedAt: string;
  explanations: SubmissionExplanation[];
}

export interface StudentHistoryItem {
  id: string;
  quizId: string;
  quizTitle: string;
  attemptNumber: number;
  score: number;
  passed: boolean;
  passingScore: number;
  totalQuestions: number;
  correctAnswersCount: number;
  submittedAt: string;
}

export interface AttemptDetail {
  id: string;
  quizId: string;
  quizTitle: string;
  attemptNumber: number;
  score: number;
  passed: boolean;
  passingScore: number;
  totalQuestions: number;
  correctAnswersCount: number;
  submittedAt: string;
  answers: {
    questionId: string;
    questionText: string;
    questionType: QuestionType;
    studentAnswer: string;
    isCorrect: boolean;
    explanation?: string;
    options?: QuestionOption[];
  }[];
}

export interface AuditLogItem {
  id: string;
  actorId: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  changes?: Record<string, any>;
  reason?: string;
  ipAddress?: string;
  createdAt: string;
}
