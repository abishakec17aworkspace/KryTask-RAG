
const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL?.trim() ?? "";

if (!API_BASE_URL) {
  console.error(
    "EXPO_PUBLIC_API_URL is missing. Check your frontend .env file."
  );
}

export default API_BASE_URL;
