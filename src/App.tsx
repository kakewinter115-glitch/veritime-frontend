
import { useEffect, useState } from "react";

function App() {
  const [message, setMessage] = useState("読み込み中...");
  const [error, setError] = useState("");

  useEffect(() => {
    async function fetchMessage() {
      try {
        const response = await fetch(
          "http://127.0.0.1:8000/hello"
        );

        if (!response.ok) {
          throw new Error(`HTTPエラー: ${response.status}`);
        }

        const data = await response.json();
        setMessage(data.message);
      } catch (err) {
        setError("APIとの通信に失敗しました");
        console.error(err);
      }
    }

    fetchMessage();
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
