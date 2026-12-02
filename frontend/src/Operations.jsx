import React, { useState, useEffect, useRef } from "react";
import { api } from "./auth";

const label = (s) =>
  s === "INVESTIGATION_REQUIRED"
    ? "Requires investigation"
    : s[0] + s.slice(1).toLowerCase().replaceAll("_", " ");

export function useOperations(enabled) {
  const [data, set] = useState({
    assets: [],
    alerts: [],
    tasks: [],
    history: [],
    notice: enabled ? "Loading shared records…" : "",
  });
  const sequence = useRef(0);
  async function refresh() {
    const request = ++sequence.current;
    try {
      const next = await api("operations", {
        signal: AbortSignal.timeout(12000),
      });
      for (const key of ["assets", "alerts", "tasks"])
        for (const row of next[key]) row.status = label(row.status);
      if (request === sequence.current) set({ ...next, ready: true });
    } catch {
      if (request === sequence.current)
        set((prev) => ({
          ...prev,
          notice:
            "Shared records could not refresh. Displayed values may be out of date. Retrying automatically.",
        }));
    }
  }
  useEffect(() => {
    if (!enabled) return;
    refresh();
    const timer = setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    return () => {
      sequence.current++;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [enabled]);
  return { ...data, refresh };
}

// Average the last observation per transformer within each rolling interval.
export function series(history, ids, days) {
  const end = Date.now(),
    count = days === 1 ? 24 : days,
    step = (days * 86400000) / count;
  const buckets = Array.from({ length: count }, () => new Map());
  for (const r of history) {
    const i = count - 1 - Math.floor((end - r.ms) / step);
    if (ids.has(r.asset)) buckets[i]?.set(r.asset, r.load);
  }
  return buckets.map((group, i) => ({
    label: new Date(end - (count - 1 - i) * step).toLocaleString(undefined, {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }),
    loading: group.size
      ? Number(
          ([...group.values()].reduce((a, b) => a + b, 0) / group.size).toFixed(
            3,
          ),
        )
      : null,
  }));
}

export function Legacy({ assets, tasks, open }) {
  const [old] = useState(() => {
    try {
      return Object.fromEntries(
        ["assets", "tasks", "alerts"].map((key) => [
          key,
          JSON.parse(localStorage.getItem("gp.soweto.demo.v1." + key) || "[]"),
        ]),
      );
    } catch {
      return null;
    }
  });
  if (!old || !Object.values(old).some((x) => x?.length)) return null;
  return (
    <section>
      <details>
        <summary>Review records from this browser</summary>
        <p>
          These records include examples. Save only verified transformers and
          tasks. Sample alerts and readings stay in the archive. Match the
          transformer ID before copying a task.
        </p>
        <a
          download="gridpulse-browser-archive.json"
          href={
            "data:application/json;charset=utf-8," +
            encodeURIComponent(JSON.stringify(old, null, 2))
          }
        >
          Download original browser records
        </a>
        {old.assets
          .filter(
            (a) =>
              !assets.some((b) => b.id.toLowerCase() === a.id.toLowerCase()),
          )
          .map((a) => (
            <p key={a.id}>
              {a.id} · {a.name}{" "}
              <button
                onClick={() =>
                  open({
                    kind: "asset",
                    id: a.id,
                    name: a.name,
                    zone: a.zone,
                    status: a.status,
                    type: "Transformer",
                    lat: a.lat ?? "",
                    lon: a.lon ?? "",
                    capacity: a.capacity ?? "",
                  })
                }
              >
                Review transformer
              </button>
            </p>
          ))}
        {old.tasks
          .filter(
            (t) =>
              !tasks.some((b) => b.title === t.title && b.asset === t.asset),
          )
          .map((t) => (
            <p key={t.id}>
              {t.asset} · {t.title}{" "}
              <button
                disabled={!assets.some((a) => a.id === t.asset)}
                onClick={() =>
                  open({
                    ...t,
                    id: undefined,
                    version: undefined,
                    kind: "task",
                  })
                }
              >
                Review task
              </button>
            </p>
          ))}
      </details>
    </section>
  );
}
