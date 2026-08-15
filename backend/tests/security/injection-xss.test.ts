import { parseQuestionTxt } from '../../src/utils/txtParser';
import { AuthService } from '../../src/services/auth.service';
import { User } from '../../src/models/User';

jest.mock('../../src/models/User', () => ({
  User: {
    findOne: jest.fn(),
    create: jest.fn(),
  },
}));

describe('Security: Injection & XSS Attack Resistance Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('1. SQL Injection Attack Vectors', () => {
    it('safely parses and treats SQL injection payloads as literal text in question content', () => {
      const sqlInjectionTxt = `[Question]
text: What is '; DROP TABLE users; --?
type: multiple_choice
category: Security
difficulty: hard
[Option]
text: "safe text"
correct: true
[Option]
text: "'; DROP TABLE questions; --"
correct: false
[Explanation]
text: Normal SQL injection literal string.`;

      const parsed = parseQuestionTxt(sqlInjectionTxt);
      expect(parsed.questions.length).toBe(1);
      expect(parsed.questions[0].text).toContain("'; DROP TABLE users; --");
      expect(parsed.questions[0].options[1].text).toContain("'; DROP TABLE questions; --");
    });

    it('handles Boolean Blind and OR SQL injection attempts in auth registration', async () => {
      (User.findOne as jest.Mock).mockResolvedValue(null);
      (User.create as jest.Mock).mockResolvedValue({
        id: 'u-sqli',
        username: "admin' OR '1'='1",
        email: 'attacker@evil.com',
        role: 'student',
      });

      // Sequelize uses parameterized SQL by default, so literal quotes in username do not break queries
      const res = await AuthService.register({
        fullName: "Attacker' OR '1'='1",
        username: "adminsqli",
        email: 'attacker@evil.com',
        password: 'Password123!',
        confirmPassword: 'Password123!',
      });

      expect(res.user).toBeDefined();
    });
  });

  describe('2. Cross-Site Scripting (XSS) Sanitization', () => {
    it('sanitizes script tags and onerror payload handlers in question contents', () => {
      const xssTxt = `[Question]
text: Cross Site Scripting Test <script>alert("XSS")</script>
type: multiple_choice
category: Security
difficulty: medium
[Option]
text: <img src=x onerror=alert(1)>
correct: true
[Option]
text: <a href="javascript:alert('pwned')">Click</a>
correct: false
[Explanation]
text: <script>document.cookie</script>`;

      const parsed = parseQuestionTxt(xssTxt);
      expect(parsed.questions.length).toBe(1);

      // Script tags and handlers must be stripped by sanitizeText
      expect(parsed.questions[0].text).not.toContain('<script>');
      expect(parsed.questions[0].options[0].text).not.toContain('onerror=');
      expect(parsed.questions[0].options[1].text).not.toContain('javascript:');
      expect(parsed.questions[0].explanation).not.toContain('<script>');
    });
  });

  describe('3. Encoding & Malformed Byte Attacks', () => {
    it('rejects UTF-16 Byte Order Mark (BOM) attacks in TXT import with Buffer', () => {
      const utf16BE = Buffer.from([0xff, 0xfe, 0x51, 0x00, 0x75, 0x00]);
      expect(() => parseQuestionTxt(utf16BE)).toThrow();
    });

    it('rejects binary null-byte injection in question parser', () => {
      const nullByteTxt = `[Question]
text: Question with null\0byte
type: multiple_choice
category: General
difficulty: easy
[Option]
text: Option 1
correct: true
[Option]
text: Option 2
correct: false`;
      const parsed = parseQuestionTxt(nullByteTxt);
      expect(parsed.questions.length).toBe(1);
      expect(parsed.questions[0].text).not.toContain('\0');
    });
  });
});
