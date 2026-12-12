import { useState, type FormEvent } from "react";

type FormValues = {
  brand: string;
  condition: string;
  dial: string;
  case_material: string;
  case_size_mm: string;
  strap_material: string;
  movement: string;
  accessories: string;
  production_year: string;
};

type RecommendedWatch = {
  watch_id: number;
  brand: string;
  model: string;
  reference: string;
  price_yen: number;
  is_demo: boolean;
  similarity_score: number;
  gmm_similarity: number;
  matched_features: string[];
  different_features: string[];
};

type RecommendationResponse = {
  success: boolean;
  candidate_count: number;
  recommended_count: number;
  recommendations: RecommendedWatch[];
  message: string;
};

type Props = {
  apiUrl: string;
  onSelectWatch: (id: number) => void;
};

const initialForm: FormValues = {
  brand: "ROLEX",
  condition: "中古・良好",
  dial: "Black",
  case_material: "Stainless Steel",
  case_size_mm: "41",
  strap_material: "Stainless Steel",
  movement: "Automatic",
  accessories: "箱・保証書あり",
  production_year: "2022",
};

const selectFields = [
  {
    key: "condition",
    label: "商品の状態",
    options: [
      "新品・未使用",
      "中古・美品",
      "中古・良好",
      "中古・使用感あり",
    ],
  },
  {
    key: "dial",
    label: "文字盤",
    options: ["Black", "White", "Blue", "Silver", "Green", "Other"],
  },
  {
    key: "case_material",
    label: "ケース素材",
    options: [
      "Stainless Steel",
      "Yellow Gold",
      "Rose Gold",
      "Titanium",
      "Ceramic",
      "Other",
    ],
  },
  {
    key: "strap_material",
    label: "ベルト素材",
    options: [
      "Stainless Steel",
      "Leather",
      "Rubber",
      "Fabric",
      "Other",
    ],
  },
  {
    key: "movement",
    label: "ムーブメント",
    options: ["Automatic", "Manual", "Quartz", "Other"],
  },
  {
    key: "accessories",
    label: "付属品",
    options: ["箱・保証書あり", "箱のみ", "付属品なし"],
  },
] as const;

const featureLabels: Record<string, string> = {
  brand: "ブランド",
  condition: "商品状態",
  dial: "文字盤",
  case_material: "ケース素材",
  case_size_mm: "ケースサイズ",
  strap_material: "ベルト素材",
  movement: "ムーブメント",
  accessories: "付属品",
  production_year: "製造年",
};

const yen = (value: number) =>
  `¥${value.toLocaleString("ja-JP")}`;

export default function WatchSimilarityPanel({
  apiUrl,
  onSelectWatch,
}: Props) {
  const [form, setForm] = useState<FormValues>(initialForm);
  const [includeDemo, setIncludeDemo] = useState(true);
  const [data, setData] = useState<RecommendationResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function update(key: keyof FormValues, value: string) {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));
    setData(null);
  }

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setData(null);

    const size = Number(form.case_size_mm);
    const year = Number(form.production_year);

    if (
      !Number.isFinite(size) ||
      size <= 0 ||
      size > 100 ||
      !Number.isInteger(year) ||
      year < 1800 ||
      year > 2100
    ) {
      setError("ケースサイズと製造年を確認してください");
      return;
    }

    if (!apiUrl) {
      setError("APIの接続先が設定されていません");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `${apiUrl.replace(/\/+$/, "")}/watch-recommendations/search`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ...form,
            brand: form.brand.trim(),
            case_size_mm: size,
            production_year: year,
            include_demo: includeDemo,
          }),
        }
      );

      if (!response.ok) {
        throw new Error(`検索APIエラー: HTTP ${response.status}`);
      }

      const result: RecommendationResponse = await response.json();
      setData(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "推薦検索に失敗しました"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section id="ai-analysis" className="gmm-panel">
      <div className="gmm-panel-heading">
        <p className="gmm-kicker">VERITIME AI LAB / GMM V2</p>
        <h2>AI類似時計検索</h2>
        <p>
          希望する時計の特徴を入力すると、
          機械学習による分析から類似した出品を最大5件おすすめします。
        </p>
      </div>

      <form className="gmm-form" onSubmit={(event) => void search(event)}>
        <div className="gmm-form-grid">
          <label className="gmm-field">
            ブランド
            <input
              type="text"
              required
              maxLength={64}
              value={form.brand}
              onChange={(e) => update("brand", e.target.value)}
            />
          </label>

          {selectFields.map((field) => (
            <label className="gmm-field" key={field.key}>
              {field.label}
              <select
                value={form[field.key]}
                onChange={(e) => update(field.key, e.target.value)}
              >
                {field.options.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
          ))}

          <label className="gmm-field">
            ケースサイズ（mm）
            <input
              type="number"
              min="1"
              max="100"
              step="0.1"
              required
              value={form.case_size_mm}
              onChange={(e) => update("case_size_mm", e.target.value)}
            />
          </label>

          <label className="gmm-field">
            製造年
            <input
              type="number"
              min="1800"
              max="2100"
              step="1"
              required
              value={form.production_year}
              onChange={(e) => update("production_year", e.target.value)}
            />
          </label>
        </div>

        <label className="gmm-checkbox">
          <input
            type="checkbox"
            checked={includeDemo}
            onChange={(e) => {
              setIncludeDemo(e.target.checked);
              setData(null);
            }}
          />
          デモ商品も検索する（検証用）
        </label>

        <button className="gmm-submit" type="submit" disabled={loading}>
          {loading ? "AIが検索中..." : "AIで似た時計を探す"}
          <span>→</span>
        </button>
      </form>

      {error && (
        <p className="gmm-error" role="alert">
          {error}
        </p>
      )}

      {data && (
        <div className="gmm-results" aria-live="polite">
          <div className="gmm-results-heading">
            <div>
              <p className="gmm-kicker">YOUR MATCHES</p>
              <h3>AIおすすめ時計</h3>
            </div>
            <div className="gmm-results-count">
              <strong>{data.recommended_count}</strong>
              <span>おすすめ</span>
            </div>
          </div>

          <p className="gmm-results-meta">
            検索候補 {data.candidate_count}件
          </p>

          {data.recommendations.length === 0 && (
            <div className="gmm-empty">
              条件を比較できる出品がありません。
              現在は9項目すべて登録された商品を対象にしています。
            </div>
          )}

          <div className="gmm-recommendation-grid">
            {data.recommendations.map((watch, index) => {
              const score = Number.isFinite(watch.similarity_score)
                ? Math.min(100, Math.max(0, watch.similarity_score))
                : 0;

              return (
                <article className="gmm-watch-card" key={watch.watch_id}>
                  <div className="gmm-card-top">
                    <span className="gmm-rank">
                      RECOMMENDATION 0{index + 1}
                    </span>
                    {watch.is_demo && (
                      <span className="gmm-demo-tag">DEMO ITEM</span>
                    )}
                  </div>

                  <div className="gmm-watch-heading">
                    <p>{watch.brand}</p>
                    <h4>{watch.model}</h4>
                    <span>Ref. {watch.reference}</span>
                  </div>

                  <div className="gmm-price">
                    <span>出品価格</span>
                    <strong>{yen(watch.price_yen)}</strong>
                  </div>

                  <div className="gmm-score">
                    <div className="gmm-score-heading">
                      <span>暫定類似スコア</span>
                      <strong>
                        {score.toFixed(1)}
                        <small> / 100</small>
                      </strong>
                    </div>

                    <div
                      className="gmm-score-track"
                      role="progressbar"
                      aria-label="類似スコア"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={score}
                    >
                      <div
                        className="gmm-score-fill"
                        style={{ width: `${score}%` }}
                      />
                    </div>
                  </div>

                  <div className="gmm-feature-groups">
                    <div>
                      <p className="gmm-feature-label">MATCHED FEATURES</p>
                      <div className="gmm-feature-tags">
                        {watch.matched_features.length > 0
                          ? watch.matched_features.map((key) => (
                              <span className="gmm-feature-tag matched" key={key}>
                                {featureLabels[key] ?? key}
                              </span>
                            ))
                          : <span className="gmm-no-feature">なし</span>}
                      </div>
                    </div>

                    <div>
                      <p className="gmm-feature-label">DIFFERENT FEATURES</p>
                      <div className="gmm-feature-tags">
                        {watch.different_features.length > 0
                          ? watch.different_features.map((key) => (
                              <span className="gmm-feature-tag different" key={key}>
                                {featureLabels[key] ?? key}
                              </span>
                            ))
                          : <span className="gmm-no-feature">なし</span>}
                      </div>
                    </div>
                  </div>

                  <button
                    className="gmm-detail-button"
                    type="button"
                    onClick={() => onSelectWatch(watch.watch_id)}
                  >
                    商品詳細を見る
                    <span>→</span>
                  </button>
                </article>
              );
            })}
          </div>

          <p className="gmm-disclaimer">
            {data.message}
            推薦順位は暫定的な属性一致度70%・GMM類似度30%
            で計算しています。実市場での推薦品質は未検証です。
          </p>
        </div>
      )}
    </section>
  );
}
