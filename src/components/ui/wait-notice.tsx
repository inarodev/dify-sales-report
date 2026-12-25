/** AIの答えを待つ間に出す、かかる時間の目安 */
export function WaitNotice() {
  return (
    <p role="status" className="text-sm text-muted-foreground">
      10秒から30秒ほどかかります
    </p>
  );
}
