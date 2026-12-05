import { useState, type FormEvent } from "react";
import { auth } from "../lib/firebase";
import "./MyListingActions.css";

type Watch = {
  id: number;
  brand: string;
  model: string;
  reference: string;
  price_yen: number;
  condition: string;
};

type EditForm = {
  brand: string;
  model: string;
  reference: string;
  price_yen: string;
  condition: string;
};

const fields: {
  key: keyof EditForm;
  label: string;
  type?: string;
}[] = [
  { key: "brand", label: "ブランド" },
  { key: "model", label: "モデル名" },
  { key: "reference", label: "型番" },
  { key: "price_yen", label: "出品価格（円）", type: "number" },
  { key: "condition", label: "状態" },
];

function makeForm(watch: Watch): EditForm {
  return {
    brand: watch.brand,
    model: watch.model,
    reference: watch.reference,
    price_yen: String(watch.price_yen),
    condition: watch.condition,
  };
}

export default function MyListingActions({
  watch,
  apiUrl,
  onChanged,
}: {
  watch: Watch;
  apiUrl: string;
  onChanged: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<EditForm>(
    () => makeForm(watch)
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function getToken() {
    const user = auth.currentUser;

    if (!user) {
      throw new Error("Googleログインが必要です");
    }

    if (!apiUrl) {
      throw new Error("APIの接続先が未設定です");
    }

    return user.getIdToken();
  }

  function beginEdit() {
    setForm(makeForm(watch));
    setError("");
    setEditing(true);
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    setError("");

    const price = Number(form.price_yen);

    if (!Number.isSafeInteger(price) || price <= 0) {
      setError("価格には1円以上の整数を入力してください");
      return;
    }

    if (
      !form.brand.trim() ||
      !form.model.trim() ||
      !form.reference.trim() ||
      !form.condition.trim()
    ) {
      setError("すべての項目を入力してください");
      return;
    }

    setBusy(true);

    try {
      const token = await getToken();

      const response = await fetch(
        `${apiUrl}/watches/${watch.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            brand: form.brand.trim(),
            model: form.model.trim(),
            reference: form.reference.trim(),
            price_yen: price,
            condition: form.condition.trim(),
          }),
        }
      );

      if (!response.ok) {
        throw new Error(
          `出品の編集に失敗しました（HTTP ${response.status}）`
        );
      }

      setEditing(false);
      onChanged();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "出品の編集に失敗しました"
      );
    } finally {
      setBusy(false);
    }
  }

  async function deleteListing() {
    if (busy) return;

    const confirmed = window.confirm(
      `「${watch.brand} ${watch.model}」を削除します。\n` +
      "この操作は取り消せません。\n\n" +
      "本当に削除しますか？"
    );

    if (!confirmed) return;

    setError("");
    setBusy(true);

    try {
      const token = await getToken();

      const response = await fetch(
        `${apiUrl}/watches/${watch.id}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error(
          `削除に失敗しました（HTTP ${response.status}）`
        );
      }

      onChanged();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "削除に失敗しました"
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="vt-listing-actions">
      <div className="vt-listing-action-buttons">
        <button
          type="button"
          onClick={beginEdit}
          disabled={busy}
        >
          編集
        </button>

        <button
          type="button"
          className="vt-listing-delete"
          onClick={() => void deleteListing()}
          disabled={busy}
        >
          削除
        </button>
      </div>

      {editing && (
        <form
          className="vt-listing-edit-form"
          onSubmit={(event) => void saveEdit(event)}
        >
          {fields.map((field) => (
            <label key={field.key}>
              {field.label}
              <input
                type={field.type || "text"}
                min={field.type === "number" ? 1 : undefined}
                step={field.type === "number" ? 1 : undefined}
                value={form[field.key]}
                disabled={busy}
                required
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    [field.key]: event.target.value,
                  }))
                }
              />
            </label>
          ))}

          <div className="vt-listing-action-buttons">
            <button type="submit" disabled={busy}>
              {busy ? "保存中..." : "変更を保存"}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => setEditing(false)}
            >
              キャンセル
            </button>
          </div>
        </form>
      )}

      {error && (
        <p className="vt-listing-action-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
