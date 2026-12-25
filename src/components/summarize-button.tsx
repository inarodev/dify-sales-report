"use client";
import { useState, useTransition } from "react";
import { summarizePreviousDay } from "@/app/(app)/manager-actions";

export function SummarizeButton({
  label,
  primary,
}: {
  label: string;
  primary: boolean;
}) {
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  return (
    <div>
      <button
        className={`button ${primary ? "button-primary" : ""}`}
        disabled={pending}
        onClick={() => {
          setMessage("");
          startTransition(async () => {
            const result = await summarizePreviousDay();
            if (!result.ok) setMessage(result.message);
          });
        }}
      >
        {pending ? "日報を読んでいます" : label}
      </button>
      {pending && (
        <p role="status" className="mt-2 text-sm text-ink-soft">
          10秒から30秒ほどかかります
        </p>
      )}
      {message && (
        <p role="alert" className="mt-2 text-danger">
          {message}
        </p>
      )}
    </div>
  );
}
