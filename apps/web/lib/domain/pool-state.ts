export type PoolState =
  | "draft"
  | "open"
  | "locked"
  | "bidding"
  | "awarded"
  | "booking"
  | "fulfilled"
  | "cancelled"
  | "expired";

export interface PoolSnapshot {
  id: string;
  state: PoolState;
  minSize: number;
  targetSize: number;
  maxSize: number | null;
  memberCount: number;
  submittedBidCount: number;
  confirmedCount: number;
  verifiedDeliveryCount: number;
  opensAt: Date;
  closesAt: Date;
  biddingEndsAt: Date | null;
  confirmEndsAt: Date | null;
}

export type PoolEvent =
  | { type: "OPEN"; opensAt?: Date; closesAt?: Date }
  | { type: "JOIN"; memberCount: number }
  | { type: "LEAVE"; memberCount: number }
  | { type: "TIME_TICK" }
  | { type: "START_BIDDING"; biddingWindowHours?: number }
  | { type: "AWARD"; submittedBidCount: number; confirmWindowHours?: number }
  | { type: "CONFIRM"; confirmedCount: number }
  | { type: "FULFIL"; verifiedDeliveryCount: number }
  | { type: "CANCEL"; reason: string };

export type PoolTransitionErrorCode =
  | "INVALID_TRANSITION"
  | "INVALID_WINDOW"
  | "POOL_FULL"
  | "WINDOW_CLOSED"
  | "INVALID_COUNT"
  | "MIN_SIZE_NOT_MET"
  | "NO_BIDS"
  | "MISSING_REASON";

export class PoolTransitionError extends Error {
  readonly code: PoolTransitionErrorCode;
  readonly fromState: PoolState;
  readonly eventType: PoolEvent["type"];

  constructor(
    code: PoolTransitionErrorCode,
    fromState: PoolState,
    eventType: PoolEvent["type"],
    message: string
  ) {
    super(message);
    this.name = "PoolTransitionError";
    this.code = code;
    this.fromState = fromState;
    this.eventType = eventType;
  }
}

const DEFAULT_BIDDING_HOURS = 72;
const DEFAULT_CONFIRM_HOURS = 48;
const CANCELLABLE_STATES = new Set<PoolState>(["draft", "open", "locked", "bidding", "awarded"]);

function addHours(date: Date, hours: number): Date {
  return new Date(date.getTime() + hours * 3_600_000);
}

/**
 * Pure deterministic pool state machine (`(pool, event, now) -> nextPool`).
 * Side effects (notifications, audit logs) belong exclusively in the service layer.
 */
export function transitionPool(pool: PoolSnapshot, event: PoolEvent, now: Date): PoolSnapshot {
  switch (event.type) {
    case "OPEN": {
      if (pool.state !== "draft") {
        throw new PoolTransitionError(
          "INVALID_TRANSITION",
          pool.state,
          event.type,
          `Cannot open pool from state "${pool.state}"`
        );
      }
      const opensAt = event.opensAt ?? pool.opensAt;
      const closesAt = event.closesAt ?? pool.closesAt;
      if (opensAt.getTime() >= closesAt.getTime()) {
        throw new PoolTransitionError(
          "INVALID_WINDOW",
          pool.state,
          event.type,
          "Pool closesAt must be strictly after opensAt"
        );
      }
      return { ...pool, state: "open", opensAt, closesAt };
    }

    case "JOIN": {
      if (pool.state !== "open") {
        throw new PoolTransitionError(
          "INVALID_TRANSITION",
          pool.state,
          event.type,
          `Cannot join pool while state is "${pool.state}"`
        );
      }
      if (now.getTime() >= pool.closesAt.getTime()) {
        throw new PoolTransitionError(
          "WINDOW_CLOSED",
          pool.state,
          event.type,
          "Join window has closed"
        );
      }
      if (pool.maxSize !== null && event.memberCount > pool.maxSize) {
        throw new PoolTransitionError(
          "POOL_FULL",
          pool.state,
          event.type,
          `Pool maximum size (${pool.maxSize}) exceeded`
        );
      }
      return { ...pool, memberCount: event.memberCount };
    }

    case "LEAVE": {
      if (pool.state !== "open") {
        throw new PoolTransitionError(
          "INVALID_TRANSITION",
          pool.state,
          event.type,
          `Cannot leave pool after state "${pool.state}"`
        );
      }
      if (event.memberCount < 0) {
        throw new PoolTransitionError(
          "INVALID_COUNT",
          pool.state,
          event.type,
          "Member count cannot be negative"
        );
      }
      return { ...pool, memberCount: event.memberCount };
    }

    case "TIME_TICK": {
      if (pool.state === "open" && now.getTime() >= pool.closesAt.getTime()) {
        const nextState: PoolState = pool.memberCount >= pool.minSize ? "locked" : "expired";
        return { ...pool, state: nextState };
      }
      if (
        pool.state === "bidding" &&
        pool.biddingEndsAt !== null &&
        now.getTime() >= pool.biddingEndsAt.getTime() &&
        pool.submittedBidCount === 0
      ) {
        return { ...pool, state: "expired" };
      }
      if (
        pool.state === "awarded" &&
        pool.confirmEndsAt !== null &&
        now.getTime() >= pool.confirmEndsAt.getTime() &&
        pool.confirmedCount === 0
      ) {
        return { ...pool, state: "expired" };
      }
      return pool;
    }

    case "START_BIDDING": {
      if (pool.state !== "locked" && pool.state !== "open") {
        throw new PoolTransitionError(
          "INVALID_TRANSITION",
          pool.state,
          event.type,
          `Cannot start bidding from state "${pool.state}"`
        );
      }
      if (pool.memberCount < pool.minSize) {
        throw new PoolTransitionError(
          "MIN_SIZE_NOT_MET",
          pool.state,
          event.type,
          `Pool requires at least ${pool.minSize} buyers before dealer bidding opens`
        );
      }
      const hours = event.biddingWindowHours ?? DEFAULT_BIDDING_HOURS;
      return { ...pool, state: "bidding", biddingEndsAt: addHours(now, hours) };
    }

    case "AWARD": {
      if (pool.state !== "bidding") {
        throw new PoolTransitionError(
          "INVALID_TRANSITION",
          pool.state,
          event.type,
          `Cannot award pool from state "${pool.state}"`
        );
      }
      if (event.submittedBidCount < 1) {
        throw new PoolTransitionError(
          "NO_BIDS",
          pool.state,
          event.type,
          "Cannot award a pool with zero submitted bids"
        );
      }
      const hours = event.confirmWindowHours ?? DEFAULT_CONFIRM_HOURS;
      return {
        ...pool,
        state: "awarded",
        submittedBidCount: event.submittedBidCount,
        confirmEndsAt: addHours(now, hours),
      };
    }

    case "CONFIRM": {
      if (pool.state !== "awarded") {
        throw new PoolTransitionError(
          "INVALID_TRANSITION",
          pool.state,
          event.type,
          `Cannot confirm booking from state "${pool.state}"`
        );
      }
      if (event.confirmedCount < 1) {
        throw new PoolTransitionError(
          "INVALID_COUNT",
          pool.state,
          event.type,
          "At least one buyer confirmation is required"
        );
      }
      if (pool.confirmEndsAt !== null && now.getTime() >= pool.confirmEndsAt.getTime()) {
        throw new PoolTransitionError(
          "WINDOW_CLOSED",
          pool.state,
          event.type,
          "Buyer confirmation window has expired"
        );
      }
      return { ...pool, state: "booking", confirmedCount: event.confirmedCount };
    }

    case "FULFIL": {
      if (pool.state !== "booking") {
        throw new PoolTransitionError(
          "INVALID_TRANSITION",
          pool.state,
          event.type,
          `Cannot fulfil pool from state "${pool.state}"`
        );
      }
      if (event.verifiedDeliveryCount < 1) {
        throw new PoolTransitionError(
          "INVALID_COUNT",
          pool.state,
          event.type,
          "Verified delivery proof count must be at least 1"
        );
      }
      return {
        ...pool,
        state: "fulfilled",
        verifiedDeliveryCount: event.verifiedDeliveryCount,
      };
    }

    case "CANCEL": {
      if (!CANCELLABLE_STATES.has(pool.state)) {
        throw new PoolTransitionError(
          "INVALID_TRANSITION",
          pool.state,
          event.type,
          `Cannot cancel pool once in "${pool.state}"`
        );
      }
      if (!event.reason.trim()) {
        throw new PoolTransitionError(
          "MISSING_REASON",
          pool.state,
          event.type,
          "Cancellation requires a non-empty reason"
        );
      }
      return { ...pool, state: "cancelled" };
    }
  }
}
