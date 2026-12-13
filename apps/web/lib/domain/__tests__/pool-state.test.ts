import { describe, expect, it } from "vitest";
import {
  PoolTransitionError,
  transitionPool,
  type PoolEvent,
  type PoolSnapshot,
  type PoolState,
} from "../pool-state";

function makePool(overrides: Partial<PoolSnapshot> = {}): PoolSnapshot {
  return {
    id: "pool-1",
    state: "open",
    minSize: 5,
    targetSize: 10,
    maxSize: 25,
    memberCount: 3,
    submittedBidCount: 0,
    confirmedCount: 0,
    verifiedDeliveryCount: 0,
    opensAt: new Date("2026-12-01T00:00:00Z"),
    closesAt: new Date("2026-12-15T00:00:00Z"),
    biddingEndsAt: null,
    confirmEndsAt: null,
    ...overrides,
  };
}

describe("pool-state state machine", () => {
  const baseNow = new Date("2026-12-10T10:00:00Z");

  it("opens a draft pool when window dates are valid", () => {
    const draft = makePool({ state: "draft" });
    const opened = transitionPool(
      draft,
      {
        type: "OPEN",
        opensAt: new Date("2026-12-10T00:00:00Z"),
        closesAt: new Date("2026-12-24T00:00:00Z"),
      },
      baseNow
    );
    expect(opened.state).toBe("open");
    expect(opened.closesAt.toISOString()).toBe("2026-12-24T00:00:00.000Z");

    const openedDefaults = transitionPool(draft, { type: "OPEN" }, baseNow);
    expect(openedDefaults.state).toBe("open");
  });

  it("rejects invalid OPEN dates or invalid source states", () => {
    const draft = makePool({ state: "draft" });
    expect(() =>
      transitionPool(
        draft,
        {
          type: "OPEN",
          opensAt: new Date("2026-12-20T00:00:00Z"),
          closesAt: new Date("2026-12-10T00:00:00Z"),
        },
        baseNow
      )
    ).toThrow(PoolTransitionError);

    expect(() => transitionPool(makePool({ state: "open" }), { type: "OPEN" }, baseNow)).toThrow(
      PoolTransitionError
    );
  });

  it("handles JOIN and LEAVE inside an open window while enforcing maxSize and bounds", () => {
    const open = makePool({ state: "open", maxSize: 4, memberCount: 3 });
    const joined = transitionPool(open, { type: "JOIN", memberCount: 4 }, baseNow);
    expect(joined.memberCount).toBe(4);

    const left = transitionPool(joined, { type: "LEAVE", memberCount: 2 }, baseNow);
    expect(left.memberCount).toBe(2);

    const noCap = makePool({ state: "open", maxSize: null, memberCount: 10 });
    expect(transitionPool(noCap, { type: "JOIN", memberCount: 99 }, baseNow).memberCount).toBe(99);

    expect(() => transitionPool(open, { type: "JOIN", memberCount: 5 }, baseNow)).toThrow(
      PoolTransitionError
    );
    expect(() =>
      transitionPool(open, { type: "JOIN", memberCount: 4 }, new Date("2026-12-16T00:00:00Z"))
    ).toThrow(PoolTransitionError);
    expect(() => transitionPool(open, { type: "LEAVE", memberCount: -1 }, baseNow)).toThrow(
      PoolTransitionError
    );
    expect(() =>
      transitionPool(makePool({ state: "locked" }), { type: "LEAVE", memberCount: 2 }, baseNow)
    ).toThrow(PoolTransitionError);
  });

  it("transitions idempotently on TIME_TICK across open, bidding, and awarded windows", () => {
    const beforeClose = makePool({ state: "open", memberCount: 6 });
    expect(transitionPool(beforeClose, { type: "TIME_TICK" }, baseNow).state).toBe("open");

    const atCloseWithMin = makePool({ state: "open", memberCount: 5 });
    const locked = transitionPool(
      atCloseWithMin,
      { type: "TIME_TICK" },
      new Date("2026-12-15T00:00:00Z")
    );
    expect(locked.state).toBe("locked");

    const atCloseBelowMin = makePool({ state: "open", memberCount: 4 });
    const expired = transitionPool(
      atCloseBelowMin,
      { type: "TIME_TICK" },
      new Date("2026-12-15T01:00:00Z")
    );
    expect(expired.state).toBe("expired");

    const biddingPending = makePool({
      state: "bidding",
      biddingEndsAt: new Date("2026-12-18T00:00:00Z"),
      submittedBidCount: 0,
    });
    expect(
      transitionPool(biddingPending, { type: "TIME_TICK" }, new Date("2026-12-16T00:00:00Z")).state
    ).toBe("bidding");

    expect(
      transitionPool(biddingPending, { type: "TIME_TICK" }, new Date("2026-12-18T00:00:00Z")).state
    ).toBe("expired");

    const biddingWithBids = makePool({
      state: "bidding",
      biddingEndsAt: new Date("2026-12-18T00:00:00Z"),
      submittedBidCount: 2,
    });
    expect(
      transitionPool(biddingWithBids, { type: "TIME_TICK" }, new Date("2026-12-18T00:00:00Z"))
        .state
    ).toBe("bidding");

    const awardedNoConfirm = makePool({
      state: "awarded",
      confirmEndsAt: new Date("2026-12-20T00:00:00Z"),
      confirmedCount: 0,
    });
    expect(
      transitionPool(awardedNoConfirm, { type: "TIME_TICK" }, new Date("2026-12-19T00:00:00Z"))
        .state
    ).toBe("awarded");
    expect(
      transitionPool(awardedNoConfirm, { type: "TIME_TICK" }, new Date("2026-12-20T00:00:00Z"))
        .state
    ).toBe("expired");

    const awardedWithConfirm = makePool({
      state: "awarded",
      confirmEndsAt: new Date("2026-12-20T00:00:00Z"),
      confirmedCount: 2,
    });
    expect(
      transitionPool(awardedWithConfirm, { type: "TIME_TICK" }, new Date("2026-12-20T00:00:00Z"))
        .state
    ).toBe("awarded");

    const terminalFulfilled = makePool({ state: "fulfilled" });
    expect(transitionPool(terminalFulfilled, { type: "TIME_TICK" }, baseNow).state).toBe(
      "fulfilled"
    );
  });

  it("handles START_BIDDING, AWARD, CONFIRM, FULFIL, and CANCEL accurately", () => {
    const locked = makePool({ state: "locked", memberCount: 5 });
    const bidding = transitionPool(
      locked,
      { type: "START_BIDDING", biddingWindowHours: 72 },
      baseNow
    );
    expect(bidding.state).toBe("bidding");
    expect(bidding.biddingEndsAt?.toISOString()).toBe("2026-12-13T10:00:00.000Z");

    const openEligible = makePool({ state: "open", memberCount: 6 });
    const biddingFromOpen = transitionPool(openEligible, { type: "START_BIDDING" }, baseNow);
    expect(biddingFromOpen.state).toBe("bidding");

    expect(() =>
      transitionPool(makePool({ state: "open", memberCount: 2 }), { type: "START_BIDDING" }, baseNow)
    ).toThrow(PoolTransitionError);

    expect(() =>
      transitionPool(bidding, { type: "AWARD", submittedBidCount: 0 }, baseNow)
    ).toThrow(PoolTransitionError);

    const awarded = transitionPool(
      bidding,
      { type: "AWARD", submittedBidCount: 3, confirmWindowHours: 48 },
      baseNow
    );
    expect(awarded.state).toBe("awarded");
    expect(awarded.confirmEndsAt?.toISOString()).toBe("2026-12-12T10:00:00.000Z");

    const awardedDefaultWindow = transitionPool(
      bidding,
      { type: "AWARD", submittedBidCount: 1 },
      baseNow
    );
    expect(awardedDefaultWindow.confirmEndsAt?.toISOString()).toBe("2026-12-12T10:00:00.000Z");

    expect(() =>
      transitionPool(awarded, { type: "CONFIRM", confirmedCount: 0 }, baseNow)
    ).toThrow(PoolTransitionError);
    expect(() =>
      transitionPool(
        awarded,
        { type: "CONFIRM", confirmedCount: 1 },
        new Date("2026-12-13T00:00:00Z")
      )
    ).toThrow(PoolTransitionError);

    const booking = transitionPool(awarded, { type: "CONFIRM", confirmedCount: 2 }, baseNow);
    expect(booking.state).toBe("booking");

    expect(() =>
      transitionPool(booking, { type: "FULFIL", verifiedDeliveryCount: 0 }, baseNow)
    ).toThrow(PoolTransitionError);

    const fulfilled = transitionPool(
      booking,
      { type: "FULFIL", verifiedDeliveryCount: 2 },
      baseNow
    );
    expect(fulfilled.state).toBe("fulfilled");

    expect(() =>
      transitionPool(makePool({ state: "open" }), { type: "CANCEL", reason: "  " }, baseNow)
    ).toThrow(PoolTransitionError);
    expect(
      transitionPool(
        makePool({ state: "open" }),
        { type: "CANCEL", reason: "Dealer withdrew brand authorisation" },
        baseNow
      ).state
    ).toBe("cancelled");
  });

  it("rejects invalid event transitions across states via exhaustive table", () => {
    const disallowedPairs: Array<[PoolState, PoolEvent]> = [
      ["draft", { type: "JOIN", memberCount: 1 }],
      ["draft", { type: "AWARD", submittedBidCount: 1 }],
      ["locked", { type: "JOIN", memberCount: 5 }],
      ["bidding", { type: "START_BIDDING" }],
      ["bidding", { type: "CONFIRM", confirmedCount: 1 }],
      ["awarded", { type: "AWARD", submittedBidCount: 1 }],
      ["awarded", { type: "FULFIL", verifiedDeliveryCount: 1 }],
      ["booking", { type: "CONFIRM", confirmedCount: 1 }],
      ["booking", { type: "CANCEL", reason: "Too late" }],
      ["fulfilled", { type: "CANCEL", reason: "Completed" }],
      ["cancelled", { type: "CANCEL", reason: "Already cancelled" }],
      ["expired", { type: "START_BIDDING" }],
    ];

    for (const [state, event] of disallowedPairs) {
      expect(() => transitionPool(makePool({ state }), event, baseNow)).toThrow(
        PoolTransitionError
      );
    }

    const noWindowBidding = makePool({ state: "bidding", biddingEndsAt: null });
    expect(transitionPool(noWindowBidding, { type: "TIME_TICK" }, baseNow).state).toBe("bidding");

    const noWindowAwarded = makePool({ state: "awarded", confirmEndsAt: null });
    expect(transitionPool(noWindowAwarded, { type: "TIME_TICK" }, baseNow).state).toBe("awarded");
  });
});
