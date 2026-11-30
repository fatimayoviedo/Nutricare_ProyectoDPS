"use client";

import {
  createContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { authService } from "@/services/authService";
import type {
  RegisterInput,
  UserProfile,
  UserRole,
} from "@/types";

export interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;

  login: (
    email: string,
    password: string
  ) => Promise<void>;

  loginWithGoogle: () => Promise<UserProfile>;

  completeGoogleProfile: (
    role: UserRole
  ) => Promise<UserProfile>;

  register: (input: RegisterInput) => Promise<boolean>;

  logout: () => Promise<void>;

  updateProfile: (
    name: string,
    email: string
  ) => Promise<void>;

  changePassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<void>;
}

export const AuthContext = createContext<
  AuthContextValue | undefined
>(undefined);

export function AuthProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = authService.subscribe((profile) => {
      setUser(profile);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,

      login: async (email, password) => {
        const profile = await authService.login(
          email,
          password
        );
        setUser(profile);
      },

      loginWithGoogle: async () => {
        const profile = await authService.loginWithGoogle();
        setUser(profile);
        return profile;
      },

      completeGoogleProfile: async (role) => {
        const profile =
          await authService.completeGoogleProfile(role);

        setUser(profile);
        return profile;
      },

      register: async (input) => {
        const { profile, verificationEmailSent } =
          await authService.register(input);
        setUser(profile);
        return verificationEmailSent;
      },

      logout: async () => {
        await authService.logout();
        setUser(null);
      },

      updateProfile: async (name, email) => {
        const profile = await authService.updateProfile(
          name,
          email
        );
        setUser(profile);
      },

      changePassword: async (
        currentPassword,
        newPassword
      ) => {
        await authService.changePassword(
          currentPassword,
          newPassword
        );
      },
    }),
    [loading, user]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
