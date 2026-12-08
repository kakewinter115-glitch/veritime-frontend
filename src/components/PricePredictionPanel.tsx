import { useEffect, useState } from "react";
import "./PricePredictionPanel.css";

type Props = {
  watchId: number;
  askingPriceYen: number;
  apiUrl: string;
};

type Prediction = {
  watch_id: number;
  available: boolean;
  predicted_price_yen: number | null;
  model_version: string;
  is_synthetic: boolean;
  message: string;
};

type State =
  | { status: "loading" }
  | { status: "error" }
  | { status: "success"; data: Prediction };

const yen = (value: number) =>
  `¥${value.toLocaleString("ja-JP")}`;

const signedYen = (value: number) =>
  `${value > 0 ? "+" : value < 0 ? "−" : ""}${yen(Math.abs(value))}`;

export default function PricePredictionPanel({
  watchId,
  askingPriceYen,
  apiUrl,
}: Props) {
  const [state, setState] = useState<State>({
    status: "loading",
  });

  useEffect(() => {
    const controller = new AbortController();

    async function loadPrediction() {
      try {
        if (!apiUrl) {
          throw new Error("API URL is not set");
        }

        const response = await fetch(
          `${apiUrl.replace(/\/+$/, "")}/watches/${watchId}/price-prediction`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const data: Prediction = await response.json();

        if (
          data.watch_id !== watchId ||
          data.is_synthetic !== true ||
          typeof data.available !== "boolean"
        ) {
          throw new Error("Invalid prediction response");
        }

        if (!controller.signal.aborted) {
          setState({ status: "success", data });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error(error);
          setState({ status: "error" });
        }
      }
    }

    void loadPrediction();

    return () => controller.abort();
  }, [watchId, apiUrl]);

  const data =
    state.status === "success" ? state.data : null;

  const predicted =
    data?.available &&
    typeof data.predicted_price_yen === "number" &&
    Number.isFinite(data.predicted_price_yen) &&
    data.predicted_price_yen > 0
      ? data.predicted_price_yen
      : null;

  const difference =
    predicted === null
      ? null
      : askingPriceYen - predicted;

  const maxPrice = Math.max(
    askingPriceYen,
    predicted ?? 0,
    1
  );

  return (
    <section className="xgb-panel">
      <div className="xgb-heading">
        <div>
          <p className="xgb-eyebrow">
            MACHINE LEARNING
          </p>
          <h3>AI参考価格予測</h3>
        </div>

        <span className="xgb-badge">
          EXPERIMENTAL
        </span>
      </div>

      <p className="xgb-subtitle">
        XGBoost V2｜教師あり学習
      </p>

      {state.status === "loading" && (
        <p className="xgb-note" role="status">
          AI参考価格を取得しています...
        </p>
      )}

      {state.status === "error" && (
        <p className="xgb-error" role="alert">
          現在、AI価格予測を利用できません。
        </p>
      )}

      {data && predicted === null && (
        <p className="xgb-note">
          {data.message}
        </p>
      )}

      {predicted !== null && (
        <>
          <div className="xgb-result">
            <span>実験的なAI参考価格</span>
            <strong>{yen(predicted)}</strong>
            <small>合成データによる予測</small>
          </div>

          <div className="xgb-comparison">
            {[
              {
                label: "出品価格",
                value: askingPriceYen,
                kind: "asking",
              },
              {
                label: "AI参考価格",
                value: predicted,
                kind: "prediction",
              },
            ].map((item) => (
              <div className="xgb-bar-item" key={item.kind}>
                <div className="xgb-bar-label">
                  <span>{item.label}</span>
                  <strong>{yen(item.value)}</strong>
                </div>

                <div className="xgb-bar-track">
                  <div
                    className={`xgb-bar-fill ${item.kind}`}
                    style={{
                      width: `${item.value / maxPrice * 100}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          {difference !== null && (
            <div className="xgb-difference">
              <span>出品価格 − AI参考価格</span>
              <strong>{signedYen(difference)}</strong>
            </div>
          )}

          <h4 className="xgb-feature-title">
            予測に使用した特徴量
          </h4>

          <div className="xgb-features">
            {[
              "ブランド",
              "モデル",
              "型番",
              "商品状態",
              "文字盤",
              "付属品",
            ].map((feature) => (
              <span key={feature}>{feature}</span>
            ))}
          </div>

          <p className="xgb-note">
            {data?.message}
          </p>
        </>
      )}
    </section>
  );
}
