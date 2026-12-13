const inrExactFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const inrCompactFormatter = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 2,
});

const ONE_RUPEE_PAISE = 100;
const ONE_LAKH_RUPEES = 100_000;
const ONE_CRORE_RUPEES = 10_000_000;

/**
 * Formats integer paise into exact Indian rupee notation (e.g. `₹12,45,000`).
 */
export function formatInrExact(paise: number): string {
  assertIntegerPaise(paise);
  const rupees = Math.round(paise / ONE_RUPEE_PAISE);
  return inrExactFormatter.format(rupees);
}

/**
 * Formats integer paise into lakh/crore display per Convoy copy rules (`₹12.4 lakh`),
 * preserving exact rupees for small amounts under ₹1 lakh.
 */
export function formatInrShort(paise: number): string {
  assertIntegerPaise(paise);
  const absRupees = Math.abs(paise) / ONE_RUPEE_PAISE;
  const sign = paise < 0 ? "-" : "";

  if (absRupees >= ONE_CRORE_RUPEES) {
    const crores = absRupees / ONE_CRORE_RUPEES;
    return `${sign}₹${inrCompactFormatter.format(crores)} crore`;
  }

  if (absRupees >= ONE_LAKH_RUPEES) {
    const lakhs = absRupees / ONE_LAKH_RUPEES;
    const rounded = Math.round(lakhs * 100) / 100;
    return `${sign}₹${rounded.toFixed(rounded % 1 === 0 ? 1 : rounded * 10 % 1 === 0 ? 1 : 2)} lakh`;
  }

  return formatInrExact(paise);
}

/**
 * Converts rupees input to exact integer paise safely.
 */
export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees)) {
    throw new Error("Amount in rupees must be finite");
  }
  return Math.round(rupees * ONE_RUPEE_PAISE);
}

/**
 * Converts integer paise back to whole rupees cleanly.
 */
export function paiseToRupees(paise: number): number {
  assertIntegerPaise(paise);
  return Math.round(paise / ONE_RUPEE_PAISE);
}

function assertIntegerPaise(paise: number): void {
  if (!Number.isSafeInteger(paise)) {
    throw new Error(`Money values must be safe integer paise, received: ${String(paise)}`);
  }
}
