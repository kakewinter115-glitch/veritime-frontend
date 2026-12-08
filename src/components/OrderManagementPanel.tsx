import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../lib/firebase";
import "./OrderManagementPanel.css";

type OrderStatus = "pending" | "accepted" | "rejected";

type Order = {
  id: number;
  watch_id: number;
  price_yen: number;
  status: OrderStatus;
  created_at: string;
};

type Watch = {
  id: number;
  brand: string;
  model: string;
  reference: string;
};

type Props = {
  apiUrl: string;
};

const statusLabels: Record<OrderStatus, string> = {
  pending: "承認待ち",
  accepted: "承認済み",
  rejected: "拒否済み",
};

function formatDate(value: string) {
  return new Date(value).toLocaleString("ja-JP", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function OrderManagementPanel({
  apiUrl,
}: Props) {
  const [received, setReceived] = useState<Order[]>([]);
  const [mine, setMine] = useState<Order[]>([]);
  const [watches, setWatches] = useState<Record<number, Watch>>({});
  const [signedIn, setSignedIn] = useState(Boolean(auth.currentUser));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busyOrderId, setBusyOrderId] = useState<number | null>(null);
  const [reload, setReload] = useState(0);

  // 注文履歴を取得
  useEffect(() => {
    let controller = new AbortController();

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      controller.abort();
      controller = new AbortController();

      const signal = controller.signal;

      setSignedIn(Boolean(user));
      setReceived([]);
      setMine([]);
      setWatches({});
      setError("");
      setMessage("");

      if (!user) {
        setLoading(false);
        return;
      }

      if (!apiUrl) {
        setError("APIの接続先が設定されていません");
        setLoading(false);
        return;
      }

      setLoading(true);

      void (async () => {
        try {
          const token = await user.getIdToken();

          const headers = {
            Authorization: `Bearer ${token}`,
          };

          const responses = await Promise.all([
            fetch(`${apiUrl}/orders/received`, {
              headers,
              signal,
            }),
            fetch(`${apiUrl}/orders/mine`, {
              headers,
              signal,
            }),
            fetch(`${apiUrl}/watches`, {
              signal,
            }),
          ]);

          for (const response of responses) {
            if (!response.ok) {
              const data = await response.json().catch(() => null);
              throw new Error(
                data?.detail ?? `HTTP ${response.status}`
              );
            }
          }

          const [receivedData, mineData, watchData] =
            await Promise.all([
              responses[0].json() as Promise<Order[]>,
              responses[1].json() as Promise<Order[]>,
              responses[2].json() as Promise<Watch[]>,
            ]);

          if (signal.aborted) return;

          const watchMap: Record<number, Watch> = {};

          for (const watch of watchData) {
            watchMap[watch.id] = watch;
          }

          setReceived(receivedData);
          setMine(mineData);
          setWatches(watchMap);

        } catch (err) {
          if (!signal.aborted) {
            setError(
              err instanceof Error
                ? err.message
                : "注文情報の取得に失敗しました"
            );
          }
        } finally {
          if (!signal.aborted) {
            setLoading(false);
          }
        }
      })();
    });

    return () => {
      controller.abort();
      unsubscribe();
    };
  }, [apiUrl, reload]);

  // 購入申し込みを承認・拒否
  async function decideOrder(
    orderId: number,
    status: "accepted" | "rejected"
  ) {
    const user = auth.currentUser;

    if (!user || !apiUrl) {
      setError("ログインまたはAPI接続を確認してください");
      return;
    }

    const action = status === "accepted" ? "承認" : "拒否";

    if (!window.confirm(
      `この購入申し込みを${action}しますか？`
    )) {
      return;
    }

    setBusyOrderId(orderId);
    setError("");
    setMessage("");

    try {
      const token = await user.getIdToken();

      const response = await fetch(
        `${apiUrl}/orders/${orderId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ status }),
        }
      );

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          data?.detail ?? `HTTP ${response.status}`
        );
      }

      setMessage(
        status === "accepted"
          ? "購入申し込みを承認しました"
          : "購入申し込みを拒否しました"
      );

      setReload((n) => n + 1);

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "注文の更新に失敗しました"
      );
    } finally {
      setBusyOrderId(null);
    }
  }

  function renderOrder(order: Order, sellerView: boolean) {
    const watch = watches[order.watch_id];

    return (
      <article className="vt-order-card" key={order.id}>
        <div className="vt-order-card-top">
          <span>ORDER #{order.id}</span>
          <span className={`vt-order-status ${order.status}`}>
            {statusLabels[order.status]}
          </span>
        </div>

        <div className="vt-order-product">
          <div>
            <small>
              {watch?.brand ?? "商品情報"}
            </small>

            <h3>
              {watch?.model ?? `商品ID ${order.watch_id}`}
            </h3>

            {watch && (
              <p>Ref. {watch.reference}</p>
            )}
          </div>

          <strong>
            ¥{order.price_yen.toLocaleString("ja-JP")}
          </strong>
        </div>

        <p className="vt-order-date">
          申し込み日時：{formatDate(order.created_at)}
        </p>

        {sellerView && order.status === "pending" && (
          <div className="vt-order-actions">
            <button
              type="button"
              className="vt-order-accept"
              disabled={busyOrderId !== null}
              onClick={() =>
                void decideOrder(order.id, "accepted")
              }
            >
              {busyOrderId === order.id
                ? "処理中..."
                : "承認する"}
            </button>

            <button
              type="button"
              className="vt-order-reject"
              disabled={busyOrderId !== null}
              onClick={() =>
                void decideOrder(order.id, "rejected")
              }
            >
              拒否する
            </button>
          </div>
        )}
      </article>
    );
  }

  return (
    <section className="vt-orders">
      <div className="vt-orders-heading">
        <div>
          <span>ORDER MANAGEMENT</span>
          <h2>注文管理</h2>
        </div>

        <button
          type="button"
          onClick={() => setReload((n) => n + 1)}
          disabled={loading}
        >
          更新
        </button>
      </div>

      {!signedIn && (
        <p>Googleログインすると注文履歴を確認できます。</p>
      )}

      {loading && (
        <p>注文情報を読み込んでいます...</p>
      )}

      {error && (
        <p className="vt-order-error" role="alert">
          {error}
        </p>
      )}

      {message && (
        <p className="vt-order-message" role="status">
          {message}
        </p>
      )}

      {signedIn && !loading && (
        <>
          <div className="vt-orders-section">
            <h3>受信した購入申し込み</h3>
            <p>あなたの商品への購入希望です。</p>

            {received.length === 0 ? (
              <p>現在、購入申し込みはありません。</p>
            ) : (
              <div className="vt-orders-grid">
                {received.map((order) =>
                  renderOrder(order, true)
                )}
              </div>
            )}
          </div>

          <div className="vt-orders-section">
            <h3>購入申し込み履歴</h3>
            <p>あなたが申し込んだ商品の状況です。</p>

            {mine.length === 0 ? (
              <p>購入申し込み履歴はありません。</p>
            ) : (
              <div className="vt-orders-grid">
                {mine.map((order) =>
                  renderOrder(order, false)
                )}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
