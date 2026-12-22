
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
}

const AuthContext = createContext<AuthContextType | undefined>(
  undefined
);

function extractUserId(result: any): string | null {
  const possibleId =
    result?.user_id ??
    result?.id ??
    result?.user?.user_id ??
    result?.user?.id ??
    result?.data?.user_id ??
    result?.data?.id ??
    result?.data?.user?.id;

  return possibleId != null ? String(possibleId) : null;
}

export function AuthProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [userId, setUserId] = useState<string | null>(null);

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

      const response = await fetch(
        `${API_BASE_URL}/auth/me`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: "application/json",
          },
        }
      );

      const responseText = await response.text();

      let result: any = {};

      try {
        result = responseText
          ? JSON.parse(responseText)
          : {};
      } catch {
        result = {
          detail: responseText,
        };
      }

      console.log("AUTH VERIFICATION URL:", `${API_BASE_URL}/auth/me`);
      console.log("AUTH VERIFICATION STATUS:", response.status);
      console.log("AUTH VERIFICATION RESPONSE:", result);

      if (response.status === 401) {
        await SecureStore.deleteItemAsync("access_token");
        await SecureStore.deleteItemAsync("refresh_token");

        setUserId(null);
        setStatus("unauthenticated");

        return false;
      }

      if (!response.ok) {
        throw new Error(
          result.detail ||
          result.message ||
          `Authentication verification failed: ${response.status}`
        );
      }

      const authenticatedUserId = extractUserId(result);

      if (!authenticatedUserId) {
        throw new Error(
          "User ID was not found in the /auth/me response."
        );
      }

      setUserId(authenticatedUserId);
      setStatus("authenticated");

      return true;
    } catch (error) {
      console.log("Authentication error:", error);
      setStatus("error");
      return false;
    }
  }, []);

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

  return (
    <AuthContext.Provider
      value={{
        status,
        userId,
        checkAuth,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside AuthProvider"
    );
  }

  return context;
}
