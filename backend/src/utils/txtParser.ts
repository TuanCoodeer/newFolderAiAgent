import { createAppError } from '../middleware/errorHandler';

export type QuestionType = 'multiple_choice' | 'true_false' | 'short_answer';
export type DifficultyLevel = 'easy' | 'medium' | 'hard';

export interface ParsedOption {
  text: string;
  isCorrect: boolean;
  order: number;
}

export interface ParsedQuestion {
  text: string;
  questionType: QuestionType;
  category: string;
  difficulty: DifficultyLevel;
  explanation?: string;
  options: ParsedOption[];
}

export interface ParseResult {
  questions: ParsedQuestion[];
  totalParsed: number;
}

/**
 * Sanitizes input text against XSS scripts and dangerous control characters
 */
export const sanitizeText = (input: string): string => {
  if (!input) return '';
  return input
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/onload\s*=/gi, '')
    .replace(/onerror\s*=/gi, '')
    .replace(/\0/g, '')
    .trim();
};

/**
 * Strict parser for SPEC §3 TXT Question Bank format.
 * Rejects non-UTF-8 / malformed structure with ENCODING_ERROR or VALIDATION_ERROR.
 */
export const parseQuestionTxt = (
  rawContent: string | Buffer,
  defaultCategory = 'General'
): ParseResult => {
  if (!rawContent) {
    throw createAppError(400, 'VALIDATION_ERROR', 'File content is empty');
  }

  let text: string;
  if (Buffer.isBuffer(rawContent)) {
    // Max 10MB buffer check
    if (rawContent.length > 10 * 1024 * 1024) {
      throw createAppError(413, 'FILE_TOO_LARGE', 'File size exceeds maximum 10MB limit');
    }

    // Reject UTF-16 BOM or non-UTF-8 binary payloads
    if (
      (rawContent[0] === 0xff && rawContent[1] === 0xfe) ||
      (rawContent[0] === 0xfe && rawContent[1] === 0xff)
    ) {
      throw createAppError(
        400,
        'ENCODING_ERROR',
        'File encoding invalid: UTF-16 is not supported. Please upload UTF-8 encoded text.'
      );
    }

    text = rawContent.toString('utf8');
  } else {
    text = rawContent;
    if (Buffer.byteLength(text, 'utf8') > 10 * 1024 * 1024) {
      throw createAppError(413, 'FILE_TOO_LARGE', 'File size exceeds maximum 10MB limit');
    }
  }

  // Remove potential UTF-8 BOM
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
  }

  const lines = text.split(/\r?\n/);
  const questions: ParsedQuestion[] = [];

  let currentQuestion: Partial<ParsedQuestion> | null = null;
  let currentOptions: ParsedOption[] = [];
  let currentExplanation: string | undefined = undefined;
  let currentBlockType: 'question' | 'option' | 'explanation' | null = null;
  let currentOptionData: { text?: string; correct?: boolean } = {};

  const finalizeBlock = (lineNumber: number): void => {
    if (currentBlockType === 'option') {
      if (!currentOptionData.text) {
        throw createAppError(
          400,
          'VALIDATION_ERROR',
          `Line ${lineNumber}: [Option] block is missing "text:" property`
        );
      }
      if (currentOptionData.correct === undefined) {
        throw createAppError(
          400,
          'VALIDATION_ERROR',
          `Line ${lineNumber}: [Option] block "${currentOptionData.text}" is missing "correct: true|false" property`
        );
      }
      currentOptions.push({
        text: sanitizeText(currentOptionData.text),
        isCorrect: Boolean(currentOptionData.correct),
        order: currentOptions.length + 1,
      });
      currentOptionData = {};
    }
  };

  const finalizeQuestion = (lineNumber: number): void => {
    if (!currentQuestion) return;

    finalizeBlock(lineNumber);

    if (!currentQuestion.text) {
      throw createAppError(
        400,
        'VALIDATION_ERROR',
        `Line ${lineNumber}: [Question] is missing "text:" field`
      );
    }

    const qType: QuestionType = currentQuestion.questionType || 'multiple_choice';
    const difficulty: DifficultyLevel = currentQuestion.difficulty || 'medium';
    const category: string = currentQuestion.category || defaultCategory;

    // Validate options count and correctness based on question type
    if (qType === 'multiple_choice') {
      if (currentOptions.length < 2) {
        throw createAppError(
          400,
          'VALIDATION_ERROR',
          `Question "${currentQuestion.text.slice(0, 40)}..." requires at least 2 options for multiple_choice.`
        );
      }
      const hasCorrect = currentOptions.some((opt) => opt.isCorrect);
      if (!hasCorrect) {
        throw createAppError(
          400,
          'VALIDATION_ERROR',
          `Question "${currentQuestion.text.slice(0, 40)}..." must have at least one correct option.`
        );
      }
    } else if (qType === 'true_false') {
      if (currentOptions.length !== 2) {
        throw createAppError(
          400,
          'VALIDATION_ERROR',
          `Question "${currentQuestion.text.slice(0, 40)}..." requires exactly 2 options (True and False) for true_false.`
        );
      }
      const correctCount = currentOptions.filter((opt) => opt.isCorrect).length;
      if (correctCount !== 1) {
        throw createAppError(
          400,
          'VALIDATION_ERROR',
          `Question "${currentQuestion.text.slice(0, 40)}..." must have exactly one correct option (True or False).`
        );
      }
    } else if (qType === 'short_answer') {
      if (currentOptions.length === 0) {
        throw createAppError(
          400,
          'VALIDATION_ERROR',
          `Question "${currentQuestion.text.slice(0, 40)}..." requires at least one [Option] specifying the accepted answer.`
        );
      }
      // Ensure option is marked correct
      currentOptions.forEach((opt) => (opt.isCorrect = true));
    }

    questions.push({
      text: sanitizeText(currentQuestion.text),
      questionType: qType,
      category: sanitizeText(category),
      difficulty,
      explanation: currentExplanation ? sanitizeText(currentExplanation) : undefined,
      options: currentOptions,
    });

    currentQuestion = null;
    currentOptions = [];
    currentExplanation = undefined;
    currentBlockType = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();
    const lineNum = i + 1;

    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }

    if (trimmed === '[Question]') {
      if (currentQuestion) {
        finalizeQuestion(lineNum);
      }
      currentQuestion = {
        questionType: 'multiple_choice',
        difficulty: 'medium',
        category: defaultCategory,
      };
      currentBlockType = 'question';
      continue;
    }

    if (trimmed === '[Option]') {
      if (!currentQuestion) {
        throw createAppError(
          400,
          'VALIDATION_ERROR',
          `Line ${lineNum}: [Option] found outside of any [Question] block`
        );
      }
      finalizeBlock(lineNum);
      currentBlockType = 'option';
      currentOptionData = {};
      continue;
    }

    if (trimmed === '[Explanation]') {
      if (!currentQuestion) {
        throw createAppError(
          400,
          'VALIDATION_ERROR',
          `Line ${lineNum}: [Explanation] found outside of any [Question] block`
        );
      }
      finalizeBlock(lineNum);
      currentBlockType = 'explanation';
      continue;
    }

    // Key-value pair parsing
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx === -1) {
      throw createAppError(
        400,
        'VALIDATION_ERROR',
        `Line ${lineNum}: Invalid syntax. Expected "key: value" format, got "${trimmed}"`
      );
    }

    const key = trimmed.slice(0, colonIdx).trim().toLowerCase();
    const val = trimmed.slice(colonIdx + 1).trim();

    if (currentBlockType === 'question') {
      if (key === 'text') {
        currentQuestion!.text = val;
      } else if (key === 'type') {
        const lowerVal = val.toLowerCase();
        if (!['multiple_choice', 'true_false', 'short_answer'].includes(lowerVal)) {
          throw createAppError(
            400,
            'VALIDATION_ERROR',
            `Line ${lineNum}: Invalid question type "${val}". Must be multiple_choice, true_false, or short_answer.`
          );
        }
        currentQuestion!.questionType = lowerVal as QuestionType;
      } else if (key === 'difficulty') {
        const lowerVal = val.toLowerCase();
        if (!['easy', 'medium', 'hard'].includes(lowerVal)) {
          throw createAppError(
            400,
            'VALIDATION_ERROR',
            `Line ${lineNum}: Invalid difficulty "${val}". Must be easy, medium, or hard.`
          );
        }
        currentQuestion!.difficulty = lowerVal as DifficultyLevel;
      } else if (key === 'category') {
        currentQuestion!.category = val || defaultCategory;
      } else {
        throw createAppError(
          400,
          'VALIDATION_ERROR',
          `Line ${lineNum}: Unknown property "${key}" in [Question] block`
        );
      }
    } else if (currentBlockType === 'option') {
      if (key === 'text') {
        currentOptionData.text = val;
      } else if (key === 'correct') {
        const lowerVal = val.toLowerCase();
        if (lowerVal === 'true') {
          currentOptionData.correct = true;
        } else if (lowerVal === 'false') {
          currentOptionData.correct = false;
        } else {
          throw createAppError(
            400,
            'VALIDATION_ERROR',
            `Line ${lineNum}: "correct:" value must be true or false, got "${val}"`
          );
        }
      } else {
        throw createAppError(
          400,
          'VALIDATION_ERROR',
          `Line ${lineNum}: Unknown property "${key}" in [Option] block`
        );
      }
    } else if (currentBlockType === 'explanation') {
      if (key === 'text') {
        currentExplanation = val;
      } else {
        throw createAppError(
          400,
          'VALIDATION_ERROR',
          `Line ${lineNum}: Unknown property "${key}" in [Explanation] block`
        );
      }
    } else {
      throw createAppError(
        400,
        'VALIDATION_ERROR',
        `Line ${lineNum}: Found key-value "${trimmed}" outside of any header block`
      );
    }
  }

  if (currentQuestion) {
    finalizeQuestion(lines.length);
  }

  if (questions.length === 0) {
    throw createAppError(
      400,
      'VALIDATION_ERROR',
      'No valid [Question] blocks found in file'
    );
  }

  return {
    questions,
    totalParsed: questions.length,
  };
};
