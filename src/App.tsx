import { useEffect, useState } from "react";
import { getHello } from "./lib/api";

function App() {
  const [message, setMessage] = useState("読み込み中...");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function fetchMessage() {
      try {
        const data = await getHello();

        if (!cancelled) {
          setMessage(data.message);
        }
      } catch (err) {
        console.error(err);

        if (!cancelled) {
          setError("APIとの通信に失敗しました");
        }
      }
    }

    void fetchMessage();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main style={{ padding: "40px" }}>
      <h1>VERITIME</h1>
      <p>高級時計専門フリマアプリ</p>

      <h2>バックエンドとの通信テスト</h2>

      {error ? (
        <p style={{ color: "red" }}>{error}</p>
      ) : (
        <p>{message}</p>
      )}
    </main>
  );
}

export default App;
