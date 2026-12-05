import { useEffect, useState } from "react";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";

import { auth } from "../lib/firebase";
import "./GoogleLoginPanel.css";

export default function GoogleLoginPanel() {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(
      auth,
      (currentUser) => {
        setUser(currentUser);
        setChecking(false);
      },
      () => {
        setError("ログイン状態を確認できませんでした");
        setChecking(false);
      }
    );

    return () => unsubscribe();
  }, []);

  async function login() {
    setError("");
    setBusy(true);

    try {
      const provider = new GoogleAuthProvider();

      await signInWithPopup(auth, provider);
    } catch (err) {
      console.error(err);
      setError(
        "Googleログインに失敗しました。" +
        "ブラウザや承認済みドメインを確認してください。"
      );
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setError("");
    setBusy(true);

    try {
      await signOut(auth);
    } catch {
      setError("ログアウトに失敗しました");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="vt-auth-panel">
      <div>
        <span className="vt-auth-label">
          VERITIME ACCOUNT
        </span>

        {checking ? (
          <p>ログイン状態を確認中...</p>
        ) : user ? (
          <>
            <h3>ログイン中</h3>
            <p>
              {user.displayName || user.email || "ユーザー"}
            </p>
          </>
        ) : (
          <>
            <h3>VERITIMEにログイン</h3>
            <p>
              Googleアカウントでログインできます。
            </p>
          </>
        )}
      </div>

      {!checking && (
        <button
          type="button"
          className="vt-auth-button"
          disabled={busy}
          onClick={() => void (user ? logout() : login())}
        >
          {busy
            ? "処理中..."
            : user
              ? "ログアウト"
              : "Googleでログイン →"}
        </button>
      )}

      {error && (
        <p className="vt-auth-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
