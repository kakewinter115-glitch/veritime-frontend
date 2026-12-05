import { useEffect, useRef, useState } from "react";
import "./WatchMarketComparison.css";

type Listing = {
  title: string;
  price_yen: number;
  seller: string;
  url: string;
};

type MarketResult = {
  collected_at: string;
  sample_count: number;
  sufficient_samples: boolean;
  min_price_yen: number | null;
  max_price_yen: number | null;
  avg_price_yen: number | null;
  median_price_yen: number | null;
  listings: Listing[];
  message: string;
};

type Props = {
  watchId: number;
  brand: string;
  reference: string;
  askingPriceYen: number;
  condition: string;
  isDemo?: boolean;
};

const API_URL = (
  import.meta.env.VITE_API_BASE_URL as string | undefined
)?.replace(/\/+$/, "");

const yen = (value: number | null) =>
  value === null
    ? "データ不足"
    : `¥${value.toLocaleString("ja-JP")}`;

export default function WatchMarketComparison({
  watchId,
  brand,
  reference,
  askingPriceYen,
  condition,
  isDemo = false,
}: Props) {
  const [result, setResult] = useState<MarketResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiReport, setAiReport] = useState<{
    model: string;
    explanation: string;
  } | null>(null);

  const aiControllerRef = useRef<AbortController | null>(null);


  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      aiControllerRef.current?.abort();
      setAiLoading(false);
      setAiError("");
      setAiReport(null);
      setLoading(true);
      setError("");
      setResult(null);

      try {
        if (!API_URL) {
          throw new Error("APIの接続先が未設定です");
        }

        if (brand.trim().length < 2 ||
            reference.trim().length < 4) {
          throw new Error(
            "ブランド名または型番が短いため比較できません"
          );
        }

        const params = new URLSearchParams({
          brand: brand.trim(),
          reference: reference.trim(),
        });

        const response = await fetch(
          `${API_URL}/market/search?${params.toString()}`,
          { signal: controller.signal }
        );

        if (response.status === 429) {
          throw new Error(
            "検索回数の上限に達しました。時間をおいて更新してください"
          );
        }

        if (!response.ok) {
          throw new Error(
            `価格情報の取得に失敗しました（HTTP ${response.status}）`
          );
        }

        const data = (await response.json()) as MarketResult;

        if (!controller.signal.aborted) {
          setResult(data);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : "価格の取得に失敗しました"
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void load();
    return () => {
      controller.abort();
      aiControllerRef.current?.abort();
    };
  }, [watchId, brand, reference, refresh]);


  async function runLiveMarketAI() {
    if (!API_URL || !result || !result.sufficient_samples) {
      return;
    }

    if (aiLoading || loading) {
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
            brand: brand.trim(),
            reference: reference.trim(),
            keyword: null,
            asking_price_yen: askingPriceYen,
            listing_condition: condition,
            is_demo: isDemo,
          }),
          signal: controller.signal,
        }
      );

      if (response.status === 429) {
        throw new Error(
          "AI分析の利用回数の上限に達しました。時間をおいて再試行してください"
        );
      }

      if (!response.ok) {
        throw new Error(
          `AI分析に失敗しました（HTTP ${response.status}）`
        );
      }

      const data = (await response.json()) as {
        market: MarketResult;
        model: string;
        explanation: string;
      };

      if (!data.market || !data.explanation) {
        throw new Error("AI分析の応答が不完全です");
      }

      if (!controller.signal.aborted) {
        // Gemini分析に使った新しい価格データと表示を統一
        setResult(data.market);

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

  const average = result?.avg_price_yen ?? null;

  const difference =
    average !== null
      ? askingPriceYen - average
      : null;

  const differencePercent =
    average !== null && average > 0
      ? ((askingPriceYen - average) / average) * 100
      : null;

  return (
    <section className="wmc-panel">
      <div className="wmc-header">
        <div>
          <span className="wmc-label">LIVE MARKET COMPARISON</span>
          <h3>市場価格との比較</h3>
          <p>{brand} / Ref. {reference}</p>
        </div>

        <button
          type="button"
          onClick={() => setRefresh((n) => n + 1)}
          disabled={loading}
        >
          {loading ? "取得中..." : "相場を更新"}
        </button>
      </div>

      <div className="wmc-asking">
        <span>VERITIME 出品価格</span>
        <strong>{yen(askingPriceYen)}</strong>
        <small>出品商品の状態：{condition}</small>
      </div>

      {isDemo && (
        <p className="wmc-note">
          この時計はデモ出品です。出品価格は参考用です。
        </p>
      )}

      {loading && <p>同型番の中古掲載価格を取得しています...</p>}

      {error && (
        <p className="wmc-error" role="alert">{error}</p>
      )}

      {!loading && result && (
        <>
          <p className="wmc-count">
            Yahoo!ショッピングの比較対象：
            {result.sample_count}件
          </p>

          {result.sufficient_samples ? (
            <>
              <div className="wmc-stats">
                <div>
                  <span>最低掲載価格</span>
                  <strong>{yen(result.min_price_yen)}</strong>
                </div>
                <div>
                  <span>平均掲載価格</span>
                  <strong>{yen(result.avg_price_yen)}</strong>
                </div>
                <div>
                  <span>中央値</span>
                  <strong>{yen(result.median_price_yen)}</strong>
                </div>
                <div>
                  <span>最高掲載価格</span>
                  <strong>{yen(result.max_price_yen)}</strong>
                </div>
              </div>

              {difference !== null &&
                differencePercent !== null && (
                  <div className="wmc-difference">
                    <span>平均掲載価格との比較</span>
                    <strong>
                      {difference === 0
                        ? "平均掲載価格と同額"
                        : difference > 0
                          ? `${yen(Math.abs(difference))} 高い`
                          : `${yen(Math.abs(difference))} 安い`}
                    </strong>
                    <span>
                      {differencePercent > 0 ? "+" : ""}
                      {differencePercent.toFixed(1)}%
                    </span>
                  </div>
                )}
            </>
          ) : (
            <p className="wmc-note">
              比較可能な掲載商品が3件未満のため、
              統計的な価格比較は表示できません。
            </p>
          )}

          {result.sufficient_samples && (
            <div className="wmc-ai-panel">
              <div className="wmc-ai-heading">
                <div>
                  <span className="wmc-label">
                    GEMINI MARKET INSIGHTS
                  </span>
                  <h4>
                    {aiReport?.model === "rule-based-fallback"
                      ? "市場価格の自動解説"
                      : "AIによる市場分析"}
                  </h4>
                </div>

                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={() => void runLiveMarketAI()}
                >
                  {aiLoading
                    ? "分析中..."
                    : aiReport
                      ? "もう一度分析"
                      : "AIで相場を解説"}
                </button>
              </div>

              {aiLoading && (
                <p>最新の市場データを使って分析しています...</p>
              )}

              {aiError && (
                <p className="wmc-error" role="alert">
                  {aiError}
                </p>
              )}

              {aiReport && (
                <div className="wmc-ai-result">
                  <p className="wmc-ai-explanation">
                    {aiReport.explanation}
                  </p>
                  <small>
                    {aiReport.model === "rule-based-fallback"
                      ? "Geminiを利用できないため、集計値から生成した説明です（AI未使用）。"
                      : `分析モデル：${aiReport.model}`}
                  </small>
                </div>
              )}

              <p className="wmc-note">
                AIは同型番の掲載価格の傾向を解説します。
                VERITIMEの出品価格との差額は、
                上の最新データから計算しています。
                AIの説明は鑑定結果や価格保証ではありません。
              </p>
            </div>
          )}

          <p className="wmc-date">
            取得日時：
            {new Date(result.collected_at).toLocaleString("ja-JP")}
          </p>

          {result.listings.length > 0 && (
            <div className="wmc-sources">
              <h4>比較に使用した掲載商品（一部）</h4>
              {result.listings.slice(0, 5).map((listing) => (
                <div key={listing.url} className="wmc-source">
                  <div>
                    <span>{listing.seller}</span>
                    <p>{listing.title}</p>
                  </div>
                  <div className="wmc-source-price">
                    <strong>{yen(listing.price_yen)}</strong>
                    <a
                      href={listing.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      掲載元を見る
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}

          <p className="wmc-note">
            {result.message}
            比較対象の付属品・状態・年式などは完全には
            一致しません。表示価格は販売希望価格であり、
            成約価格や鑑定結果ではありません。
          </p>
        </>
      )}
    </section>
  );
}
