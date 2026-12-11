import { emailError, MAX_NAME_LENGTH, nameError, normalizeEmail } from './validation';

describe('normalizeEmail', () => {
  it('trims and lower-cases', () => {
    expect(normalizeEmail('  Ava@Example.COM ')).toBe('ava@example.com');
  });
});

describe('nameError', () => {
  it('accepts a normal name and rejects a blank one', () => {
    expect(nameError('Ava Thompson')).toBeNull();
    expect(nameError('   ')).toBe('Enter your name');
  });

  it('allows names up to the limit, not past it', () => {
    expect(nameError('a'.repeat(MAX_NAME_LENGTH))).toBeNull();
    expect(nameError('a'.repeat(MAX_NAME_LENGTH + 1))).toBe('Name must be 60 characters or fewer');
  });
});

describe('emailError', () => {
  it('accepts an address with a name, @ and a dotted domain', () => {
    expect(emailError('ava@example.com')).toBeNull();
  });

  it('rejects anything else', () => {
    ['', 'ava', 'ava@example', '@example.com', 'ava example@x.com'].forEach((bad) =>
      expect(emailError(bad)).toBe('Enter a valid email')
    );
  });
});
