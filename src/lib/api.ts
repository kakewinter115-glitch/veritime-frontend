const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export type HelloResponse = {
  message: string;
};

export async function getHello(): Promise<HelloResponse> {
  if (!API_BASE_URL) {
    throw new Error("VITE_API_BASE_URL is not set");
  }

  const response = await fetch(
    `${API_BASE_URL.replace(/\/$/, "")}/hello`
  );

  if (!response.ok) {
    throw new Error(`API error: ${response.status}`);
  }

  return response.json();
}
