import { Question, QuestionOption } from '../models/Question';

export interface SubmittedAnswerItem {
  questionId: string;
  answer?: string;        // original field name
  studentAnswer?: string; // frontend sends this name
}

export interface QuestionGradeDetail {
  questionId: string;
  questionText: string;
  questionType: string;
  submittedAnswer: string;
  isCorrect: boolean;
  correctAnswer: string;
  explanation?: string;
}

export interface GradingResult {
  score: number;
  passed: boolean;
  totalQuestions: number;
  correctCount: number;
  details: QuestionGradeDetail[];
}

export class GradingService {
  /**
   * Normalize text for whitespace-agnostic, case-insensitive comparisons
   */
  public static normalizeAnswer(text: string): string {
    if (!text) return '';
    return text
      .toLowerCase()
      .trim()
      .replace(/\s+/g, ' ');
  }

  /**
   * Grade a submission by comparing submitted answers with questions and correct options
   */
  public static gradeSubmission(
    submittedAnswers: SubmittedAnswerItem[],
    questions: Question[],
    passingScoreThreshold = 60
  ): GradingResult {
    const answerMap = new Map<string, string>();
    for (const item of submittedAnswers) {
      // Accept both `answer` (original) and `studentAnswer` (frontend field name)
      const val = item.answer ?? item.studentAnswer;
      if (item.questionId && val !== undefined) {
        answerMap.set(item.questionId, String(val));
      }
    }

    const totalQuestions = questions.length;
    let correctCount = 0;
    const details: QuestionGradeDetail[] = [];

    for (const q of questions) {
      const qJson = q.toJSON ? (q.toJSON() as any) : (q as any);
      const options: QuestionOption[] = qJson.options || [];
      const submittedRaw = answerMap.get(q.id) || '';
      const normSubmitted = this.normalizeAnswer(submittedRaw);

      let isCorrect = false;
      let correctAnswer = '';
      // displayAnswer resolves UUID → human-readable text for results page
      let displayAnswer = submittedRaw;

      if (q.questionType === 'multiple_choice') {
        const correctOpt = options.find((opt) => opt.isCorrect);
        correctAnswer = correctOpt ? correctOpt.optionText : '';

        if (correctOpt) {
          if (submittedRaw === correctOpt.id) {
            isCorrect = true;
          } else if (normSubmitted === this.normalizeAnswer(correctOpt.optionText)) {
            isCorrect = true;
          }
        }

        // Resolve option UUID → human-readable text for the results display
        const submittedOpt = options.find(
          (opt) =>
            opt.id === submittedRaw ||
            this.normalizeAnswer(opt.optionText) === normSubmitted
        );
        if (submittedOpt) {
          displayAnswer = submittedOpt.optionText;
        }
      } else if (q.questionType === 'true_false') {
        const correctOpt = options.find((opt) => opt.isCorrect);
        correctAnswer = correctOpt ? correctOpt.optionText : '';

        if (correctOpt) {
          const normCorrect = this.normalizeAnswer(correctOpt.optionText);
          if (
            normSubmitted === normCorrect ||
            (normSubmitted === 'true' && normCorrect.startsWith('t')) ||
            (normSubmitted === 'false' && normCorrect.startsWith('f'))
          ) {
            isCorrect = true;
          }
        }
      } else if (q.questionType === 'short_answer') {
        // Find any accepted correct answer in options
        const correctOptions = options.filter((opt) => opt.isCorrect);
        correctAnswer = correctOptions.map((o) => o.optionText).join(' / ');

        isCorrect = correctOptions.some(
          (opt) => normSubmitted === this.normalizeAnswer(opt.optionText)
        );
      }

      if (isCorrect) {
        correctCount++;
      }

      details.push({
        questionId: q.id,
        questionText: q.text,
        questionType: q.questionType,
        submittedAnswer: displayAnswer,
        isCorrect,
        correctAnswer,
        explanation: q.explanation || undefined,
      });
    }

    const rawScore = totalQuestions > 0 ? (correctCount / totalQuestions) * 100 : 0;
    const score = Number(rawScore.toFixed(2));
    const passed = score >= passingScoreThreshold;

    return {
      score,
      passed,
      totalQuestions,
      correctCount,
      details,
    };
  }
}
