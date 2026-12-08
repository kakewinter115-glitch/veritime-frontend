import { useEffect, useMemo, useState } from "react";
import "./MarketPriceHistory.css";

type PriceType = "asking" | "sold";

type DailyHistory = {
  observed_on: string;
  price_type: PriceType;
  sample_count: number;
  min_price_yen: number;
  max_price_yen: number;
  avg_price_yen: number;
  median_price_yen: number;
};

type HistoryResponse = {
  brand: string;
  reference: string;
  is_demo: boolean;
  price_type: PriceType | null;
  sample_count: number;
  generated_at: string;
  history: DailyHistory[];
  message: string;
};

type Props = {
  brand: string;
  reference: string;
  isDemo?: boolean;
};

const API_URL = (
  import.meta.env.VITE_API_BASE_URL as string | undefined
)?.replace(/\/+$/, "");

const formatYen = (value: number) =>
  `¥${value.toLocaleString("ja-JP")}`;

const formatDate = (value: string) =>
  value.replace(/-/g, "/");

const formatShortDate = (value: string) =>
  value.slice(5).replace("-", "/");

const formatAxisYen = (value: number) =>
  value >= 10000
    ? `¥${Math.round(value / 10000)}万`
    : formatYen(Math.round(value));

export default function MarketPriceHistory({
  brand,
  reference,
  isDemo = false,
}: Props) {
  const [priceType, setPriceType] =
    useState<PriceType>("asking");

  const [previewDemo, setPreviewDemo] = useState(false);
  const useDemo = isDemo || (import.meta.env.DEV && previewDemo);

  const [data, setData] =
    useState<HistoryResponse | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // APIから価格履歴を取得
  useEffect(() => {
    const controller = new AbortController();

    async function loadHistory() {
      setLoading(true);
      setError("");
      setData(null);

      try {
        if (!API_URL) {
          throw new Error("APIの接続先が設定されていません");
        }

        const params = new URLSearchParams({
          brand: brand.trim(),
          reference: reference.trim(),
          price_type: priceType,
          is_demo: String(useDemo),
        });

        const response = await fetch(
          `${API_URL}/market/history?${params.toString()}`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          const body: { detail?: string } | null =
            await response.json().catch(() => null);

          throw new Error(
            body?.detail ??
            `価格履歴の取得に失敗しました（HTTP ${response.status}）`
          );
        }

        const result =
          await response.json() as HistoryResponse;

        if (!Array.isArray(result.history)) {
          throw new Error("価格履歴の形式が正しくありません");
        }

        if (!controller.signal.aborted) {
          setData(result);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : "価格履歴の取得に失敗しました"
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadHistory();

    return () => controller.abort();
  }, [brand, reference, useDemo, priceType]);

  // グラフ用データを計算
  const chart = useMemo(() => {
    const rows = data?.history ?? [];

    if (rows.length === 0) return null;

    const width = 640;
    const height = 250;

    const left = 78;
    const right = 22;
    const top = 22;
    const bottom = 42;

    const values = rows.map(
      (row) => row.avg_price_yen
    );

    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);

    const padding =
      rawMin === rawMax
        ? Math.max(rawMax * 0.03, 10000)
        : (rawMax - rawMin) * 0.2;

    const min = Math.max(0, rawMin - padding);
    const max = rawMax + padding;

    const plotWidth = width - left - right;
    const plotHeight = height - top - bottom;

    const points = rows.map((row, index) => ({
      x:
        rows.length === 1
          ? left + plotWidth / 2
          : left + (index / (rows.length - 1)) * plotWidth,

      y:
        top +
        ((max - row.avg_price_yen) / (max - min)) *
          plotHeight,

      row,
    }));

    const path = points
      .map((point, index) =>
        `${index === 0 ? "M" : "L"}${point.x},${point.y}`
      )
      .join(" ");

    const ticks = [0, 0.5, 1].map((ratio) => ({
      y: top + ratio * plotHeight,
      value: max - ratio * (max - min),
    }));

    const labelIndexes =
      rows.length <= 5
        ? rows.map((_, index) => index)
        : [
            ...new Set([
              0,
              Math.round((rows.length - 1) / 2),
              rows.length - 1,
            ]),
          ];

    return {
      width,
      height,
      points,
      path,
      ticks,
      labelIndexes,
    };
  }, [data]);

  const latest =
    data && data.history.length > 0
      ? data.history[data.history.length - 1]
      : null;

  return (
    <section className="mph-panel">
      <div className="mph-header">
        <div>
          <span className="mph-label">
            MARKET PRICE HISTORY
          </span>

          <h3>価格推移・市場分析</h3>

          <p>
            {brand} / Ref. {reference}
          </p>
        </div>

        <span
          className={`mph-badge ${
            useDemo ? "mph-demo" : "mph-real"
          }`}
        >
          {useDemo ? "DEMO DATA" : "REAL DATA"}
        </span>
      </div>

      {import.meta.env.DEV && !isDemo && (
        <label className="mph-preview-control">
          <input
            type="checkbox"
            checked={previewDemo}
            onChange={(e) => setPreviewDemo(e.target.checked)}
          />
          デモデータで表示（開発環境のみ）
        </label>
      )}

      <div className="mph-tabs">
        <button
          type="button"
          className={priceType === "asking" ? "active" : ""}
          aria-pressed={priceType === "asking"}
          onClick={() => setPriceType("asking")}
        >
          販売提示価格
        </button>

        <button
          type="button"
          className={priceType === "sold" ? "active" : ""}
          aria-pressed={priceType === "sold"}
          onClick={() => setPriceType("sold")}
        >
          成約価格
        </button>
      </div>

      {loading && (
        <p className="mph-loading" role="status">
          価格履歴を取得しています...
        </p>
      )}

      {error && (
        <p className="mph-error" role="alert">
          {error}
        </p>
      )}

      {!loading && data && latest && (
        <>
          <div className="mph-stats">
            <div className="mph-stat">
              <span>最新日の平均価格</span>
              <strong>{formatYen(latest.avg_price_yen)}</strong>
              <small>{formatDate(latest.observed_on)}</small>
            </div>

            <div className="mph-stat">
              <span>最新日の最低価格</span>
              <strong>{formatYen(latest.min_price_yen)}</strong>
              <small>日別集計</small>
            </div>

            <div className="mph-stat">
              <span>最新日の最高価格</span>
              <strong>{formatYen(latest.max_price_yen)}</strong>
              <small>日別集計</small>
            </div>

            <div className="mph-stat">
              <span>取得サンプル数</span>
              <strong>
                {data.sample_count.toLocaleString("ja-JP")}件
              </strong>
              <small>全観測日の合計</small>
            </div>
          </div>

          <div className="mph-chart-card">
            <div className="mph-chart-heading">
              <div>
                <h4>日別平均価格の推移</h4>
                <p>
                  {priceType === "asking"
                    ? "販売提示価格"
                    : "成約価格"}
                </p>
              </div>

              <span>単位：円</span>
            </div>

            {chart && (
              <svg
                className="mph-chart"
                viewBox={`0 0 ${chart.width} ${chart.height}`}
                role="img"
                aria-label="日別平均価格の推移グラフ"
              >
                {chart.ticks.map((tick, index) => (
                  <g key={index}>
                    <line
                      x1="78"
                      y1={tick.y}
                      x2="618"
                      y2={tick.y}
                      stroke="#e5e0d6"
                      strokeDasharray="4 4"
                    />

                    <text
                      x="68"
                      y={tick.y + 4}
                      textAnchor="end"
                      fontSize="11"
                      fill="#777"
                    >
                      {formatAxisYen(tick.value)}
                    </text>
                  </g>
                ))}

                {chart.points.length > 1 && (
                  <path
                    d={chart.path}
                    fill="none"
                    stroke="#a0804b"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {chart.points.map((point) => (
                  <circle
                    key={point.row.observed_on}
                    cx={point.x}
                    cy={point.y}
                    r="5"
                    fill="#a0804b"
                    stroke="#fff"
                    strokeWidth="2"
                  >
                    <title>
                      {formatDate(point.row.observed_on)}
                      {" : "}
                      {formatYen(point.row.avg_price_yen)}
                    </title>
                  </circle>
                ))}

                {chart.labelIndexes.map((index) => {
                  const point = chart.points[index];

                  if (!point) return null;

                  return (
                    <text
                      key={point.row.observed_on}
                      x={point.x}
                      y={235}
                      textAnchor="middle"
                      fontSize="11"
                      fill="#777"
                    >
                      {formatShortDate(point.row.observed_on)}
                    </text>
                  );
                })}
              </svg>
            )}
          </div>

          <div className="mph-note">
            <p>{data.message}</p>

            {data.history.length === 1 && (
              <p>
                現在は観測日が1日のみです。
                複数日のデータが蓄積されると、
                価格の推移を確認できます。
              </p>
            )}
          </div>
        </>
      )}

      {!loading && data && !latest && (
        <div className="mph-empty">
          <strong>価格履歴データはありません</strong>
          <p>{data.message}</p>
        </div>
      )}
    </section>
  );
}
