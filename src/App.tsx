import MyListingsPanel from "./components/MyListingsPanel";
import OrderManagementPanel from "./components/OrderManagementPanel";
import PurchaseRequestButton from "./components/PurchaseRequestButton";
import { auth } from "./lib/firebase";
import GoogleLoginPanel from "./components/GoogleLoginPanel";
import MarketSearchPanel from "./components/MarketSearchPanel";
import WatchSimilarityPanel from "./components/WatchSimilarityPanel";

import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  useRef,
} from "react";
import "./App.css";
import WatchMarketComparison from "./components/WatchMarketComparison";
import MarketPriceHistory from "./components/MarketPriceHistory";
import PricePredictionPanel from "./components/PricePredictionPanel";

import rolexSubmarinerImage from "./assets/watches/rolex-submariner.jpg";
import omegaSpeedmasterImage from "./assets/watches/omega-speedmaster.jpg";
import cartierSantosImage from "./assets/watches/cartier-santos.jpg";
import heroWatchImage from "./assets/watches/hero-watch.jpg";

type Watch = {
  id: number;
  brand: string;
  model: string;
  reference: string;
  price_yen: number;
  condition: string;
  dial?: string | null;
  case_material?: string | null;
  case_size_mm?: number | null;
  strap_material?: string | null;
  movement?: string | null;
  accessories?: string | null;
  production_year?: number | null;
  verification_status: string;
  is_demo?: boolean;
  image_url?: string | null;
};

type WatchForm = {
  brand: string;
  model: string;
  reference: string;
  price_yen: string;
  condition: string;
  dial: string;
  case_material: string;
  case_size_mm: string;
  strap_material: string;
  movement: string;
  accessories: string;
  production_year: string;
};

const API_URL = (
  import.meta.env.VITE_API_BASE_URL as string | undefined
)?.replace(/\/+$/, "");

const initialForm: WatchForm = {
  brand: "",
  model: "",
  reference: "",
  price_yen: "",
  condition: "中古・良好",
  dial: "",
  case_material: "",
  case_size_mm: "",
  strap_material: "",
  movement: "",
  accessories: "",
  production_year: "",
};

const formatPrice = (price: number) =>
  `¥${price.toLocaleString("ja-JP")}`;

// LIPSから用意した実物写真を、時計の型番に合わせて表示する。
function getWatchImage(watch: Watch): string | null {
  if (watch.image_url) {
    if (/^https?:\/\//i.test(watch.image_url)) {
      return watch.image_url;
    }

    if (API_URL) {
      return `${API_URL}${watch.image_url.startsWith("/") ? "" : "/"}${watch.image_url}`;
    }
  }

  const brand = watch.brand.trim().toUpperCase();
  const reference = watch.reference.trim().toUpperCase();

  if (brand === "ROLEX" && reference === "126610LN") {
    return rolexSubmarinerImage;
  }

  if (brand === "OMEGA" && reference === "310.30.42.50.01.001") {
    return omegaSpeedmasterImage;
  }

  if (brand === "CARTIER" && reference === "WSSA0018") {
    return cartierSantosImage;
  }

  return null;
}

function App() {
  const [watches, setWatches] = useState<Watch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("default");
  const [selected, setSelected] = useState<Watch | null>(null);

  const [form, setForm] = useState<WatchForm>(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [createdWatch, setCreatedWatch] = useState<Watch | null>(
    null
  );

  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!selectedImage) {
      setImagePreviewUrl(null);
      return;
    }

    const previewUrl = URL.createObjectURL(selectedImage);
    setImagePreviewUrl(previewUrl);

    return () => URL.revokeObjectURL(previewUrl);
  }, [selectedImage]);

  // 商品一覧をMySQL対応APIから取得
  useEffect(() => {
    const controller = new AbortController();

    async function loadWatches() {
      setLoading(true);
      setError("");

      try {
        if (!API_URL) {
          throw new Error("API URLが設定されていません");
        }

        const response = await fetch(`${API_URL}/watches`, {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const data: Watch[] = await response.json();

        if (!controller.signal.aborted) {
          setWatches(data);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          console.error(err);
          setError("商品情報の取得に失敗しました");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadWatches();

    return () => controller.abort();
  }, [reloadKey]);

  // 検索と価格順の並べ替え
  const filteredWatches = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    const result = watches.filter((watch) =>
      `${watch.brand} ${watch.model} ${watch.reference}`
        .toLowerCase()
        .includes(keyword)
    );

    if (sort === "low") {
      result.sort((a, b) => a.price_yen - b.price_yen);
    }

    if (sort === "high") {
      result.sort((a, b) => b.price_yen - a.price_yen);
    }

    return result;
  }, [watches, search, sort]);

  // 商品詳細をAPIから取得
  async function openDetail(id: number) {
    try {
      if (!API_URL) {
        throw new Error("API URLが設定されていません");
      }

      const response = await fetch(
        `${API_URL}/watches/${id}`
      );

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data: Watch = await response.json();
      setSelected(data);
    } catch (err) {
      console.error(err);
      alert("商品詳細の取得に失敗しました");
    }
  }

  // フォームの入力値を更新
  function updateForm(field: keyof WatchForm, value: string) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  // 時計をMySQLに保存
  async function submitWatch(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setSubmitError("");
    setCreatedWatch(null);

    const price = Number(form.price_yen);

    if (!Number.isSafeInteger(price) || price <= 0) {
      setSubmitError("正しい出品価格を入力してください");
      return;
    }

    if (!API_URL) {
      setSubmitError("API URLが設定されていません");
      return;
    }

    const user = auth.currentUser;

    if (!user) {
      setSubmitError("出品にはGoogleログインが必要です");
      return;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (selectedImage && !allowedTypes.includes(selectedImage.type)) {
      setSubmitError("JPEG・PNG・WebP形式の画像を選択してください");
      return;
    }

    if (selectedImage && selectedImage.size > 5 * 1024 * 1024) {
      setSubmitError("画像は5MB以下にしてください");
      return;
    }

    setSubmitting(true);

    try {
      const idToken = await user.getIdToken();

      const watchPayload = {
        brand: form.brand.trim(),
        model: form.model.trim(),
        reference: form.reference.trim(),
        price_yen: price,
        condition: form.condition,
        dial: form.dial || null,
        case_material: form.case_material || null,
        case_size_mm: form.case_size_mm
          ? Number(form.case_size_mm) : null,
        strap_material: form.strap_material || null,
        movement: form.movement || null,
        accessories: form.accessories || null,
        production_year: form.production_year
          ? Number(form.production_year) : null,
      };

      const headers: Record<string, string> = {
        Authorization: `Bearer ${idToken}`,
      };

      let endpoint = `${API_URL}/watches`;
      let body: BodyInit;

      if (selectedImage) {
        endpoint = `${API_URL}/watches/with-image`;

        const formData = new FormData();
        formData.append("data", JSON.stringify(watchPayload));
        formData.append("image", selectedImage);
        body = formData;
      } else {
        headers["Content-Type"] = "application/json";
        body = JSON.stringify(watchPayload);
      }

      const response = await fetch(endpoint, {
        method: "POST",
        headers,
        body,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        throw new Error(
          errorData?.detail || `HTTP ${response.status}`
        );
      }

      const created: Watch = await response.json();

      setCreatedWatch(created);
      setForm({ ...initialForm });
      setSelectedImage(null);

      if (imageInputRef.current) {
        imageInputRef.current.value = "";
      }

      setReloadKey((previous) => previous + 1);

    } catch (err) {
      console.error(err);
      setSubmitError(
        err instanceof Error
          ? err.message
          : "出品に失敗しました。APIとの接続を確認してください。"
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="app">
      <header className="header">
        <div className="logo">VERITIME</div>

        <nav aria-label="メインナビゲーション">
          <a href="#collection">時計を探す</a>
          <a href="#market-intelligence">AI市場分析</a>
          <a href="#sell">時計を出品する</a>
          <a href="#account">マイページ</a>
          <a href="#about">VERITIMEについて</a>
        </nav>

        <span className="demo-badge">DEMO</span>
      </header>

      <section className="hero">
        <div className="hero-visual">
          <img
            src={heroWatchImage}
            alt="VERITIMEが紹介する高級腕時計"
          />
        </div>

        <div className="hero-inner">
          <p className="hero-label">
            AI-POWERED WATCH MARKETPLACE
          </p>

          <h1>
            時計の価値に、
            <br />
            <span>確かな透明性を。</span>
          </h1>

          <p>
            AI価格予測と市場データを活用し、
            <br />
            納得できる高級時計の取引をサポートします。
          </p>

          <a href="#collection" className="hero-button">
            時計を探す →
          </a>
        </div>
      </section>

      <main className="collection" id="collection">
        <div className="section-title">
          <p>EXPLORE COLLECTION</p>
          <h2>時計を探す</h2>
          <span>掲載中の時計</span>
        </div>

        <div className="controls">
          <input
            type="search"
            value={search}
            placeholder="ブランド・モデル・型番で検索"
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="default">おすすめ順</option>
            <option value="low">価格が安い順</option>
            <option value="high">価格が高い順</option>
          </select>
        </div>

        {loading && <p>商品情報を読み込み中...</p>}

        {error && <p className="error">{error}</p>}

        {!loading && !error && (
          <>
            <p className="item-count">
              {filteredWatches.length} ITEMS FOUND
            </p>

            <div className="watch-grid">
              {filteredWatches.map((watch) => (
                <button
                  type="button"
                  className="watch-card"
                  key={watch.id}
                  onClick={() => void openDetail(watch.id)}
                >
                  <div className="watch-image">
                    {getWatchImage(watch) ? (
                      <img
                        src={getWatchImage(watch) ?? ""}
                        alt={`${watch.brand} ${watch.model}`}
                        loading="lazy"
                      />
                    ) : (
                      <div className="watch-image-fallback">
                        <span>IMAGE COMING SOON</span>
                      </div>
                    )}
                  </div>

                  <div className="watch-info">
                    <div className="watch-top">
                      <span className="watch-brand">
                        {watch.brand}
                      </span>

                      <span className="watch-status">
                        {watch.verification_status}
                      </span>
                    </div>

                    <h3>{watch.model}</h3>

                    <p className="reference">
                      Ref. {watch.reference}
                    </p>

                    <div className="watch-price-row">
                      <div>
                        <small>出品価格</small>
                        <strong>
                          {formatPrice(watch.price_yen)}
                        </strong>
                      </div>

                      <span>↗</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>

            {filteredWatches.length === 0 && (
              <p>該当する商品はありません。</p>
            )}
          </>
        )}
      </main>

      {/* 市場分析・AIレコメンド */}
      <section className="collection" id="market-intelligence">
        <div className="section-title">
          <p>MARKET INTELLIGENCE</p>
          <h2>市場を分析する</h2>
          <span>市場価格の比較とAIによる類似時計の分析</span>
        </div>

        <MarketSearchPanel />
        <WatchSimilarityPanel
          apiUrl={API_URL ?? ""}
          onSelectWatch={(watchId) => {
            const target = watches.find(
              (watch) => watch.id === watchId
            );
            if (target) {
              setSelected(target);
            }
          }}
        />
      </section>

      {/* ログイン・出品・注文管理 */}
      <section className="collection account-section" id="account">
        <div className="section-title">
          <p>VERITIME ACCOUNT</p>
          <h2>マイページ</h2>
          <span>ログイン・出品・購入申し込みを管理できます。</span>
        </div>

        <GoogleLoginPanel />
        <MyListingsPanel apiUrl={API_URL ?? ""} />
        <OrderManagementPanel apiUrl={API_URL ?? ""} />
      </section>

      {/* 時計の出品フォーム */}
      <section className="sell-section" id="sell">
        <div className="sell-container">
          <div className="section-title">
            <p>SELL YOUR WATCH</p>
            <h2>時計を出品する</h2>
            <span>
              時計の情報と希望価格を入力してください。
            </span>
          </div>

          <form
            className="sell-form"
            onSubmit={(e) => void submitWatch(e)}
          >
            
            <div className="watch-image-upload form-field-full">
              <div className="watch-image-heading">
                <span>WATCH PHOTOGRAPH</span>
                <strong>商品画像（任意）</strong>
              </div>

              {imagePreviewUrl ? (
                <div className="watch-image-preview">
                  <img
                    src={imagePreviewUrl}
                    alt="選択した時計のプレビュー"
                  />
                </div>
              ) : (
                <div className="watch-image-empty">
                  <span className="watch-image-plus">＋</span>
                  <strong>時計の写真を登録</strong>
                  <span>
                    文字盤や時計全体が分かる写真がおすすめです。
                  </span>
                </div>
              )}

              <div className="watch-image-controls">
                <input
                  ref={imageInputRef}
                  id="watch-image"
                  className="watch-image-input"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  aria-describedby="watch-image-help"
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    if (!file) return;

                    const allowed = [
                      "image/jpeg",
                      "image/png",
                      "image/webp",
                    ];

                    if (!allowed.includes(file.type)) {
                      setSubmitError(
                        "JPEG・PNG・WebP形式の画像を選択してください"
                      );
                      event.currentTarget.value = "";
                      return;
                    }

                    if (file.size > 5 * 1024 * 1024) {
                      setSubmitError("画像は5MB以下にしてください");
                      event.currentTarget.value = "";
                      return;
                    }

                    setSubmitError("");
                    setSelectedImage(file);
                  }}
                />

                <label
                  htmlFor="watch-image"
                  className="watch-image-select-button"
                >
                  写真を選択する
                </label>

                {selectedImage && (
                  <button
                    type="button"
                    className="watch-image-remove-button"
                    onClick={() => {
                      setSelectedImage(null);
                      if (imageInputRef.current) {
                        imageInputRef.current.value = "";
                      }
                    }}
                  >
                    画像を削除
                  </button>
                )}
              </div>

              <small id="watch-image-help">
                JPEG / PNG / WebP・最大5MB。
                画像なしでも出品できます。
              </small>
            </div>

<div className="form-field">
              <label htmlFor="brand">ブランド</label>
              <input
                id="brand"
                type="text"
                placeholder="例：ROLEX"
                maxLength={64}
                required
                value={form.brand}
                onChange={(e) =>
                  updateForm("brand", e.target.value)
                }
              />
            </div>

            <div className="form-field">
              <label htmlFor="model">モデル名</label>
              <input
                id="model"
                type="text"
                placeholder="例：Datejust 41"
                maxLength={128}
                required
                value={form.model}
                onChange={(e) =>
                  updateForm("model", e.target.value)
                }
              />
            </div>

            <div className="form-field">
              <label htmlFor="reference">型番</label>
              <input
                id="reference"
                type="text"
                placeholder="例：126334"
                maxLength={100}
                required
                value={form.reference}
                onChange={(e) =>
                  updateForm("reference", e.target.value)
                }
              />
            </div>

            <div className="form-field">
              <label htmlFor="condition">商品の状態</label>
              <select
                id="condition"
                value={form.condition}
                onChange={(e) =>
                  updateForm("condition", e.target.value)
                }
              >
                <option value="新品・未使用">
                  新品・未使用
                </option>
                <option value="中古・美品">
                  中古・美品
                </option>
                <option value="中古・良好">
                  中古・良好
                </option>
                <option value="中古・使用感あり">
                  中古・使用感あり
                </option>
              </select>
            </div>

            {/* GMM V2: 時計の詳細特徴量 */}
            {([
              {
                key: "dial",
                label: "文字盤の色",
                options: ["Black", "White", "Blue", "Silver", "Green", "Other"]
              },
              {
                key: "case_material",
                label: "ケース素材",
                options: ["Stainless Steel", "Yellow Gold", "Rose Gold", "Titanium", "Ceramic", "Other"]
              },
              {
                key: "strap_material",
                label: "ベルト素材",
                options: ["Stainless Steel", "Leather", "Rubber", "Fabric", "Other"]
              },
              {
                key: "movement",
                label: "ムーブメント",
                options: ["Automatic", "Manual", "Quartz", "Other"]
              },
              {
                key: "accessories",
                label: "付属品",
                options: ["箱・保証書あり", "箱のみ", "付属品なし"]
              }
            ] as const).map((field) => (
              <div className="form-field" key={field.key}>
                <label htmlFor={field.key}>{field.label}（任意）</label>
                <select
                  id={field.key}
                  value={form[field.key]}
                  onChange={(e) => updateForm(field.key, e.target.value)}
                >
                  <option value="">未指定</option>
                  {field.options.map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
              </div>
            ))}

            <div className="form-field">
              <label htmlFor="case_size_mm">ケースサイズ（mm・任意）</label>
              <input
                id="case_size_mm"
                type="number"
                min="1"
                max="100"
                step="0.1"
                placeholder="例：41"
                value={form.case_size_mm}
                onChange={(e) => updateForm("case_size_mm", e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="production_year">製造年（任意）</label>
              <input
                id="production_year"
                type="number"
                min="1800"
                max="2100"
                step="1"
                placeholder="例：2022"
                value={form.production_year}
                onChange={(e) => updateForm("production_year", e.target.value)}
              />
            </div>

            <div className="form-field form-field-full">
              <label htmlFor="price">希望出品価格（円）</label>
              <input
                id="price"
                type="number"
                min="1"
                step="1"
                required
                placeholder="例：1500000"
                value={form.price_yen}
                onChange={(e) =>
                  updateForm("price_yen", e.target.value)
                }
              />
              <small>
                出品価格は売り手が自由に決定できます。
              </small>
            </div>

            <div className="form-field-full">
              <button
                type="submit"
                className="submit-button"
                disabled={submitting}
              >
                {submitting
                  ? "登録中..."
                  : "この内容で時計を出品する →"}
              </button>
            </div>
          </form>

          {submitError && (
            <p className="submit-error" role="alert">
              {submitError}
            </p>
          )}

          {createdWatch && (
            <p className="submit-success" role="status">
              出品登録に成功しました！
              商品ID：{createdWatch.id}
              （審査状況：{createdWatch.verification_status}）
            </p>
          )}

          <p className="sell-notice">
            ※ 出品にはGoogleログインが必要です。
            現在のデモ環境では、本人確認および実物の商品審査は行っていません。
          </p>
        </div>
      </section>

      <section className="about" id="about">
        <p>WHY VERITIME</p>
        <h2>価値を、見えるものに。</h2>
        <p>
          時計の状態、審査情報、価格の根拠を透明に。
          <br />
          売り手にも買い手にも納得できる取引を。
        </p>
        <small>
          ※ 現在はデモ版です。表示商品・価格・審査状況は
          開発用の情報です。
        </small>
      </section>

      <footer className="footer">
        <span>VERITIME</span>
        <span>© 2026 VERITIME</span>
      </footer>

      {selected && (
        <div
          className="modal-overlay"
          onClick={() => setSelected(null)}
        >
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label="商品詳細"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="close-button"
              onClick={() => setSelected(null)}
              aria-label="閉じる"
            >
              ×
            </button>

            <div className="modal-image">
              {getWatchImage(selected) ? (
                <img
                  src={getWatchImage(selected) ?? ""}
                  alt={`${selected.brand} ${selected.model}`}
                />
              ) : (
                <div className="modal-image-fallback">
                  IMAGE COMING SOON
                </div>
              )}
            </div>

            <div className="modal-content">
              <p className="modal-brand">
                {selected.brand}
              </p>
              <h2>{selected.model}</h2>
              <p>Ref. {selected.reference}</p>

              <h3>{formatPrice(selected.price_yen)}</h3>

              <div className="detail-row">
                <span>状態</span>
                <strong>{selected.condition}</strong>
              </div>

              <div className="detail-row">
                <span>審査状況（デモ）</span>
                <strong>
                  {selected.verification_status}
                </strong>
              </div>

              {selected.is_demo === true && (
                <PricePredictionPanel
                  key={selected.id}
                  watchId={selected.id}
                  askingPriceYen={selected.price_yen}
                  apiUrl={API_URL ?? ""}
                />
              )}

              <PurchaseRequestButton
                key={selected.id}
                watchId={selected.id}
                isDemo={Boolean(selected.is_demo)}
                apiUrl={API_URL ?? ""}
              />

              <WatchMarketComparison
                  watchId={selected.id}
                  brand={selected.brand}
                  reference={selected.reference}
                  askingPriceYen={selected.price_yen}
                  condition={selected.condition}
                  isDemo={selected.is_demo}
                />

              <MarketPriceHistory
                brand={selected.brand}
                reference={selected.reference}
                isDemo={Boolean(selected.is_demo)}
              />


            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;