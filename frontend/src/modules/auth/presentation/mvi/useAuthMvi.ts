"use client";

import { useCallback, useEffect, useState } from "react";
import { authRepository } from "@/modules/auth/data/authRepository";
import { evaluatePassword } from "@/modules/auth/domain/passwordRules";
import {
  LoginModel,
  LoginIntent,
  SignUpModel,
  SignUpIntent,
  ForgotPasswordModel,
  ForgotPasswordIntent,
  ResetPasswordModel,
  ResetPasswordIntent,
} from "./authContract";

export function useLoginMvi(reason: string | null, onSuccess: () => void) {
  const [model, setModel] = useState<LoginModel>({
    email: "",
    password: "",
    showPassword: false,
    loading: false,
    resending: false,
    unverifiedEmail: null,
    infoMsg:
      reason === "session_expired"
        ? "Your session expired. Please sign in again to continue."
        : reason === "verified"
        ? "Email confirmed! Sign in to access your Roadbook workspace."
        : reason === "password_updated"
        ? "Password updated! Sign in with your new strong password."
        : null,
    errorMsg: null,
  });

  const dispatch = useCallback(
    async (intent: LoginIntent) => {
      switch (intent.type) {
        case "SET_EMAIL":
          setModel((m) => ({ ...m, email: intent.value }));
          return;
        case "SET_PASSWORD":
          setModel((m) => ({ ...m, password: intent.value }));
          return;
        case "TOGGLE_PASSWORD":
          setModel((m) => ({ ...m, showPassword: !m.showPassword }));
          return;
        case "RESEND_VERIFICATION": {
          if (!model.unverifiedEmail) return;
          setModel((m) => ({ ...m, resending: true, errorMsg: null }));
          try {
            await authRepository.resendVerification(
              model.unverifiedEmail,
              window.location.origin
            );
            setModel((m) => ({
              ...m,
              resending: false,
              infoMsg: `Verification email resent to ${m.unverifiedEmail}. Check your inbox and spam folder.`,
            }));
          } catch (err: unknown) {
            setModel((m) => ({
              ...m,
              resending: false,
              errorMsg:
                err instanceof Error
                  ? err.message
                  : "Could not resend verification email right now.",
            }));
          }
          return;
        }
        case "SUBMIT": {
          setModel((m) => ({
            ...m,
            loading: true,
            errorMsg: null,
            unverifiedEmail: null,
          }));
          try {
            await authRepository.signIn(model.email, model.password);
            onSuccess();
          } catch (err: unknown) {
            const code = (err as { code?: string })?.code;
            const unverifiedAddr = (err as { email?: string })?.email ?? null;
            setModel((m) => ({
              ...m,
              loading: false,
              unverifiedEmail: code === "EMAIL_UNVERIFIED" ? unverifiedAddr : null,
              errorMsg:
                err instanceof Error ? err.message : "Invalid email or password.",
            }));
          }
        }
      }
    },
    [model.email, model.password, model.unverifiedEmail, onSuccess]
  );

  return { model, dispatch };
}

export function useSignUpMvi() {
  const [model, setModel] = useState<SignUpModel>({
    fullName: "",
    companyName: "",
    email: "",
    password: "",
    confirmPassword: "",
    showPassword: false,
    showConfirmPassword: false,
    accountState: "idle",
    targetEmail: "",
    loading: false,
    resending: false,
    errorMsg: null,
    infoMsg: null,
  });

  const passwordCheck = evaluatePassword(model.password);
  const passwordsMatch =
    model.confirmPassword.length > 0 && model.password === model.confirmPassword;

  const dispatch = useCallback(
    async (intent: SignUpIntent) => {
      switch (intent.type) {
        case "SET_FIELD":
          setModel((m) => ({ ...m, [intent.field]: intent.value }));
          return;
        case "TOGGLE_PASSWORD":
          setModel((m) => ({ ...m, showPassword: !m.showPassword }));
          return;
        case "TOGGLE_CONFIRM_PASSWORD":
          setModel((m) => ({
            ...m,
            showConfirmPassword: !m.showConfirmPassword,
          }));
          return;
        case "RESET_STATE":
          setModel((m) => ({
            ...m,
            accountState: "idle",
            errorMsg: null,
            infoMsg: null,
          }));
          return;
        case "RESEND_VERIFICATION": {
          setModel((m) => ({
            ...m,
            resending: true,
            errorMsg: null,
            infoMsg: null,
          }));
          try {
            await authRepository.resendVerification(
              model.targetEmail,
              window.location.origin
            );
            setModel((m) => ({
              ...m,
              resending: false,
              infoMsg: `A fresh verification email was sent to ${m.targetEmail}. Check your inbox and spam folder.`,
            }));
          } catch (err: unknown) {
            setModel((m) => ({
              ...m,
              resending: false,
              errorMsg:
                err instanceof Error
                  ? err.message
                  : "Unable to resend verification email right now.",
            }));
          }
          return;
        }
        case "SUBMIT": {
          if (!passwordCheck.isStrong) {
            setModel((m) => ({
              ...m,
              errorMsg:
                "Please choose a strong password that satisfies all 4 requirements.",
            }));
            return;
          }
          if (model.password !== model.confirmPassword) {
            setModel((m) => ({ ...m, errorMsg: "Passwords do not match." }));
            return;
          }
          const cleanEmail = model.email.trim().toLowerCase();
          setModel((m) => ({
            ...m,
            loading: true,
            errorMsg: null,
            infoMsg: null,
            targetEmail: cleanEmail,
          }));
          try {
            const outcome = await authRepository.signUp({
              fullName: model.fullName,
              companyName: model.companyName,
              email: cleanEmail,
              password: model.password,
              redirectOrigin: window.location.origin,
            });
            setModel((m) => ({
              ...m,
              loading: false,
              accountState: outcome.status,
            }));
          } catch (err: unknown) {
            setModel((m) => ({
              ...m,
              loading: false,
              errorMsg:
                err instanceof Error
                  ? err.message
                  : "Could not complete registration.",
            }));
          }
        }
      }
    },
    [model, passwordCheck.isStrong]
  );

  return { model, passwordCheck, passwordsMatch, dispatch };
}

export function useForgotPasswordMvi() {
  const [model, setModel] = useState<ForgotPasswordModel>({
    email: "",
    loading: false,
    sent: false,
    errorMsg: null,
  });

  useEffect(() => {
    setModel((m) => ({ ...m, sent: false, errorMsg: null, loading: false }));
  }, []);

  const dispatch = useCallback(
    async (intent: ForgotPasswordIntent) => {
      switch (intent.type) {
        case "SET_EMAIL":
          setModel((m) => ({ ...m, email: intent.value }));
          return;
        case "RESET_STATE":
          setModel({ email: "", loading: false, sent: false, errorMsg: null });
          return;
        case "SUBMIT": {
          setModel((m) => ({ ...m, loading: true, errorMsg: null }));
          try {
            await authRepository.sendPasswordReset(
              model.email,
              window.location.origin
            );
            setModel((m) => ({ ...m, loading: false, sent: true }));
          } catch (err: unknown) {
            setModel((m) => ({
              ...m,
              loading: false,
              errorMsg:
                err instanceof Error
                  ? err.message
                  : "Could not send password reset email.",
            }));
          }
        }
      }
    },
    [model.email]
  );

  return { model, dispatch };
}

export function useResetPasswordMvi(onSuccess: () => void) {
  const [model, setModel] = useState<ResetPasswordModel>({
    password: "",
    confirmPassword: "",
    showPassword: false,
    showConfirmPassword: false,
    loading: false,
    errorMsg: null,
  });

  const passwordCheck = evaluatePassword(model.password);
  const passwordsMatch =
    model.confirmPassword.length > 0 && model.password === model.confirmPassword;

  const dispatch = useCallback(
    async (intent: ResetPasswordIntent) => {
      switch (intent.type) {
        case "SET_PASSWORD":
          setModel((m) => ({ ...m, password: intent.value }));
          return;
        case "SET_CONFIRM_PASSWORD":
          setModel((m) => ({ ...m, confirmPassword: intent.value }));
          return;
        case "TOGGLE_PASSWORD":
          setModel((m) => ({ ...m, showPassword: !m.showPassword }));
          return;
        case "TOGGLE_CONFIRM_PASSWORD":
          setModel((m) => ({
            ...m,
            showConfirmPassword: !m.showConfirmPassword,
          }));
          return;
        case "SUBMIT": {
          if (!passwordCheck.isStrong) {
            setModel((m) => ({
              ...m,
              errorMsg:
                "Please choose a strong password that satisfies all 4 requirements.",
            }));
            return;
          }
          if (model.password !== model.confirmPassword) {
            setModel((m) => ({ ...m, errorMsg: "Passwords do not match." }));
            return;
          }
          setModel((m) => ({ ...m, loading: true, errorMsg: null }));
          try {
            await authRepository.updatePassword(model.password);
            onSuccess();
          } catch (err: unknown) {
            setModel((m) => ({
              ...m,
              loading: false,
              errorMsg:
                err instanceof Error
                  ? err.message
                  : "Reset link expired or invalid. Request a new reset link.",
            }));
          }
        }
      }
    },
    [model.password, model.confirmPassword, passwordCheck.isStrong, onSuccess]
  );

  return { model, passwordCheck, passwordsMatch, dispatch };
}
