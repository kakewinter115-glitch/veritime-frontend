import { useEffect, useRef, useState, type FormEvent } from "react";
import "./MarketSearchPanel.css";

type MarketListing = {
  title: string;
  price_yen: number;
  seller: string;
  source: string;
  url: string;
  condition: string;
};

type MarketResult = {
  brand: string;
  reference: string;
  keyword: string | null;
  collected_at: string;
  sample_count: number;
  sufficient_samples: boolean;
  min_price_yen: number | null;
  max_price_yen: number | null;
  avg_price_yen: number | null;
  median_price_yen: number | null;
  listings: MarketListing[];
  message: string;
};

type MarketAIResponse = {
  market: MarketResult;
  model: string;
  explanation: string;
};

const API_URL = (
  import.meta.env.VITE_API_BASE_URL as string | undefined
)?.replace(/\/+$/, "");

const yen = (value: number | null) =>
  value === null
    ? "データ不足"
    : `¥${value.toLocaleString("ja-JP")}`;

export default function MarketSearchPanel() {
  const [brand, setBrand] = useState("ROLEX");
  const [reference, setReference] = useState("126334");
  const [keyword, setKeyword] = useState("");
  const [result, setResult] = useState<MarketResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiReport, setAiReport] = useState<{
    model: string;
    explanation: string;
  } | null>(null);

  const controllerRef = useRef<AbortController | null>(null);
  const aiControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
      aiControllerRef.current?.abort();
    };
  }, []);

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!API_URL) {
      setError("APIの接続先が設定されていません");
      return;
    }

    controllerRef.current?.abort();
    aiControllerRef.current?.abort();
    setAiLoading(false);
    setAiReport(null);
    setAiError("");

    const controller = new AbortController();
    controllerRef.current = controller;

    setLoading(true);
    setError("");
    setResult(null);
    setShowAll(false);

    const params = new URLSearchParams({
      brand: brand.trim(),
      reference: reference.trim(),
    });

    if (keyword.trim()) {
      params.set("keyword", keyword.trim());
    }

    try {
      const response = await fetch(
        `${API_URL}/market/search?${params}`,
        { signal: controller.signal }
      );

      if (!response.ok) {
        throw new Error(
          `価格検索に失敗しました（HTTP ${response.status}）`
        );
      }

      const data = (await response.json()) as MarketResult;

      if (!controller.signal.aborted) {
        setResult(data);
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(
          err instanceof Error ? err.message : "検索に失敗しました"
        );
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }


  async function runAIAnalysis() {
    if (!result || !API_URL) {
      setAiError("検索結果またはAPI接続先がありません");
      return;
    }

    aiControllerRef.current?.abort();

    const controller = new AbortController();
    aiControllerRef.current = controller;

    setAiLoading(true);
    setAiError("");
    setAiReport(null);

    try {
      const response = await fetch(
        `${API_URL}/market/analyze`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            brand: result.brand,
            reference: result.reference,
            keyword: result.keyword,
          }),
          signal: controller.signal,
        }
      );

      if (!response.ok) {
        throw new Error(
          `AI分析に失敗しました（HTTP ${response.status}）`
        );
      }

      const data = (await response.json()) as MarketAIResponse;

      if (!data.market || !data.explanation?.trim()) {
        throw new Error("AIの分析結果が不完全です");
      }

      if (!controller.signal.aborted) {
        // AI分析時に再取得した価格データに更新する
        setResult(data.market);
        setShowAll(false);
        setAiReport({
          model: data.model,
          explanation: data.explanation,
        });
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setAiError(
          err instanceof Error
            ? err.message
            : "AI分析に失敗しました"
        );
      }
    } finally {
      if (!controller.signal.aborted) {
        setAiLoading(false);
      }
    }
  }

  const visibleListings = result
    ? showAll
      ? result.listings
      : result.listings.slice(0, 12)
    : [];

  return (
    <section className="market-search">
      <div className="market-search-heading">
        <span>VERITIME MARKET INTELLIGENCE</span>
        <h2>時計の市場価格を検索</h2>
        <p>
          ブランドと型番を入力すると、掲載中の時計価格を
          自動で検索・比較します。
        </p>
      </div>

      <form className="market-search-form" onSubmit={search}>
        <label>
          ブランド
          <input
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            placeholder="例：ROLEX"
            minLength={2}
            maxLength={60}
            required
          />
        </label>

        <label>
          型番・リファレンス
          <input
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="例：126334"
            minLength={4}
            maxLength={60}
            required
          />
        </label>

        <label>
          追加キーワード（任意）
          <input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="例：ブルー、スレート"
            maxLength={40}
          />
        </label>

        <button type="submit" disabled={loading}>
          {loading ? "市場価格を検索中..." : "市場価格を検索 →"}
        </button>
      </form>

      {error && (
        <p className="market-search-error" role="alert">
          {error}
        </p>
      )}

      {result && (
        <div className="market-search-results">
          <div className="market-search-summary">
            <h3>
              {result.brand} / Ref.{result.reference}
            </h3>
            <p>検索一致件数：{result.sample_count}件</p>
            {result.keyword && (
              <p>追加キーワード：{result.keyword}</p>
            )}
          </div>

          {result.sufficient_samples ? (
            <div className="market-search-stats">
              <div>
                <span>最低価格</span>
                <strong>{yen(result.min_price_yen)}</strong>
              </div>
              <div>
                <span>平均価格</span>
                <strong>{yen(result.avg_price_yen)}</strong>
              </div>
              <div>
                <span>中央値</span>
                <strong>{yen(result.median_price_yen)}</strong>
              </div>
              <div>
                <span>最高価格</span>
                <strong>{yen(result.max_price_yen)}</strong>
              </div>
            </div>
          ) : (
            <p className="market-search-notice">
              比較できる候補が3件未満です。
              平均価格の算出は行いません。
            </p>
          )}

          <p className="market-search-date">
            取得日時：
            {new Date(result.collected_at).toLocaleString("ja-JP", {
              timeZone: "Asia/Tokyo",
            })}
          </p>


          {result.sufficient_samples && (
            <div className="market-search-ai">
              <span className="market-search-ai-label">
                VERITIME AI MARKET REPORT
              </span>

              <h4>Geminiによる市場価格分析</h4>

              <p className="market-search-ai-description">
                検索時点の価格データを再取得し、
                Geminiが価格分布を説明します。
              </p>

              <button
                type="button"
                className="market-search-ai-button"
                onClick={() => void runAIAnalysis()}
                disabled={aiLoading || loading}
              >
                {aiLoading
                  ? "Geminiが市場価格を分析中..."
                  : "Geminiで価格を分析 ↗"}
              </button>

              {aiError && (
                <p className="market-search-ai-error" role="alert">
                  {aiError}
                </p>
              )}

              {aiReport && (
                <div className="market-search-ai-result" role="status">
                  <p>{aiReport.explanation}</p>

                  <small>
                    使用モデル：{aiReport.model}
                    <br />
                    分析に使用した検索結果に
                    価格一覧も更新しています。
                  </small>
                </div>
              )}
            </div>
          )}

          <h4>検索された商品</h4>

          {visibleListings.map((item) => (
            <div className="market-search-item" key={item.url}>
              <div>
                <p className="market-search-item-title">
                  {item.title}
                </p>
                <span>{item.seller} · {item.condition}</span>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  商品掲載ページを見る ↗
                </a>
              </div>
              <strong>{yen(item.price_yen)}</strong>
            </div>
          ))}

          {result.listings.length > 12 && (
            <button
              className="market-search-more"
              type="button"
              onClick={() => setShowAll(!showAll)}
            >
              {showAll
                ? "表示を減らす"
                : `残り${result.listings.length - 12}件を表示`}
            </button>
          )}

          <p className="market-search-notice">
            {result.message}
            表示価格は販売提示価格であり、成約価格ではありません。
            文字盤・状態・付属品が異なる場合があります。
          </p>
        </div>
      )}
    </section>
  );
}
