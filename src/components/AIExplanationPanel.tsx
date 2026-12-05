import { useEffect, useRef, useState } from "react";
import "./AIExplanationPanel.css";

type AIExplanation = {
  watch_id: number;
  model: string;
  explanation: string;
  is_demo: boolean;
  sample_count: number;
};

type Props = {
  watchId: number;
};

const API_URL = (
  import.meta.env.VITE_API_BASE_URL as string | undefined
)?.replace(/\/+$/, "");

export default function AIExplanationPanel({ watchId }: Props) {
  const [analysis, setAnalysis] = useState<AIExplanation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
    };
  }, []);

  async function runAnalysis() {
    if (!API_URL) {
      setError("APIの接続先が設定されていません");
      return;
    }

    const controller = new AbortController();
    controllerRef.current?.abort();
    controllerRef.current = controller;

    setLoading(true);
    setError("");
    setAnalysis(null);

    try {
      const response = await fetch(
        `${API_URL}/watches/${watchId}/ai-explanation`,
        {
          method: "POST",
          signal: controller.signal,
        }
      );

      if (!response.ok) {
        throw new Error(
          `AI分析に失敗しました（HTTP ${response.status}）`
        );
      }

      const data = (await response.json()) as AIExplanation;

      if (!data.explanation.trim()) {
        throw new Error("AIから説明文が返されませんでした");
      }

      if (!controller.signal.aborted) {
        setAnalysis(data);
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(
          err instanceof Error
            ? err.message
            : "AI分析に失敗しました"
        );
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }

  return (
    <section className="ai-panel">
      <div className="ai-panel-heading">
        <span className="ai-panel-label">
          VERITIME AI
        </span>
        <h3>AIによる価格分析</h3>
        <p>
          比較価格データを基に、Geminiが価格差を
          分かりやすく説明します。
        </p>
      </div>

      <button
        type="button"
        className="ai-panel-button"
        onClick={() => void runAnalysis()}
        disabled={loading}
      >
        {loading
          ? "AIが分析中..."
          : analysis
            ? "もう一度分析する ↗"
            : "AI価格分析を実行 ↗"}
      </button>

      {error && (
        <p className="ai-panel-error" role="alert">
          {error}
        </p>
      )}

      {analysis && (
        <div className="ai-panel-result" role="status">
          <span className="ai-panel-result-label">
            AI ANALYSIS REPORT
          </span>

          <p className="ai-panel-explanation">
            {analysis.explanation}
          </p>

          <p className="ai-panel-meta">
            使用モデル：{analysis.model}
            <br />
            比較件数：{analysis.sample_count}件
          </p>

          {analysis.is_demo && (
            <p className="ai-panel-warning">
              ※ この分析は架空の比較価格を使用した
              デモです。実際の市場相場や鑑定結果ではありません。
            </p>
          )}
        </div>
      )}
    </section>
  );
}
