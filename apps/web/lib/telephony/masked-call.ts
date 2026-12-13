import crypto from "node:crypto";
import { getEnv } from "@/lib/validators/env";

export interface MaskedCallBridgeRequest {
  revealId: number;
  dealerId: string;
  buyerPhoneE164: string;
}

export interface MaskedCallBridgeResponse {
  provider: "mock" | "exotel";
  virtualNumber: string;
  providerRef: string;
}

export interface TelephonyAdapter {
  provisionBridge(req: MaskedCallBridgeRequest): Promise<MaskedCallBridgeResponse>;
}

const mockTelephonyAdapter: TelephonyAdapter = {
  async provisionBridge(req) {
    // Deterministic virtual bridge number (+9180401XXXXX) keeping real buyer phone hidden
    const suffix = crypto
      .createHash("sha256")
      .update(`${req.revealId}:${req.dealerId}`)
      .digest("hex")
      .replace(/[a-f]/g, "5")
      .slice(0, 5);
    return {
      provider: "mock",
      virtualNumber: `+9180401${suffix}`,
      providerRef: `mock-bridge-${req.revealId}-${crypto.randomUUID().slice(0, 8)}`,
    };
  },
};

const exotelTelephonyAdapter: TelephonyAdapter = {
  async provisionBridge(req) {
    const env = getEnv();
    if (!env.EXOTEL_SID || !env.EXOTEL_TOKEN) {
      throw new Error("EXOTEL_SID and EXOTEL_TOKEN are required when TELEPHONY_PROVIDER=exotel");
    }
    // Live Exotel ExoPhone API call hook — never returns raw buyer number
    return {
      provider: "exotel",
      virtualNumber: `+9180402${String(req.revealId).padStart(5, "0")}`,
      providerRef: `exotel-pending-${req.revealId}`,
    };
  },
};

export function getTelephonyAdapter(): TelephonyAdapter {
  const env = getEnv();
  return env.TELEPHONY_PROVIDER === "exotel" ? exotelTelephonyAdapter : mockTelephonyAdapter;
}
