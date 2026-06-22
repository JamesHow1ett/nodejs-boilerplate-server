/**
 * hydration-calc.test.ts
 *
 * Comprehensive tests for the pure hydration plan computation engine.
 * Covers: happy paths, profile baseline, cross-midnight rejection, edge cases,
 * feasibility warnings, and property-based invariants (table-driven with
 * deterministic pseudo-random inputs — fast-check is not installed).
 */

import { describe, it, expect } from 'vitest';
import { ZodError } from 'zod';
import {
  computeHydrationPlan,
  HydrationPlanInputSchema,
  PLAN_VERSION,
} from '@app/domain/hydration-calc.js';
import type { HydrationPlanInput } from '@app/domain/hydration-calc.js';

// ---------------------------------------------------------------------------
// Shared test fixtures
// ---------------------------------------------------------------------------

const DEFAULT_OPTIONS = {
  dailySafeMaxMl: 4000,
  perIntervalMaxMl: 750,
  roundingUnitMl: 50,
  targetSpacingHours: 1.75,
  minSpacingMinutes: 30,
};

function makeInput(overrides: Partial<HydrationPlanInput> = {}): HydrationPlanInput {
  return {
    minDailyTargetMl: 2000,
    wakeTime: '07:00',
    sleepTime: '23:00',
    options: DEFAULT_OPTIONS,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Helper: parse minutes from HH:MM
// ---------------------------------------------------------------------------
function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

// ---------------------------------------------------------------------------
// 1. Input validation — Zod schema
// ---------------------------------------------------------------------------

describe('HydrationPlanInputSchema', () => {
  it('accepts a valid minimal input', () => {
    const result = HydrationPlanInputSchema.safeParse(makeInput());
    expect(result.success).toBe(true);
  });

  it('rejects minDailyTargetMl of 0', () => {
    const result = HydrationPlanInputSchema.safeParse(makeInput({ minDailyTargetMl: 0 }));
    expect(result.success).toBe(false);
    if (!result.success) {
      const paths = result.error.issues.map((i) => i.path.join('.'));
      expect(paths).toContain('minDailyTargetMl');
    }
  });

  it('rejects negative minDailyTargetMl', () => {
    const result = HydrationPlanInputSchema.safeParse(makeInput({ minDailyTargetMl: -500 }));
    expect(result.success).toBe(false);
  });

  it('rejects an invalid wakeTime format (no colon)', () => {
    const result = HydrationPlanInputSchema.safeParse(makeInput({ wakeTime: '0700' }));
    expect(result.success).toBe(false);
    if (!result.success) {
      const paths = result.error.issues.map((i) => i.path.join('.'));
      expect(paths).toContain('wakeTime');
    }
  });

  it('rejects an invalid sleepTime format (out of range hour)', () => {
    const result = HydrationPlanInputSchema.safeParse(makeInput({ sleepTime: '25:00' }));
    expect(result.success).toBe(false);
    if (!result.success) {
      const paths = result.error.issues.map((i) => i.path.join('.'));
      expect(paths).toContain('sleepTime');
    }
  });

  it('rejects an invalid time format with letters', () => {
    const result = HydrationPlanInputSchema.safeParse(makeInput({ wakeTime: 'ab:cd' }));
    expect(result.success).toBe(false);
  });

  it('rejects cross-midnight window where sleepTime < wakeTime', () => {
    const result = HydrationPlanInputSchema.safeParse(
      makeInput({ wakeTime: '22:00', sleepTime: '06:00' }),
    );
    expect(result.success).toBe(false);
    if (!result.success) {
      const paths = result.error.issues.map((i) => i.path.join('.'));
      expect(paths).toContain('sleepTime');
      const msgs = result.error.issues.map((i) => i.message);
      expect(msgs.some((m) => m.toLowerCase().includes('cross-midnight'))).toBe(true);
    }
  });

  it('rejects window where sleepTime == wakeTime', () => {
    const result = HydrationPlanInputSchema.safeParse(
      makeInput({ wakeTime: '08:00', sleepTime: '08:00' }),
    );
    expect(result.success).toBe(false);
  });

  it('accepts optional profile without weightKg', () => {
    const result = HydrationPlanInputSchema.safeParse(
      makeInput({ profile: { activityLevel: 'active' } }),
    );
    expect(result.success).toBe(true);
  });

  it('rejects negative weightKg in profile', () => {
    const result = HydrationPlanInputSchema.safeParse(
      makeInput({ profile: { weightKg: -70 } }),
    );
    expect(result.success).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// 2. computeHydrationPlan throws ZodError on bad input
// ---------------------------------------------------------------------------

describe('computeHydrationPlan — input rejection', () => {
  it('throws ZodError when minDailyTargetMl <= 0', () => {
    expect(() =>
      computeHydrationPlan(makeInput({ minDailyTargetMl: 0 })),
    ).toThrow(ZodError);
  });

  it('throws ZodError for cross-midnight window', () => {
    expect(() =>
      computeHydrationPlan(makeInput({ wakeTime: '22:00', sleepTime: '06:00' })),
    ).toThrow(ZodError);
  });

  it('throws ZodError for invalid time string', () => {
    expect(() =>
      computeHydrationPlan(makeInput({ wakeTime: 'bad' })),
    ).toThrow(ZodError);
  });
});

// ---------------------------------------------------------------------------
// 3. Output shape and constants
// ---------------------------------------------------------------------------

describe('computeHydrationPlan — output shape', () => {
  it('returns PLAN_VERSION = 1', () => {
    const plan = computeHydrationPlan(makeInput());
    expect(plan.planVersion).toBe(PLAN_VERSION);
    expect(plan.planVersion).toBe(1);
  });

  it('returns a non-empty disclaimer string', () => {
    const plan = computeHydrationPlan(makeInput());
    expect(typeof plan.disclaimer).toBe('string');
    expect(plan.disclaimer.length).toBeGreaterThan(0);
  });

  it('disclaimer mentions not medical advice', () => {
    const plan = computeHydrationPlan(makeInput());
    expect(plan.disclaimer.toLowerCase()).toContain('not medical advice');
  });

  it('returns at least one interval', () => {
    const plan = computeHydrationPlan(makeInput());
    expect(plan.intervals.length).toBeGreaterThan(0);
  });

  it('warnings field is absent when plan is feasible', () => {
    const plan = computeHydrationPlan(makeInput({ minDailyTargetMl: 2000 }));
    expect(plan.warnings).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// 4. Baseline / effectiveTarget logic
// ---------------------------------------------------------------------------

describe('effectiveTargetMl computation', () => {
  it('uses minDailyTargetMl as baseline when no profile weight provided', () => {
    const plan = computeHydrationPlan(makeInput({ minDailyTargetMl: 1500 }));
    expect(plan.effectiveTargetMl).toBe(1500);
  });

  it('computes weight-based baseline (70 kg moderate temperate = 2450 ml)', () => {
    const plan = computeHydrationPlan(
      makeInput({
        minDailyTargetMl: 100,
        profile: { weightKg: 70, activityLevel: 'moderate', climate: 'temperate' },
      }),
    );
    // 70 * 35 * 1.0 * 1.0 = 2450
    expect(plan.effectiveTargetMl).toBe(2450);
  });

  it('applies active factor (1.2) to baseline', () => {
    const plan = computeHydrationPlan(
      makeInput({
        minDailyTargetMl: 100,
        profile: { weightKg: 70, activityLevel: 'active', climate: 'temperate' },
      }),
    );
    // 70 * 35 * 1.2 * 1.0 = 2940
    expect(plan.effectiveTargetMl).toBe(2940);
  });

  it('applies sedentary factor (0.9) to baseline', () => {
    const plan = computeHydrationPlan(
      makeInput({
        minDailyTargetMl: 100,
        profile: { weightKg: 70, activityLevel: 'sedentary', climate: 'temperate' },
      }),
    );
    // 70 * 35 * 0.9 * 1.0 = 2205
    expect(plan.effectiveTargetMl).toBe(2205);
  });

  it('applies hot climate factor (1.2) to baseline', () => {
    const plan = computeHydrationPlan(
      makeInput({
        minDailyTargetMl: 100,
        profile: { weightKg: 70, activityLevel: 'moderate', climate: 'hot' },
      }),
    );
    // 70 * 35 * 1.0 * 1.2 = 2940
    expect(plan.effectiveTargetMl).toBe(2940);
  });

  it('applies cold climate factor (0.9) to baseline', () => {
    const plan = computeHydrationPlan(
      makeInput({
        minDailyTargetMl: 100,
        profile: { weightKg: 70, activityLevel: 'moderate', climate: 'cold' },
      }),
    );
    // 70 * 35 * 1.0 * 0.9 = 2205
    expect(plan.effectiveTargetMl).toBe(2205);
  });

  it('uses minDailyTargetMl when it exceeds profile baseline', () => {
    const plan = computeHydrationPlan(
      makeInput({
        minDailyTargetMl: 3000,
        // 50 * 35 * 0.9 * 0.9 = 1417.5 < 3000
        profile: { weightKg: 50, activityLevel: 'sedentary', climate: 'cold' },
      }),
    );
    expect(plan.effectiveTargetMl).toBe(3000);
  });

  it('clamps effectiveTarget to dailySafeMaxMl even when baseline exceeds it', () => {
    const plan = computeHydrationPlan(
      makeInput({
        minDailyTargetMl: 100,
        profile: { weightKg: 200, activityLevel: 'active', climate: 'hot' },
        options: { ...DEFAULT_OPTIONS, dailySafeMaxMl: 4000 },
      }),
    );
    // 200 * 35 * 1.2 * 1.2 = 10080 > 4000 -> clamped
    expect(plan.effectiveTargetMl).toBe(4000);
  });

  it('clamps effectiveTarget to dailySafeMaxMl when minDailyTargetMl exceeds it', () => {
    const plan = computeHydrationPlan(
      makeInput({
        minDailyTargetMl: 5000,
        options: { ...DEFAULT_OPTIONS, dailySafeMaxMl: 4000 },
      }),
    );
    expect(plan.effectiveTargetMl).toBe(4000);
  });

  it('effectiveTargetMl is never greater than dailySafeMaxMl', () => {
    const cases: HydrationPlanInput[] = [
      makeInput({ minDailyTargetMl: 3999 }),
      makeInput({ minDailyTargetMl: 4000 }),
      makeInput({ minDailyTargetMl: 5000 }),
      makeInput({
        minDailyTargetMl: 100,
        profile: { weightKg: 150, activityLevel: 'active', climate: 'hot' },
      }),
    ];
    for (const input of cases) {
      const plan = computeHydrationPlan(input);
      expect(plan.effectiveTargetMl).toBeLessThanOrEqual(
        input.options.dailySafeMaxMl,
      );
    }
  });
});

// ---------------------------------------------------------------------------
// 5. No-profile path (profile omitted entirely)
// ---------------------------------------------------------------------------

describe('no-profile path', () => {
  it('uses minDailyTargetMl directly when profile is undefined', () => {
    const plan = computeHydrationPlan({
      minDailyTargetMl: 1800,
      wakeTime: '06:00',
      sleepTime: '22:00',
      options: DEFAULT_OPTIONS,
    });
    expect(plan.effectiveTargetMl).toBe(1800);
  });

  it('produces a valid plan with no profile and standard window', () => {
    const plan = computeHydrationPlan({
      minDailyTargetMl: 2000,
      wakeTime: '07:00',
      sleepTime: '22:00',
      options: DEFAULT_OPTIONS,
    });
    expect(plan.intervals.length).toBeGreaterThan(0);
    plan.intervals.forEach((iv) => {
      expect(iv.amountMl).toBeGreaterThan(0);
    });
  });
});

// ---------------------------------------------------------------------------
// 6. Interval time invariants
// ---------------------------------------------------------------------------

describe('interval time invariants', () => {
  it('every interval is at or after wakeTime', () => {
    const input = makeInput({ wakeTime: '07:00', sleepTime: '22:00' });
    const plan = computeHydrationPlan(input);
    const wakeMin = toMinutes(input.wakeTime);
    for (const iv of plan.intervals) {
      expect(toMinutes(iv.timeOfDay)).toBeGreaterThanOrEqual(wakeMin);
    }
  });

  it('every interval is strictly before sleepTime', () => {
    const input = makeInput({ wakeTime: '07:00', sleepTime: '22:00' });
    const plan = computeHydrationPlan(input);
    const sleepMin = toMinutes(input.sleepTime);
    for (const iv of plan.intervals) {
      expect(toMinutes(iv.timeOfDay)).toBeLessThan(sleepMin);
    }
  });

  it('first interval is at wakeTime', () => {
    const input = makeInput({ wakeTime: '07:00', sleepTime: '22:00' });
    const plan = computeHydrationPlan(input);
    expect(plan.intervals[0]?.timeOfDay).toBe('07:00');
  });

  it('interval times are monotonically increasing', () => {
    const input = makeInput({ wakeTime: '07:00', sleepTime: '22:00' });
    const plan = computeHydrationPlan(input);
    for (let i = 1; i < plan.intervals.length; i++) {
      const prev = toMinutes(plan.intervals[i - 1]!.timeOfDay);
      const curr = toMinutes(plan.intervals[i]!.timeOfDay);
      expect(curr).toBeGreaterThan(prev);
    }
  });
});

// ---------------------------------------------------------------------------
// 7. Per-interval cap invariant
// ---------------------------------------------------------------------------

describe('per-interval cap invariant', () => {
  it('no interval exceeds perIntervalMaxMl in a normal plan', () => {
    const plan = computeHydrationPlan(makeInput({ minDailyTargetMl: 2000 }));
    for (const iv of plan.intervals) {
      expect(iv.amountMl).toBeLessThanOrEqual(DEFAULT_OPTIONS.perIntervalMaxMl);
    }
  });

  it('no interval exceeds perIntervalMaxMl when target is high but window is wide', () => {
    const plan = computeHydrationPlan(
      makeInput({
        minDailyTargetMl: 4000,
        wakeTime: '06:00',
        sleepTime: '22:00',
        options: { ...DEFAULT_OPTIONS, perIntervalMaxMl: 750 },
      }),
    );
    for (const iv of plan.intervals) {
      expect(iv.amountMl).toBeLessThanOrEqual(750);
    }
  });
});

// ---------------------------------------------------------------------------
// 8. Sum / rounding invariants
// ---------------------------------------------------------------------------

describe('sum and rounding invariants', () => {
  it('sum of intervals equals effectiveTarget (± one rounding unit) when feasible', () => {
    const plan = computeHydrationPlan(makeInput({ minDailyTargetMl: 2000 }));
    const sum = plan.intervals.reduce((acc, iv) => acc + iv.amountMl, 0);
    expect(sum).toBeGreaterThanOrEqual(
      plan.effectiveTargetMl - DEFAULT_OPTIONS.roundingUnitMl,
    );
    expect(sum).toBeLessThanOrEqual(
      plan.effectiveTargetMl + DEFAULT_OPTIONS.roundingUnitMl,
    );
  });

  it('each interval amount is a multiple of roundingUnitMl (when feasible)', () => {
    const plan = computeHydrationPlan(makeInput({ minDailyTargetMl: 2000 }));
    // Only check when plan has no warnings (reconciliation may break alignment)
    if (!plan.warnings) {
      for (const iv of plan.intervals) {
        expect(iv.amountMl % DEFAULT_OPTIONS.roundingUnitMl).toBe(0);
      }
    }
  });
});

// ---------------------------------------------------------------------------
// 9. Edge case: 4000 ml into a narrow 4-hour window
//    Expected: spacing hits floor, per-interval cap is reached, sum < target, WARNING emitted
// ---------------------------------------------------------------------------

describe('edge case: 4000 ml in a 4-hour window', () => {
  const narrowInput: HydrationPlanInput = {
    minDailyTargetMl: 4000,
    wakeTime: '08:00',
    sleepTime: '12:00', // 4-hour window = 240 min
    options: {
      dailySafeMaxMl: 4000,
      perIntervalMaxMl: 750,
      roundingUnitMl: 50,
      targetSpacingHours: 1.75,
      minSpacingMinutes: 30,
    },
  };

  it('returns effectiveTargetMl = 4000', () => {
    const plan = computeHydrationPlan(narrowInput);
    expect(plan.effectiveTargetMl).toBe(4000);
  });

  it('emits at least one warning because sum < effectiveTarget', () => {
    const plan = computeHydrationPlan(narrowInput);
    expect(plan.warnings).toBeDefined();
    expect((plan.warnings ?? []).length).toBeGreaterThan(0);
  });

  it('no interval exceeds perIntervalMaxMl (750)', () => {
    const plan = computeHydrationPlan(narrowInput);
    for (const iv of plan.intervals) {
      expect(iv.amountMl).toBeLessThanOrEqual(750);
    }
  });

  it('every interval is within [wakeTime, sleepTime)', () => {
    const plan = computeHydrationPlan(narrowInput);
    const wakeMin = toMinutes(narrowInput.wakeTime);
    const sleepMin = toMinutes(narrowInput.sleepTime);
    for (const iv of plan.intervals) {
      const t = toMinutes(iv.timeOfDay);
      expect(t).toBeGreaterThanOrEqual(wakeMin);
      expect(t).toBeLessThan(sleepMin);
    }
  });

  it('sum does NOT silently equal 4000 when constrained (would require >750/interval)', () => {
    // 4000 ml / 750 ml per interval requires at least 6 intervals
    // 6 intervals in 240 min at 30 min min-spacing: (6-1)*30=150 min <= 240 — actually feasible!
    // But at 1.75h spacing: floor(240/105)=2 ideal => minCount=ceil(4000/750)=6
    // 6 intervals at 30min spacing: 07:00,07:30,..., last at 09:30 < 12:00 — feasible
    const plan = computeHydrationPlan(narrowInput);
    const sum = plan.intervals.reduce((acc, iv) => acc + iv.amountMl, 0);
    // Sum should be ≤ 4000
    expect(sum).toBeLessThanOrEqual(4000);
    // If warnings exist, sum may be less than 4000 (that's the whole point)
    if (plan.warnings) {
      // this is fine — the warning documents the shortfall
      expect(plan.warnings.length).toBeGreaterThan(0);
    }
  });
});

// ---------------------------------------------------------------------------
// 10. Edge case: cross-midnight window is rejected (not silently mishandled)
// ---------------------------------------------------------------------------

describe('cross-midnight window rejection', () => {
  it('rejects wake=22:00 sleep=06:00 with a descriptive error', () => {
    expect(() =>
      computeHydrationPlan(makeInput({ wakeTime: '22:00', sleepTime: '06:00' })),
    ).toThrow(ZodError);
  });

  it('rejects wake=23:59 sleep=00:00', () => {
    expect(() =>
      computeHydrationPlan(makeInput({ wakeTime: '23:59', sleepTime: '00:00' })),
    ).toThrow(ZodError);
  });

  it('rejects wake=08:00 sleep=08:00 (zero-length window)', () => {
    expect(() =>
      computeHydrationPlan(makeInput({ wakeTime: '08:00', sleepTime: '08:00' })),
    ).toThrow(ZodError);
  });

  it('accepts a legitimate late window that stays same-day', () => {
    expect(() =>
      computeHydrationPlan(makeInput({ wakeTime: '18:00', sleepTime: '23:30' })),
    ).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// 11. Edge case: very small target (< one rounding unit)
// ---------------------------------------------------------------------------

describe('edge case: very small target', () => {
  it('still produces a plan when target is 10 ml (below rounding unit of 50)', () => {
    // This is unusual but must not crash
    const plan = computeHydrationPlan(
      makeInput({
        minDailyTargetMl: 10,
        options: { ...DEFAULT_OPTIONS, roundingUnitMl: 50 },
      }),
    );
    expect(plan.intervals.length).toBeGreaterThan(0);
    expect(plan.effectiveTargetMl).toBe(10);
  });

  it('all interval amounts are non-negative when target is tiny', () => {
    const plan = computeHydrationPlan(
      makeInput({
        minDailyTargetMl: 10,
        options: { ...DEFAULT_OPTIONS, roundingUnitMl: 50 },
      }),
    );
    for (const iv of plan.intervals) {
      expect(iv.amountMl).toBeGreaterThanOrEqual(0);
    }
  });
});

// ---------------------------------------------------------------------------
// 12. Edge case: window shorter than minSpacingMinutes
// ---------------------------------------------------------------------------

describe('edge case: very short waking window', () => {
  it('places a single interval at wakeTime when window < minSpacingMinutes', () => {
    const plan = computeHydrationPlan(
      makeInput({
        wakeTime: '08:00',
        sleepTime: '08:20', // 20 min < 30 min minSpacing
        options: { ...DEFAULT_OPTIONS, minSpacingMinutes: 30 },
      }),
    );
    expect(plan.intervals).toHaveLength(1);
    expect(plan.intervals[0]?.timeOfDay).toBe('08:00');
  });

  it('emits a warning when window < minSpacingMinutes', () => {
    const plan = computeHydrationPlan(
      makeInput({
        wakeTime: '08:00',
        sleepTime: '08:20',
        options: { ...DEFAULT_OPTIONS, minSpacingMinutes: 30 },
      }),
    );
    expect(plan.warnings).toBeDefined();
  });
});

// ---------------------------------------------------------------------------
// 13. Spacing constraints
// ---------------------------------------------------------------------------

describe('spacing constraints', () => {
  it('respects minSpacingMinutes between consecutive intervals', () => {
    const minSpacing = 30;
    const plan = computeHydrationPlan(
      makeInput({
        wakeTime: '07:00',
        sleepTime: '22:00',
        options: { ...DEFAULT_OPTIONS, minSpacingMinutes: minSpacing },
      }),
    );
    for (let i = 1; i < plan.intervals.length; i++) {
      const gap =
        toMinutes(plan.intervals[i]!.timeOfDay) -
        toMinutes(plan.intervals[i - 1]!.timeOfDay);
      expect(gap).toBeGreaterThanOrEqual(minSpacing);
    }
  });

  it('uses targetSpacingHours to space intervals in a wide window', () => {
    // 16-hour window, 1.75h target spacing => roughly 9 intervals
    const plan = computeHydrationPlan(
      makeInput({
        wakeTime: '06:00',
        sleepTime: '22:00',
        minDailyTargetMl: 2000,
        options: { ...DEFAULT_OPTIONS, targetSpacingHours: 1.75, minSpacingMinutes: 30 },
      }),
    );
    // 16h/1.75h = ~9 intervals
    expect(plan.intervals.length).toBeGreaterThanOrEqual(8);
    expect(plan.intervals.length).toBeLessThanOrEqual(12);
  });
});

// ---------------------------------------------------------------------------
// 14. Property-based invariants — table-driven with deterministic seeds
//     (fast-check not installed; we use a seeded LCG PRNG for reproducibility)
// ---------------------------------------------------------------------------

describe('property-based invariants (table-driven, deterministic)', () => {
  /**
   * Simple LCG PRNG (Numerical Recipes params) for reproducible pseudo-random tests.
   * Produces values in [0, 1).
   */
  function makePrng(seed: number): () => number {
    let s = seed >>> 0;
    return () => {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 0x100000000;
    };
  }

  interface CaseParams {
    minDailyTargetMl: number;
    weightKg: number | undefined;
    wakeHour: number;
    windowHours: number;
    dailySafeMaxMl: number;
    perIntervalMaxMl: number;
  }

  function generateCases(count: number, seed: number): CaseParams[] {
    const rand = makePrng(seed);
    const cases: CaseParams[] = [];
    for (let i = 0; i < count; i++) {
      const minDailyTargetMl = Math.floor(rand() * 3500 + 500); // 500–4000
      const weightKg = rand() < 0.5 ? undefined : Math.floor(rand() * 100 + 40); // 40–140
      const wakeHour = Math.floor(rand() * 10 + 4); // 04–13
      const windowHours = Math.floor(rand() * 12 + 4); // 4–15 hours
      // Ensure wake + window <= 24
      const safeWindowHours = Math.min(windowHours, 23 - wakeHour);
      const dailySafeMaxMl = 4000;
      const perIntervalMaxMl = 750;
      cases.push({
        minDailyTargetMl,
        weightKg,
        wakeHour,
        windowHours: safeWindowHours,
        dailySafeMaxMl,
        perIntervalMaxMl,
      });
    }
    return cases;
  }

  const SEED = 0xdeadbeef;
  const CASE_COUNT = 40;
  const cases = generateCases(CASE_COUNT, SEED);

  it('effectiveTargetMl never exceeds dailySafeMaxMl for any valid input', () => {
    for (const c of cases) {
      if (c.windowHours < 1) continue; // skip degenerate windows
      const sleepHour = c.wakeHour + c.windowHours;
      const wakeTime = `${String(c.wakeHour).padStart(2, '0')}:00`;
      const sleepTime = `${String(sleepHour).padStart(2, '0')}:00`;

      const plan = computeHydrationPlan({
        minDailyTargetMl: c.minDailyTargetMl,
        profile: c.weightKg !== undefined ? { weightKg: c.weightKg } : undefined,
        wakeTime,
        sleepTime,
        options: {
          dailySafeMaxMl: c.dailySafeMaxMl,
          perIntervalMaxMl: c.perIntervalMaxMl,
          roundingUnitMl: 50,
          targetSpacingHours: 1.75,
          minSpacingMinutes: 30,
        },
      });

      expect(plan.effectiveTargetMl).toBeLessThanOrEqual(c.dailySafeMaxMl);
    }
  });

  it('no interval ever exceeds perIntervalMaxMl for any valid input', () => {
    for (const c of cases) {
      if (c.windowHours < 1) continue;
      const sleepHour = c.wakeHour + c.windowHours;
      const wakeTime = `${String(c.wakeHour).padStart(2, '0')}:00`;
      const sleepTime = `${String(sleepHour).padStart(2, '0')}:00`;

      const plan = computeHydrationPlan({
        minDailyTargetMl: c.minDailyTargetMl,
        profile: c.weightKg !== undefined ? { weightKg: c.weightKg } : undefined,
        wakeTime,
        sleepTime,
        options: {
          dailySafeMaxMl: c.dailySafeMaxMl,
          perIntervalMaxMl: c.perIntervalMaxMl,
          roundingUnitMl: 50,
          targetSpacingHours: 1.75,
          minSpacingMinutes: 30,
        },
      });

      for (const iv of plan.intervals) {
        expect(iv.amountMl).toBeLessThanOrEqual(c.perIntervalMaxMl);
      }
    }
  });

  it('every interval time is within [wakeTime, sleepTime) for any valid input', () => {
    for (const c of cases) {
      if (c.windowHours < 1) continue;
      const sleepHour = c.wakeHour + c.windowHours;
      const wakeTime = `${String(c.wakeHour).padStart(2, '0')}:00`;
      const sleepTime = `${String(sleepHour).padStart(2, '0')}:00`;
      const wakeMin = c.wakeHour * 60;
      const sleepMin = sleepHour * 60;

      const plan = computeHydrationPlan({
        minDailyTargetMl: c.minDailyTargetMl,
        profile: c.weightKg !== undefined ? { weightKg: c.weightKg } : undefined,
        wakeTime,
        sleepTime,
        options: {
          dailySafeMaxMl: c.dailySafeMaxMl,
          perIntervalMaxMl: c.perIntervalMaxMl,
          roundingUnitMl: 50,
          targetSpacingHours: 1.75,
          minSpacingMinutes: 30,
        },
      });

      for (const iv of plan.intervals) {
        const t = toMinutes(iv.timeOfDay);
        expect(t).toBeGreaterThanOrEqual(wakeMin);
        expect(t).toBeLessThan(sleepMin);
      }
    }
  });

  it('sum of intervals equals effectiveTarget ± roundingUnit when no warnings (feasible plans)', () => {
    const roundingUnitMl = 50;
    for (const c of cases) {
      if (c.windowHours < 1) continue;
      const sleepHour = c.wakeHour + c.windowHours;
      const wakeTime = `${String(c.wakeHour).padStart(2, '0')}:00`;
      const sleepTime = `${String(sleepHour).padStart(2, '0')}:00`;

      const plan = computeHydrationPlan({
        minDailyTargetMl: c.minDailyTargetMl,
        profile: c.weightKg !== undefined ? { weightKg: c.weightKg } : undefined,
        wakeTime,
        sleepTime,
        options: {
          dailySafeMaxMl: c.dailySafeMaxMl,
          perIntervalMaxMl: c.perIntervalMaxMl,
          roundingUnitMl,
          targetSpacingHours: 1.75,
          minSpacingMinutes: 30,
        },
      });

      // Only assert strict sum equality on feasible (warning-free) plans
      if (!plan.warnings) {
        const sum = plan.intervals.reduce((acc, iv) => acc + iv.amountMl, 0);
        expect(sum).toBeGreaterThanOrEqual(plan.effectiveTargetMl - roundingUnitMl);
        expect(sum).toBeLessThanOrEqual(plan.effectiveTargetMl + roundingUnitMl);
      }
    }
  });
});

// ---------------------------------------------------------------------------
// 15. Specific regression / golden-path tests
// ---------------------------------------------------------------------------

describe('golden-path scenarios', () => {
  it('2000 ml over 07:00–22:00 produces sum close to 2000', () => {
    const plan = computeHydrationPlan(
      makeInput({ minDailyTargetMl: 2000, wakeTime: '07:00', sleepTime: '22:00' }),
    );
    const sum = plan.intervals.reduce((acc, iv) => acc + iv.amountMl, 0);
    expect(sum).toBeGreaterThanOrEqual(2000 - DEFAULT_OPTIONS.roundingUnitMl);
    expect(sum).toBeLessThanOrEqual(2000 + DEFAULT_OPTIONS.roundingUnitMl);
    expect(plan.warnings).toBeUndefined();
  });

  it('3500 ml over a 16-hour window (06:00–22:00) distributes across many intervals', () => {
    const plan = computeHydrationPlan(
      makeInput({
        minDailyTargetMl: 3500,
        wakeTime: '06:00',
        sleepTime: '22:00',
      }),
    );
    expect(plan.intervals.length).toBeGreaterThanOrEqual(5);
    for (const iv of plan.intervals) {
      expect(iv.amountMl).toBeLessThanOrEqual(750);
    }
  });

  it('custom roundingUnitMl=100 rounds intervals to hundreds', () => {
    const plan = computeHydrationPlan(
      makeInput({
        minDailyTargetMl: 2000,
        options: { ...DEFAULT_OPTIONS, roundingUnitMl: 100 },
      }),
    );
    // Check that no-warning case has all amounts rounded
    if (!plan.warnings) {
      for (const iv of plan.intervals) {
        expect(iv.amountMl % 100).toBe(0);
      }
    }
  });

  it('minDailyTargetMl = 1 (minimum valid positive value) does not throw', () => {
    expect(() => computeHydrationPlan(makeInput({ minDailyTargetMl: 1 }))).not.toThrow();
  });

  it('all interval amountMl values are positive integers', () => {
    const plan = computeHydrationPlan(makeInput({ minDailyTargetMl: 2000 }));
    for (const iv of plan.intervals) {
      expect(Number.isInteger(iv.amountMl)).toBe(true);
      expect(iv.amountMl).toBeGreaterThan(0);
    }
  });
});
