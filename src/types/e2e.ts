/** 捕まえた、Server Actionのリクエスト */
export type CapturedAction = {
  url: string;
  headers: Record<string, string>;
  body: string;
};
