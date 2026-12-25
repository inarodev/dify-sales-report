/** 送信の失敗を知らせる文。なければ何も出さない */
export function ErrorText({ message }: { message: string | undefined }) {
  if (!message) return null;

  return (
    <p role="alert" className="text-destructive">
      {message}
    </p>
  );
}
