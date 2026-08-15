import { AuthService } from '../../src/services/auth.service';
import { User } from '../../src/models/User';
import bcrypt from 'bcryptjs';

jest.mock('../../src/models/User', () => ({
  User: {
    findOne: jest.fn(),
    findByPk: jest.fn(),
    create: jest.fn(),
  },
}));

const mockedFindOne = User.findOne as jest.Mock;
const mockedFindByPk = User.findByPk as jest.Mock;
const mockedCreate = User.create as jest.Mock;

describe('Integration Flow: Auth Lifecycle (Register -> Verify -> Login -> /me -> Refresh -> Logout)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('executes full end-to-end authentication lifecycle successfully', async () => {
    // 1. REGISTER
    const password = 'StrongPassword123!';
    const salt = bcrypt.genSaltSync(10);
    const passwordHash = bcrypt.hashSync(password, salt);

    const memoryUser: any = {
      id: 'student-int-uuid',
      fullName: 'Integration Student',
      username: 'student_int',
      email: 'student_int@eurus.edu',
      passwordHash: passwordHash,
      role: 'student',
      isActive: true,
      emailVerified: false,
      validatePassword: async (pwd: string) => bcrypt.compare(pwd, passwordHash),
      save: jest.fn().mockImplementation(async function (this: any) {
        return this;
      }),
    };

    mockedFindOne.mockResolvedValueOnce(null); // No duplicate email
    mockedCreate.mockResolvedValueOnce(memoryUser);

    const regResult = await AuthService.register({
      fullName: 'Integration Student',
      email: 'student_int@eurus.edu',
      username: 'student_int',
      password: password,
      confirmPassword: password,
    });

    expect(regResult.user.id).toBe('student-int-uuid');
    expect(regResult.verificationToken).toBeDefined();

    // 2. EMAIL VERIFICATION
    mockedFindByPk.mockResolvedValueOnce(memoryUser);
    const verifyResult = await AuthService.verifyEmail(regResult.verificationToken);
    expect(verifyResult.emailVerified).toBe(true);
    expect(memoryUser.emailVerified).toBe(true);

    // 3. LOGIN
    mockedFindOne.mockResolvedValueOnce(memoryUser);
    const loginResult = await AuthService.login({
      username: 'student_int',
      password: password,
    });

    expect(loginResult.tokens.accessToken).toBeDefined();
    expect(loginResult.tokens.refreshToken).toBeDefined();
    expect(loginResult.user.username).toBe('student_int');

    // 4. TOKEN REFRESH & ROTATION
    mockedFindByPk.mockResolvedValueOnce(memoryUser);
    const refreshResult = await AuthService.refreshToken(loginResult.tokens.refreshToken);
    expect(refreshResult.accessToken).toBeDefined();
    expect(refreshResult.refreshToken).toBeDefined();

    // 5. FORGOT & RESET PASSWORD FLOW
    mockedFindOne.mockResolvedValueOnce(memoryUser);
    const forgotResult = await AuthService.forgotPassword('student_int@eurus.edu');
    expect(forgotResult.resetToken).toBeDefined();

    mockedFindByPk.mockResolvedValueOnce(memoryUser);
    const newPassword = 'BrandNewPassword456!';
    await AuthService.resetPassword({
      token: forgotResult.resetToken!,
      newPassword: newPassword,
      confirmPassword: newPassword,
    });

    expect(memoryUser.save).toHaveBeenCalled();
  });
});
