import type { CandidateProfile, FieldDescriptor, FillPlan, PlatformId, PlanItem } from "../shared/types";
import { buildPlanItem } from "./matcher";

export function createFillPlan(fields: FieldDescriptor[], profile: CandidateProfile, platform: PlatformId): FillPlan {
  const items = fields
    .filter((field) => !field.disabled)
    .map((field) => buildPlanItem(field, profile))
    .sort(comparePlanItems);

  return {
    platform,
    createdAt: new Date().toISOString(),
    fields,
    items,
    summary: {
      total: items.length,
      fillable: items.filter((item) => item.action === "fill").length,
      review: items.filter((item) => item.action === "review").length,
      unsupported: items.filter((item) => item.action === "unsupported").length,
      skipped: items.filter((item) => item.action === "skip").length,
      sensitive: items.filter((item) => item.sensitive).length
    }
  };
}

function comparePlanItems(left: PlanItem, right: PlanItem): number {
  if (left.required !== right.required) return left.required ? -1 : 1;
  if (left.action !== right.action) return actionRank(left.action) - actionRank(right.action);
  return right.score - left.score;
}

function actionRank(action: PlanItem["action"]): number {
  switch (action) {
    case "fill":
      return 0;
    case "review":
      return 1;
    case "unsupported":
      return 2;
    case "skip":
      return 3;
  }
}
