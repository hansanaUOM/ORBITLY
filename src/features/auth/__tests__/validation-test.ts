import {
  hasErrors,
  validateLogin,
  validateRegistration,
  ValidationMessages as M,
  type LoginValues,
  type RegistrationValues,
} from '@/features/auth/validation';

const validLogin: LoginValues = { username: 'emilys', password: 'emilyspass' };

const validRegistration: RegistrationValues = {
  firstName: 'Ada',
  lastName: 'Lovelace',
  username: 'ada.lovelace',
  email: 'ada@example.com',
  password: 'analytical1',
  confirmPassword: 'analytical1',
};

const login = (overrides: Partial<LoginValues>) => validateLogin({ ...validLogin, ...overrides });
const register = (overrides: Partial<RegistrationValues>) =>
  validateRegistration({ ...validRegistration, ...overrides });

describe('validateLogin', () => {
  it('returns no errors for valid credentials', () => {
    expect(validateLogin(validLogin)).toEqual({});
  });

  it('requires a username', () => {
    expect(login({ username: '' })).toEqual({ username: M.usernameRequired });
  });

  it('requires a password', () => {
    expect(login({ password: '' })).toEqual({ password: M.passwordRequired });
  });

  it('treats whitespace-only values as missing', () => {
    expect(login({ username: '   ', password: '  \t ' })).toEqual({
      username: M.usernameRequired,
      password: M.passwordRequired,
    });
  });

  it('reports every invalid field at once', () => {
    expect(validateLogin({ username: '', password: '' })).toEqual({
      username: M.usernameRequired,
      password: M.passwordRequired,
    });
  });

  it('rejects usernames shorter than 3 characters after trimming', () => {
    expect(login({ username: ' ab ' })).toEqual({ username: M.usernameLength });
  });

  it('rejects usernames longer than 30 characters after trimming', () => {
    expect(login({ username: 'a'.repeat(31) })).toEqual({ username: M.usernameLength });
  });

  it('accepts the 3- and 30-character boundaries, ignoring surrounding spaces', () => {
    expect(login({ username: '  abc  ' })).toEqual({});
    expect(login({ username: ` ${'a'.repeat(30)} ` })).toEqual({});
  });

  it('accepts a non-empty password shorter than 8 characters (no registration minimum on login)', () => {
    expect(login({ password: 'abc' })).toEqual({});
  });
});

describe('validateRegistration', () => {
  it('returns no errors for valid registration values', () => {
    expect(validateRegistration(validRegistration)).toEqual({});
  });

  it.each<[keyof RegistrationValues, string]>([
    ['firstName', M.firstNameRequired],
    ['lastName', M.lastNameRequired],
    ['username', M.usernameRequired],
    ['email', M.emailRequired],
    ['password', M.passwordRequired],
  ])('requires %s', (field, message) => {
    // Clearing the password also invalidates the (still filled) confirmation, so only check the field.
    expect(register({ [field]: '' })[field]).toBe(message);
  });

  it('requires the confirmation password', () => {
    expect(register({ confirmPassword: '' })).toEqual({ confirmPassword: M.confirmPasswordRequired });
  });

  it('treats whitespace-only required values as missing', () => {
    expect(
      validateRegistration({
        firstName: '  ',
        lastName: '\t',
        username: '   ',
        email: ' ',
        password: '    ',
        confirmPassword: '    ',
      })
    ).toEqual({
      firstName: M.firstNameRequired,
      lastName: M.lastNameRequired,
      username: M.usernameRequired,
      email: M.emailRequired,
      password: M.passwordRequired,
      confirmPassword: M.confirmPasswordRequired,
    });
  });

  it.each(['ada', 'ada@', '@example.com', 'ada@example', 'ada lovelace@example.com', 'ada@exa mple.com'])(
    'rejects the invalid email %p',
    (email) => {
      expect(register({ email })).toEqual({ email: M.emailInvalid });
    }
  );

  it('accepts a valid email with surrounding spaces', () => {
    expect(register({ email: '  ada.lovelace+orbitly@mail.example.co.uk  ' })).toEqual({});
  });

  it('rejects passwords shorter than 8 characters', () => {
    expect(register({ password: 'short1', confirmPassword: 'short1' })).toEqual({
      password: M.passwordTooShort,
    });
  });

  it('accepts an 8-character password', () => {
    expect(register({ password: '12345678', confirmPassword: '12345678' })).toEqual({});
  });

  it('does not trim passwords before checking length', () => {
    // 6 visible characters + 2 spaces = 8 characters exactly: valid as typed, not shortened.
    expect(register({ password: ' secret ', confirmPassword: ' secret ' })).toEqual({});
  });

  it('rejects a confirmation that does not match exactly', () => {
    expect(register({ confirmPassword: 'analytical2' })).toEqual({
      confirmPassword: M.passwordsDoNotMatch,
    });
    // Whitespace differences count: passwords are compared as typed.
    expect(register({ confirmPassword: 'analytical1 ' })).toEqual({
      confirmPassword: M.passwordsDoNotMatch,
    });
  });

  it('rejects usernames shorter than 3 or longer than 30 characters after trimming', () => {
    expect(register({ username: '  ab  ' })).toEqual({ username: M.usernameLength });
    expect(register({ username: 'u'.repeat(31) })).toEqual({ username: M.usernameLength });
  });

  it('uses the same username and password-required messages as login', () => {
    expect(register({ username: 'ab' }).username).toBe(login({ username: 'ab' }).username);
    expect(register({ password: '', confirmPassword: '' }).password).toBe(login({ password: '' }).password);
  });
});

describe('purity and safety', () => {
  it('does not mutate the input objects', () => {
    const loginInput = Object.freeze({ username: '  emilys  ', password: ' pass ' });
    const registrationInput = Object.freeze({ ...validRegistration, username: '  ada  ' });
    const loginCopy = { ...loginInput };
    const registrationCopy = { ...registrationInput };

    // Frozen objects would throw in strict mode if the validators tried to write to them.
    validateLogin(loginInput);
    validateRegistration(registrationInput);

    expect(loginInput).toEqual(loginCopy);
    expect(registrationInput).toEqual(registrationCopy);
  });

  it('never includes the password in error messages', () => {
    const password = 'abc123!';
    const errors = register({ password, confirmPassword: 'different-value' });

    expect(errors.password).toBe(M.passwordTooShort);
    expect(errors.confirmPassword).toBe(M.passwordsDoNotMatch);
    Object.values(errors).forEach((message) => {
      expect(message).not.toContain(password);
      expect(message).not.toContain('different-value');
    });
  });
});

describe('hasErrors', () => {
  it('is false for an empty error map and true when any field has a message', () => {
    expect(hasErrors(validateLogin(validLogin))).toBe(false);
    expect(hasErrors(login({ password: '' }))).toBe(true);
    expect(hasErrors(register({ email: 'nope' }))).toBe(true);
  });
});
