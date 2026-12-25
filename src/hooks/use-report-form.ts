import { useRouter } from "next/navigation";
import {
  startTransition,
  type SubmitEvent,
  useActionState,
  useRef,
  useState,
} from "react";
import { checkReportAction, saveReportAction } from "@/actions/report";
import { callAction } from "@/lib/call-action";
import type { SaveReportActionState } from "@/types/action-state";
import type { ActivityDraft, ReportDraft, ReportHint } from "@/types/report";

const EMPTY_ACTIVITY: ActivityDraft = {
  activityType: "既存フォロー",
  customerId: null,
  dealId: null,
  content: "",
  customerSaid: "",
  nextAction: "",
};

const INITIAL_STATE: SaveReportActionState = { status: "idle" };

/** 活動を変えたとき、直したとみなす入力欄 */
function changedPaths(index: number, change: Partial<ActivityDraft>): string[] {
  const names = Object.keys(change);
  // 活動の種類を変えると、訪問先が要るかどうかも変わる
  if ("activityType" in change) names.push("customerId");
  return names.map((name) => `activities.${index}.${name}`);
}

/** 日報の入力と送信。reportIdがnullなら新しい日報で、保存する前にAIのひと声を1回だけ聞く */
export function useReportForm(reportId: number | null, initial: ReportDraft) {
  const router = useRouter();
  const [reportDate, setReportDate] = useState(initial.reportDate);
  const [note, setNote] = useState(initial.note);
  const initialActivities =
    initial.activities.length > 0 ? initial.activities : [EMPTY_ACTIVITY];
  // keyは、活動を消したときにReactが残りの入力欄を取り違えないための番号
  const [activities, setActivities] = useState(() =>
    initialActivities.map((value, key) => ({ key, value })),
  );
  const nextKey = useRef(initialActivities.length);
  // nullは、まだAIに読んでもらっていない。次に押したときは、聞かずにそのまま提出する
  const [hints, setHints] = useState<ReportHint[] | null>(null);
  // 直した欄のエラーは、次に送るまで出さない
  const [fixedPaths, setFixedPaths] = useState<string[]>([]);
  const [isErrorClosed, setIsErrorClosed] = useState(false);
  const [state, formAction, isPending] = useActionState(submit, INITIAL_STATE);

  const isAsking = reportId === null && hints === null;
  const report: ReportDraft = {
    reportDate,
    note,
    activities: activities.map((activity) => activity.value),
  };

  async function submit(
    _previous: SaveReportActionState,
    formData: FormData,
  ): Promise<SaveReportActionState> {
    if (isAsking) {
      const checked = await callAction(() => checkReportAction(formData));
      if (checked.status !== "success") return checked;
      setHints(checked.hints.map((hint) => ({ ...hint, isEdited: false })));
      if (checked.hints.length > 0) return INITIAL_STATE;
    }
    const saved = await callAction(() => saveReportAction(reportId, formData));
    // 入力はstateで持ち、ページを移ると消えるので、フォームのreset()は要らない
    if (saved.status === "success") {
      router.push(`/reports/${saved.reportId}?saved=1`);
    }
    return saved;
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setFixedPaths([]);
    setIsErrorClosed(false);
    startTransition(() => formAction(formData));
  }

  function markFixed(paths: string[]) {
    setFixedPaths((current) => [...current, ...paths]);
  }

  /** 書いている途中で指摘が消えると困るので、残したまま印だけを付ける */
  function markEdited(activity: number) {
    setHints(
      (list) =>
        list?.map((hint) =>
          hint.activity === activity ? { ...hint, isEdited: true } : hint,
        ) ?? null,
    );
  }

  function changeReportDate(value: string) {
    setReportDate(value);
    markFixed(["reportDate"]);
  }

  function changeNote(value: string) {
    setNote(value);
    markFixed(["note"]);
    markEdited(0);
  }

  function changeActivity(index: number, change: Partial<ActivityDraft>) {
    setActivities((list) =>
      list.map((activity, i) =>
        i === index
          ? { ...activity, value: { ...activity.value, ...change } }
          : activity,
      ),
    );
    markFixed(changedPaths(index, change));
    markEdited(index + 1);
  }

  function addActivity() {
    const key = nextKey.current++;
    setActivities((list) => [...list, { key, value: EMPTY_ACTIVITY }]);
  }

  function removeActivity(index: number) {
    const number = index + 1;
    setActivities((list) => list.filter((_, i) => i !== index));
    // エラーは「何番目か」で覚えているので、ずれないようにすべて消す
    setIsErrorClosed(true);
    setHints(
      (list) =>
        list
          ?.filter((hint) => hint.activity !== number)
          .map((hint) =>
            hint.activity > number
              ? { ...hint, activity: hint.activity - 1 }
              : hint,
          ) ?? null,
    );
  }

  // 送信中に消さないと、同じエラーが続いたとき、2回目が読み上げられない
  const lastError =
    state.status === "error" && !isPending && !isErrorClosed
      ? state
      : undefined;
  const allFieldErrors = Object.entries(lastError?.fieldErrors ?? {});
  const fieldErrors = Object.fromEntries(
    allFieldErrors.filter(([path]) => !fixedPaths.includes(path)),
  );
  const isAllFixed =
    allFieldErrors.length > 0 && Object.keys(fieldErrors).length === 0;

  return {
    report,
    activities,
    hints: hints ?? [],
    error: isAllFixed ? undefined : lastError,
    fieldErrors,
    isAsking,
    // 保存できたあと、次の画面に移るまでの間も、もう一度押せないようにする
    isPending: isPending || state.status === "success",
    formAction,
    handleSubmit,
    changeReportDate,
    changeNote,
    changeActivity,
    addActivity,
    removeActivity,
  };
}
