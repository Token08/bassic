"use client";

import { useEffect, useState } from "react";
import { calendarDraftUrl, type CalendarEventInput } from "@/lib/event-handoff";
import { useErrorFocus } from "@/lib/use-error-focus";

type CalendarEvent = CalendarEventInput & { id: string; syncKey?: string };
type State = "waiting" | "manual" | "pending" | "matched" | "review" | "read-error" | "unconfirmed";
async function request(path: string, body?: unknown) {
  const response = await fetch(path, {
    method: body === undefined ? "GET" : "POST", cache: "no-store",
    headers: { "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(10000),
  });
  const result = await response.json();
  if (!response.ok || !result.ok) throw Error(result.message || "カレンダーを確認できませんでした。");
  return result.data;
}

export function CalendarSyncStatus({ event, eventId, active, autoEligible }: {
  event: CalendarEvent; eventId?: string; active: boolean; autoEligible: boolean;
}) {
  const [state, setState] = useState<State>("waiting");
  const [attempt, setAttempt] = useState(0);
  const [retrying, setRetrying] = useState(false);
  const [canSync, setCanSync] = useState(false);
  const [error, setError] = useState("");
  const feedback = useErrorFocus<HTMLDivElement>(Boolean(error), error);
  const signature = JSON.stringify(event);
  useEffect(() => {
    if (!active) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const deadline = Date.now() + 15 * 60000;
    async function poll() {
      try {
        const result = await request("/api/calendar-status", event);
        if (stopped) return;
        if (result.state === "matched") { setState("matched"); return; }
        if (result.state === "review" && result.reason === "duplicate") { setState("review"); return; }
        if (result.state === "unconfigured") { setState("read-error"); return; }
        if (Date.now() >= deadline) { setState("unconfirmed"); return; }
        setState("pending");
      } catch {
        if (stopped) return;
        setState("read-error");
      }
      if (Date.now() < deadline) timer = setTimeout(poll, 15000);
    }
    async function start() {
      setState("waiting");
      setCanSync(false);
      if (!autoEligible) { setState("manual"); return; }
      try {
        const config = await request("/api/calendar-status");
        if (stopped) return;
        if (!config.configured) { setState("read-error"); return; }
        setCanSync(true);
        await poll();
      } catch { if (!stopped) setState("read-error"); }
    }
    void start();
    return () => { stopped = true; clearTimeout(timer); };
    // Snapshot identity changes restart verification; reads never change saved data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, active, autoEligible, attempt]);

  async function retry() {
    if (retrying || !eventId) return;
    setRetrying(true); setError("");
    try {
      await request("/api/calendar-sync", { eventId });
      setAttempt(value => value + 1);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "再反映を依頼できませんでした。"); }
    finally { setRetrying(false); }
  }
  if (!active) return <span>登録の依頼待ち</span>;

  const text: Record<State, string> = {
    waiting: "登録結果を確認します。",
    manual: "このイベントはGoogle側で追加してください。",
    pending: "Googleカレンダーに登録中です。数分かかる場合があります。",
    matched: "反映済み。予定の内容が保存したイベントと一致しました。",
    review: "同期済みの予定が重複しています。担当者に確認してください。",
    "read-error": "登録結果を確認できませんでした。イベントは保存済みです。",
    unconfirmed: "登録を確認できませんでした。内容は保存済みです。もう一度確認してください。",
  };
  const manualUrl = calendarDraftUrl(event);
  return <div className="calendar-sync-status" role="region" aria-label="Googleカレンダーの反映状況">
    <p role={state === "read-error" ? "alert" : "status"}>{text[state]}</p>
    {state === "manual" && manualUrl ? <>
      <a className="secondary-button" href={manualUrl} target="_blank" rel="noreferrer">Googleカレンダーで確認・保存</a>
      <p className="calendar-handoff-note">初回追加用です。Google側で保存先を「Bassic」に選んで保存してください。変更・中止は既存の予定を編集します。ボタンを開いただけでは保存されません。</p>
    </> : null}
    {state === "read-error" || state === "unconfirmed" ? <div className="deploy-status-actions">
      <button className="secondary-button" type="button" disabled={retrying} onClick={() => { setError(""); setAttempt(value => value + 1); }}>もう一度確認</button>
      {state === "unconfirmed" && canSync && eventId ? <button className="secondary-button" type="button" disabled={retrying} onClick={() => void retry()}>{retrying ? "依頼中…" : "カレンダーだけ再反映"}</button> : null}
    </div> : null}
    {error ? <div ref={feedback} tabIndex={-1} role="alert">{error}</div> : null}
  </div>;
}
