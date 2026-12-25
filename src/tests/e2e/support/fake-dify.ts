// E2Eで使う、Difyの代わりのサーバー。本物の実行回数を使わず、毎回同じ答えを返す。
// 失敗させたいときは、入力に「AI失敗」を入れる（まとめと準備は、/__modeで失敗に切り替える）
import { createServer, type ServerResponse } from "node:http";
import { z } from "zod";

const requestSchema = z.looseObject({
  failing: z.boolean().optional(),
  query: z.string().optional(),
  inputs: z.record(z.string(), z.string()).default({}),
});

let isFailing = false;
/** 届いた依頼の記録。テストから /__calls で見る */
let calls: { path: string; body: Record<string, unknown> }[] = [];

function sendEvents(res: ServerResponse, list: unknown[]) {
  res.writeHead(200, { "Content-Type": "text/event-stream" });
  res.end(list.map((e) => `data: ${JSON.stringify(e)}\n\n`).join(""));
}

function sendJson(res: ServerResponse, body: unknown, status = 200) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

function outputsOf(inputs: Record<string, string>) {
  if (inputs.task === "check") {
    const isMissing = inputs.reports.includes("次のアクション：（空欄）");
    return {
      check: {
        hints: isMissing
          ? [{ activity: 1, message: "次のアクションが書かれていません" }]
          : [],
      },
    };
  }
  if (inputs.task === "prep") {
    const kind = inputs.target.includes("1on1") ? "聞くこと" : "決めること";
    return {
      prep: {
        items: [
          {
            kind,
            title: `${inputs.target}の話題`,
            detail: "日報の事実",
            report_ids: [344],
          },
        ],
      },
    };
  }
  return {
    digest: {
      overall: "全体の要約の文章です。",
      members: [
        {
          name: "小池 健一",
          summary: "小池さんの要約です。",
          report_ids: [344],
        },
      ],
      recurring_topics: [],
      // 9999はない日報。画面にリンクが出ないことを確かめるため
      concerns: [
        {
          type: "先方の体制の変化",
          title: "サンプル物流の部長の異動",
          detail: "異動の話がある。",
          report_ids: [344, 9999],
        },
      ],
    },
    judgements: {
      deals: [
        {
          deal_id: "d11",
          judgement: "失注しそう",
          reason: "競合と比べられている。",
          report_ids: [342],
        },
      ],
    },
  };
}

createServer(async (req, res) => {
  let text = "";
  for await (const chunk of req) text += chunk;
  const [path] = (req.url ?? "").split("?");
  const body = requestSchema.parse(text ? JSON.parse(text) : {});
  if (path === "/__health") return sendJson(res, {});
  if (path === "/__calls") return sendJson(res, calls);
  if (path === "/__mode") {
    isFailing = body.failing === true;
    calls = [];
    return sendJson(res, {});
  }
  calls.push({ path, body });
  const shouldFail = isFailing || text.includes("AI失敗");
  if (path === "/workflows/run") {
    if (shouldFail)
      return sendJson(res, { code: "internal", message: "混雑" }, 500);
    return sendEvents(res, [
      {
        event: "workflow_finished",
        data: { status: "succeeded", outputs: outputsOf(body.inputs) },
      },
    ]);
  }
  if (path === "/chat-messages") {
    if (shouldFail)
      return sendEvents(res, [{ event: "error", message: "混雑" }]);
    return sendEvents(res, [
      {
        event: "message",
        conversation_id: "conversation-1",
        answer: `「${body.query}」への答えです`,
      },
      {
        event: "message",
        conversation_id: "conversation-1",
        answer: "【日報ID:344】。",
      },
      { event: "message_end", conversation_id: "conversation-1" },
    ]);
  }
  // ナレッジのAPI。ナレッジがないことにして、同期はすぐあきらめさせる
  return sendJson(res, { data: [], has_more: false });
}).listen(Number(process.env.FAKE_DIFY_PORT));
