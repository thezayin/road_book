export interface PasswordValidation {
  minLength: boolean;
  hasUppercase: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
  score: number;
  isStrong: boolean;
}

export function evaluatePassword(password: string): PasswordValidation {
  const minLength = password.length >= 8;
  const hasUppercase = /[A-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);
  const score = [minLength, hasUppercase, hasNumber, hasSpecial].filter(Boolean).length;

  return {
    minLength,
    hasUppercase,
    hasNumber,
    hasSpecial,
    score,
    isStrong: score === 4,
  };
}
