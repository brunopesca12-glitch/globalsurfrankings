"use client";

import { JudgeErrorScreen } from "@/components/JudgeErrorScreen";

export default function JudgeError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <JudgeErrorScreen error={error} reset={reset} />;
}
