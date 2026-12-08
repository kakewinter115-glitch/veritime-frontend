import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../lib/firebase";

type Props = {
  watchId: number;
  isDemo: boolean;
  apiUrl: string;
};

export default function PurchaseRequestButton({
  watchId,
  isDemo,
  apiUrl,
}: Props) {
  const [signedIn, setSignedIn] = useState(
    Boolean(auth.currentUser)
  );
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    return onAuthStateChanged(auth, (user) => {
      setSignedIn(Boolean(user));
    });
  }, []);

  async function requestPurchase() {
    if (!apiUrl) {
      setError("APIの接続先が未設定です");
      return;
    }

    const user = auth.currentUser;
    if (!user) {
      setError("Googleログインが必要です");
      return;
    }

    if (!window.confirm(
      "購入申し込みを送信します。実際の決済は発生しません。よろしいですか？"
    )) {
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const token = await user.getIdToken();
      const response = await fetch(`${apiUrl}/orders`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ watch_id: watchId }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          typeof data?.detail === "string"
            ? data.detail
            : `申し込みに失敗しました（HTTP ${response.status}）`
        );
      }

      setSuccess(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "申し込みに失敗しました"
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (isDemo) {
    return (
      <p className="demo-note">
        デモ商品です。購入申し込みはできません。
      </p>
    );
  }

  return (
    <div style={{ marginTop: 24 }}>
      <button
        type="button"
        className="submit-button"
        disabled={!signedIn || submitting || success}
        onClick={() => void requestPurchase()}
      >
        {success
          ? "購入申し込み済み"
          : submitting
            ? "送信中..."
            : "購入を申し込む"}
      </button>

      {!signedIn && (
        <p className="demo-note">
          申し込みにはGoogleログインが必要です。
        </p>
      )}

      {success && (
        <p role="status">
          購入申し込みを受け付けました。売り手の回答をお待ちください。
        </p>
      )}

      {error && <p role="alert" className="error">{error}</p>}

      <p className="demo-note">
        この機能は購入申し込みのみです。
        決済・商品の発送は行いません。
      </p>
    </div>
  );
}
