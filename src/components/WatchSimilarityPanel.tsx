
import { useState, type FormEvent } from "react";
import {
  predictWatchSimilarity,
  type WatchSimilarityResult,
} from "../lib/api";

export default function WatchSimilarityPanel() {
  const [condition, setCondition] = useState("中古・良好");
  const [dial, setDial] = useState("Black");
  const [accessories, setAccessories] = useState("箱・保証書あり");

  const [result, setResult] =
    useState<WatchSimilarityResult | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleAnalyze(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setLoading(true);
    setError("");
    setResult(null);

    try {
      const response = await predictWatchSimilarity({
        condition,
        dial,
        accessories,
      });

      setResult(response.result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "AI分析に失敗しました"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      id="ai-analysis"
      style={{
        padding: "32px",
        margin: "32px 0",
        border: "1px solid #ccc",
        borderRadius: "12px",
      }}
    >
      <p>VERITIME AI LAB</p>
      <h2>AI時計属性分析</h2>

      <p>
        時計の状態・文字盤・付属品から、
        機械学習モデルが特徴グループを分析します。
      </p>

      <form
        onSubmit={(event) => void handleAnalyze(event)}
        style={{ display: "grid", gap: "16px" }}
      >
        <label>
          商品状態
          <select
            value={condition}
            onChange={(e) => setCondition(e.target.value)}
          >
            <option value="新品">新品</option>
            <option value="中古・美品">中古・美品</option>
            <option value="中古・良好">中古・良好</option>
            <option value="中古・使用感あり">
              中古・使用感あり
            </option>
          </select>
        </label>

        <label>
          文字盤
          <select
            value={dial}
            onChange={(e) => setDial(e.target.value)}
          >
            <option value="Black">Black</option>
            <option value="White">White</option>
            <option value="Blue">Blue</option>
            <option value="Silver">Silver</option>
          </select>
        </label>

        <label>
          付属品
          <select
            value={accessories}
            onChange={(e) => setAccessories(e.target.value)}
          >
            <option value="箱・保証書あり">
              箱・保証書あり
            </option>
            <option value="箱のみ">箱のみ</option>
            <option value="付属品なし">付属品なし</option>
          </select>
        </label>

        <button type="submit" disabled={loading}>
          {loading ? "分析中..." : "AIで属性を分析する"}
        </button>
      </form>

      {error && <p role="alert">{error}</p>}

      {result && (
        <div
          aria-live="polite"
          style={{ marginTop: "24px" }}
        >
          <h3>AI分析結果</h3>

          <p>
            特徴グループ：
            <strong>
              Cluster {result.predicted_cluster}
            </strong>
          </p>

          <p>
            モデル内所属確率：
            {(result.confidence * 100).toFixed(4)}%
          </p>

          <small>
            ※ 合成データで学習した実験用モデルです。
            分類の正確さや市場価格を保証するものではありません。
          </small>
        </div>
      )}
    </section>
  );
}
