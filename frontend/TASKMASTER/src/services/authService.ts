
import API_BASE_URL from "./api";

export interface AuthResponse {
  message: string;
  user: {
    id: string;
    email: string;
  };
  access_token: string | null;
  refresh_token: string | null;
  requires_email_confirmation?: boolean;
}

interface ApiErrorResponse {
  detail?: string;
  message?: string;
}

const parseResponse = async (response: Response) => {
  const responseText = await response.text();

  if (!responseText) {
    return {};
  }

  try {
    return JSON.parse(responseText);
  } catch {
    return {
      detail: responseText,
    };
  }
};

// LOGIN API
export const loginUser = async (
  email: string,
  password: string
): Promise<AuthResponse> => {
  const response = await fetch(
    `${API_BASE_URL}/auth/login`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        email,
        password,
      }),
    }
  );

  const result = (
    await parseResponse(response)
  ) as AuthResponse & ApiErrorResponse;

  if (!response.ok) {
    throw new Error(
      result.detail ||
      result.message ||
      `Login failed. Server returned ${response.status}.`
    );
  }

  return result;
};

// SIGNUP API
export const signupUser = async (
  email: string,
  password: string
): Promise<AuthResponse> => {
  const response = await fetch(
    `${API_BASE_URL}/auth/signup`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        email,
        password,
      }),
    }
  );

  const result = (
    await parseResponse(response)
  ) as AuthResponse & ApiErrorResponse;

  if (!response.ok) {
    throw new Error(
      result.detail ||
      result.message ||
      `Registration failed. Server returned ${response.status}.`
    );
  }

  return result;
};
