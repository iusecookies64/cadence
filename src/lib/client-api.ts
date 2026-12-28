import type { QueueTopicDTO } from "./queries";
import { lumenFor } from "./progress";

export async function save<T = unknown>(
  path: string,
  body?: object,
  method: "POST" | "PATCH" | "DELETE" = "POST",
): Promise<T> {
  const response = await fetch(path, {
    method,
    ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data)
    throw new Error(data?.error || "Could not save your changes. Please try again.");
  return data;
}

export async function revise(topic: QueueTopicDTO) {
  const result = await save<{
    reviewLogId: string;
    topic: Pick<QueueTopicDTO, "stage" | "weeklyCompletedCount">;
    summary: string;
  }>(`/api/topics/${topic.id}/review`);
  const solid = result.topic.stage === "solidified";
  return {
    ...result,
    solid,
    points: topic.stage === "solidified" ? 0 : lumenFor(topic.stage, result.topic.weeklyCompletedCount),
    sound: solid
      ? ("solidify" as const)
      : topic.stage === "day0"
        ? ("revise-day0" as const)
        : topic.stage === "day3"
          ? ("revise-day3" as const)
          : ("revise-weekly" as const),
  };
}

export const undoReview = (id: string) => save(`/api/reviews/${id}/undo`);

export const errorMessage = (err: unknown) =>
  err instanceof Error ? err.message : "Could not save. Please try again.";
