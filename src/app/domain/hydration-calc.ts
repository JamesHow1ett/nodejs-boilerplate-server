/**
 * hydration-calc.ts
 *
 * PURE module — zero I/O, zero DB, zero config imports.
 * All limits are passed in via `options`; a thin caller can forward config values.
 *
 * ## Algorithm summary
 *
 * 1. Baseline from profile
 *    - If weightKg is present: baseline = weightKg * 35 ml
 *      multiplied by activity factor (sedentary 0.9, moderate 1.0, active 1.2)
 *      and climate factor (cold 0.9, temperate 1.0, hot 1.2).
 *    - Otherwise: baseline = minDailyTargetMl (no-profile path).
 *
 * 2. effectiveTarget = clamp(max(minDailyTargetMl, baseline), 0, dailySafeMaxMl).
 *    NEVER exceeds dailySafeMaxMl.
 *
 * 3. Cross-midnight windows
 *    If sleepTime <= wakeTime (e.g. wake 22:00 sleep 06:00), the input is
 *    REJECTED with a Zod validation error. v1 does not support cross-midnight
 *    schedules. Callers must either split the window or pass a same-day pair.
 *    This is a deliberate, documented constraint — no silent misbehaviour.
 *
 * 4. Interval distribution
 *    a. Waking window length = sleepMinutes - wakeMinutes (both in minutes from 00:00).
 *    b. idealCount = floor(windowMinutes / (targetSpacingHours * 60)).
 *       Clamped so spacing between intervals ≥ minSpacingMinutes.
 *    c. Each interval's raw amount = effectiveTarget / count, rounded to
 *       roundingUnitMl. Rounding drift is reconciled by adjusting the LAST
 *       interval so Σ == effectiveTarget exactly (before per-interval clamp).
 *    d. Each interval is then clamped to perIntervalMaxMl.
 *
 * 5. Feasibility precedence (warnings, no silent violation)
 *    Priority order:
 *      P1: effectiveTarget <= dailySafeMaxMl — enforced by clamp, always satisfied.
 *      P2: no interval > perIntervalMaxMl — enforced by per-interval clamp.
 *      P3: Σ(intervals) == effectiveTarget — satisfied when feasible; if the
 *          per-interval clamp causes the sum to fall short (e.g. 4000 ml into a
 *          4-hour window at 750 ml/interval cap), a WARNING is emitted and the
 *          plan represents the best achievable distribution. The sum will be less
 *          than effectiveTarget but no rule is silently violated.
 *      P4: spacing >= minSpacingMinutes — spacing is compressed to the floor
 *          before P2/P3 are evaluated; if the window is shorter than one
 *          minSpacingMinutes slot, a WARNING is emitted and one interval is placed
 *          at wakeTime.
 */

import { z as zod } from 'zod';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const PLAN_VERSION = 1 as const;

// ---------------------------------------------------------------------------
// Input schema (Zod v4)
// ---------------------------------------------------------------------------

const HH_MM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

const timeString = zod
  .string()
  .regex(HH_MM_REGEX, 'Must be a valid time in HH:MM format (00:00–23:59)');

const ActivityLevel = zod.enum(['sedentary', 'moderate', 'active']);
const Climate = zod.enum(['temperate', 'hot', 'cold']);

const ProfileSchema = zod
  .object({
    weightKg: zod.number().positive('weightKg must be positive').optional(),
    activityLevel: ActivityLevel.optional(),
    climate: Climate.optional(),
  })
  .optional();

const OptionsSchema = zod.object({
  /** Absolute ceiling; comes from config.DAILY_SAFE_MAX_ML (default 4000). */
  dailySafeMaxMl: zod.number().positive(),
  /** Per-interval ceiling; comes from config.PER_INTERVAL_MAX_ML (default 750). */
  perIntervalMaxMl: zod.number().positive(),
  /** Round each interval amount to this unit. Default 50 ml. */
  roundingUnitMl: zod.number().positive().default(50),
  /**
   * Approximate desired gap between intervals in hours.
   * Default ≈1.75 h. Actual spacing may be larger or compressed to minSpacingMinutes.
   */
  targetSpacingHours: zod.number().positive().default(1.75),
  /** Minimum allowed gap between intervals in minutes. Default 30 min. */
  minSpacingMinutes: zod.number().positive().default(30),
});

export const HydrationPlanInputSchema = zod
  .object({
    /** User-entered daily floor in mL. Must be > 0. */
    minDailyTargetMl: zod
      .number()
      .positive('minDailyTargetMl must be greater than 0'),
    /** Optional biometric/lifestyle profile for baseline calculation. */
    profile: ProfileSchema,
    /**
     * Wake time in HH:MM (local clock). Must be strictly earlier than sleepTime.
     * Cross-midnight windows (sleep <= wake) are rejected in v1.
     */
    wakeTime: timeString,
    /**
     * Sleep time in HH:MM (local clock). Must be strictly later than wakeTime.
     * Cross-midnight windows are rejected — see module docblock.
     */
    sleepTime: timeString,
    options: OptionsSchema,
  })
  .refine(
    (d) => parseMinutes(d.wakeTime) < parseMinutes(d.sleepTime),
    {
      message:
        'sleepTime must be strictly after wakeTime on the same calendar day. ' +
        'Cross-midnight windows (e.g. wake 22:00 sleep 06:00) are not supported in v1. ' +
        'Split into two same-day windows or adjust your schedule.',
      path: ['sleepTime'],
    },
  );

export type HydrationPlanInput = zod.input<typeof HydrationPlanInputSchema>;

// ---------------------------------------------------------------------------
// Output types
// ---------------------------------------------------------------------------

export interface HydrationInterval {
  /** Local clock time in HH:MM at which this intake is scheduled. */
  timeOfDay: string;
  /** Amount to drink in mL. */
  amountMl: number;
}

export interface HydrationPlan {
  /** Final effective daily target after baseline + clamp logic. */
  effectiveTargetMl: number;
  /** Schema version for forward-compatibility. */
  planVersion: typeof PLAN_VERSION;
  intervals: HydrationInterval[];
  disclaimer: string;
  /** Present only when a feasibility constraint could not be fully satisfied. */
  warnings?: string[];
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/** Parse 'HH:MM' into minutes since midnight. */
function parseMinutes(hhmm: string): number {
  const [hh, mm] = hhmm.split(':').map(Number);
  return (hh ?? 0) * 60 + (mm ?? 0);
}

/** Format minutes-since-midnight back to 'HH:MM'. */
function formatMinutes(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60) % 24;
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Round x to the nearest multiple of unit (≥1). */
function roundTo(x: number, unit: number): number {
  return Math.round(x / unit) * unit;
}

/** Clamp value between lo and hi (inclusive). */
function clamp(value: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, value));
}

// Activity and climate multipliers
const ACTIVITY_FACTOR: Record<string, number> = {
  sedentary: 0.9,
  moderate: 1.0,
  active: 1.2,
};

const CLIMATE_FACTOR: Record<string, number> = {
  cold: 0.9,
  temperate: 1.0,
  hot: 1.2,
};

const BASE_ML_PER_KG = 35;

// ---------------------------------------------------------------------------
// Main exported function
// ---------------------------------------------------------------------------

/**
 * Compute a hydration plan from the given validated input.
 *
 * @throws {ZodError} if input fails schema validation.
 */
export function computeHydrationPlan(rawInput: HydrationPlanInput): HydrationPlan {
  // Parse + validate (throws ZodError on failure)
  const input = HydrationPlanInputSchema.parse(rawInput);

  const {
    minDailyTargetMl,
    profile,
    wakeTime,
    sleepTime,
    options: {
      dailySafeMaxMl,
      perIntervalMaxMl,
      roundingUnitMl,
      targetSpacingHours,
      minSpacingMinutes,
    },
  } = input;

  const warnings: string[] = [];

  // -------------------------------------------------------------------------
  // Step 1: Baseline from profile
  // -------------------------------------------------------------------------
  let baseline: number;

  if (profile?.weightKg !== undefined) {
    const actFactor = ACTIVITY_FACTOR[profile.activityLevel ?? 'moderate'] ?? 1.0;
    const climFactor = CLIMATE_FACTOR[profile.climate ?? 'temperate'] ?? 1.0;
    baseline = profile.weightKg * BASE_ML_PER_KG * actFactor * climFactor;
  } else {
    baseline = minDailyTargetMl;
  }

  // -------------------------------------------------------------------------
  // Step 2: Effective target — clamp within [0, dailySafeMaxMl]
  // -------------------------------------------------------------------------
  const rawTarget = Math.max(minDailyTargetMl, baseline);
  const effectiveTargetMl = clamp(rawTarget, 0, dailySafeMaxMl);

  // -------------------------------------------------------------------------
  // Step 3: Waking window (cross-midnight already rejected by schema refine)
  // -------------------------------------------------------------------------
  const wakeMinutes = parseMinutes(wakeTime);
  const sleepMinutes = parseMinutes(sleepTime);
  const windowMinutes = sleepMinutes - wakeMinutes; // always > 0 post-validation

  // -------------------------------------------------------------------------
  // Step 4: Determine interval count
  // -------------------------------------------------------------------------

  if (windowMinutes < minSpacingMinutes) {
    // Window is too short for even one gap; place single interval at wakeTime
    warnings.push(
      `Waking window (${windowMinutes} min) is shorter than minSpacingMinutes ` +
        `(${minSpacingMinutes} min). A single interval is scheduled at wakeTime.`,
    );
    const amountMl = clamp(roundTo(effectiveTargetMl, roundingUnitMl), 0, perIntervalMaxMl);
    if (amountMl < effectiveTargetMl) {
      warnings.push(
        `effectiveTarget (${effectiveTargetMl} mL) exceeds perIntervalMaxMl ` +
          `(${perIntervalMaxMl} mL) with only one interval available. ` +
          `Scheduled amount: ${amountMl} mL. Increase window or reduce target.`,
      );
    }
    return buildPlan(effectiveTargetMl, [{ timeOfDay: wakeTime, amountMl }], warnings);
  }

  // Ideal interval count from target spacing
  const targetSpacingMinutes = targetSpacingHours * 60;
  // Number of gaps = count - 1; we need (count - 1) * spacing <= windowMinutes
  // => count <= windowMinutes / spacing + 1
  // Start from ideal then apply min-spacing floor
  const idealCount = Math.max(1, Math.floor(windowMinutes / targetSpacingMinutes));

  // Maximum count allowed by minSpacingMinutes floor
  // (count - 1) * minSpacing <= windowMinutes => count <= floor(windowMinutes / minSpacing) + 1
  const maxCountByMinSpacing = Math.floor(windowMinutes / minSpacingMinutes) + 1;

  // Minimum count needed to keep each interval <= perIntervalMaxMl
  const minCountByCapacity = Math.ceil(effectiveTargetMl / perIntervalMaxMl);

  // Prefer ideal; ensure it satisfies min-spacing floor
  let count = Math.min(idealCount, maxCountByMinSpacing);

  // If we need more intervals to satisfy the per-interval cap, try to add them
  if (minCountByCapacity > count) {
    if (minCountByCapacity <= maxCountByMinSpacing) {
      count = minCountByCapacity;
    } else {
      // Cannot fit under perIntervalMaxMl even at minSpacing floor — use max and warn
      count = maxCountByMinSpacing;
      warnings.push(
        `effectiveTarget (${effectiveTargetMl} mL) cannot be fully distributed ` +
          `within the waking window while respecting both minSpacingMinutes ` +
          `(${minSpacingMinutes} min) and perIntervalMaxMl (${perIntervalMaxMl} mL). ` +
          `Using ${count} interval(s) at minimum spacing. ` +
          `Actual sum will be less than effectiveTarget.`,
      );
    }
  }

  count = Math.max(1, count);

  // -------------------------------------------------------------------------
  // Step 5: Compute interval times
  // -------------------------------------------------------------------------
  const spacingMinutes =
    count === 1 ? 0 : Math.floor(windowMinutes / (count - 1));

  // Safety: last interval must be strictly before sleepTime
  const times: number[] = [];
  for (let i = 0; i < count; i++) {
    const t = wakeMinutes + i * spacingMinutes;
    if (t < sleepMinutes) {
      times.push(t);
    }
  }
  // If all times were filtered (edge case: spacing pushed everything past sleep),
  // place a single interval at wakeTime
  if (times.length === 0) {
    times.push(wakeMinutes);
  }

  const actualCount = times.length;

  // -------------------------------------------------------------------------
  // Step 6: Distribute amounts — round, reconcile drift, clamp
  // -------------------------------------------------------------------------
  const rawPerInterval = effectiveTargetMl / actualCount;
  const roundedAmount = roundTo(rawPerInterval, roundingUnitMl);

  const amounts: number[] = new Array(actualCount).fill(roundedAmount) as number[];

  // Reconcile rounding drift: adjust the LAST interval
  const sumBeforeReconcile = roundedAmount * actualCount;
  const drift = effectiveTargetMl - sumBeforeReconcile;
  // Only reconcile if drift is a tidy multiple of roundingUnitMl (normal case)
  // Non-tidy drift (odd targets) is absorbed and generates a warning below
  const lastIdx = actualCount - 1;
  if (drift !== 0) {
    const adjusted = roundedAmount + drift;
    if (adjusted > 0) {
      amounts[lastIdx] = adjusted;
    }
    // If adjusted <= 0, leave as-is (extremely unlikely: target < roundingUnit)
  }

  // Per-interval cap
  let sumAfterClamp = 0;
  const intervals: HydrationInterval[] = times.map((t, i) => {
    const clamped = clamp(amounts[i] ?? 0, 0, perIntervalMaxMl);
    sumAfterClamp += clamped;
    return { timeOfDay: formatMinutes(t), amountMl: clamped };
  });

  // Warn if sum diverged from effectiveTarget due to cap (P3 softly violated)
  if (sumAfterClamp !== effectiveTargetMl) {
    const shortfall = effectiveTargetMl - sumAfterClamp;
    if (Math.abs(shortfall) > roundingUnitMl) {
      warnings.push(
        `Scheduled sum (${sumAfterClamp} mL) differs from effectiveTarget ` +
          `(${effectiveTargetMl} mL) by ${shortfall} mL. ` +
          `This occurs when the per-interval cap or rounding makes full ` +
          `distribution infeasible within the given window.`,
      );
    } else if (shortfall !== 0) {
      // Small rounding delta — acceptable, still warn for transparency
      warnings.push(
        `Scheduled sum (${sumAfterClamp} mL) differs from effectiveTarget ` +
          `(${effectiveTargetMl} mL) by ${shortfall} mL due to rounding.`,
      );
    }
  }

  return buildPlan(effectiveTargetMl, intervals, warnings);
}

function buildPlan(
  effectiveTargetMl: number,
  intervals: HydrationInterval[],
  warnings: string[],
): HydrationPlan {
  const plan: HydrationPlan = {
    effectiveTargetMl,
    planVersion: PLAN_VERSION,
    intervals,
    disclaimer:
      'This hydration plan is a general guideline and is not medical advice. ' +
      'Consult a healthcare professional for personalised recommendations.',
  };
  if (warnings.length > 0) {
    plan.warnings = warnings;
  }
  return plan;
}
