
import {
  createContext,
  useContext,
  useState,
  useCallback,
} from "react";

import type { ReactNode } from "react";

import * as SecureStore from "expo-secure-store";
import API_BASE_URL from "@/services/api";

type AuthStatus =
  | "loading"
  | "authenticated"
  | "unauthenticated"
  | "error";

interface AuthContextType {
  status: AuthStatus;
  userId: string | null;
  checkAuth: () => Promise<boolean>;
  logout: () => Promise<void>;
  setAuthenticatedSession: (id: string) => void;
}

interface AuthMeResponse {
  message?: string;
  user?: {
    id?: string;
    email?: string;
    full_name?: string | null;
  };
  detail?: string;
}

const AuthContext = createContext<AuthContextType | undefined>(
  undefined
);

export function AuthProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [userId, setUserId] = useState<string | null>(null);

  // =====================================================
  // SET AUTHENTICATED SESSION AFTER SUCCESSFUL LOGIN
  // =====================================================

  const setAuthenticatedSession = useCallback((id: string) => {
    if (!id) {
      setUserId(null);
      setStatus("unauthenticated");
      return;
    }

    setUserId(id);
    setStatus("authenticated");

    console.log("LOCAL AUTHENTICATED SESSION SET:", id);
  }, []);

  // =====================================================
  // CHECK AUTHENTICATION WITH BACKEND
  // =====================================================

  const checkAuth = useCallback(async (): Promise<boolean> => {
    try {
      const accessToken = await SecureStore.getItemAsync(
        "access_token"
      );

      if (!accessToken) {
        setUserId(null);
        setStatus("unauthenticated");
        return false;
      }

      if (!API_BASE_URL) {
        throw new Error("Backend API URL is not configured.");
      }

      const authUrl = `${API_BASE_URL}/auth/me`;

      const response = await fetch(authUrl, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/json",
        },
      });

      const responseText = await response.text();

      let result: AuthMeResponse = {};

      try {
        result = responseText
          ? JSON.parse(responseText)
          : {};
      } catch {
        result = {
          detail: responseText,
        };
      }

      console.log("AUTH VERIFICATION URL:", authUrl);
      console.log("AUTH VERIFICATION STATUS:", response.status);
      console.log("AUTH VERIFICATION RESPONSE:", result);

      // Invalid or expired token
      if (response.status === 401) {
        await Promise.all([
          SecureStore.deleteItemAsync("access_token"),
          SecureStore.deleteItemAsync("refresh_token"),
        ]);

        setUserId(null);
        setStatus("unauthenticated");

        return false;
      }

      // Backend/database error
      if (!response.ok) {
        throw new Error(
          result.detail ||
            `Authentication verification failed: ${response.status}`
        );
      }

      const authenticatedUserId = result.user?.id;

      if (!authenticatedUserId) {
        throw new Error(
          "User ID was not found in the /auth/me response."
        );
      }

      setUserId(String(authenticatedUserId));
      setStatus("authenticated");

      console.log(
        "USER AUTHENTICATED SUCCESSFULLY:",
        authenticatedUserId
      );

      return true;

    } catch (error) {
      console.log("AUTHENTICATION VERIFICATION ERROR:", error);

      // Keep stored tokens. A server error does not prove
      // that the user's session is invalid.
      setStatus("error");

      return false;
    }
  }, []);

  // =====================================================
  // LOGOUT
  // =====================================================

  const logout = useCallback(async (): Promise<void> => {
    try {
      await Promise.all([
        SecureStore.deleteItemAsync("access_token"),
        SecureStore.deleteItemAsync("refresh_token"),
      ]);

      setUserId(null);
      setStatus("unauthenticated");

      console.log("USER LOGGED OUT SUCCESSFULLY");

    } catch (error) {
      console.log("LOGOUT ERROR:", error);
      throw error;
    }
  }, []);

  // =====================================================
  // CONTEXT PROVIDER
  // =====================================================

  return (
    <AuthContext.Provider
      value={{
        status,
        userId,
        checkAuth,
        logout,
        setAuthenticatedSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// =====================================================
// CUSTOM AUTH HOOK
// =====================================================

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside AuthProvider"
    );
  }

  return context;
}
