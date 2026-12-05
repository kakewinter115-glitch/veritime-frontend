
import { useEffect, useState } from "react";
import "./PriceContextPanel.css";

type PriceContext = {
  watch_id: number;
  reference: string;
  asking_price_yen: number;
  sample_count: number;
  min_price_yen: number | null;
  max_price_yen: number | null;
  avg_price_yen: number | null;
  difference_yen: number | null;
  difference_percent: number | null;
  sufficient_samples: boolean;
  is_demo: boolean;
  comparison_scope: string;
  price_type: string;
  source_names: string[];
  latest_observed_on: string | null;
  message: string;
};

type Props = {
  watchId: number;
};

const API_URL = (
  import.meta.env.VITE_API_BASE_URL as string | undefined
)?.replace(/\/+$/, "");

const yen = (value: number | null) =>
  value === null
    ? "データなし"
    : `¥${value.toLocaleString("ja-JP")}`;

export default function PriceContextPanel({ watchId }: Props) {
  const [data, setData] = useState<PriceContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadPrice() {
      setLoading(true);
      setError("");
      setData(null);

      try {
        if (!API_URL) {
          throw new Error("API URLが設定されていません");
        }

        const response = await fetch(
          `${API_URL}/watches/${watchId}/price-context`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const result: PriceContext = await response.json();

        if (!controller.signal.aborted) {
          setData(result);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          console.error(err);
          setError("価格比較情報を取得できませんでした");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadPrice();

    return () => controller.abort();
  }, [watchId]);

  return (
    <section className="price-panel">
      <h3>VERITIME 価格比較</h3>

      {loading && <p>価格情報を取得中...</p>}

      {error && (
        <p className="price-panel-error" role="alert">
          {error}
        </p>
      )}

      {!loading && data && (
        <>
          <p
            className={
              data.is_demo
                ? "price-panel-demo"
                : "price-panel-real"
            }
          >
            {data.is_demo
              ? "DEMO DATA｜架空の比較価格"
              : "REGISTERED DATA｜実際の販売提示価格"}
          </p>

          {data.sufficient_samples ? (
            <>
              <div className="price-panel-grid">
                <div>
                  <span>比較価格・最低</span>
                  <strong>{yen(data.min_price_yen)}</strong>
                </div>

                <div>
                  <span>比較価格・最高</span>
                  <strong>{yen(data.max_price_yen)}</strong>
                </div>

                <div>
                  <span>比較価格・平均</span>
                  <strong>{yen(data.avg_price_yen)}</strong>
                </div>

                <div>
                  <span>希望出品価格</span>
                  <strong>{yen(data.asking_price_yen)}</strong>
                </div>
              </div>

              <div className="price-panel-difference">
                <span>平均価格との差</span>

                <strong>
                  {data.difference_yen !== null && (
                    <>
                      {data.difference_yen > 0 ? "+" : ""}
                      {yen(data.difference_yen)}
                    </>
                  )}
                </strong>

                <span>
                  {data.difference_percent !== null && (
                    <>
                      {data.difference_percent > 0 ? "+" : ""}
                      {data.difference_percent.toFixed(1)}%
                    </>
                  )}
                </span>
              </div>

              <p className="price-panel-count">
                比較件数：{data.sample_count}件
              </p>
            </>
          ) : (
            <p className="price-panel-empty">
              比較可能な価格データが不足しています。
              現時点では価格比較を表示できません。
            </p>
          )}

          <div className="price-panel-sources">
            <h4>比較データの詳細</h4>

            <p>
              <strong>比較条件：</strong>
              {data.comparison_scope}
            </p>

            <p>
              <strong>価格の種類：</strong>
              {data.price_type === "asking"
                ? "販売提示価格（成約価格ではありません）"
                : "成約価格"}
            </p>

            <p>
              <strong>データ出典：</strong>
              {data.source_names.length > 0
                ? data.source_names.join("、")
                : "未登録"}
            </p>

            <p>
              <strong>最新データ日付：</strong>
              {data.latest_observed_on ?? "未登録"}
            </p>

            <p>
              <strong>比較件数：</strong>
              {data.sample_count}件
            </p>
          </div>

          <p className="price-panel-note">
            {data.message}
            売り手は希望価格を自由に決定できます。
            この数値は価格の強制や鑑定結果ではありません。
          </p>
        </>
      )}
    </section>
  );
}
