"use client";
import { useState, useTransition } from "react";
import { type PrepResult, prepareMeeting } from "@/app/(app)/manager-actions";
import { SourceLinks } from "@/components/source-links";

type Target = { id: string; label: string };

export function PrepPanel({ targets }: { targets: Target[] }) {
  const [target, setTarget] = useState(targets[0]!.id);
  // 作った結果は対象ごとに覚え、切り替えても消えないようにする
  const [results, setResults] = useState<Record<string, PrepResult>>({});
  const [pending, startTransition] = useTransition();
  const result = results[target];
  const label = targets.find((t) => t.id === target)!.label;

  return (
    <>
      <div className="mt-5 flex flex-wrap items-end gap-3">
        <label className="w-64">
          <span className="mb-1 block text-sm font-semibold">
            何の準備をしますか
          </span>
          <select
            className="field"
            value={target}
            disabled={pending}
            onChange={(e) => setTarget(e.target.value)}
          >
            {targets.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <button
          className="button button-primary"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const next = await prepareMeeting(target);
              setResults((all) => ({ ...all, [target]: next }));
            })
          }
        >
          {pending
            ? "日報を読んでいます"
            : result?.ok
              ? "作り直す"
              : "準備を作る"}
        </button>
        {pending && (
          <p role="status" className="py-2 text-sm text-ink-soft">
            10秒から30秒ほどかかります
          </p>
        )}
      </div>

      {result && !result.ok && (
        <p role="alert" className="mt-5 text-danger">
          {result.message}
        </p>
      )}
      {result?.ok && (
        <section className="mt-8">
          <h2 className="text-xl font-semibold">{label}</h2>
          {result.items.length === 0 && (
            <p className="mt-3">日報から挙げられる話題がありませんでした。</p>
          )}
          <ol className="mt-3 divide-y divide-line rounded border border-line bg-surface px-5">
            {result.items.map((item, i) => (
              <li
                key={i}
                className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[7rem_1fr]"
              >
                <p className="text-sm font-semibold text-navy sm:pt-0.5">
                  {item.kind}
                </p>
                <div className="min-w-0">
                  <h3 className="font-semibold">{item.title}</h3>
                  <p className="mt-1">{item.detail}</p>
                  <SourceLinks ids={item.report_ids} refs={result.refs} />
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}
