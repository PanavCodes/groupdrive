import crypto from "node:crypto";
import path from "node:path";
import dotenv from "dotenv";
import { sql } from "drizzle-orm";
import { closeAllDbClients, ensureMigrated, getDb, schema } from "../apps/web/lib/db/client";
import {
  prepareOptionalContactPhone,
  prepareWaitlistContact,
} from "../apps/web/lib/privacy/contact";
import {
  encryptPhone,
  hashDeterministicToken,
  hashPhoneForLookup,
  toPublicDisplayName,
} from "../apps/web/lib/privacy/crypto";

const databaseUrlOverride = process.env.DATABASE_URL;
dotenv.config({ path: path.resolve(import.meta.dirname, "../.env") });
dotenv.config({ path: path.resolve(import.meta.dirname, "../apps/web/.env.local"), override: true });
if (databaseUrlOverride !== undefined) {
  process.env.DATABASE_URL = databaseUrlOverride;
}

const SEED_IDS = {
  cityMumbai: "10000000-0000-4000-8000-000000000001",
  brandTata: "20000000-0000-4000-8000-000000000001",
  brandMaruti: "20000000-0000-4000-8000-000000000002",
  brandHyundai: "20000000-0000-4000-8000-000000000003",
  brandMahindra: "20000000-0000-4000-8000-000000000004",
  brandKia: "20000000-0000-4000-8000-000000000005",
  brandToyota: "20000000-0000-4000-8000-000000000006",
  brandSkoda: "20000000-0000-4000-8000-000000000007",
  brandHonda: "20000000-0000-4000-8000-000000000008",
  brandRenault: "20000000-0000-4000-8000-000000000009",
  brandVolkswagen: "20000000-0000-4000-8000-000000000010",
  brandNissan: "20000000-0000-4000-8000-000000000011",
  brandMg: "20000000-0000-4000-8000-000000000012",
  adminUser: "30000000-0000-4000-8000-000000000001",
  dealerUserWestline: "30000000-0000-4000-8000-000000000002",
  dealerUserHarbour: "30000000-0000-4000-8000-000000000003",
  dealerUserSahyadri: "30000000-0000-4000-8000-000000000004",
  dealerUserDeccan: "30000000-0000-4000-8000-000000000005",
  dealerWestline: "40000000-0000-4000-8000-000000000001",
  dealerHarbour: "40000000-0000-4000-8000-000000000002",
  dealerSahyadri: "40000000-0000-4000-8000-000000000003",
  dealerDeccan: "40000000-0000-4000-8000-000000000004",
  poolNexonMumbai: "50000000-0000-4000-8000-000000000001",
  poolCretaMmr: "50000000-0000-4000-8000-000000000002",
  poolVitaraMumbai: "50000000-0000-4000-8000-000000000003",
  poolBrezzaMumbai: "50000000-0000-4000-8000-000000000004",
  poolPunchMumbai: "50000000-0000-4000-8000-000000000005",
  poolSwiftMumbai: "50000000-0000-4000-8000-000000000006",
} as const;

function stableUuid(seedKey: string): string {
  const hash = crypto.createHash("sha256").update(seedKey).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

async function seed(): Promise<void> {
  await ensureMigrated();
  const db = getDb();

  // Clear existing seed data cleanly in FK order for idempotent seeding
  await db.execute(sql`
    TRUNCATE TABLE
      auth_attempts,
      auth_tokens,
      auth_identities,
      auth_credentials,
      contact_inquiries,
      city_waitlist,
      call_sessions,
      contact_reveals,
      consents,
      honeytokens,
      pool_questions,
      referrals,
      notifications,
      notification_preferences,
      reviews,
      deliveries,
      bid_scores,
      bid_line_items,
      bid_tiers,
      bids,
      pool_members,
      pool_variants,
      pools,
      dealer_brands,
      dealers,
      variant_prices,
      variants,
      models,
      brands,
      deletion_requests,
      user_sessions,
      otp_challenges,
      users,
      cities,
      ranking_weights,
      verified_savings_ledger,
      audit_log
    RESTART IDENTITY CASCADE;
  `);

  await db.insert(schema.rankingWeights).values({
    id: 1,
    price: 70,
    delivery: 15,
    rating: 10,
    freebies: 5,
  });

  await db.insert(schema.cities).values([
    { id: SEED_IDS.cityMumbai, name: "Mumbai", state: "Maharashtra", stateCode: "MH", slug: "mumbai" },
  ]);

  await db.insert(schema.brands).values([
    { id: SEED_IDS.brandTata, name: "Tata Motors", slug: "tata" },
    { id: SEED_IDS.brandMaruti, name: "Maruti Suzuki", slug: "maruti-suzuki" },
    { id: SEED_IDS.brandHyundai, name: "Hyundai", slug: "hyundai" },
    { id: SEED_IDS.brandMahindra, name: "Mahindra", slug: "mahindra" },
    { id: SEED_IDS.brandKia, name: "Kia", slug: "kia" },
    { id: SEED_IDS.brandToyota, name: "Toyota", slug: "toyota" },
    { id: SEED_IDS.brandSkoda, name: "Škoda", slug: "skoda" },
    { id: SEED_IDS.brandHonda, name: "Honda", slug: "honda" },
    { id: SEED_IDS.brandRenault, name: "Renault", slug: "renault" },
    { id: SEED_IDS.brandVolkswagen, name: "Volkswagen", slug: "volkswagen" },
    { id: SEED_IDS.brandNissan, name: "Nissan", slug: "nissan" },
    { id: SEED_IDS.brandMg, name: "MG Motor", slug: "mg-motor" },
  ]);

  const modelDefs = [
    {
      key: "tata-nexon",
      brandId: SEED_IDS.brandTata,
      name: "Nexon",
      segment: "Compact SUV",
      bodyType: "SUV",
      summary: "5-star safety rated compact SUV with petrol, diesel, and CNG powertrains.",
      variants: [
        { name: "Smart+ 1.2 Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 82_199_000 },
        { name: "Creative 1.2 Petrol DCA", fuel: "petrol", transmission: "DCA", seating: 5, mumbaiPaise: 114_199_000 },
        { name: "Fearless+ 1.5 Diesel AMT", fuel: "diesel", transmission: "AMT", seating: 5, mumbaiPaise: 142_199_000 },
      ],
    },
    {
      key: "tata-punch",
      brandId: SEED_IDS.brandTata,
      name: "Punch",
      segment: "Micro SUV",
      bodyType: "SUV",
      summary: "High-stance city crossover available in petrol and twin-cylinder iCNG.",
      variants: [
        { name: "Adventure 1.2 Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 78_199_000 },
        { name: "Accomplished+ iCNG MT", fuel: "cng", transmission: "MT", seating: 5, mumbaiPaise: 95_599_000 },
      ],
    },
    {
      key: "tata-curvv-ev",
      brandId: SEED_IDS.brandTata,
      name: "Curvv.ev",
      segment: "EV SUV Coupe",
      bodyType: "SUV",
      summary: "Long-range electric SUV coupe with MH road-tax exemption.",
      variants: [
        { name: "Creative 45 kWh", fuel: "ev", transmission: "Automatic", seating: 5, mumbaiPaise: 174_900_000 },
        { name: "Empowered+ 55 kWh", fuel: "ev", transmission: "Automatic", seating: 5, mumbaiPaise: 212_500_000 },
      ],
    },
    {
      key: "tata-harrier",
      brandId: SEED_IDS.brandTata,
      name: "Harrier",
      segment: "Midsize SUV",
      bodyType: "SUV",
      summary: "2.0L Kryotec diesel 5-seater engineered for highway touring.",
      variants: [
        { name: "Pure+ 2.0 Diesel MT", fuel: "diesel", transmission: "MT", seating: 5, mumbaiPaise: 174_900_000 },
        { name: "Fearless 2.0 Diesel AT", fuel: "diesel", transmission: "AT", seating: 5, mumbaiPaise: 242_500_000 },
      ],
    },
    {
      key: "maruti-brezza",
      brandId: SEED_IDS.brandMaruti,
      name: "Brezza",
      segment: "Compact SUV",
      bodyType: "SUV",
      summary: "1.5L K-Series naturally aspirated sub-4m SUV with torque-converter AT option.",
      variants: [
        { name: "VXi 1.5 Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 93_090_000 },
        { name: "ZXi 1.5 Petrol AT", fuel: "petrol", transmission: "AT", seating: 5, mumbaiPaise: 118_984_400 },
      ],
    },
    {
      key: "maruti-grand-vitara",
      brandId: SEED_IDS.brandMaruti,
      name: "Grand Vitara",
      segment: "Midsize SUV",
      bodyType: "SUV",
      summary: "Mild and strong-hybrid midsize SUV tuned for urban fuel efficiency.",
      variants: [
        { name: "Delta Smart Hybrid MT", fuel: "hybrid", transmission: "MT", seating: 5, mumbaiPaise: 121_470_000 },
        { name: "Zeta+ Intelligent Electric Hybrid", fuel: "hybrid", transmission: "e-CVT", seating: 5, mumbaiPaise: 179_654_400 },
      ],
    },
    {
      key: "maruti-swift",
      brandId: SEED_IDS.brandMaruti,
      name: "Swift",
      segment: "Hatchback",
      bodyType: "Hatchback",
      summary: "Popular city hatchback with low running cost and strong resale value.",
      variants: [
        { name: "VXi 1.2 Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 66_790_000 },
        { name: "ZXi+ 1.2 Petrol AMT", fuel: "petrol", transmission: "AMT", seating: 5, mumbaiPaise: 87_390_000 },
      ],
    },
    {
      key: "hyundai-creta",
      brandId: SEED_IDS.brandHyundai,
      name: "Creta",
      segment: "Midsize SUV",
      bodyType: "SUV",
      summary: "Segment benchmark midsize SUV with naturally aspirated petrol, turbo DCT, and diesel.",
      variants: [
        { name: "S(O) 1.5 Petrol IVT", fuel: "petrol", transmission: "IVT", seating: 5, mumbaiPaise: 157_070_000 },
        { name: "SX Tech 1.5 Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 156_950_000 },
        { name: "SX(O) 1.5 Diesel AT", fuel: "diesel", transmission: "AT", seating: 5, mumbaiPaise: 199_990_000 },
      ],
    },
    {
      key: "hyundai-venue",
      brandId: SEED_IDS.brandHyundai,
      name: "Venue",
      segment: "Compact SUV",
      bodyType: "SUV",
      summary: "Feature-rich compact SUV suited to urban and highway driving.",
      variants: [
        { name: "S(O) 1.2 Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 97_200_000 },
        { name: "SX(O) 1.0 Turbo DCT", fuel: "petrol", transmission: "DCT", seating: 5, mumbaiPaise: 134_800_000 },
      ],
    },
    {
      key: "kia-sonet",
      brandId: SEED_IDS.brandKia,
      name: "Sonet",
      segment: "Compact SUV",
      bodyType: "SUV",
      summary: "Compact SUV with petrol and diesel engine options across manual and automatic trims.",
      variants: [
        { name: "HTE 1.2 Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 74_490_000 },
        { name: "HTX 1.5 Diesel MT", fuel: "diesel", transmission: "MT", seating: 5, mumbaiPaise: 116_000_000 },
        { name: "GTX+ 1.0 Turbo DCT", fuel: "petrol", transmission: "DCT", seating: 5, mumbaiPaise: 144_600_000 },
      ],
    },
    {
      key: "toyota-urban-cruiser-taisor",
      brandId: SEED_IDS.brandToyota,
      name: "Urban Cruiser Taisor",
      segment: "Compact SUV",
      bodyType: "SUV",
      summary: "Compact crossover with 1.2L petrol and 1.0L boosterjet turbo-automatic options.",
      variants: [
        { name: "E 1.2 Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 74_300_000 },
        { name: "V 1.0 Turbo MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 110_800_000 },
        { name: "V 1.0 Turbo AT", fuel: "petrol", transmission: "AT", seating: 5, mumbaiPaise: 124_700_000 },
      ],
    },
    {
      key: "skoda-kylaq",
      brandId: SEED_IDS.brandSkoda,
      name: "Kylaq",
      segment: "Compact SUV",
      bodyType: "SUV",
      summary: "Compact SUV powered by a 1.0 TSI petrol engine with manual and torque-converter AT.",
      variants: [
        { name: "Classic 1.0 TSI MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 75_900_000 },
        { name: "Prestige 1.0 TSI AT", fuel: "petrol", transmission: "AT", seating: 5, mumbaiPaise: 128_500_000 },
      ],
    },
    {
      key: "honda-elevate",
      brandId: SEED_IDS.brandHonda,
      name: "Elevate",
      segment: "Midsize SUV",
      bodyType: "SUV",
      summary: "Midsize SUV powered by a 1.5L i-VTEC petrol engine with generous cabin space.",
      variants: [
        { name: "SV 1.5 Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 118_000_000 },
        { name: "ZX 1.5 Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 153_900_000 },
      ],
    },
    {
      key: "honda-city",
      brandId: SEED_IDS.brandHonda,
      name: "City",
      segment: "Midsize Sedan",
      bodyType: "Sedan",
      summary: "Five-seat midsize sedan with refined 1.5L i-VTEC manual and CVT automatic options.",
      variants: [
        { name: "SV 1.5 i-VTEC Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 119_990_000 },
        { name: "ZX 1.5 i-VTEC CVT", fuel: "petrol", transmission: "CVT", seating: 5, mumbaiPaise: 162_600_000 },
      ],
    },
    {
      key: "mahindra-xuv-3xo",
      brandId: SEED_IDS.brandMahindra,
      name: "XUV 3XO",
      segment: "Compact SUV",
      bodyType: "SUV",
      summary: "Turbo-petrol and diesel compact SUV with wide cabin and ADAS upper trims.",
      variants: [
        { name: "MX3 Pro 1.2 Turbo AT", fuel: "petrol", transmission: "AT", seating: 5, mumbaiPaise: 111_300_000 },
        { name: "AX5 L 1.2 TGDi AT", fuel: "petrol", transmission: "AT", seating: 5, mumbaiPaise: 132_750_000 },
      ],
    },
    // Manually maintained ex-showroom references from each maker's India pricing page.
    // Source pages: renault.co.in/cars/renault-kiger/kiger-price.html,
    // volkswagen.co.in/en/models/taigun.html, nissan.in/prices-list.html,
    // mgmotor.co.in/vehicles/comet-ev-electric-car-in-india. Amounts are integer paise.
    {
      key: "renault-kiger",
      brandId: SEED_IDS.brandRenault,
      name: "Kiger",
      segment: "Compact SUV",
      bodyType: "SUV",
      summary: "Compact petrol SUV with manual and turbo automatic configurations.",
      variants: [
        { name: "Authentic 1.0 Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 58_100_000 },
        { name: "Evolution+ 1.0 Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 70_300_000 },
      ],
    },
    {
      key: "volkswagen-taigun",
      brandId: SEED_IDS.brandVolkswagen,
      name: "Taigun",
      segment: "Midsize SUV",
      bodyType: "SUV",
      summary: "Five-seat SUV offered with 1.0-litre and 1.5-litre TSI petrol engines.",
      variants: [
        { name: "Comfortline 1.0 TSI MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 109_990_000 },
        { name: "GT Plus Sport 1.5 TSI DSG", fuel: "petrol", transmission: "DSG", seating: 5, mumbaiPaise: 194_690_000 },
      ],
    },
    {
      key: "nissan-magnite",
      brandId: SEED_IDS.brandNissan,
      name: "Magnite",
      segment: "Compact SUV",
      bodyType: "SUV",
      summary: "Compact petrol SUV with manual, AMT and turbo CVT variants.",
      variants: [
        { name: "VISIA 1.0 Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 56_940_000 },
        { name: "TEKNA+ 1.0 Turbo CVT", fuel: "petrol", transmission: "CVT", seating: 5, mumbaiPaise: 109_900_000 },
      ],
    },
    {
      key: "mg-comet-ev",
      brandId: SEED_IDS.brandMg,
      name: "Comet EV",
      segment: "City EV",
      bodyType: "Hatchback",
      summary: "Compact electric hatchback designed for city journeys and easy parking.",
      variants: [
        { name: "Executive Electric", fuel: "ev", transmission: "Automatic", seating: 4, mumbaiPaise: 78_980_000 },
        { name: "Exclusive FC Electric", fuel: "ev", transmission: "Automatic", seating: 4, mumbaiPaise: 101_680_000 },
      ],
    },
    // Expanded India Lineup (manually verified 2026 OEM ex-showroom references across 12 OEMs)
    {
      key: "honda-amaze",
      brandId: SEED_IDS.brandHonda,
      name: "Amaze",
      segment: "Compact Sedan",
      bodyType: "Sedan",
      summary: "Compact family sedan powered by a 1.2L i-VTEC petrol engine with manual and CVT.",
      variants: [
        { name: "V 1.2 i-VTEC MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 76_500_000 },
        { name: "ZX 1.2 i-VTEC CVT", fuel: "petrol", transmission: "CVT", seating: 5, mumbaiPaise: 100_000_000 },
      ],
    },
    {
      key: "hyundai-exter",
      brandId: SEED_IDS.brandHyundai,
      name: "Exter",
      segment: "Micro SUV",
      bodyType: "SUV",
      summary: "City micro-SUV with 6 airbags standard and petrol or dual-cylinder Hy-CNG options.",
      variants: [
        { name: "EX 1.2 Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 58_060_000 },
        { name: "SX 1.2 Hy-CNG Duo MT", fuel: "cng", transmission: "MT", seating: 5, mumbaiPaise: 84_600_000 },
      ],
    },
    {
      key: "hyundai-verna",
      brandId: SEED_IDS.brandHyundai,
      name: "Verna",
      segment: "Midsize Sedan",
      bodyType: "Sedan",
      summary: "Sleek midsize sedan with 1.5L MPi petrol and 160 PS turbo GDi DCT powertrains.",
      variants: [
        { name: "EX 1.5 MPi Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 109_920_000 },
        { name: "SX(O) 1.5 Turbo GDi DCT", fuel: "petrol", transmission: "DCT", seating: 5, mumbaiPaise: 162_900_000 },
      ],
    },
    {
      key: "hyundai-alcazar",
      brandId: SEED_IDS.brandHyundai,
      name: "Alcazar",
      segment: "3-Row SUV",
      bodyType: "SUV",
      summary: "6- and 7-seater family SUV with captain seats, ADAS, and turbo petrol DCT.",
      variants: [
        { name: "Executive 1.5 Turbo MT (7S)", fuel: "petrol", transmission: "MT", seating: 7, mumbaiPaise: 145_070_000 },
        { name: "Signature 1.5 Turbo DCT (6S)", fuel: "petrol", transmission: "DCT", seating: 6, mumbaiPaise: 209_500_000 },
      ],
    },
    {
      key: "hyundai-ioniq-5",
      brandId: SEED_IDS.brandHyundai,
      name: "Ioniq 5",
      segment: "Flagship EV",
      bodyType: "SUV",
      summary: "Ultra-fast 800V E-GMP electric crossover with long wheelbase and V2L capability.",
      variants: [
        { name: "Long Range 72.6 kWh RWD", fuel: "ev", transmission: "Automatic", seating: 5, mumbaiPaise: 557_060_000 },
      ],
    },
    {
      key: "maruti-dzire",
      brandId: SEED_IDS.brandMaruti,
      name: "Dzire",
      segment: "Compact Sedan",
      bodyType: "Sedan",
      summary: "5-star safety rated 1.2L Z-Series compact sedan in petrol and S-CNG trims.",
      variants: [
        { name: "LXi 1.2 Z-Series Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 63_100_000 },
        { name: "ZXi+ 1.2 Petrol AMT", fuel: "petrol", transmission: "AMT", seating: 5, mumbaiPaise: 95_400_000 },
      ],
    },
    {
      key: "maruti-fronx",
      brandId: SEED_IDS.brandMaruti,
      name: "Fronx",
      segment: "Compact Crossover",
      bodyType: "SUV",
      summary: "Aerodynamic coupe-SUV offering 1.2L petrol, 1.0L Boosterjet AT, and S-CNG.",
      variants: [
        { name: "Sigma 1.2 Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 68_500_000 },
        { name: "Alpha 1.0 Turbo AT", fuel: "petrol", transmission: "AT", seating: 5, mumbaiPaise: 118_400_000 },
      ],
    },
    {
      key: "maruti-ertiga",
      brandId: SEED_IDS.brandMaruti,
      name: "Ertiga",
      segment: "7-Seat MPV",
      bodyType: "MPV",
      summary: "High-utility 7-seat family MPV powered by a 1.5L DualJet Smart Hybrid engine.",
      variants: [
        { name: "LXi (O) 1.5 Petrol MT", fuel: "petrol", transmission: "MT", seating: 7, mumbaiPaise: 88_500_000 },
        { name: "ZXi+ 1.5 Petrol AT", fuel: "petrol", transmission: "AT", seating: 7, mumbaiPaise: 131_900_000 },
      ],
    },
    {
      key: "maruti-jimny",
      brandId: SEED_IDS.brandMaruti,
      name: "Jimny",
      segment: "4x4 Off-Road SUV",
      bodyType: "SUV",
      summary: "Ladder-frame 5-door off-roader with standard ALLGRIP Pro 4WD low-range transfer case.",
      variants: [
        { name: "Zeta 1.5 ALLGRIP Pro MT", fuel: "petrol", transmission: "MT", seating: 4, mumbaiPaise: 126_900_000 },
        { name: "Alpha 1.5 ALLGRIP Pro AT", fuel: "petrol", transmission: "AT", seating: 4, mumbaiPaise: 146_200_000 },
      ],
    },
    {
      key: "maruti-e-vitara",
      brandId: SEED_IDS.brandMaruti,
      name: "e Vitara",
      segment: "Electric SUV",
      bodyType: "SUV",
      summary: "Born-EV SUV built on HEARTECT-e with 49 kWh and 61 kWh LFP battery packs.",
      variants: [
        { name: "Delta 49 kWh Electric", fuel: "ev", transmission: "Automatic", seating: 5, mumbaiPaise: 161_900_000 },
        { name: "Alpha 61 kWh Electric", fuel: "ev", transmission: "Automatic", seating: 5, mumbaiPaise: 202_100_000 },
      ],
    },
    {
      key: "maruti-invicto",
      brandId: SEED_IDS.brandMaruti,
      name: "Invicto",
      segment: "Premium Hybrid MPV",
      bodyType: "MPV",
      summary: "Flagship Nexa 2.0L strong-hybrid MPV with e-CVT and lounge second-row seating.",
      variants: [
        { name: "Zeta+ 2.0 Hybrid e-CVT (7S)", fuel: "hybrid", transmission: "e-CVT", seating: 7, mumbaiPaise: 250_200_000 },
        { name: "Alpha+ 2.0 Hybrid e-CVT (7S)", fuel: "hybrid", transmission: "e-CVT", seating: 7, mumbaiPaise: 287_100_000 },
      ],
    },
    {
      key: "toyota-glanza",
      brandId: SEED_IDS.brandToyota,
      name: "Glanza",
      segment: "Premium Hatchback",
      bodyType: "Hatchback",
      summary: "Spacious urban hatchback with heads-up display, 360 camera trims, and E-CNG.",
      variants: [
        { name: "E 1.2 Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 69_900_000 },
        { name: "V 1.2 Petrol AMT", fuel: "petrol", transmission: "AMT", seating: 5, mumbaiPaise: 109_800_000 },
      ],
    },
    {
      key: "toyota-hyryder",
      brandId: SEED_IDS.brandToyota,
      name: "Urban Cruiser Hyryder",
      segment: "Midsize SUV",
      bodyType: "SUV",
      summary: "Self-charging strong hybrid and NeoDrive mild-hybrid midsize SUV with AWD options.",
      variants: [
        { name: "E NeoDrive 1.5 Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 109_900_000 },
        { name: "V Hybrid e-Drive e-CVT", fuel: "hybrid", transmission: "e-CVT", seating: 5, mumbaiPaise: 201_900_000 },
      ],
    },
    {
      key: "toyota-innova-hycross",
      brandId: SEED_IDS.brandToyota,
      name: "Innova Hycross",
      segment: "Flagship MPV",
      bodyType: "MPV",
      summary: "Monocoque 3-row family MPV with 2.0L TNGA strong-hybrid efficiency and Ottoman seats.",
      variants: [
        { name: "GX 2.0 Petrol AT (7S)", fuel: "petrol", transmission: "AT", seating: 7, mumbaiPaise: 195_900_000 },
        { name: "ZX(O) Hybrid e-CVT (7S)", fuel: "hybrid", transmission: "e-CVT", seating: 7, mumbaiPaise: 319_900_000 },
      ],
    },
    {
      key: "toyota-fortuner",
      brandId: SEED_IDS.brandToyota,
      name: "Fortuner",
      segment: "Full-Size SUV",
      bodyType: "SUV",
      summary: "Flagship body-on-frame 7-seat D-SUV with 2.8L diesel 4x4 and Legender styling.",
      variants: [
        { name: "2.7 Petrol 4x2 AT (7S)", fuel: "petrol", transmission: "AT", seating: 7, mumbaiPaise: 347_600_000 },
        { name: "Legender 2.8 Diesel 4x4 AT", fuel: "diesel", transmission: "AT", seating: 7, mumbaiPaise: 504_600_000 },
      ],
    },
    {
      key: "mahindra-bolero-neo",
      brandId: SEED_IDS.brandMahindra,
      name: "Bolero Neo",
      segment: "Compact Rugged SUV",
      bodyType: "SUV",
      summary: "Body-on-frame 7-seat diesel SUV built for tough city roads and weekend trails.",
      variants: [
        { name: "N4 1.5 mHawk Diesel MT", fuel: "diesel", transmission: "MT", seating: 7, mumbaiPaise: 90_600_000 },
        { name: "N10(O) 1.5 Diesel MT", fuel: "diesel", transmission: "MT", seating: 7, mumbaiPaise: 108_500_000 },
      ],
    },
    {
      key: "mahindra-thar",
      brandId: SEED_IDS.brandMahindra,
      name: "Thar",
      segment: "Lifestyle 4x4 SUV",
      bodyType: "SUV",
      summary: "Iconic 3-door lifestyle off-roader in RWD 1.5L diesel and 4x4 petrol/diesel trims.",
      variants: [
        { name: "AXT RWD 1.5 Diesel MT", fuel: "diesel", transmission: "MT", seating: 4, mumbaiPaise: 103_200_000 },
        { name: "LXT 4WD 2.2 Diesel AT", fuel: "diesel", transmission: "AT", seating: 4, mumbaiPaise: 189_900_000 },
      ],
    },
    {
      key: "mahindra-thar-roxx",
      brandId: SEED_IDS.brandMahindra,
      name: "Thar Roxx",
      segment: "5-Door 4x4 SUV",
      bodyType: "SUV",
      summary: "5-door family off-roader combining panoramic sunroof luxury with CrawlSmart 4x4 hardware.",
      variants: [
        { name: "MX1 RWD 2.0 Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 125_200_000 },
        { name: "AX7L 4WD 2.2 Diesel AT", fuel: "diesel", transmission: "AT", seating: 5, mumbaiPaise: 235_200_000 },
      ],
    },
    {
      key: "mahindra-scorpio-classic",
      brandId: SEED_IDS.brandMahindra,
      name: "Scorpio Classic",
      segment: "Traditional SUV",
      bodyType: "SUV",
      summary: "Time-tested 7-seat rear-wheel-drive diesel SUV powered by 2.2L mHawk torque.",
      variants: [
        { name: "Classic S 2.2 Diesel MT", fuel: "diesel", transmission: "MT", seating: 7, mumbaiPaise: 134_300_000 },
        { name: "Classic S11 2.2 Diesel MT", fuel: "diesel", transmission: "MT", seating: 7, mumbaiPaise: 174_800_000 },
      ],
    },
    {
      key: "mahindra-xuv-7xo",
      brandId: SEED_IDS.brandMahindra,
      name: "XUV 7XO",
      segment: "Flagship 3-Row SUV",
      bodyType: "SUV",
      summary: "3-row flagship SUV with twin 200 PS / 185 PS engines, ADAS Level 2, and optional AWD.",
      variants: [
        { name: "AX 2.0 Turbo Petrol MT (7S)", fuel: "petrol", transmission: "MT", seating: 7, mumbaiPaise: 139_900_000 },
        { name: "AX7L 2.2 Diesel AWD AT (7S)", fuel: "diesel", transmission: "AT", seating: 7, mumbaiPaise: 257_900_000 },
      ],
    },
    {
      key: "tata-altroz",
      brandId: SEED_IDS.brandTata,
      name: "Altroz",
      segment: "Premium Hatchback",
      bodyType: "Hatchback",
      summary: "5-star safety ALFA-architecture hatchback in petrol, twin-cylinder iCNG, and diesel.",
      variants: [
        { name: "Smart 1.2 Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 59_900_000 },
        { name: "Creative 1.2 Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 81_000_000 },
        { name: "Accomplished S 1.5 Diesel MT", fuel: "diesel", transmission: "MT", seating: 5, mumbaiPaise: 109_000_000 },
      ],
    },
    {
      key: "tata-safari",
      brandId: SEED_IDS.brandTata,
      name: "Safari",
      segment: "Flagship 3-Row SUV",
      bodyType: "SUV",
      summary: "5-star BNCAP 3-row flagship SUV with ventilated captain seats and ADAS suite.",
      variants: [
        { name: "Smart 2.0 Diesel MT (7S)", fuel: "diesel", transmission: "MT", seating: 7, mumbaiPaise: 133_900_000 },
        { name: "Pure X 2.0 Diesel MT (7S)", fuel: "diesel", transmission: "MT", seating: 7, mumbaiPaise: 196_000_000 },
        { name: "Accomplished+ 2.0 Diesel AT", fuel: "diesel", transmission: "AT", seating: 7, mumbaiPaise: 267_600_000 },
      ],
    },
    {
      key: "tata-sierra",
      brandId: SEED_IDS.brandTata,
      name: "Sierra",
      segment: "Midsize SUV",
      bodyType: "SUV",
      summary: "Reimagined alpine-glass SUV available in turbo petrol/diesel and long-range EV.",
      variants: [
        { name: "Smart 1.5 Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 114_900_000 },
        { name: "EV Long Range Automatic", fuel: "ev", transmission: "Automatic", seating: 5, mumbaiPaise: 187_900_000 },
        { name: "Accomplished 1.5 Turbo AT", fuel: "petrol", transmission: "AT", seating: 5, mumbaiPaise: 215_900_000 },
      ],
    },
    {
      key: "kia-carens",
      brandId: SEED_IDS.brandKia,
      name: "Carens",
      segment: "Family MPV",
      bodyType: "MPV",
      summary: "Three-row family recreational vehicle with 6-airbag safety and electric one-touch tumble.",
      variants: [
        { name: "Premium 1.5 Petrol MT (7S)", fuel: "petrol", transmission: "MT", seating: 7, mumbaiPaise: 106_000_000 },
        { name: "Luxury+ 1.5 Diesel AT (7S)", fuel: "diesel", transmission: "AT", seating: 7, mumbaiPaise: 197_000_000 },
      ],
    },
    {
      key: "kia-seltos",
      brandId: SEED_IDS.brandKia,
      name: "Seltos",
      segment: "Midsize SUV",
      bodyType: "SUV",
      summary: "Feature-packed midsize SUV with panoramic dual screens, Level 2 ADAS, and turbo DCT.",
      variants: [
        { name: "HTE 1.5 Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 110_000_000 },
        { name: "X-Line 1.5 Turbo DCT", fuel: "petrol", transmission: "DCT", seating: 5, mumbaiPaise: 218_200_000 },
      ],
    },
    {
      key: "skoda-slavia",
      brandId: SEED_IDS.brandSkoda,
      name: "Slavia",
      segment: "Midsize Sedan",
      bodyType: "Sedan",
      summary: "5-star GNCAP European sedan built on MQB-A0-IN with 1.0L TSI and 1.5L TSI DSG.",
      variants: [
        { name: "Classic 1.0 TSI MT", fuel: "petrol", transmission: "MT", seating: 5, mumbaiPaise: 99_900_000 },
        { name: "Prestige 1.5 TSI DSG", fuel: "petrol", transmission: "DSG", seating: 5, mumbaiPaise: 188_400_000 },
      ],
    },
    {
      key: "mg-hector-plus",
      brandId: SEED_IDS.brandMg,
      name: "Hector Plus",
      segment: "6/7-Seat SUV",
      bodyType: "SUV",
      summary: "Large connected 3-row SUV with 14-inch portrait touchscreen and Level 2 ADAS.",
      variants: [
        { name: "Select Pro 1.5 Petrol CVT (7S)", fuel: "petrol", transmission: "CVT", seating: 7, mumbaiPaise: 180_000_000 },
        { name: "Savvy Pro 1.5 Turbo CVT (6S)", fuel: "petrol", transmission: "CVT", seating: 6, mumbaiPaise: 231_500_000 },
      ],
    },
  ];

  const variantIdByKey = new Map<string, string>();
  const modelIdByKey = new Map<string, string>();

  for (const m of modelDefs) {
    const modelId = stableUuid(`model:${m.key}`);
    modelIdByKey.set(m.key, modelId);
    await db.insert(schema.models).values({
      id: modelId,
      brandId: m.brandId,
      name: m.name,
      segment: m.segment,
      slug: m.key,
      bodyType: m.bodyType,
      summary: m.summary,
    });

    for (const v of m.variants) {
      const vKey = `${m.key}:${v.name}`;
      const variantId = stableUuid(`variant:${vKey}`);
      variantIdByKey.set(vKey, variantId);
      await db.insert(schema.variants).values({
        id: variantId,
        modelId,
        name: v.name,
        fuel: v.fuel,
        transmission: v.transmission,
        seating: v.seating,
      });
      await db.insert(schema.variantPrices).values([
        {
          variantId,
          cityId: SEED_IDS.cityMumbai,
          exShowroomPaise: v.mumbaiPaise,
          effectiveFrom: "2026-12-01",
          isReferenceSeed: true,
        },
      ]);
    }
  }

  const now = new Date();
  const daysFromNow = (d: number) => new Date(now.getTime() + d * 86_400_000);
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);

  // Admin & Dealer users
  const coreUsers = [
    {
      id: SEED_IDS.adminUser,
      phone: "+919820000001",
      handle: "Ops #0001 · Convoy",
      role: "admin" as const,
      fullName: "Rohan Deshmukh",
      email: "ops@convoy.example",
      cityId: SEED_IDS.cityMumbai,
      totpEnabled: true,
    },
    {
      id: SEED_IDS.dealerUserWestline,
      phone: "+919820000101",
      handle: "Dealer #101 · Mumbai",
      role: "dealer" as const,
      fullName: "Siddharth Kulkarni",
      email: "sales@westlinemotors.example",
      cityId: SEED_IDS.cityMumbai,
      totpEnabled: true,
    },
    {
      id: SEED_IDS.dealerUserHarbour,
      phone: "+919820000102",
      handle: "Dealer #102 · Mumbai",
      role: "dealer" as const,
      fullName: "Neha Sawant",
      email: "fleet@harbourview.example",
      cityId: SEED_IDS.cityMumbai,
      totpEnabled: true,
    },
    {
      id: SEED_IDS.dealerUserSahyadri,
      phone: "+919820000201",
      handle: "Dealer #201 · Navi Mumbai",
      role: "dealer" as const,
      fullName: "Vikram Joshi",
      email: "quotes@sahyadriauto.example",
      cityId: SEED_IDS.cityMumbai,
      totpEnabled: true,
    },
    {
      id: SEED_IDS.dealerUserDeccan,
      phone: "+919820000202",
      handle: "Dealer #202 · Thane",
      role: "dealer" as const,
      fullName: "Meera Gokhale",
      email: "deals@deccanmobility.example",
      cityId: SEED_IDS.cityMumbai,
      totpEnabled: true,
    },
  ];

  for (const u of coreUsers) {
    await db.insert(schema.users).values({
      id: u.id,
      phoneEncrypted: encryptPhone(u.phone),
      phoneHmac: hashPhoneForLookup(u.phone),
      publicHandle: u.handle,
      role: u.role,
      fullName: u.fullName,
      publicDisplayName: toPublicDisplayName(u.fullName),
      email: u.email,
      cityId: u.cityId,
      consentAt: daysAgo(15),
      totpEnabled: u.totpEnabled,
    });
    await db.insert(schema.notificationPreferences).values({
      userId: u.id,
      whatsappOptIn: true,
      smsOptIn: true,
      emailOptIn: true,
    });
  }

  // 12 Demo Buyers
  const buyerSeeds = [
    { idx: 1, name: "Aarav Sharma", city: SEED_IDS.cityMumbai, phone: "+919820001001" },
    { idx: 2, name: "Priya Nair", city: SEED_IDS.cityMumbai, phone: "+919820001002" },
    { idx: 3, name: "Karan Mehta", city: SEED_IDS.cityMumbai, phone: "+919820001003" },
    { idx: 4, name: "Ananya Iyer", city: SEED_IDS.cityMumbai, phone: "+919820001004" },
    { idx: 5, name: "Devansh Patil", city: SEED_IDS.cityMumbai, phone: "+919820001005" },
    { idx: 6, name: "Rhea Dsouza", city: SEED_IDS.cityMumbai, phone: "+919820001006" },
    { idx: 7, name: "Arjun Rao", city: SEED_IDS.cityMumbai, phone: "+919820001007" },
    { idx: 8, name: "Sneha Kulkarni", city: SEED_IDS.cityMumbai, phone: "+919820002001" },
    { idx: 9, name: "Aditya Phadke", city: SEED_IDS.cityMumbai, phone: "+919820002002" },
    { idx: 10, name: "Tanvi Gore", city: SEED_IDS.cityMumbai, phone: "+919820002003" },
    { idx: 11, name: "Nikhil Kamat", city: SEED_IDS.cityMumbai, phone: "+919820002004" },
    { idx: 12, name: "Kavya Menon", city: SEED_IDS.cityMumbai, phone: "+919820001008" },
  ];

  const buyerIds: string[] = [];
  for (const b of buyerSeeds) {
    const id = stableUuid(`buyer:${b.idx}`);
    buyerIds.push(id);
    const cityLabel = b.city === SEED_IDS.cityMumbai ? "Mumbai" : "Navi Mumbai";
    await db.insert(schema.users).values({
      id,
      phoneEncrypted: encryptPhone(b.phone),
      phoneHmac: hashPhoneForLookup(b.phone),
      publicHandle: `Buyer #${4800 + b.idx} · ${cityLabel}`,
      role: "buyer",
      fullName: b.name,
      publicDisplayName: toPublicDisplayName(b.name),
      cityId: b.city,
      consentAt: daysAgo(10),
    });
    await db.insert(schema.notificationPreferences).values({
      userId: id,
      whatsappOptIn: true,
      smsOptIn: true,
      emailOptIn: false,
    });
  }

  // 4 Verified Dealers + 1 Pending Dealer Queue Example
  await db.insert(schema.dealers).values([
    {
      id: SEED_IDS.dealerWestline,
      ownerUserId: SEED_IDS.dealerUserWestline,
      legalName: "Westline Mobility Pvt Ltd",
      displayName: "Westline Motors · Andheri West",
      gstin: "27AABCW1001M1Z5",
      cityId: SEED_IDS.cityMumbai,
      address: "Link Road, Andheri West, Mumbai 400053",
      status: "approved",
      ratingAvg: "4.70",
      ratingCount: 28,
      verifiedAt: daysAgo(20),
    },
    {
      id: SEED_IDS.dealerHarbour,
      ownerUserId: SEED_IDS.dealerUserHarbour,
      legalName: "Harbourview Wheels LLP",
      displayName: "Harbourview Wheels · Worli",
      gstin: "27AABCH2002M1Z8",
      cityId: SEED_IDS.cityMumbai,
      address: "Dr Annie Besant Road, Worli, Mumbai 400018",
      status: "approved",
      ratingAvg: "4.50",
      ratingCount: 19,
      verifiedAt: daysAgo(18),
    },
    {
      id: SEED_IDS.dealerSahyadri,
      ownerUserId: SEED_IDS.dealerUserSahyadri,
      legalName: "Sahyadri Autoworks Pvt Ltd",
      displayName: "Sahyadri Auto · Vashi",
      gstin: "27AABCS3003M1Z2",
      cityId: SEED_IDS.cityMumbai,
      address: "Sector 17, Vashi, Navi Mumbai 400703",
      status: "approved",
      ratingAvg: "4.60",
      ratingCount: 22,
      verifiedAt: daysAgo(16),
    },
    {
      id: SEED_IDS.dealerDeccan,
      ownerUserId: SEED_IDS.dealerUserDeccan,
      legalName: "Deccan Crest Automobiles Pvt Ltd",
      displayName: "Deccan Crest · Thane West",
      gstin: "27AABCD4004M1Z9",
      cityId: SEED_IDS.cityMumbai,
      address: "Ghodbunder Road, Thane West 400607",
      status: "approved",
      ratingAvg: "4.35",
      ratingCount: 11,
      verifiedAt: daysAgo(12),
    },
  ]);

  await db.insert(schema.dealerBrands).values([
    { dealerId: SEED_IDS.dealerWestline, brandId: SEED_IDS.brandTata, authDocPath: "verified/westline-tata.pdf" },
    { dealerId: SEED_IDS.dealerWestline, brandId: SEED_IDS.brandMaruti, authDocPath: "verified/westline-maruti.pdf" },
    { dealerId: SEED_IDS.dealerHarbour, brandId: SEED_IDS.brandMaruti, authDocPath: "verified/harbour-maruti.pdf" },
    { dealerId: SEED_IDS.dealerHarbour, brandId: SEED_IDS.brandTata, authDocPath: "verified/harbour-tata.pdf" },
    { dealerId: SEED_IDS.dealerSahyadri, brandId: SEED_IDS.brandHyundai, authDocPath: "verified/sahyadri-hyundai.pdf" },
    { dealerId: SEED_IDS.dealerDeccan, brandId: SEED_IDS.brandHyundai, authDocPath: "verified/deccan-hyundai.pdf" },
  ]);

  // Seed Honeytoken Canary contacts per dealer (FR-084)
  await db.insert(schema.honeytokens).values([
    { dealerId: SEED_IDS.dealerWestline, virtualNumber: "+918040009001", label: "Canary #WL-01" },
    { dealerId: SEED_IDS.dealerHarbour, virtualNumber: "+918040009002", label: "Canary #HV-01" },
    { dealerId: SEED_IDS.dealerSahyadri, virtualNumber: "+918040009003", label: "Canary #SA-01" },
    { dealerId: SEED_IDS.dealerDeccan, virtualNumber: "+918040009004", label: "Canary #DC-01" },
  ]);

  // Pools across lifecycle states
  await db.insert(schema.pools).values([
    {
      id: SEED_IDS.poolNexonMumbai,
      slug: "mumbai-tata-nexon-dec",
      title: "Tata Nexon · Mumbai Month-End Pool",
      cityId: SEED_IDS.cityMumbai,
      modelId: modelIdByKey.get("tata-nexon")!,
      segmentFilter: "Compact SUV",
      budgetMaxPaise: 180_000_000,
      cycleTag: "Month-End Target Window",
      state: "open",
      minSize: 5,
      targetSize: 12,
      maxSize: 25,
      opensAt: daysAgo(5),
      closesAt: daysFromNow(9),
      createdBy: buyerIds[0],
    },
    {
      id: SEED_IDS.poolCretaMmr,
      slug: "navi-mumbai-hyundai-creta-dec",
      title: "Hyundai Creta · Navi Mumbai Pool",
      cityId: SEED_IDS.cityMumbai,
      modelId: modelIdByKey.get("hyundai-creta")!,
      segmentFilter: "Midsize SUV",
      budgetMaxPaise: 245_000_000,
      cycleTag: "14-Day Standard",
      state: "open",
      minSize: 5,
      targetSize: 10,
      maxSize: 20,
      opensAt: daysAgo(3),
      closesAt: daysFromNow(11),
      createdBy: buyerIds[7],
    },
    {
      id: SEED_IDS.poolVitaraMumbai,
      slug: "mumbai-grand-vitara-bidding",
      title: "Maruti Grand Vitara · Mumbai Sealing Window",
      cityId: SEED_IDS.cityMumbai,
      modelId: modelIdByKey.get("maruti-grand-vitara")!,
      segmentFilter: "Midsize SUV",
      budgetMaxPaise: 220_000_000,
      cycleTag: "Month-End Target Window",
      state: "bidding",
      minSize: 5,
      targetSize: 10,
      maxSize: 20,
      opensAt: daysAgo(15),
      closesAt: daysAgo(1),
      biddingEndsAt: daysFromNow(2),
      createdBy: buyerIds[1],
    },
    {
      id: SEED_IDS.poolBrezzaMumbai,
      slug: "mumbai-brezza-awarded",
      title: "Maruti Brezza · Mumbai Awarded Pool",
      cityId: SEED_IDS.cityMumbai,
      modelId: modelIdByKey.get("maruti-brezza")!,
      segmentFilter: "Compact SUV",
      budgetMaxPaise: 160_000_000,
      cycleTag: "Month-End Target Window",
      state: "awarded",
      minSize: 5,
      targetSize: 8,
      maxSize: 15,
      opensAt: daysAgo(19),
      closesAt: daysAgo(5),
      biddingEndsAt: daysAgo(2),
      confirmEndsAt: daysFromNow(2),
      createdBy: buyerIds[0],
    },
    {
      id: SEED_IDS.poolPunchMumbai,
      slug: "mumbai-tata-punch-open",
      title: "Tata Punch · Mumbai Entry SUV Pool",
      cityId: SEED_IDS.cityMumbai,
      modelId: modelIdByKey.get("tata-punch")!,
      segmentFilter: "Micro SUV",
      budgetMaxPaise: 120_000_000,
      cycleTag: "14-Day Standard",
      state: "open",
      minSize: 5,
      targetSize: 10,
      maxSize: 20,
      opensAt: daysAgo(2),
      closesAt: daysFromNow(12),
      createdBy: buyerIds[2],
    },
    {
      id: SEED_IDS.poolSwiftMumbai,
      slug: "mumbai-maruti-swift-open",
      title: "Maruti Swift · Mumbai City Pool",
      cityId: SEED_IDS.cityMumbai,
      modelId: modelIdByKey.get("maruti-swift")!,
      segmentFilter: "Hatchback",
      budgetMaxPaise: 110_000_000,
      cycleTag: "Month-End Target Window",
      state: "open",
      minSize: 5,
      targetSize: 10,
      maxSize: 20,
      opensAt: daysAgo(1),
      closesAt: daysFromNow(13),
      createdBy: buyerIds[3],
    },
  ]);

  const nexonCreativeId = variantIdByKey.get("tata-nexon:Creative 1.2 Petrol DCA")!;
  const nexonSmartId = variantIdByKey.get("tata-nexon:Smart+ 1.2 Petrol MT")!;
  const nexonDieselId = variantIdByKey.get("tata-nexon:Fearless+ 1.5 Diesel AMT")!;
  const punchAdventureId = variantIdByKey.get("tata-punch:Adventure 1.2 Petrol MT")!;
  const punchCngId = variantIdByKey.get("tata-punch:Accomplished+ iCNG MT")!;
  const swiftVxiId = variantIdByKey.get("maruti-swift:VXi 1.2 Petrol MT")!;
  const swiftZxiId = variantIdByKey.get("maruti-swift:ZXi+ 1.2 Petrol AMT")!;
  const cretaIvtId = variantIdByKey.get("hyundai-creta:S(O) 1.5 Petrol IVT")!;
  const vitaraDeltaId = variantIdByKey.get("maruti-grand-vitara:Delta Smart Hybrid MT")!;
  const vitaraZetaId = variantIdByKey.get("maruti-grand-vitara:Zeta+ Intelligent Electric Hybrid")!;
  const brezzaVxiId = variantIdByKey.get("maruti-brezza:VXi 1.5 Petrol MT")!;
  const brezzaZxiId = variantIdByKey.get("maruti-brezza:ZXi 1.5 Petrol AT")!;

  await db.insert(schema.poolVariants).values([
    { poolId: SEED_IDS.poolNexonMumbai, variantId: nexonSmartId },
    { poolId: SEED_IDS.poolNexonMumbai, variantId: nexonCreativeId },
    { poolId: SEED_IDS.poolNexonMumbai, variantId: nexonDieselId },
    { poolId: SEED_IDS.poolCretaMmr, variantId: cretaIvtId },
    { poolId: SEED_IDS.poolVitaraMumbai, variantId: vitaraDeltaId },
    { poolId: SEED_IDS.poolVitaraMumbai, variantId: vitaraZetaId },
    { poolId: SEED_IDS.poolBrezzaMumbai, variantId: brezzaVxiId },
    { poolId: SEED_IDS.poolBrezzaMumbai, variantId: brezzaZxiId },
    { poolId: SEED_IDS.poolPunchMumbai, variantId: punchAdventureId },
    { poolId: SEED_IDS.poolPunchMumbai, variantId: punchCngId },
    { poolId: SEED_IDS.poolSwiftMumbai, variantId: swiftVxiId },
    { poolId: SEED_IDS.poolSwiftMumbai, variantId: swiftZxiId },
  ]);

  // Pool Members (7 in Nexon Mumbai, 4 in Creta Navi Mumbai, 6 in Vitara Bidding, 6 in Brezza Awarded, 3 in Punch Open, 3 in Swift Open)
  await db.insert(schema.poolMembers).values([
    { poolId: SEED_IDS.poolPunchMumbai, userId: buyerIds[2]!, variantId: punchAdventureId, colorPref: "Tropical Mist", wantsExchange: false, wantsFinanceQuote: true },
    { poolId: SEED_IDS.poolPunchMumbai, userId: buyerIds[4]!, variantId: punchCngId, colorPref: "Atomic Orange", wantsExchange: true, wantsFinanceQuote: false },
    { poolId: SEED_IDS.poolPunchMumbai, userId: buyerIds[5]!, variantId: punchCngId, colorPref: "Daytona Grey", wantsExchange: false, wantsFinanceQuote: true },
    { poolId: SEED_IDS.poolSwiftMumbai, userId: buyerIds[3]!, variantId: swiftVxiId, colorPref: "Pearl Arctic White", wantsExchange: false, wantsFinanceQuote: false },
    { poolId: SEED_IDS.poolSwiftMumbai, userId: buyerIds[6]!, variantId: swiftZxiId, colorPref: "Sizzling Red", wantsExchange: true, wantsFinanceQuote: true },
    { poolId: SEED_IDS.poolSwiftMumbai, userId: buyerIds[11]!, variantId: swiftZxiId, colorPref: "Luster Blue", wantsExchange: false, wantsFinanceQuote: true },
    { poolId: SEED_IDS.poolNexonMumbai, userId: buyerIds[0]!, variantId: nexonCreativeId, colorPref: "Pristine White", wantsExchange: true, wantsFinanceQuote: false },
    { poolId: SEED_IDS.poolNexonMumbai, userId: buyerIds[1]!, variantId: nexonCreativeId, colorPref: "Daytona Grey", wantsExchange: false, wantsFinanceQuote: true },
    { poolId: SEED_IDS.poolNexonMumbai, userId: buyerIds[2]!, variantId: nexonSmartId, colorPref: "Pristine White", wantsExchange: false, wantsFinanceQuote: true },
    { poolId: SEED_IDS.poolNexonMumbai, userId: buyerIds[3]!, variantId: nexonDieselId, colorPref: "Creative Ocean", wantsExchange: true, wantsFinanceQuote: false },
    { poolId: SEED_IDS.poolNexonMumbai, userId: buyerIds[4]!, variantId: nexonCreativeId, colorPref: "Flame Red", wantsExchange: false, wantsFinanceQuote: false },
    { poolId: SEED_IDS.poolNexonMumbai, userId: buyerIds[5]!, variantId: nexonSmartId, colorPref: "Daytona Grey", wantsExchange: true, wantsFinanceQuote: true },
    { poolId: SEED_IDS.poolNexonMumbai, userId: buyerIds[6]!, variantId: nexonCreativeId, colorPref: "Pristine White", wantsExchange: false, wantsFinanceQuote: false },

    { poolId: SEED_IDS.poolCretaMmr, userId: buyerIds[7]!, variantId: cretaIvtId, colorPref: "Abyss Black", wantsExchange: true, wantsFinanceQuote: false },
    { poolId: SEED_IDS.poolCretaMmr, userId: buyerIds[8]!, variantId: cretaIvtId, colorPref: "Atlas White", wantsExchange: false, wantsFinanceQuote: true },
    { poolId: SEED_IDS.poolCretaMmr, userId: buyerIds[9]!, variantId: cretaIvtId, colorPref: "Titan Grey", wantsExchange: false, wantsFinanceQuote: false },
    { poolId: SEED_IDS.poolCretaMmr, userId: buyerIds[10]!, variantId: cretaIvtId, colorPref: "Atlas White", wantsExchange: true, wantsFinanceQuote: true },

    { poolId: SEED_IDS.poolVitaraMumbai, userId: buyerIds[1]!, variantId: vitaraDeltaId, colorPref: "Grandeur Grey" },
    { poolId: SEED_IDS.poolVitaraMumbai, userId: buyerIds[2]!, variantId: vitaraZetaId, colorPref: "Nexa Blue" },
    { poolId: SEED_IDS.poolVitaraMumbai, userId: buyerIds[3]!, variantId: vitaraZetaId, colorPref: "Arctic White" },
    { poolId: SEED_IDS.poolVitaraMumbai, userId: buyerIds[4]!, variantId: vitaraDeltaId, colorPref: "Splendid Silver" },
    { poolId: SEED_IDS.poolVitaraMumbai, userId: buyerIds[5]!, variantId: vitaraZetaId, colorPref: "Arctic White" },
    { poolId: SEED_IDS.poolVitaraMumbai, userId: buyerIds[11]!, variantId: vitaraDeltaId, colorPref: "Nexa Blue" },

    { poolId: SEED_IDS.poolBrezzaMumbai, userId: buyerIds[0]!, variantId: brezzaZxiId, colorPref: "Sizzling Red", wantsExchange: true },
    { poolId: SEED_IDS.poolBrezzaMumbai, userId: buyerIds[1]!, variantId: brezzaVxiId, colorPref: "Pearl Arctic White" },
    { poolId: SEED_IDS.poolBrezzaMumbai, userId: buyerIds[2]!, variantId: brezzaZxiId, colorPref: "Magma Grey" },
    { poolId: SEED_IDS.poolBrezzaMumbai, userId: buyerIds[3]!, variantId: brezzaZxiId, colorPref: "Pearl Arctic White" },
    { poolId: SEED_IDS.poolBrezzaMumbai, userId: buyerIds[4]!, variantId: brezzaVxiId, colorPref: "Splendid Silver" },
    { poolId: SEED_IDS.poolBrezzaMumbai, userId: buyerIds[11]!, variantId: brezzaZxiId, colorPref: "Magma Grey" },
  ]);

  // Anonymous Pool Q&A thread (FR-086 — zero phone numbers!)
  await db.insert(schema.poolQuestions).values([
    {
      poolId: SEED_IDS.poolNexonMumbai,
      authorUserId: buyerIds[0]!,
      authorHandle: "Buyer #4801 · Mumbai",
      role: "buyer",
      body: "Can buyers arrange zero-dep insurance outside the showroom without voiding the group discount?",
    },
    {
      poolId: SEED_IDS.poolNexonMumbai,
      authorUserId: SEED_IDS.dealerUserWestline,
      authorHandle: "Westline Motors (Verified)",
      role: "dealer",
      body: "Yes — bids must itemise insurance separately and allow self-arranged IRDAI policies unless stated explicitly.",
    },
  ]);

  // Sealed Bids on Awarded Brezza Pool (ranked cleanly for 3-column Carwow-style BidCompare)
  const bidWestlineId = stableUuid("bid:brezza:westline");
  const bidHarbourId = stableUuid("bid:brezza:harbour");

  await db.insert(schema.bids).values([
    {
      id: bidWestlineId,
      poolId: SEED_IDS.poolBrezzaMumbai,
      dealerId: SEED_IDS.dealerWestline,
      status: "won",
      deliveryDays: 14,
      validUntil: "2026-12-31",
      terms: "Valid across VXi/ZXi stock allocated in December cycle. Self-insurance welcome with identical group discount.",
      noHiddenChargesAttested: true,
      submittedAt: daysAgo(3),
      updatedAt: daysAgo(3),
    },
    {
      id: bidHarbourId,
      poolId: SEED_IDS.poolBrezzaMumbai,
      dealerId: SEED_IDS.dealerHarbour,
      status: "lost",
      deliveryDays: 21,
      validUntil: "2026-12-31",
      terms: "Standard dealer insurance bundle recommended; optional extended warranty excluded from base on-road.",
      noHiddenChargesAttested: true,
      submittedAt: daysAgo(2),
      updatedAt: daysAgo(2),
    },
  ]);

  await db.insert(schema.bidTiers).values([
    { bidId: bidWestlineId, minBuyers: 3, discountPaise: 3_200_000 },
    { bidId: bidWestlineId, minBuyers: 5, discountPaise: 4_800_000 },
    { bidId: bidWestlineId, minBuyers: 10, discountPaise: 6_500_000 },
    { bidId: bidHarbourId, minBuyers: 3, discountPaise: 2_500_000 },
    { bidId: bidHarbourId, minBuyers: 5, discountPaise: 3_900_000 },
    { bidId: bidHarbourId, minBuyers: 10, discountPaise: 5_200_000 },
  ]);

  await db.insert(schema.bidLineItems).values([
    // Westline Brezza ZXi AT (Rs 11,89,844 ex-showroom gross -> net after Rs 48k pool-of-6 discount)
    { bidId: bidWestlineId, variantId: brezzaZxiId, kind: "ex_showroom", label: "Ex-Showroom Mumbai", amountPaise: 118_984_400, included: true },
    { bidId: bidWestlineId, variantId: brezzaZxiId, kind: "rto", label: "MH-02 Individual Registration + Smart Card", amountPaise: 14_278_100, included: true },
    { bidId: bidWestlineId, variantId: brezzaZxiId, kind: "insurance", label: "1+3 Zero-Dep + RTI Comprehensive", amountPaise: 4_150_000, included: true },
    { bidId: bidWestlineId, variantId: brezzaZxiId, kind: "tcs", label: "TCS 1% (Section 206C)", amountPaise: 1_189_800, included: true },
    { bidId: bidWestlineId, variantId: brezzaZxiId, kind: "handling", label: "Logistic / Handling Fee (Waived)", amountPaise: 0, included: true },
    { bidId: bidWestlineId, variantId: brezzaZxiId, kind: "fastag", label: "FASTag", amountPaise: 60_000, included: true },
    { bidId: bidWestlineId, variantId: brezzaZxiId, kind: "accessory", label: "3D Mats + Mudflaps + Boot Tray Included", amountPaise: 450_000, included: true },
    { bidId: bidWestlineId, variantId: brezzaZxiId, kind: "warranty", label: "Optional 4th+5th Year Royal Shield", amountPaise: 1_950_000, included: false },

    // Harbourview Brezza ZXi AT
    { bidId: bidHarbourId, variantId: brezzaZxiId, kind: "ex_showroom", label: "Ex-Showroom Mumbai", amountPaise: 118_984_400, included: true },
    { bidId: bidHarbourId, variantId: brezzaZxiId, kind: "rto", label: "MH-01 Individual Registration", amountPaise: 14_278_100, included: true },
    { bidId: bidHarbourId, variantId: brezzaZxiId, kind: "insurance", label: "Dealer Comprehensive 1+3", amountPaise: 4_650_000, included: true },
    { bidId: bidHarbourId, variantId: brezzaZxiId, kind: "tcs", label: "TCS 1% (Section 206C)", amountPaise: 1_189_800, included: true },
    { bidId: bidHarbourId, variantId: brezzaZxiId, kind: "handling", label: "Dealer Prep & Transit Handling", amountPaise: 350_000, included: true },
    { bidId: bidHarbourId, variantId: brezzaZxiId, kind: "fastag", label: "FASTag", amountPaise: 60_000, included: true },
    { bidId: bidHarbourId, variantId: brezzaZxiId, kind: "accessory", label: "Mudflaps Included", amountPaise: 180_000, included: true },
  ]);

  await db.insert(schema.bidScores).values([
    {
      bidId: bidWestlineId,
      total: "97.00",
      netOnRoadPaise: 134_312_300,
      applicableDiscountPaise: 4_800_000,
      breakdown: { priceScore: 100, deliveryScore: 100, ratingScore: 94, freebiesScore: 100 },
    },
    {
      bidId: bidHarbourId,
      total: "9.00",
      netOnRoadPaise: 135_792_300,
      applicableDiscountPaise: 3_900_000,
      breakdown: { priceScore: 0, deliveryScore: 0, ratingScore: 90, freebiesScore: 0 },
    },
  ]);

  // Also one sealed bid inside the active Bidding pool (Vitara Mumbai) so sealed isolation RLS can be demonstrated & tested immediately!
  const bidVitaraWestlineId = stableUuid("bid:vitara:westline");
  await db.insert(schema.bids).values({
    id: bidVitaraWestlineId,
    poolId: SEED_IDS.poolVitaraMumbai,
    dealerId: SEED_IDS.dealerWestline,
    status: "submitted",
    deliveryDays: 18,
    validUntil: "2026-12-31",
    terms: "Sealed quote for Grand Vitara Mumbai buyers; redeemable across Pearl White & Nexa Blue units.",
    noHiddenChargesAttested: true,
    submittedAt: daysAgo(1),
    updatedAt: daysAgo(1),
  });
  await db.insert(schema.bidTiers).values([
    { bidId: bidVitaraWestlineId, minBuyers: 5, discountPaise: 5_500_000 },
    { bidId: bidVitaraWestlineId, minBuyers: 10, discountPaise: 7_500_000 },
  ]);
  await db.insert(schema.bidLineItems).values([
    { bidId: bidVitaraWestlineId, variantId: vitaraZetaId, kind: "ex_showroom", label: "Ex-Showroom Mumbai", amountPaise: 179_654_400, included: true },
    { bidId: bidVitaraWestlineId, variantId: vitaraZetaId, kind: "rto", label: "MH Individual Strong Hybrid RTO", amountPaise: 21_558_500, included: true },
    { bidId: bidVitaraWestlineId, variantId: vitaraZetaId, kind: "insurance", label: "Zero-Dep Comprehensive", amountPaise: 5_400_000, included: true },
    { bidId: bidVitaraWestlineId, variantId: vitaraZetaId, kind: "tcs", label: "TCS 1%", amountPaise: 1_796_500, included: true },
    { bidId: bidVitaraWestlineId, variantId: vitaraZetaId, kind: "handling", label: "Handling Fee (Waived)", amountPaise: 0, included: true },
    { bidId: bidVitaraWestlineId, variantId: vitaraZetaId, kind: "fastag", label: "FASTag", amountPaise: 60_000, included: true },
  ]);

  // Verified Savings Ledger (clearly labeled seeded pilot benchmarks per docs/10 & docs/15)
  await db.insert(schema.verifiedSavingsLedger).values([
    {
      cityName: "Mumbai",
      brandName: "Maruti Suzuki",
      modelName: "Brezza",
      variantName: "ZXi 1.5 Petrol AT",
      poolSize: 6,
      exShowroomPaise: 118_984_400,
      walkInQuotePaise: 139_690_000,
      winningBidPaise: 134_312_300,
      savingsPaise: 5_377_700,
      isReferenceSeed: true,
      fulfilledMonth: "2026-12 (Demo Benchmark)",
    },
    {
      cityName: "Navi Mumbai",
      brandName: "Tata Motors",
      modelName: "Nexon",
      variantName: "Creative 1.2 Petrol DCA",
      poolSize: 9,
      exShowroomPaise: 114_199_000,
      walkInQuotePaise: 134_200_000,
      winningBidPaise: 128_950_000,
      savingsPaise: 5_250_000,
      isReferenceSeed: true,
      fulfilledMonth: "2026-11 (Demo Benchmark)",
    },
    {
      cityName: "Mumbai",
      brandName: "Hyundai",
      modelName: "Venue",
      variantName: "SX(O) 1.0 Turbo DCT",
      poolSize: 7,
      exShowroomPaise: 134_800_000,
      walkInQuotePaise: 158_400_000,
      winningBidPaise: 153_200_000,
      savingsPaise: 5_200_000,
      isReferenceSeed: true,
      fulfilledMonth: "2026-11 (Demo Benchmark)",
    },
  ]);

  const sampleContactPhone = prepareOptionalContactPhone("+919820001122");
  await db.insert(schema.contactInquiries).values({
    referenceCode: "CD-INQ-SEED01",
    name: "Ananya Kulkarni",
    email: "ananya.k@example.in",
    phoneEncrypted: sampleContactPhone.phoneEncrypted,
    phoneHmac: sampleContactPhone.phoneHmac,
    phoneMasked: sampleContactPhone.phoneMasked,
    topic: "dealer_partnership",
    citySlug: "mumbai",
    message: "Authorised Mumbai West dealership interested in onboarding for Creta and Seltos sealed-bid cohorts.",
    status: "open",
    ipHash: hashDeterministicToken("seed-contact-1"),
  });

  const sampleWaitlist = prepareWaitlistContact({
    contactChannel: "email",
    email: "pune.launch.interest@example.in",
  });
  await db.insert(schema.cityWaitlist).values({
    citySlug: "pune",
    cityName: "Pune",
    contactChannel: sampleWaitlist.contactChannel,
    email: sampleWaitlist.email,
    phoneEncrypted: sampleWaitlist.phoneEncrypted,
    contactHash: sampleWaitlist.contactHash,
    contactMasked: sampleWaitlist.contactMasked,
    preferredModel: "Tata Nexon",
    ipHash: hashDeterministicToken("seed-waitlist-1"),
  });

  await db.insert(schema.auditLog).values({
    actorId: SEED_IDS.adminUser,
    action: "seed_initialized",
    entity: "system",
    entityId: "mvp-seed",
    diff: { cities: 1, brands: 12, models: modelDefs.length, pools: 6 },
  });

  console.log("Seeded GroupDrive Mumbai Metropolitan Region catalog, dealers, pools, bids, and privacy ledger.");
}

seed()
  .catch((err: unknown) => {
    console.error("Seed failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeAllDbClients();
  });
