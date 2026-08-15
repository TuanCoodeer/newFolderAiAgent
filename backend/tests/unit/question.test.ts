import { Request, Response } from 'express';
import { parseQuestionTxt, sanitizeText } from '../../src/utils/txtParser';
import { QuestionService } from '../../src/services/question.service';
import { QuestionController } from '../../src/controllers/question.controller';
import { Question, QuestionOption } from '../../src/models/Question';
import { sequelize } from '../../src/config/database';

jest.mock('../../src/config/database', () => ({
  sequelize: {
    transaction: jest.fn(async (cb) => await cb({})),
  },
}));

jest.mock('../../src/models/Question', () => ({
  Question: {
    findOne: jest.fn(),
    findByPk: jest.fn(),
    findAndCountAll: jest.fn(),
    create: jest.fn(),
  },
  QuestionOption: {
    bulkCreate: jest.fn(),
    create: jest.fn(),
    destroy: jest.fn(),
  },
}));

const mockedQuestionFindOne = Question.findOne as jest.Mock;
const mockedQuestionFindByPk = Question.findByPk as jest.Mock;
const mockedQuestionFindAndCountAll = Question.findAndCountAll as jest.Mock;
const mockedQuestionCreate = Question.create as jest.Mock;
const mockedOptionBulkCreate = QuestionOption.bulkCreate as jest.Mock;
const mockedOptionCreate = QuestionOption.create as jest.Mock;
const mockedOptionDestroy = QuestionOption.destroy as jest.Mock;

const makeReq = (overrides: Partial<Request> = {}): Request =>
  ({
    body: {},
    query: {},
    params: {},
    headers: {},
    user: { id: 'admin-1', username: 'admin', role: 'admin' },
    ...overrides,
  } as unknown as Request);

const makeRes = (): {
  res: Response;
  statusMock: jest.Mock;
  jsonMock: jest.Mock;
} => {
  const statusMock = jest.fn().mockReturnThis();
  const jsonMock = jest.fn().mockReturnThis();
  const res = {
    status: statusMock,
    json: jsonMock,
  } as unknown as Response;
  return { res, statusMock, jsonMock };
};

const makeNext = (): jest.Mock => jest.fn();

const validTxtSample = `
[Question]
text: What is 2+2?
type: multiple_choice
difficulty: easy
category: Math

[Option]
text: 3
correct: false

[Option]
text: 4
correct: true

[Option]
text: 5
correct: false

[Explanation]
text: 2+2 equals 4 because of standard arithmetic.

[Question]
text: Is JavaScript statically typed?
type: true_false
difficulty: easy
category: Programming

[Option]
text: True
correct: false

[Option]
text: False
correct: true

[Question]
text: Name the keyword for immutable variables in JS.
type: short_answer
difficulty: easy
category: Programming

[Option]
text: const
correct: true
`;

describe('Task 4: Question Bank (txtParser, QuestionService, QuestionController)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('txtParser.ts Unit Tests', () => {
    it('successfully parses valid TXT content with multiple question types', () => {
      const result = parseQuestionTxt(validTxtSample);
      expect(result.totalParsed).toBe(3);

      const [q1, q2, q3] = result.questions;
      expect(q1.text).toBe('What is 2+2?');
      expect(q1.questionType).toBe('multiple_choice');
      expect(q1.options.length).toBe(3);
      expect(q1.options[1].isCorrect).toBe(true);
      expect(q1.explanation).toContain('standard arithmetic');

      expect(q2.text).toBe('Is JavaScript statically typed?');
      expect(q2.questionType).toBe('true_false');
      expect(q2.options.length).toBe(2);

      expect(q3.text).toBe('Name the keyword for immutable variables in JS.');
      expect(q3.questionType).toBe('short_answer');
      expect(q3.options[0].text).toBe('const');
    });

    it('rejects UTF-16 encoded buffers with ENCODING_ERROR', () => {
      const utf16LEBuffer = Buffer.from([0xff, 0xfe, 0x51, 0x00]);
      expect(() => parseQuestionTxt(utf16LEBuffer)).toThrow(
        expect.objectContaining({
          status: 400,
          code: 'ENCODING_ERROR',
        })
      );
    });

    it('rejects empty input with VALIDATION_ERROR', () => {
      expect(() => parseQuestionTxt('')).toThrow(
        expect.objectContaining({
          status: 400,
          code: 'VALIDATION_ERROR',
        })
      );
    });

    it('rejects malformed syntax without colon with VALIDATION_ERROR', () => {
      const malformed = `
[Question]
invalid line without colon
      `;
      expect(() => parseQuestionTxt(malformed)).toThrow(
        expect.objectContaining({
          status: 400,
          code: 'VALIDATION_ERROR',
        })
      );
    });

    it('rejects multiple choice with fewer than 2 options', () => {
      const singleOption = `
[Question]
text: Lone question?
type: multiple_choice

[Option]
text: Only one option
correct: true
      `;
      expect(() => parseQuestionTxt(singleOption)).toThrow(
        expect.objectContaining({
          status: 400,
          code: 'VALIDATION_ERROR',
        })
      );
    });

    it('rejects true_false questions with more or less than 2 options', () => {
      const badTf = `
[Question]
text: TF bad?
type: true_false

[Option]
text: Option 1
correct: true

[Option]
text: Option 2
correct: false

[Option]
text: Option 3
correct: false
      `;
      expect(() => parseQuestionTxt(badTf)).toThrow(
        expect.objectContaining({
          status: 400,
          code: 'VALIDATION_ERROR',
        })
      );
    });

    it('sanitizes XSS scripts in text and options', () => {
      const xssInput = `
[Question]
text: <script>alert("hack")</script>Safe question text?
type: multiple_choice

[Option]
text: <script>evil()</script>Safe option
correct: true

[Option]
text: Safe option 2
correct: false
      `;
      const result = parseQuestionTxt(xssInput);
      expect(result.questions[0].text).toBe('Safe question text?');
      expect(result.questions[0].options[0].text).toBe('Safe option');
    });
  });

  describe('QuestionService.importQuestions Unit Tests', () => {
    it('successfully imports parsed questions into database inside transaction', async () => {
      mockedQuestionFindOne.mockResolvedValue(null);
      mockedQuestionCreate.mockResolvedValue({ id: 'q-new-1' });
      mockedOptionBulkCreate.mockResolvedValue([]);

      const result = await QuestionService.importQuestions(
        validTxtSample,
        'admin-1'
      );

      expect(result.success).toBe(true);
      expect(result.imported_count).toBe(3);
      expect(mockedQuestionCreate).toHaveBeenCalledTimes(3);
      expect(mockedOptionBulkCreate).toHaveBeenCalledTimes(3);
    });

    it('detects duplicate question and reports pending when no duplicateAction given', async () => {
      mockedQuestionFindOne.mockResolvedValue({ id: 'q-existing-1' });

      const result = await QuestionService.importQuestions(
        validTxtSample,
        'admin-1'
      );

      expect(result.success).toBe(false);
      expect(result.imported_count).toBe(0);
      expect(result.duplicate_detection.length).toBe(3);
      expect(result.duplicate_detection[0].action).toBe('pending');
    });

    it('skips duplicate questions when duplicateAction is skip', async () => {
      mockedQuestionFindOne
        .mockResolvedValueOnce({ id: 'q-existing-1' }) // first is duplicate
        .mockResolvedValueOnce(null) // second is new
        .mockResolvedValueOnce(null); // third is new

      mockedQuestionCreate.mockResolvedValue({ id: 'q-new' });
      mockedOptionBulkCreate.mockResolvedValue([]);

      const result = await QuestionService.importQuestions(
        validTxtSample,
        'admin-1',
        { duplicateAction: 'skip' }
      );

      expect(result.success).toBe(true);
      expect(result.imported_count).toBe(2);
      expect(result.duplicate_detection.length).toBe(1);
      expect(result.duplicate_detection[0].action).toBe('skipped');
    });

    it('replaces duplicate questions when duplicateAction is replace', async () => {
      const mockDestroy = jest.fn().mockResolvedValue(true);
      mockedQuestionFindOne.mockResolvedValue({
        id: 'q-existing-1',
        destroy: mockDestroy,
      });
      mockedQuestionCreate.mockResolvedValue({ id: 'q-replaced-1' });
      mockedOptionBulkCreate.mockResolvedValue([]);

      const result = await QuestionService.importQuestions(
        validTxtSample,
        'admin-1',
        { duplicateAction: 'replace' }
      );

      expect(result.success).toBe(true);
      expect(result.imported_count).toBe(3);
      expect(mockDestroy).toHaveBeenCalledTimes(3);
      expect(mockedOptionDestroy).toHaveBeenCalledTimes(3);
    });
  });

  describe('QuestionService CRUD Unit Tests', () => {
    it('listQuestions returns paginated question list', async () => {
      mockedQuestionFindAndCountAll.mockResolvedValue({
        rows: [{ id: 'q-1', text: 'Q1' }],
        count: 1,
      });

      const result = await QuestionService.listQuestions({
        page: 1,
        limit: 20,
        category: 'Math',
      });

      expect(result.questions.length).toBe(1);
      expect(result.pagination.total_questions).toBe(1);
    });

    it('getQuestionById returns question when found', async () => {
      mockedQuestionFindByPk.mockResolvedValue({
        id: 'q-1',
        text: 'Q1',
        options: [],
      });

      const result = await QuestionService.getQuestionById('q-1');
      expect(result.id).toBe('q-1');
    });

    it('getQuestionById throws 404 when question is not found', async () => {
      mockedQuestionFindByPk.mockResolvedValue(null);

      await expect(QuestionService.getQuestionById('q-missing')).rejects.toMatchObject({
        status: 404,
        code: 'NOT_FOUND',
      });
    });

    it('createQuestion creates question and options inside a transaction', async () => {
      mockedQuestionCreate.mockResolvedValue({
        id: 'q-new-1',
        toJSON: () => ({ id: 'q-new-1', text: 'New Question' }),
      });
      mockedOptionCreate.mockResolvedValue({ id: 'opt-1' });

      const result = await QuestionService.createQuestion(
        {
          text: 'What is 1+1?',
          questionType: 'multiple_choice',
          category: 'Math',
          difficulty: 'easy',
          options: [
            { optionText: '2', isCorrect: true },
            { optionText: '3', isCorrect: false },
          ],
        },
        'admin-1'
      );

      expect(result.id).toBe('q-new-1');
      expect(mockedQuestionCreate).toHaveBeenCalledTimes(1);
    });

    it('deleteQuestion destroys found question', async () => {
      const mockDestroy = jest.fn().mockResolvedValue(true);
      mockedQuestionFindByPk.mockResolvedValue({
        id: 'q-1',
        destroy: mockDestroy,
      });

      const result = await QuestionService.deleteQuestion('q-1');
      expect(mockDestroy).toHaveBeenCalledTimes(1);
      expect(result.success).toBe(true);
    });
  });

  describe('QuestionController Unit Tests', () => {
    it('importQuestions parses uploaded file and returns 200 on success', async () => {
      mockedQuestionFindOne.mockResolvedValue(null);
      mockedQuestionCreate.mockResolvedValue({ id: 'q-1' });
      mockedOptionBulkCreate.mockResolvedValue([]);

      const req = makeReq({
        file: {
          buffer: Buffer.from(validTxtSample, 'utf8'),
        } as Express.Multer.File,
      });
      const { res, statusMock, jsonMock } = makeRes();
      const next = makeNext();

      await QuestionController.importQuestions(req, res, next);

      expect(statusMock).toHaveBeenCalledWith(200);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          imported_count: 3,
        })
      );
    });

    it('listQuestions returns 200 with list payload', async () => {
      mockedQuestionFindAndCountAll.mockResolvedValue({
        rows: [{ id: 'q-1' }],
        count: 1,
      });

      const req = makeReq({ query: { category: 'Math' } });
      const { res, statusMock, jsonMock } = makeRes();
      const next = makeNext();

      await QuestionController.listQuestions(req, res, next);

      expect(statusMock).toHaveBeenCalledWith(200);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          pagination: expect.any(Object),
        })
      );
    });

    it('deleteQuestion returns 200 on success', async () => {
      const mockDestroy = jest.fn().mockResolvedValue(true);
      mockedQuestionFindByPk.mockResolvedValue({
        id: 'q-1',
        destroy: mockDestroy,
      });

      const req = makeReq({ params: { id: 'q-1' } });
      const { res, statusMock, jsonMock } = makeRes();
      const next = makeNext();

      await QuestionController.deleteQuestion(req, res, next);

      expect(statusMock).toHaveBeenCalledWith(200);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
        })
      );
    });
  });
});
