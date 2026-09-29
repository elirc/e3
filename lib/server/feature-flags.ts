import { FeatureFlag, FeatureFlagCondition, FeatureFlagVariant, Person } from "@/lib/types";
import { stableHash } from "@/lib/server/ids";
import { ApiError } from "@/lib/server/errors";

function assertValidFlag(flag: Pick<FeatureFlag, "filters" | "variants">) {
  const variantTotal = flag.variants.reduce((sum, variant) => sum + variant.rolloutPercentage, 0);
  if (variantTotal > 100) {
    throw new ApiError(400, "invalid_flag", "Variant rollout percentages cannot exceed 100.");
  }

  flag.filters.forEach((condition) => {
    if (condition.rolloutPercentage !== undefined && condition.rolloutPercentage > 100) {
      throw new ApiError(400, "invalid_flag", "Condition rollout percentages cannot exceed 100.");
    }
  });
}

function stablePercent(input: string) {
  const segment = stableHash(input).slice(0, 8);
  return parseInt(segment, 16) % 100;
}

function matchesCondition(params: {
  condition: FeatureFlagCondition;
  person?: Person;
  distinctId: string;
}) {
  const { condition, person, distinctId } = params;

  if (condition.propertyKey) {
    if (!person || person.properties[condition.propertyKey] !== condition.propertyValue) {
      return false;
    }
  }

  if (condition.rolloutPercentage === undefined) {
    return true;
  }

  return stablePercent(`${distinctId}:${condition.id}`) < condition.rolloutPercentage;
}

function assignVariant(variants: FeatureFlagVariant[], distinctId: string, key: string) {
  if (!variants.length) {
    return "control";
  }

  const bucket = stablePercent(`${key}:${distinctId}`);
  let cursor = 0;
  for (const variant of variants) {
    cursor += variant.rolloutPercentage;
    if (bucket < cursor) {
      return variant.key;
    }
  }

  return variants[0].key;
}

export function evaluateFlag(params: {
  flag: FeatureFlag;
  distinctId: string;
  person?: Person;
}) {
  assertValidFlag(params.flag);

  if (!params.flag.active) {
    return { enabled: false, variant: "control", reason: "inactive" };
  }

  if (!params.flag.filters.length) {
    return {
      enabled: true,
      variant: assignVariant(params.flag.variants, params.distinctId, params.flag.key),
      reason: "default",
    };
  }

  const matched = params.flag.filters.find((condition) =>
    matchesCondition({ condition, person: params.person, distinctId: params.distinctId }),
  );

  if (!matched) {
    return { enabled: false, variant: "control", reason: "no_match" };
  }

  return {
    enabled: true,
    variant: matched.variantKey || assignVariant(params.flag.variants, params.distinctId, params.flag.key),
    reason: "matched_rule",
  };
}
