"use client";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import {
  checkReport,
  type SaveResult,
  saveReport,
} from "@/app/(app)/reports/actions";
import type { Check } from "@/lib/ai/results";
import { formatDate } from "@/lib/dates";
import type { CustomerOption, DealOption } from "@/lib/db/queries";
import { ACTIVITY_TYPES, type ActivityType } from "@/lib/domain";
import {
  type ActivityInput,
  fieldErrors,
  needsCustomer,
  type ReportInput,
  reportInputSchema,
} from "@/lib/report-input";

type Props = {
  /** 書き直すときの日報のID。新しく書くときはnull */
  reportId: number | null;
  initial: ReportInput;
  maxDate: string;
  memberId: string;
  customers: CustomerOption[];
  deals: DealOption[];
};

const emptyActivity = (): ActivityInput => ({
  activityType: "既存フォロー",
  customerId: null,
  dealId: null,
  content: "",
  customerSaid: "",
  nextAction: "",
});

export function ReportForm({
  reportId,
  initial,
  maxDate,
  memberId,
  customers,
  deals,
}: Props) {
  const [reportDate, setReportDate] = useState(initial.reportDate);
  const [note, setNote] = useState(initial.note);
  // keyは、活動を消したときにReactが残りの入力欄を取り違えないための番号
  const nextKey = useRef(initial.activities.length);
  const [activities, setActivities] = useState(() =>
    (initial.activities.length > 0
      ? initial.activities
      : [emptyActivity()]
    ).map((value, key) => ({ key, value })),
  );
  const [result, setResult] = useState<SaveResult | null>(null);
  // pendingは、サーバーの保存が終わるまでtrueになる
  const [pending, startTransition] = useTransition();
  // AIのひと声。nullはまだ読んでもらっていない。1回だけ聞き、次に押したときはそのまま提出する
  const [hints, setHints] = useState<
    (Check["hints"][number] & { edited?: boolean })[] | null
  >(null);
  /** 指摘された活動（所感は0）を書き直したら、印を付ける。書いている途中で指摘が消えると困るので、残しておく */
  const markEdited = (activity: number) =>
    setHints(
      (list) =>
        list?.map((h) =>
          h.activity === activity ? { ...h, edited: true } : h,
        ) ?? null,
    );
  const errors = result?.errors ?? {};

  /** 直した欄のエラーを消す */
  const clearErrors = (...paths: string[]) =>
    setResult((r) => {
      if (!r?.errors) return r;
      const rest = Object.entries(r.errors).filter(
        ([path]) => !paths.includes(path),
      );
      return rest.length > 0
        ? { ...r, errors: Object.fromEntries(rest) }
        : null;
    });

  const update = (key: number, change: Partial<ActivityInput>) => {
    setActivities((list) =>
      list.map((a) =>
        a.key === key ? { key, value: { ...a.value, ...change } } : a,
      ),
    );
    const index = activities.findIndex((a) => a.key === key);
    markEdited(index + 1);
    // 活動の種類を変えると、訪問先が要るかどうかも変わる
    const names = Object.keys(change).flatMap((name) =>
      name === "activityType" ? [name, "customerId"] : [name],
    );
    clearErrors(...names.map((name) => `activities.${index}.${name}`));
  };

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const input = {
      reportDate,
      note,
      activities: activities.map((a) => a.value),
    };
    const parsed = reportInputSchema.safeParse(input);
    if (!parsed.success) {
      setResult({
        message: "入力を確かめてください",
        errors: fieldErrors(parsed.error),
      });
      return;
    }
    setResult(null);
    startTransition(async () => {
      if (reportId === null && hints === null) {
        const checked = await checkReport(input);
        if ("problem" in checked) return setResult(checked.problem);
        setHints(checked.hints);
        if (checked.hints.length > 0) return;
      }
      // うまくいくと日報の画面に移るので、結果が返るのは保存できなかったときだけ
      setResult(await saveReport(reportId, input));
    });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {reportId === null ? (
        <Field label="日付" error={errors.reportDate} className="max-w-48">
          {(props) => (
            <input
              {...props}
              type="date"
              max={maxDate}
              value={reportDate}
              onChange={(e) => {
                setReportDate(e.target.value);
                clearErrors("reportDate");
              }}
            />
          )}
        </Field>
      ) : (
        <p className="text-lg font-semibold">{formatDate(reportDate)}</p>
      )}

      {activities.map(({ key, value }, i) => {
        const error = (name: keyof ActivityInput) =>
          errors[`activities.${i}.${name}`];
        const dealOptions = deals.filter(
          (d) => d.customer_id === value.customerId,
        );
        return (
          <fieldset
            key={key}
            className="rounded border border-line bg-surface p-5"
          >
            <legend className="sr-only">活動{i + 1}</legend>
            <div className="mb-3 flex items-center justify-between">
              <p aria-hidden className="font-semibold">
                活動{i + 1}
              </p>
              {activities.length > 1 && (
                <button
                  type="button"
                  aria-label={`活動${i + 1}を消す`}
                  className="cursor-pointer text-sm text-danger underline underline-offset-4"
                  onClick={() => {
                    setActivities((list) => list.filter((a) => a.key !== key));
                    // エラーは「何番目か」で覚えているので、ずれないように消す
                    setResult(null);
                    setHints(
                      (list) =>
                        list
                          ?.filter((h) => h.activity !== i + 1)
                          .map((h) =>
                            h.activity > i + 1
                              ? { ...h, activity: h.activity - 1 }
                              : h,
                          ) ?? null,
                    );
                  }}
                >
                  消す
                </button>
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="活動の種類">
                {(props) => (
                  <select
                    {...props}
                    value={value.activityType}
                    onChange={(e) =>
                      update(key, {
                        activityType: e.target.value as ActivityType,
                      })
                    }
                  >
                    {ACTIVITY_TYPES.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                )}
              </Field>
              <Field
                label="訪問先"
                optional={!needsCustomer(value.activityType)}
                error={error("customerId")}
              >
                {(props) => (
                  <select
                    {...props}
                    value={value.customerId ?? ""}
                    onChange={(e) =>
                      update(key, {
                        customerId: e.target.value || null,
                        dealId: null,
                      })
                    }
                  >
                    <option value="">選んでください</option>
                    <CustomerGroup
                      label="自分の担当"
                      customers={customers.filter(
                        (c) => c.owner_id === memberId,
                      )}
                    />
                    <CustomerGroup
                      label="ほかの担当"
                      customers={customers.filter(
                        (c) => c.owner_id !== memberId,
                      )}
                    />
                  </select>
                )}
              </Field>
              <Field label="案件" optional>
                {(props) => (
                  <select
                    {...props}
                    value={value.dealId ?? ""}
                    disabled={dealOptions.length === 0}
                    onChange={(e) =>
                      update(key, { dealId: e.target.value || null })
                    }
                  >
                    <option value="">
                      {dealOptions.length === 0 ? "案件はありません" : "なし"}
                    </option>
                    {dealOptions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.kind}・{d.title}（{d.phase}）
                      </option>
                    ))}
                  </select>
                )}
              </Field>
            </div>
            <div className="mt-4 space-y-4">
              <Field label="商談内容" error={error("content")}>
                {(props) => (
                  <textarea
                    {...props}
                    rows={3}
                    value={value.content}
                    onChange={(e) => update(key, { content: e.target.value })}
                  />
                )}
              </Field>
              <Field
                label="顧客に言われたこと"
                optional
                error={error("customerSaid")}
              >
                {(props) => (
                  <textarea
                    {...props}
                    rows={2}
                    value={value.customerSaid}
                    onChange={(e) =>
                      update(key, { customerSaid: e.target.value })
                    }
                  />
                )}
              </Field>
              <Field
                label="次のアクション"
                optional
                error={error("nextAction")}
              >
                {(props) => (
                  <input
                    {...props}
                    value={value.nextAction}
                    onChange={(e) =>
                      update(key, { nextAction: e.target.value })
                    }
                  />
                )}
              </Field>
            </div>
          </fieldset>
        );
      })}

      {activities.length < 10 && (
        <button
          type="button"
          className="button"
          onClick={() =>
            setActivities((list) => [
              ...list,
              { key: ++nextKey.current, value: emptyActivity() },
            ])
          }
        >
          活動を足す
        </button>
      )}

      <Field label="所感" optional error={errors.note}>
        {(props) => (
          <textarea
            {...props}
            rows={3}
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              clearErrors("note");
              markEdited(0);
            }}
          />
        )}
      </Field>

      {hints !== null && hints.length > 0 && (
        <div role="status" className="rounded bg-voice-pale px-4 py-3">
          <p className="font-semibold text-voice-ink">
            AIからのひと声（まだ提出していません）
          </p>
          <ul className="mt-1 list-disc pl-5">
            {hints.map((h, i) => (
              <li key={i}>
                {h.activity > 0 && `活動${h.activity}：`}
                {h.message}
                {h.edited && (
                  <span className="ml-2 text-sm font-semibold text-ok">
                    書き直しました
                  </span>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm">
            書き足しても、このまま提出してもかまいません。
          </p>
        </div>
      )}
      {result && (
        <p
          role="alert"
          className="rounded bg-danger-pale px-4 py-3 text-danger"
        >
          {result.message}
          {result.existingId && (
            <Link
              href={`/reports/${result.existingId}/edit`}
              className="ml-3 underline underline-offset-4"
            >
              その日報を書き直す
            </Link>
          )}
        </p>
      )}
      <button className="button button-primary min-w-40" disabled={pending}>
        {pending
          ? reportId === null && hints === null
            ? "AIが読んでいます"
            : "保存しています"
          : reportId !== null
            ? "書き直しを保存する"
            : hints?.length
              ? "この内容で提出する"
              : "提出する"}
      </button>
    </form>
  );
}

function CustomerGroup({
  label,
  customers,
}: {
  label: string;
  customers: CustomerOption[];
}) {
  return (
    <optgroup label={label}>
      {customers.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </optgroup>
  );
}

type ControlProps = { className: string; "aria-invalid": boolean };

/** 見出し・入力欄・エラーのまとまり。入力欄はchildrenの関数で受け取り、共通の属性を渡す */
function Field(props: {
  label: string;
  optional?: boolean;
  error?: string;
  className?: string;
  children: (control: ControlProps) => React.ReactNode;
}) {
  return (
    <label className={`block ${props.className ?? ""}`}>
      <span className="mb-1 block text-sm font-semibold">
        {props.label}
        {props.optional && (
          <span className="ml-2 font-normal text-ink-soft">なくてもよい</span>
        )}
      </span>
      {props.children({
        className: "field",
        "aria-invalid": props.error !== undefined,
      })}
      {props.error && (
        <span className="mt-1 block text-sm text-danger">{props.error}</span>
      )}
    </label>
  );
}
