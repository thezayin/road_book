import { SignUpOutcome } from "@/modules/auth/data/authRepository";

export interface LoginModel {
  email: string;
  password: string;
  showPassword: boolean;
  loading: boolean;
  resending: boolean;
  unverifiedEmail: string | null;
  infoMsg: string | null;
  errorMsg: string | null;
}

export type LoginIntent =
  | { type: "SET_EMAIL"; value: string }
  | { type: "SET_PASSWORD"; value: string }
  | { type: "TOGGLE_PASSWORD" }
  | { type: "SUBMIT" }
  | { type: "RESEND_VERIFICATION" };

export interface SignUpModel {
  fullName: string;
  companyName: string;
  email: string;
  password: string;
  confirmPassword: string;
  showPassword: boolean;
  showConfirmPassword: boolean;
  accountState: "idle" | SignUpOutcome["status"];
  targetEmail: string;
  loading: boolean;
  resending: boolean;
  errorMsg: string | null;
  infoMsg: string | null;
}

export type SignUpIntent =
  | { type: "SET_FIELD"; field: "fullName" | "companyName" | "email" | "password" | "confirmPassword"; value: string }
  | { type: "TOGGLE_PASSWORD" }
  | { type: "TOGGLE_CONFIRM_PASSWORD" }
  | { type: "SUBMIT" }
  | { type: "RESEND_VERIFICATION" }
  | { type: "RESET_STATE" };

export interface ForgotPasswordModel {
  email: string;
  loading: boolean;
  sent: boolean;
  errorMsg: string | null;
}

export type ForgotPasswordIntent =
  | { type: "SET_EMAIL"; value: string }
  | { type: "SUBMIT" }
  | { type: "RESET_STATE" };

export interface ResetPasswordModel {
  password: string;
  confirmPassword: string;
  showPassword: boolean;
  showConfirmPassword: boolean;
  loading: boolean;
  errorMsg: string | null;
}

export type ResetPasswordIntent =
  | { type: "SET_PASSWORD"; value: string }
  | { type: "SET_CONFIRM_PASSWORD"; value: string }
  | { type: "TOGGLE_PASSWORD" }
  | { type: "TOGGLE_CONFIRM_PASSWORD" }
  | { type: "SUBMIT" };
