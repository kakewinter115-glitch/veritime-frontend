
import { useEffect, useMemo, useState } from "react";
import "./App.css";

type Watch = {
  id: number;
  brand: string;
  model: string;
  reference: string;
  price_yen: number;
  condition: string;
  verification_status: string;
};

const API_URL = import.meta.env.VITE_API_BASE_URL;

function App() {
  const [watches, setWatches] = useState<Watch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("default");
  const [selected, setSelected] = useState<Watch | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadWatches() {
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
  }, []);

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

  async function openDetail(id: number) {
    try {
      const response = await fetch(`${API_URL}/watches/${id}`);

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

  const formatPrice = (price: number) =>
    `¥${price.toLocaleString("ja-JP")}`;

  return (
    <div className="app">
      <header className="header">
        <div className="logo">VERITIME</div>
        <nav>
          <a href="#collection">時計を探す</a>
          <a href="#about">VERITIMEについて</a>
        </nav>
        <span className="demo-badge">DEMO</span>
      </header>

      <section className="hero">
        <div className="hero-inner">
          <p className="hero-label">THE WATCH MARKETPLACE</p>
          <h1>
            時計の価値に、
            <br />
            <span>確かな透明性を。</span>
          </h1>
          <p>
            高級時計の価値をより透明に。
            <br />
            安心と納得の取引を目指すマーケットプレイス。
          </p>
          <a href="#collection" className="hero-button">
            時計を探す →
          </a>
        </div>
        <div className="hero-symbol">V</div>
      </section>

      <main className="collection" id="collection">
        <div className="section-title">
          <p>EXPLORE COLLECTION</p>
          <h2>時計を探す</h2>
          <span>商品一覧・デモデータ</span>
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
                  className="watch-card"
                  key={watch.id}
                  onClick={() => void openDetail(watch.id)}
                >
                  <div className="watch-image">
                    <div className="watch-placeholder">⌚</div>
                    <span>IMAGE COMING SOON</span>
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

      <section className="about" id="about">
        <p>WHY VERITIME</p>
        <h2>価値を、見えるものに。</h2>
        <p>
          時計の状態、審査情報、価格の根拠を透明に。
          <br />
          売り手にも買い手にも納得できる取引を。
        </p>
        <small>
          ※ 現在はデモ版です。商品・価格・審査状況は仮の情報です。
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
              className="close-button"
              onClick={() => setSelected(null)}
              aria-label="閉じる"
            >
              ×
            </button>

            <div className="modal-image">⌚</div>

            <div className="modal-content">
              <p className="modal-brand">{selected.brand}</p>
              <h2>{selected.model}</h2>
              <p>Ref. {selected.reference}</p>

              <h3>{formatPrice(selected.price_yen)}</h3>

              <div className="detail-row">
                <span>状態</span>
                <strong>{selected.condition}</strong>
              </div>

              <div className="detail-row">
                <span>審査状況（デモ）</span>
                <strong>{selected.verification_status}</strong>
              </div>

              <p className="demo-note">
                この商品はデモ用です。実際の購入はできません。
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
