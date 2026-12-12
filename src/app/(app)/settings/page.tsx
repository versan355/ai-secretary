"use client";

import { useEffect, useState } from "react";
import { KeyRound, ShieldCheck } from "lucide-react";

interface Me { id: number; email: string; created_at: string; has_openai_key: boolean; openai_key_masked: string | null }

export default function SettingsPage() {
  const [me, setMe] = useState<Me | null>(null);
  const [key, setKey] = useState("");
  const [keyMsg, setKeyMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busyKey, setBusyKey] = useState(false);

  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [newPw2, setNewPw2] = useState("");
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busyPw, setBusyPw] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then(setMe);
  }, []);

  const saveKey = async (verify: boolean) => {
    setBusyKey(true);
    setKeyMsg(null);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ openai_key: key, verify }),
      });
      const data = await res.json();
      setKeyMsg({ ok: res.ok && data.ok !== false, text: data.message || data.error || "Готово" });
      if (!verify && res.ok) {
        const meRes = await fetch("/api/auth/me");
        setMe(await meRes.json());
        setKey("");
      }
    } finally {
      setBusyKey(false);
    }
  };

  const changePassword = async () => {
    if (newPw !== newPw2) { setPwMsg({ ok: false, text: "Пароли не совпадают" }); return; }
    setBusyPw(true);
    setPwMsg(null);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ current_password: curPw, new_password: newPw }),
      });
      const data = await res.json();
      setPwMsg({ ok: res.ok, text: data.message || data.error || "Готово" });
      if (res.ok) { setCurPw(""); setNewPw(""); setNewPw2(""); }
    } finally {
      setBusyPw(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-8 py-7">
      <div className="text-[22px] font-bold tracking-tight mb-1">Настройки</div>
      <div className="text-[13px] text-text-3 mb-6">Ключ OpenAI, пароль и данные аккаунта</div>

      <div className="flex flex-col gap-5 max-w-2xl">
        <div className="card px-7 py-6">
          <div className="flex items-center gap-3 mb-1">
            <div className="w-[34px] h-[34px] rounded-[10px] bg-lavender-bg text-primary flex items-center justify-center">
              <KeyRound size={18} />
            </div>
            <div className="text-[16px] font-bold">Ключ OpenAI</div>
          </div>
          <p className="text-[13px] text-text-3 mb-4">
            Нужен для транскрипции (Whisper) и анализа встреч. Ключ хранится только в локальной базе этого компьютера.
            Получить: platform.openai.com → API keys.
          </p>
          <div className="flex items-center gap-3">
            <input
              className="input flex-1"
              type="password"
              placeholder={me?.openai_key_masked || "sk-…"}
              value={key}
              onChange={(e) => setKey(e.target.value)}
            />
            <button className="btn-primary" onClick={() => saveKey(false)} disabled={busyKey}>
              {busyKey ? "…" : "Сохранить"}
            </button>
            <button className="btn-outline" onClick={() => saveKey(true)} disabled={busyKey || !key}>
              Проверить
            </button>
          </div>
          {me?.has_openai_key && !key && (
            <div className="text-[13px] text-ok mt-3 flex items-center gap-1.5">
              <ShieldCheck size={15} /> Ключ сохранён ({me.openai_key_masked})
            </div>
          )}
          {keyMsg && (
            <div className={`text-sm mt-3 rounded-xl px-4 py-2.5 ${keyMsg.ok ? "text-ok bg-ok-bg" : "text-danger bg-danger-bg"}`}>
              {keyMsg.text}
            </div>
          )}
        </div>

        <div className="card px-7 py-6">
          <div className="text-[16px] font-bold mb-4">Смена пароля</div>
          <div className="flex flex-col gap-3">
            <input className="input" type="password" placeholder="Текущий пароль" value={curPw} onChange={(e) => setCurPw(e.target.value)} />
            <input className="input" type="password" placeholder="Новый пароль (от 6 символов)" value={newPw} onChange={(e) => setNewPw(e.target.value)} />
            <input className="input" type="password" placeholder="Повторите новый пароль" value={newPw2} onChange={(e) => setNewPw2(e.target.value)} />
            {pwMsg && (
              <div className={`text-sm rounded-xl px-4 py-2.5 ${pwMsg.ok ? "text-ok bg-ok-bg" : "text-danger bg-danger-bg"}`}>
                {pwMsg.text}
              </div>
            )}
            <button className="btn-primary self-start" onClick={changePassword} disabled={busyPw}>
              {busyPw ? "Сохраняем…" : "Изменить пароль"}
            </button>
          </div>
        </div>

        <div className="card px-7 py-6">
          <div className="text-[16px] font-bold mb-3">Аккаунт</div>
          <div className="text-[14px] text-text-2">
            E-mail: <b className="text-ink-2">{me?.email || "…"}</b>
          </div>
          <div className="text-[14px] text-text-2 mt-1">Регистрация: {me?.created_at || "…"}</div>
        </div>
      </div>
    </div>
  );
}
