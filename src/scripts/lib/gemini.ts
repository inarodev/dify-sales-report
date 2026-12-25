// GeminiのAPIを、決めた形（JSONスキーマ）の答えで呼ぶ（ダミーデータの生成と評価で使う）。dify-meeting-minutesと同じもの。
// キーは.env.localのGEMINI_API_KEY。無料枠は入力が改善に使われることがあるので、架空のデータだけを送る
const BASE = "https://generativelanguage.googleapis.com/v1beta/models";

type Options = {
  model: string;
  system: string;
  user: string;
  schema: Record<string, unknown>;
  thinkingLevel?: "minimal" | "low" | "medium" | "high";
};

/** 混雑（503）や回数の上限（429）のときは、間をあけてやり直す */
const RETRY_STATUSES = [429, 500, 503, 504];
const WAITS_MS = [5_000, 15_000, 40_000];
// 長い文章の生成は数分かかることがあるので、1回の待ち時間を長めにする
const TIMEOUT_MS = 600_000;

export async function generateJson<T>(opts: Options): Promise<T> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEYが設定されていません（.env.local）");
  const body = {
    systemInstruction: { parts: [{ text: opts.system }] },
    contents: [{ role: "user", parts: [{ text: opts.user }] }],
    generationConfig: {
      responseMimeType: "application/json",
      responseJsonSchema: opts.schema,
      ...(opts.thinkingLevel
        ? { thinkingConfig: { thinkingLevel: opts.thinkingLevel } }
        : {}),
    },
  };
  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(`${BASE}/${opts.model}:generateContent`, {
        method: "POST",
        headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      // 時間切れや通信の切断も、混雑と同じくやり直す
      if (attempt >= WAITS_MS.length) throw error;
      console.warn(
        `  Geminiに届かなかった（${(error as Error).name}）ので、${WAITS_MS[attempt]! / 1000}秒後にやり直します`,
      );
      await new Promise((r) => setTimeout(r, WAITS_MS[attempt]));
      continue;
    }
    if (res.ok) {
      const json = (await res.json()) as {
        candidates?: {
          content?: { parts?: { text?: string; thought?: boolean }[] };
        }[];
      };
      const text = (json.candidates?.[0]?.content?.parts ?? [])
        .filter((p) => !p.thought)
        .map((p) => p.text ?? "")
        .join("");
      if (!text)
        throw new Error(
          `Geminiの答えが空でした：${JSON.stringify(json).slice(0, 300)}`,
        );
      return JSON.parse(text) as T;
    }
    const detail = (await res.text()).slice(0, 300);
    if (!RETRY_STATUSES.includes(res.status) || attempt >= WAITS_MS.length) {
      throw new Error(`Geminiのエラー（${res.status}）：${detail}`);
    }
    console.warn(
      `  Geminiが${res.status}を返したので、${WAITS_MS[attempt]! / 1000}秒後にやり直します`,
    );
    await new Promise((r) => setTimeout(r, WAITS_MS[attempt]));
  }
}
