import MyListingActions from "./MyListingActions";
import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../lib/firebase";
import "./MyListingsPanel.css";

type Watch = {
  id: number;
  brand: string;
  model: string;
  reference: string;
  price_yen: number;
  condition: string;
  verification_status: string;
  image_url?: string | null;
};

function getWatchImageUrl(
  watch: Watch,
  apiUrl: string
): string | null {
  if (!watch.image_url) return null;

  if (/^https?:\/\//i.test(watch.image_url)) {
    return watch.image_url;
  }

  if (!apiUrl) return null;

  return `${apiUrl}${watch.image_url.startsWith("/") ? "" : "/"}${watch.image_url}`;
}

export default function MyListingsPanel({
  apiUrl,
}: {
  apiUrl: string;
}) {
  const [items, setItems] = useState<Watch[]>([]);
  const [status, setStatus] = useState("確認中");
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let controller: AbortController | null = null;

    const unsubscribe = onAuthStateChanged(
      auth,
      (user) => {
        controller?.abort();
        controller = new AbortController();
        const signal = controller.signal;

        setItems([]);
        setError("");

        if (!user) {
          setStatus("未ログイン");
          return;
        }

        setStatus("読み込み中");

        void (async () => {
          try {
            const token = await user.getIdToken();

            if (!apiUrl) {
              throw new Error("APIの接続先が未設定です");
            }

            const response = await fetch(
              `${apiUrl}/watches/mine`,
              {
                headers: {
                  Authorization: `Bearer ${token}`,
                },
                signal,
              }
            );

            if (!response.ok) {
              throw new Error(`HTTP ${response.status}`);
            }

            const data: Watch[] = await response.json();

            if (!signal.aborted) {
              setItems(data);
              setStatus("完了");
            }
          } catch (err) {
            if (!signal.aborted) {
              setError(
                err instanceof Error
                  ? err.message
                  : "取得に失敗しました"
              );
              setStatus("エラー");
            }
          }
        })();
      },
      () => {
        setError("ログイン状態を確認できません");
        setStatus("エラー");
      }
    );

    return () => {
      controller?.abort();
      unsubscribe();
    };
  }, [apiUrl, refresh]);

  return (
    <section className="vt-my-listings">
      <div className="vt-my-listings-heading">
        <div>
          <span>MY COLLECTION</span>
          <h2>マイ出品一覧</h2>
        </div>

        <button
          type="button"
          onClick={() => setRefresh((n) => n + 1)}
          disabled={status === "読み込み中"}
        >
          更新
        </button>
      </div>

      {status === "未ログイン" && (
        <p>Googleログインすると出品を確認できます。</p>
      )}

      {(status === "確認中" ||
        status === "読み込み中") && (
        <p>出品情報を確認しています...</p>
      )}

      {error && <p role="alert">{error}</p>}

      {status === "完了" && items.length === 0 && (
        <p>まだ出品した時計はありません。</p>
      )}

      {status === "完了" && (
        <div className="vt-my-listings-grid">
          {items.map((watch) => (
            <article key={watch.id}>
              {getWatchImageUrl(watch, apiUrl) && (
                <div className="vt-my-listing-image">
                  <img
                    src={getWatchImageUrl(watch, apiUrl) ?? ""}
                    alt={`${watch.brand} ${watch.model}`}
                    loading="lazy"
                  />
                </div>
              )}
              <small>{watch.brand}</small>
              <h3>{watch.model}</h3>
              <p>Ref. {watch.reference}</p>
              <strong>
                ¥{watch.price_yen.toLocaleString("ja-JP")}
              </strong>
              <p>
                {watch.condition} / {watch.verification_status}
              </p>
              <MyListingActions
                watch={watch}
                apiUrl={apiUrl}
                onChanged={() =>
                  setRefresh((n) => n + 1)
                }
              />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
