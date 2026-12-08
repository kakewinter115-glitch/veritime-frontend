
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export type HelloResponse = {
  message: string;
};

export type WatchSimilarityInput = {
  condition: string;
  dial: string;
  accessories: string;
};

export type WatchSimilarityResult = {
  predicted_cluster: number;
  confidence: number;
  probabilities: Record<string, number>;
  model_name: string;
  model_type: string;
  training_data_type: string;
  not_for_market_price_prediction: boolean;
};

export type WatchSimilarityResponse = {
  success: boolean;
  result: WatchSimilarityResult;
};

function getApiUrl(path: string): string {
  if (!API_BASE_URL) {
    throw new Error("VITE_API_BASE_URL is not set");
  }

  return `${API_BASE_URL.replace(/\/$/, "")}${path}`;
}

// 既存：バックエンド接続確認
export async function getHello(): Promise<HelloResponse> {
  const response = await fetch(getApiUrl("/hello"));

  if (!response.ok) {
    throw new Error(`API error: ${response.status}`);
  }

  return response.json();
}

// 新規：時計のGMM類似性分類
export async function predictWatchSimilarity(
  data: WatchSimilarityInput
): Promise<WatchSimilarityResponse> {
  const response = await fetch(
    getApiUrl("/watch-similarity/predict"),
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    }
  );

  if (!response.ok) {
    throw new Error(`GMM API error: ${response.status}`);
  }

  return response.json();
}
