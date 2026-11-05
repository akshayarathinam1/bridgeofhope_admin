// In-memory stand-in for the Django API. With USE_MOCKS, client.ts sends every request here
// instead of the network. Routes, shapes and permission checks follow docs/backend-contract.md;
// state lives for the page session and a reload starts fresh.
import { CAUSES } from "@/lib/causes";
import { can, type Capability } from "@/lib/permissions";
import type {
  AboutSection,
  AdminUser,
  AuditLogEntry,
  CauseAllocation,
  DashboardStats,
  OverviewStats,
  GalleryImage,
  HeroSection,
  ImpactStat,
  NotificationLogEntry,
  Program,
  ReconciliationRun,
  Subscription,
  TeamMember,
  DonationDetail,
  DonationListItem,
  DonationStatus,
  Enquiry,
  FoundationSettings,
  Frequency,
  NotificationItem,
  NotificationPrefs,
  Paginated,
  PaymentMethod,
  ReceiptSummary,
  Refund,
  Report,
  ReportType,
  Role,
  SessionInfo,
  Transaction,
  TransactionDetail,
  TransactionStatus,
  UserProfile,
} from "@/types/api";

type Query = Record<string, string | number | boolean | null | undefined>;
type Values = Record<string, unknown>;

export interface MockRequest {
  method: string;
  path: string;
  query?: Query;
  body?: unknown;
  token: string | null;
}

const PAGE_SIZE = 20;
const HOUR = 3_600_000;
const now = Date.now();
const hoursAgo = (h: number) => new Date(now - h * HOUR).toISOString();
const daysAgo = (d: number) => hoursAgo(d * 24);
const stamp = () => new Date().toISOString();

// Deterministic pseudo-random numbers so the sample data is the same on every load.
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = <T>(items: readonly T[]) => items[Math.floor(rand() * items.length)];
const hex = (n: number) => Array.from({ length: n }, () => Math.floor(rand() * 16).toString(16)).join("");
const alnum = (n: number) => Array.from({ length: n }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789"[Math.floor(rand() * 33)]).join("");

// ---------------------------------------------------------------------------
// Sample data
// ---------------------------------------------------------------------------

interface MockUser extends AdminUser {
  password_changed_at: string | null;
  prefs: NotificationPrefs;
  read: Set<string>;
  sessions: SessionInfo[];
}

function user(id: number, username: string, first: string, last: string, role: AdminUser["role"], joinedDays: number, active = true, email?: string): MockUser {
  return {
    id, username, first_name: first, last_name: last, role, is_active: active,
    email: email ?? `${first.toLowerCase()}@bridgeofhope.example`,
    last_login: active ? hoursAgo(id * 7) : daysAgo(60), date_joined: daysAgo(joinedDays),
    password_changed_at: daysAgo(joinedDays / 3),
    prefs: { payment_failed: true, refund_updates: true, new_enquiry: true, admin_changes: role === "superadmin" },
    read: new Set(),
    sessions: [
      { id: `s${id}-current`, device: "Chrome on Windows", ip_address: "49.37.12.80", last_active: stamp(), current: true },
      { id: `s${id}-phone`, device: "Safari on iPhone", ip_address: "106.51.23.4", last_active: hoursAgo(26), current: false },
    ],
  };
}

// Usernames match scripts/seed_dev_users.py where they exist there.
const users: MockUser[] = [
  user(1, "dev_superadmin", "Akshaya", "Rathinam", "superadmin", 420, true, "rathinamakshaya4@gmail.com"),
  user(2, "dev_staff", "Priya", "Subramanian", "admin", 300),
  user(3, "ramesh.i", "Ramesh", "Iyer", "admin", 240),
  user(4, "fatima.s", "Fatima", "Sheikh", "admin", 180),
  user(5, "divya.m", "Divya", "Menon", "admin", 260, false),
];

let foundation: FoundationSettings = {
  name: "Bridge of Hope Foundation",
  contact_email: "contact@bridgeofhope.example",
  phone: "+91 98765 43210",
  address: "12 Hope Street, Chennai, Tamil Nadu 600001",
  logo: null,
  updated_at: daysAgo(12),
};

interface Payment {
  id: string;
  txn: string;
  donor: DonationDetail["donor"];
  is_anonymous: boolean;
  cause: (typeof CAUSES)[number];
  amount: number;
  frequency: Frequency;
  outcome: "created" | "paid" | "failed";
  order_id: string;
  payment_id: string | null;
  method: PaymentMethod | null;
  failure_reason: string;
  created_at: string;
  paid_at: string | null;
  subscription_id: string | null;
  receipt: ReceiptSummary | null;
  refunds: Refund[];
}

const donorNames = [
  "Meera Iyer", "Arjun Nair", "Kavya Reddy", "Rohan Gupta", "Ananya Das", "Vikram Shah", "Sneha Pillai",
  "Karthik Rao", "Joseph Thomas", "Lakshmi Menon", "Aditya Joshi", "Neha Verma", "Suresh Kumar", "Pooja Bhat",
  "Harini Krishnan", "Imran Qureshi", "Deepa Raman", "Sanjay Mehta",
];
const cities = [["Chennai", "Tamil Nadu"], ["Bengaluru", "Karnataka"], ["Mumbai", "Maharashtra"], ["Kochi", "Kerala"], ["Hyderabad", "Telangana"], ["Coimbatore", "Tamil Nadu"]];
const failures = ["Payment declined by the bank", "UPI request expired before approval", "Card authentication failed", "Insufficient balance"];
const emailOf = (name: string) => `${name.toLowerCase().replace(/\s+/g, ".")}@example.com`;
const donors = donorNames.map((name, i) => {
  const [city, state] = pick(cities);
  return { id: i + 1, full_name: name, email: emailOf(name), phone: `+91 9${Math.floor(rand() * 1e9).toString().padStart(9, "0")}`, pan_masked: `ABC••••${Math.floor(rand() * 90 + 10)}K`, city, state };
});

function financialYear(iso: string) {
  const d = new Date(iso);
  const start = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

const subscriptions = new Map<string, { id: string; status: string; paid_cycles: number; started_at: string; cancelled_at?: string }>();
const payments: Payment[] = [];
let receiptSeq = 180;
for (let i = 0; i < 240; i++) {
  const donor = pick(donors);
  const cause = pick(CAUSES);
  const frequency: Frequency = rand() < 0.22 ? "monthly" : "one_time";
  const hours = i * 42 + rand() * 30 + 2;
  const created = hoursAgo(hours);
  const roll = rand();
  const outcome: Payment["outcome"] = roll < 0.07 ? "failed" : roll < 0.1 && hours < 96 ? "created" : "paid";
  const paid = outcome === "paid";
  let subscription_id: string | null = null;
  if (frequency === "monthly") {
    const key = `${donor.id}:${cause.slug}`;
    const sub = subscriptions.get(key) ?? { id: `sub_${alnum(14)}`, status: subscriptions.size % 6 === 4 ? "cancelled" : "active", paid_cycles: 0, started_at: created };
    if (paid) sub.paid_cycles += 1;
    sub.started_at = created < sub.started_at ? created : sub.started_at;
    subscriptions.set(key, sub);
    subscription_id = sub.id;
  }
  payments.push({
    id: `${hex(8)}-${hex(4)}-4${hex(3)}-${hex(4)}-${hex(12)}`,
    txn: `TXN${String(48210 - i).padStart(6, "0")}`,
    donor,
    is_anonymous: rand() < 0.08,
    cause,
    amount: pick([500, 500, 1000, 1000, 1500, 2000, 2500, 5000, 10000, 25000]),
    frequency,
    outcome,
    order_id: `order_${alnum(14)}`,
    payment_id: outcome === "created" ? null : `pay_${alnum(14)}`,
    method: outcome === "created" ? null : pick(["upi", "upi", "upi", "card", "card", "netbanking", "wallet"] as const),
    failure_reason: outcome === "failed" ? pick(failures) : "",
    created_at: created,
    paid_at: paid ? created : null,
    subscription_id,
    receipt: paid
      ? {
          id: 5000 + i,
          receipt_number: `BOH/${financialYear(created)}/${String(receiptSeq--).padStart(5, "0")}`,
          financial_year: financialYear(created),
          status: i % 13 === 6 ? "generated" : "sent",
          sent_to_email: donor.email,
          email_sent_at: i % 13 === 6 ? null : created,
          pdf_ready: true,
        }
      : null,
    refunds: [],
  });
}

// A full refund, a partial one and one Razorpay hasn't confirmed yet.
const paidPayments = payments.filter((p) => p.outcome === "paid");
function seedRefund(p: Payment, amount: number, status: Refund["status"], hours: number, reason: string) {
  p.refunds.push({
    id: `rf_${hex(10)}`, razorpay_refund_id: `rfnd_${alnum(14)}`, amount_inr: amount, reason, status,
    requested_by: "Ramesh Iyer", requested_at: hoursAgo(hours), processed_at: status === "processed" ? hoursAgo(hours - 3) : null,
  });
}
seedRefund(paidPayments[6], paidPayments[6].amount, "processed", 140, "Donor made the same donation twice");
seedRefund(paidPayments[14], Math.round(paidPayments[14].amount / 2), "processed", 400, "Donor asked to reduce the amount");
seedRefund(paidPayments[2], paidPayments[2].amount, "pending", 3, "Charged by mistake, donor called");

const enquiryRows: [string, string, string, string, Enquiry["status"]][] = [
  ["Meera Iyer", "", "Receipt not received", "I donated ₹2,000 last week but haven't received my 80G receipt yet. Could you resend it?", "new"],
    ["Pooja Sundaram", "", "Volunteer Application – Education", "I would love to teach mathematics and English to elementary school children on weekends.\n\nArea of interest: Education\n\nAvailability: Weekends", "new"],
  ["Karthik Raja", "", "Volunteer Application – Medical Support", "I am a registered nurse and want to assist in community health camps.\n\nArea of interest: Medical Support\n\nAvailability: Weekday mornings", "in_progress"],
  ["Rohan Gupta", "", "Volunteer Application – Elderly Care", "I am a social worker and can assist with recreational activities for elders.\n\nArea of interest: Elderly Care\n\nAvailability: Weekday evenings", "new"],
  ["Harini Krishnan", "Acme Ltd", "CSR partnership", "Our company would like to support the Elderly Care program this financial year. Who should we talk to?", "new"],
  ["Sneha Pillai", "", "Change my monthly donation", "Please move my monthly donation from Education to Medical Support from next month.", "in_progress"],
  ["Joseph Thomas", "The Hindu", "Story on medical camps", "We're writing about rural medical camps and would like to visit one of yours.", "in_progress"],
  ["Neha Verma", "", "Donating children's books", "Can I drop off children's books at your Chennai office?", "resolved"],
  ["Imran Qureshi", "", "Payment failed twice", "My UPI payment failed twice yesterday. Was any money taken?", "resolved"],
  ["Deepa Raman", "", "Internship", "I'm a social work student looking for a summer internship.", "resolved"],
];
const enquiries: Enquiry[] = enquiryRows.map(([name, org, subject, message, status], i) => ({
  id: 120 - i, full_name: name, email: emailOf(name), phone: i % 3 === 0 ? "+91 98765 1234" + i : "", organization: org,
  subject, message, status, admin_notes: status === "resolved" ? "Replied by email." : "",
  created_at: hoursAgo(i * 21 + 3), updated_at: hoursAgo(i * 21),
}));

// Events created while the page is open (refund confirmations, admin changes).
const events: NotificationItem[] = [
  { id: "admin-seed", kind: "admin", title: "Admin deactivated", body: "Divya Menon's account was deactivated.", href: "/admins", created_at: daysAgo(4), read: false },
];

// --- Website content -----------------------------------------------------------

/** A flat coloured stand-in for an uploaded photo, so the sample gallery has something to show. */
function placeholderImage(label: string, hue: number) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420"><rect width="640" height="420" fill="hsl(${hue} 45% 82%)"/><circle cx="520" cy="90" r="46" fill="hsl(${hue} 50% 92%)"/><path d="M0 420 L210 230 L330 330 L430 260 L640 420Z" fill="hsl(${hue} 40% 62%)"/><text x="32" y="60" font-family="sans-serif" font-size="26" fill="hsl(${hue} 45% 28%)">${label}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const PROGRAM_COPY: Record<string, [string, string, string, number]> = {
  "education": ["Books, fees and tutoring for children who would otherwise leave school.", "Scholarships, after-school tutoring and school kits for 400 children across Chennai.", "📚", 210],
  "child-orphan-care": ["A safe home and a family for children without one.", "Our home in Tambaram cares for 38 children with meals, schooling and counselling.", "🏠", 25],
  "elderly-care": ["Dignity, company and care for elders living alone.", "Daily meals, health checks and a day centre for 120 elders.", "🧓", 280],
  "medical-support": ["Treatment for families who can't afford it.", "Free medical camps in villages and help with hospital bills for surgeries.", "🩺", 0],
  "social-services": ["Relief and support when families need it most.", "Flood relief, ration kits and skills training for women.", "🤝", 160],
};

const programs: Program[] = CAUSES.map((c, i) => {
  const [tagline, description, icon, hue] = PROGRAM_COPY[c.slug];
  return { id: i + 1, slug: c.slug, name: c.name, tagline, description, icon, cover_image: placeholderImage(c.name, hue), display_order: i, is_active: true };
});

const galleryCaptions = ["Morning class", "Distribution day", "Volunteers at work", "Annual day", "Health camp", "New building", "Festival celebration"];
const gallery: GalleryImage[] = Array.from({ length: 16 }, (_, i) => {
  const program = programs[i % programs.length];
  const caption = galleryCaptions[i % galleryCaptions.length];
  return {
    id: i + 1, title: `${program.name}: ${caption}`, caption: `${caption} at our ${program.name.toLowerCase()} program.`,
    image: placeholderImage(caption, PROGRAM_COPY[program.slug][3]), program: program.slug, category: program.slug,
    display_order: i, is_active: i % 7 !== 5, uploaded_at: daysAgo(i * 6 + 1),
  };
});

const hero: HeroSection[] = [{
  id: 1, title: "Every child deserves a bridge to hope", subtitle: "Education, care and medical help for families in Tamil Nadu since 2009.",
  description: "", cta_text: "Donate Now", cta_link: "/donate", background_image: placeholderImage("Hero", 210), is_active: true, updated_at: daysAgo(20),
}];
const impactStats: ImpactStat[] = [
  ["Children in school", "400+", "📚"], ["Elders cared for", "120", "🧓"], ["Medical camps held", "65", "🩺"], ["Years of service", "16", "⭐"],
].map(([label, value, icon], i) => ({ id: i + 1, label, value, icon, display_order: i, is_active: true }));
const about: AboutSection[] = ([
  ["mission", "Our Mission", "To give children, elders and families in need the education, care and medical help that lets them build a better life."],
  ["vision", "Our Vision", "A society where no one is left behind because of poverty, age or illness."],
  ["story", "Our Story", "Bridge of Hope began in 2009 when a group of friends started tutoring ten children in a borrowed classroom in Chennai."],
  ["values", "Our Values", "Compassion, transparency and respect for every person we serve."],
] as const).map(([section_type, title, content], i) => ({ id: i + 1, section_type, title, content, image: null, updated_at: daysAgo(40 + i) }));
const team: TeamMember[] = [
  ["Dr. Revathi Sundaram", "Founder & Trustee"], ["Anand Krishnan", "Programs Director"], ["Shalini George", "Head of Child Care"], ["Mohammed Rafiq", "Volunteer Coordinator"],
].map(([name, role], i) => ({ id: i + 1, name, role, bio: "", photo: null, linkedin: "", display_order: i, is_active: true }));

/** Admin CRUD collections at admin/content/<path>/, all with numeric ids. */
const CONTENT: Record<string, { rows: { id: number }[]; name: (row: Values) => string; required: string[] }> = {
  programs: { rows: programs, name: (r) => String(r.name), required: ["name", "slug", "description"] },
  gallery: { rows: gallery, name: (r) => String(r.title || "Photo"), required: ["image"] },
  hero: { rows: hero, name: () => "Home page hero", required: ["title"] },
  "impact-stats": { rows: impactStats, name: (r) => String(r.label), required: ["label", "value"] },
  about: { rows: about, name: (r) => String(r.title), required: ["section_type", "title", "content"] },
  team: { rows: team, name: (r) => String(r.name), required: ["name", "role"] },
};

// --- Super Admin logs ------------------------------------------------------------

const auditLog: AuditLogEntry[] = [
  { id: "audit-3", user_name: "Akshaya Rathinam", action: "deactivated", entity_type: "user", entity_label: "Divya Menon", old_value: { is_active: true }, new_value: { is_active: false }, created_at: daysAgo(4) },
  { id: "audit-2", user_name: "Priya Subramanian", action: "updated", entity_type: "program", entity_label: "Education", old_value: { tagline: "Books and fees for children." }, new_value: { tagline: programs[0].tagline }, created_at: daysAgo(9) },
  { id: "audit-1", user_name: "Ramesh Iyer", action: "uploaded", entity_type: "gallery photo", entity_label: gallery[0].title, old_value: null, new_value: { title: gallery[0].title }, created_at: daysAgo(12) },
];

/** Who changed what. The backend writes one row for every admin mutation. */
function audit(me: MockUser, action: string, entity_type: string, entity_label: string, old_value: Values | null, new_value: Values | null) {
  auditLog.unshift({ id: `audit-${Date.now()}-${auditLog.length}`, user_name: fullName(me), action, entity_type, entity_label, old_value, new_value, created_at: stamp() });
}

/** Only the fields a change touched, before and after, for the audit log. */
function diff(before: Values, values: Values) {
  const keys = Object.keys(values).filter((k) => k in before && before[k] !== values[k]);
  return [Object.fromEntries(keys.map((k) => [k, before[k]])), Object.fromEntries(keys.map((k) => [k, values[k]]))] as const;
}

const notificationLog: NotificationLogEntry[] = payments
  .filter((p) => p.outcome === "paid")
  .slice(0, 40)
  .flatMap((p, i): NotificationLogEntry[] => {
    const emailFailed = i % 11 === 4;
    const rows: NotificationLogEntry[] = [{
      id: `nl-${i}-e`, donation_id: p.id, recipient: p.donor.email, channel: "email", template: "receipt_80g",
      status: emailFailed ? "failed" : "sent", error: emailFailed ? "Mailbox unavailable (550)" : "", sent_at: emailFailed ? null : p.paid_at, created_at: p.paid_at!,
    }];
    if (i % 3 === 0) {
      const waFailed = i % 9 === 6;
      rows.push({
        id: `nl-${i}-w`, donation_id: p.id, recipient: p.donor.phone, channel: "whatsapp", template: "thank_you",
        status: waFailed ? "failed" : "sent", error: waFailed ? "Number is not on WhatsApp" : "", sent_at: waFailed ? null : p.paid_at, created_at: p.paid_at!,
      });
    }
    return rows;
  });

/** One run per day: our captured total against Razorpay's settlement report. */
function reconcile(date: string, id: string): ReconciliationRun {
  const day = payments.filter((p) => p.outcome === "paid" && p.paid_at?.slice(0, 10) === date);
  const db = day.reduce((s, p) => s + p.amount, 0);
  // Two sample days where a payment reached Razorpay but its webhook never marked it paid.
  const missing = ["rec-3", "rec-9"].includes(id) ? [{ razorpay_payment_id: `pay_${alnum(14)}`, amount_inr: 1000, side: "razorpay" as const }] : [];
  const razorpay = db + missing.reduce((s, u) => s + u.amount_inr, 0);
  return { id, run_date: date, db_total_inr: db, razorpay_total_inr: razorpay, difference_inr: razorpay - db, status: missing.length ? "mismatch" : "matched", unmatched: missing };
}
const reconciliationRuns: ReconciliationRun[] = Array.from({ length: 30 }, (_, i) => reconcile(daysAgo(i + 1).slice(0, 10), `rec-${i + 1}`));

// ---------------------------------------------------------------------------
// Derived views
// ---------------------------------------------------------------------------

const processedRefunds = (p: Payment) => p.refunds.filter((r) => r.status === "processed").reduce((s, r) => s + r.amount_inr, 0);
const pendingRefund = (p: Payment) => p.refunds.find((r) => r.status === "pending");
const refundable = (p: Payment) => p.amount - processedRefunds(p) - (pendingRefund(p)?.amount_inr ?? 0);

function donationStatus(p: Payment): DonationStatus {
  if (p.outcome !== "paid") return p.outcome;
  const refunded = processedRefunds(p);
  return refunded >= p.amount ? "refunded" : refunded > 0 ? "partially_refunded" : "paid";
}

const TXN_STATUS: Record<DonationStatus, TransactionStatus> = {
  created: "pending", failed: "failed", paid: "success", partially_refunded: "partially_refunded", refunded: "refunded",
};
const GATEWAY_STATUS: Record<DonationStatus, string> = {
  created: "created", failed: "failed", paid: "captured", partially_refunded: "captured", refunded: "refunded",
};

/** Lists never show an anonymous donor's name or email; detail views do, for 80G receipts. */
const visibleName = (p: Payment) => (p.is_anonymous ? "Anonymous donor" : p.donor.full_name);
const visibleEmail = (p: Payment) => (p.is_anonymous ? "" : p.donor.email);

function donationItem(p: Payment): DonationListItem {
  return {
    id: p.id, donor_name: visibleName(p), donor_email: visibleEmail(p), is_anonymous: p.is_anonymous,
    campaign_name: p.cause.name, campaign_slug: p.cause.slug, amount_inr: p.amount, refunded_inr: processedRefunds(p),
    frequency: p.frequency, status: donationStatus(p), transaction_id: p.txn, receipt_number: p.receipt?.receipt_number ?? null,
    created_at: p.created_at, paid_at: p.paid_at,
  };
}

function donationDetail(p: Payment): DonationDetail {
  const sub = p.subscription_id ? [...subscriptions.values()].find((s) => s.id === p.subscription_id)! : null;
  const item = donationItem(p);
  return {
    ...item, donor_name: p.donor.full_name, donor_email: p.donor.email, donor: p.donor, receipt: p.receipt,
    subscription: sub ? { id: sub.id, status: sub.status, paid_cycles: sub.paid_cycles } : null,
    transaction: { id: p.txn, razorpay_order_id: p.order_id, razorpay_payment_id: p.payment_id, method: p.method, status: TXN_STATUS[item.status], paid_at: p.paid_at },
  };
}

function transactionItem(p: Payment): Transaction {
  const status = donationStatus(p);
  return {
    id: p.txn, donation_id: p.id, razorpay_order_id: p.order_id, razorpay_payment_id: p.payment_id,
    donor_name: visibleName(p), donor_email: visibleEmail(p), is_anonymous: p.is_anonymous,
    amount_inr: p.amount, refunded_inr: processedRefunds(p), method: p.method, status: TXN_STATUS[status],
    gateway_status: GATEWAY_STATUS[status], failure_reason: p.failure_reason, created_at: p.created_at, paid_at: p.paid_at,
    has_pending_refund: !!pendingRefund(p),
  };
}

function transactionDetail(p: Payment): TransactionDetail {
  return {
    ...transactionItem(p), donor_name: p.donor.full_name, donor_email: p.donor.email, campaign_name: p.cause.name,
    refundable_inr: ["paid", "partially_refunded"].includes(donationStatus(p)) ? refundable(p) : 0,
    refunds: [...p.refunds].sort((a, b) => b.requested_at.localeCompare(a.requested_at)),
  };
}

const isCaptured = (p: Payment) => p.outcome === "paid";
const monthKey = (iso: string) => iso.slice(0, 7);
const thisMonth = new Date(now).toISOString().slice(0, 7);
const lastMonth = (() => {
  const d = new Date(now);
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return d.toISOString().slice(0, 7);
})();

function kpi(values: (inMonth: (iso: string | null) => boolean) => number) {
  return {
    value: values(() => true),
    this_month: values((iso) => !!iso && monthKey(iso) === thisMonth),
    last_month: values((iso) => !!iso && monthKey(iso) === lastMonth),
  };
}

const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

// Mirrors dashboard_alerts / dashboard_activity in the backend's admin_api/views.py.
function dashboardAlerts(me: MockUser, failed: Payment[]): NonNullable<DashboardStats["alerts"]> {
  const alerts: NonNullable<DashboardStats["alerts"]> = [];
  const weekAgo = now - 7 * 24 * HOUR;
  const failedWeek = failed.filter((p) => new Date(p.created_at).getTime() >= weekAgo).length;
  if (can(me.role, "donations.view") && failedWeek) {
    alerts.push({ kind: "payment_failed", tone: "danger", href: "/donations", title: `${failedWeek} payment${failedWeek === 1 ? "" : "s"} failed this week`, body: "Donors may need help finishing their gift. Check the failure reasons under Donations." });
  }
  const halted = [...subscriptions.values()].filter((s) => s.status === "halted").length;
  if (can(me.role, "subscriptions.manage") && halted) {
    alerts.push({ kind: "subscription_halted", tone: "danger", href: "/subscriptions", title: `${halted} monthly donation${halted === 1 ? "" : "s"} stopped`, body: "Razorpay halted these after repeated failed charges. Ask the donor to update their payment method." });
  }
  const waiting = enquiries.filter((e) => e.status === "new" && !/volunteer/i.test(e.subject));
  const oldest = waiting.map((e) => e.created_at).sort()[0];
  if (can(me.role, "enquiries.manage") && oldest && new Date(oldest).getTime() < now - 2 * 24 * HOUR) {
    alerts.push({ kind: "enquiries_waiting", tone: "pending", href: "/enquiries", title: `${waiting.length} contact enquir${waiting.length === 1 ? "y" : "ies"} waiting for a reply`, body: `The oldest arrived ${new Date(oldest).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}.` });
  }
  return alerts;
}

function dashboardActivity(me: MockUser, captured: Payment[], failed: Payment[]): NonNullable<DashboardStats["activity"]> {
  const items: NonNullable<DashboardStats["activity"]> = [];
  if (can(me.role, "donations.view")) {
    for (const p of captured.slice(0, 8)) items.push({ kind: "donation", at: p.paid_at!, href: `/donations?open=${p.id}`, title: `${visibleName(p)} donated ${rupees(p.amount)}`, body: p.cause.name });
    for (const p of failed.slice(0, 8)) items.push({ kind: "payment_failed", at: p.created_at, href: `/donations?open=${p.id}`, title: `Payment of ${rupees(p.amount)} failed`, body: p.failure_reason || "No reason given by Razorpay." });
  }
  if (can(me.role, "enquiries.manage")) {
    for (const e of enquiries.filter((e) => !/volunteer/i.test(e.subject)).slice(0, 8)) items.push({ kind: "enquiry", at: e.created_at, href: `/enquiries?open=${e.id}`, title: `New enquiry from ${e.full_name}`, body: e.subject });
  }
  return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);
}

function dashboard(me: MockUser): DashboardStats {
  const captured = payments.filter(isCaptured);
  const failed = payments.filter((p) => p.outcome === "failed");
  const pending = payments.filter((p) => p.outcome === "created");
  const allTxns = payments;
  const firstGift = new Map<number, string>();
  for (const p of [...captured].reverse()) if (!firstGift.has(p.donor.id)) firstGift.set(p.donor.id, p.paid_at!);
  const refundedAll = captured.reduce((s, p) => s + processedRefunds(p), 0);
  const grossAll = captured.reduce((s, p) => s + p.amount, 0);
  const successRate = allTxns.length > 0 ? Math.round((captured.length / allTxns.length) * 1000) / 10 : 0;
  const pendingRefundAmt = captured.reduce((s, p) => s + (pendingRefund(p)?.amount_inr ?? 0), 0);
  return {
    kpis: {
      // Combined overall donation net (both roles)
      donations_inr: kpi((inMonth) => captured.filter((p) => inMonth(p.paid_at)).reduce((s, p) => s + p.amount - processedRefunds(p), 0)),
      donors: kpi((inMonth) => [...firstGift.values()].filter((d) => inMonth(d)).length),
      successful_transactions: kpi((inMonth) => captured.filter((p) => inMonth(p.paid_at)).length),
      active_monthly: kpi((inMonth) => [...subscriptions.values()].filter((s) => s.status === "active" && inMonth(s.started_at)).length),
      // Superadmin dashboard KPI cards
      gross_inr: kpi((inMonth) => captured.filter((p) => inMonth(p.paid_at)).reduce((s, p) => s + p.amount, 0)),
      net_inr: kpi((inMonth) => captured.filter((p) => inMonth(p.paid_at)).reduce((s, p) => s + p.amount - processedRefunds(p), 0)),
      refunds_inr: kpi((inMonth) => captured.filter((p) => inMonth(p.paid_at)).reduce((s, p) => s + processedRefunds(p), 0)),
      total_transactions: kpi((inMonth) => allTxns.filter((p) => inMonth(p.paid_at ?? p.created_at)).length),
    },
    txn_summary: {
      success_rate: successRate,
      failed_count: failed.length,
      successful_count: captured.length,
      pending_count: pending.length,
      refunded_amount: refundedAll,
      pending_refund_amount: pendingRefundAmt,
    },
    alerts: dashboardAlerts(me, failed),
    activity: dashboardActivity(me, captured, failed),
    // Staff see totals only: no donor names leave the server for them.
    recent_donations: can(me.role, "donations.view") ? payments.slice(0, 5).map(donationItem) : [],
    recent_enquiries: can(me.role, "enquiries.manage") ? enquiries.slice(0, 3) : [],
    // Superadmin sees recent transactions on the dashboard
    recent_transactions: can(me.role, "transactions.view") ? payments.slice(0, 8).map(transactionItem) : [],
  };
}

// Mirrors DashboardOverviewStatsView in the backend's admin_api/views.py.
function overviewStats(): OverviewStats {
  const captured = payments.filter(isCaptured);
  const children = impactStats.filter((s) => s.is_active && /child/i.test(s.label)).sort((a, b) => a.display_order - b.display_order)[0];
  const yearAgo = now - 365 * 24 * HOUR;
  return {
    total_children: children ? { value: children.value, label: children.label } : null,
    staff_members: users.filter((u) => u.is_active && u.role === "admin").length,
    active_donors: new Set(captured.filter((p) => p.paid_at && new Date(p.paid_at).getTime() >= yearAgo).map((p) => p.donor.id)).size,
    donations_inr: kpi((inMonth) => captured.filter((p) => inMonth(p.paid_at)).reduce((s, p) => s + p.amount - processedRefunds(p), 0)),
    successful_donations: kpi((inMonth) => captured.filter((p) => inMonth(p.paid_at)).length),
  };
}

// Mirrors DashboardCauseAllocationView in the backend's admin_api/views.py.
function causeAllocation(from: string, to: string): CauseAllocation {
  const captured = payments.filter((p) => isCaptured(p) && inRange(p.paid_at, from, to));
  const rows = CAUSES.map((c) => {
    const list = captured.filter((p) => p.cause.slug === c.slug);
    const gross = list.reduce((s, p) => s + p.amount, 0);
    return { slug: c.slug, name: c.name, donations: list.length, donors: new Set(list.map((p) => p.donor.id)).size, gross_inr: gross, net_inr: gross - list.reduce((s, p) => s + processedRefunds(p), 0) };
  });
  const total = rows.reduce((s, r) => s + r.net_inr, 0);
  return {
    from_date: from,
    to_date: to,
    total_inr: total,
    causes: rows.map((r) => ({ ...r, share: total ? Math.round((r.net_inr * 1000) / total) / 10 : 0 })).sort((a, b) => b.net_inr - a.net_inr),
  };
}

function notifications(me: MockUser): NotificationItem[] {
  const items: NotificationItem[] = [];
  if (can(me.role, "enquiries.manage")) {
    for (const e of enquiries.filter((e) => e.status === "new")) {
      items.push({ id: `enq-${e.id}`, kind: "enquiry", title: "New enquiry", body: `${e.full_name}: ${e.subject}`, href: `/enquiries?open=${e.id}`, created_at: e.created_at, read: false });
    }
  }
  if (can(me.role, "transactions.view")) {
    for (const p of payments.filter((p) => p.outcome === "failed" && p.created_at > daysAgo(21))) {
      items.push({ id: `fail-${p.txn}`, kind: "payment_failed", title: "Payment failed", body: `${p.txn} · ₹${p.amount.toLocaleString("en-IN")} · ${p.failure_reason}`, href: "/donations", created_at: p.created_at, read: false });
    }
  }
  for (const e of events) {
    const capability: Capability = e.kind === "admin" ? "admins.manage" : "transactions.view";
    if (can(me.role, capability)) items.push(e);
  }
  return items
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 12)
    .map((n) => ({ ...n, read: me.read.has(n.id) }));
}

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------

const inRange = (iso: string | null, from: string, to: string) => !!iso && iso.slice(0, 10) >= from && iso.slice(0, 10) <= to;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const periodLabel = (key: string) =>
  key.length === 7 ? `${MONTHS[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}` : key.length === 10 ? `${Number(key.slice(8))} ${MONTHS[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}` : key;

function periodKeys(type: "daily" | "monthly" | "yearly", from: string, to: string): string[] {
  if (type === "daily") return [];
  const keys: string[] = [];
  const d = new Date(`${from.slice(0, 7)}-01T00:00:00Z`);
  while (d.toISOString().slice(0, 10) <= to) {
    const key = type === "monthly" ? d.toISOString().slice(0, 7) : d.toISOString().slice(0, 4);
    if (!keys.includes(key)) keys.push(key);
    d.setUTCMonth(d.getUTCMonth() + 1);
  }
  return keys;
}

function report(type: ReportType, from: string, to: string): Report {
  const captured = payments.filter((p) => isCaptured(p) && inRange(p.paid_at, from, to));
  const gross = (list: Payment[]) => list.reduce((s, p) => s + p.amount, 0);
  const refunded = (list: Payment[]) => list.reduce((s, p) => s + processedRefunds(p), 0);
  const base = { type, from_date: from, to_date: to };
  const moneySummary = [
    { label: "Successful donations", value: captured.length, kind: "number" as const },
    { label: "Gross received", value: gross(captured), kind: "inr" as const },
    { label: "Refunded", value: refunded(captured), kind: "inr" as const },
    { label: "Net received", value: gross(captured) - refunded(captured), kind: "inr" as const },
  ];

  if (type === "daily" || type === "monthly" || type === "yearly") {
    const size = type === "daily" ? 10 : type === "monthly" ? 7 : 4;
    const groups = new Map<string, Payment[]>(periodKeys(type, from, to).map((k) => [k, []]));
    for (const p of captured) {
      const key = p.paid_at!.slice(0, size);
      groups.set(key, [...(groups.get(key) ?? []), p]);
    }
    const rows = [...groups.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, list]) => ({ period: periodLabel(key), key, donations: list.length, gross_inr: gross(list), refunds_inr: refunded(list), net_inr: gross(list) - refunded(list) }));
    return {
      ...base,
      columns: [
        { key: "period", label: type === "daily" ? "Day" : type === "monthly" ? "Month" : "Year", kind: "text" },
        { key: "donations", label: "Donations", kind: "number" },
        { key: "gross_inr", label: "Gross", kind: "inr" },
        { key: "refunds_inr", label: "Refunds", kind: "inr" },
        { key: "net_inr", label: "Net", kind: "inr" },
      ],
      rows,
      summary: moneySummary,
    };
  }

  if (type === "cause") {
    return {
      ...base,
      columns: [
        { key: "cause", label: "Cause", kind: "text" },
        { key: "donations", label: "Donations", kind: "number" },
        { key: "donors", label: "Donors", kind: "number" },
        { key: "gross_inr", label: "Gross", kind: "inr" },
        { key: "net_inr", label: "Net", kind: "inr" },
      ],
      rows: CAUSES.map((c) => {
        const list = captured.filter((p) => p.cause.slug === c.slug);
        return { cause: c.name, donations: list.length, donors: new Set(list.map((p) => p.donor.id)).size, gross_inr: gross(list), net_inr: gross(list) - refunded(list) };
      }),
      summary: moneySummary,
    };
  }

  if (type === "transactions") {
    const all = payments.filter((p) => inRange(p.created_at, from, to));
    const statuses: [TransactionStatus, string][] = [["success", "Successful"], ["partially_refunded", "Partly refunded"], ["refunded", "Refunded"], ["failed", "Failed"], ["pending", "Pending"]];
    const ok = all.filter((p) => p.outcome === "paid").length;
    const settled = all.filter((p) => p.outcome !== "created").length;
    return {
      ...base,
      columns: [
        { key: "status", label: "Status", kind: "text" },
        { key: "count", label: "Transactions", kind: "number" },
        { key: "amount_inr", label: "Amount", kind: "inr" },
      ],
      rows: statuses.map(([status, label]) => {
        const list = all.filter((p) => TXN_STATUS[donationStatus(p)] === status);
        return { status: label, count: list.length, amount_inr: gross(list) };
      }),
      summary: [
        { label: "Transactions", value: all.length, kind: "number" },
        { label: "Successful", value: ok, kind: "number" },
        { label: "Failed", value: all.filter((p) => p.outcome === "failed").length, kind: "number" },
        { label: "Success rate", value: settled ? Math.round((ok / settled) * 1000) / 10 : 0, kind: "percent" },
      ],
    };
  }

  const refunds = payments.flatMap((p) => p.refunds.filter((r) => inRange(r.requested_at, from, to)).map((r) => ({ p, r })));
  return {
    ...base,
    columns: [
      { key: "requested_at", label: "Requested", kind: "date" },
      { key: "transaction", label: "Transaction", kind: "text" },
      { key: "donor", label: "Donor", kind: "text" },
      { key: "amount_inr", label: "Amount", kind: "inr" },
      { key: "reason", label: "Reason", kind: "text" },
      { key: "status", label: "Status", kind: "text" },
    ],
    rows: refunds
      .sort((a, b) => b.r.requested_at.localeCompare(a.r.requested_at))
      .map(({ p, r }) => ({ requested_at: r.requested_at, transaction: p.txn, donor: visibleName(p), amount_inr: r.amount_inr, reason: r.reason, status: r.status === "processed" ? "Processed" : r.status === "pending" ? "Waiting for Razorpay" : "Failed" })),
    summary: [
      { label: "Refunds", value: refunds.length, kind: "number" },
      { label: "Processed", value: refunds.filter(({ r }) => r.status === "processed").reduce((s, { r }) => s + r.amount_inr, 0), kind: "inr" },
      { label: "Waiting for Razorpay", value: refunds.filter(({ r }) => r.status === "pending").reduce((s, { r }) => s + r.amount_inr, 0), kind: "inr" },
    ],
  };
}

const REPORT_TITLES: Record<ReportType, string> = {
  daily: "Daily donations", monthly: "Monthly donations", yearly: "Yearly donations",
  cause: "Cause-wise donations", transactions: "Transaction summary", refunds: "Refund summary",
};

function cellText(value: string | number, kind: string, ascii = false) {
  if (kind === "inr") return `${ascii ? "Rs. " : "₹"}${Number(value).toLocaleString("en-IN")}`;
  if (kind === "date") return String(value).slice(0, 10);
  if (kind === "percent") return `${value}%`;
  return String(value);
}

function reportCsv(r: Report) {
  const esc = (v: unknown) => `"${String(v).replace(/"/g, '""')}"`;
  return [r.columns.map((c) => esc(c.label)).join(","), ...r.rows.map((row) => r.columns.map((c) => esc(c.kind === "date" ? String(row[c.key]).slice(0, 10) : row[c.key])).join(","))].join("\n");
}

/** SpreadsheetML that Excel opens; the real backend should send .xlsx (openpyxl). */
function reportXls(r: Report) {
  const xml = (v: unknown) => String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const cell = (v: string | number, kind: string) =>
    kind === "inr" || kind === "number" || kind === "percent" ? `<Cell><Data ss:Type="Number">${v}</Data></Cell>` : `<Cell><Data ss:Type="String">${xml(kind === "date" ? String(v).slice(0, 10) : v)}</Data></Cell>`;
  const rows = [
    `<Row>${r.columns.map((c) => `<Cell><Data ss:Type="String">${xml(c.label)}</Data></Cell>`).join("")}</Row>`,
    ...r.rows.map((row) => `<Row>${r.columns.map((c) => cell(row[c.key], c.kind)).join("")}</Row>`),
  ];
  return `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="${xml(REPORT_TITLES[r.type])}"><Table>${rows.join("")}</Table></Worksheet></Workbook>`;
}

/** A plain multi-page PDF of text lines (Helvetica, so rupees are written "Rs."). */
function pdf(lines: string[]) {
  const esc = (s: string) => s.replace(/[^\x20-\x7e]/g, "").replace(/([\\()])/g, "\\$1");
  const perPage = 50;
  const pages = Array.from({ length: Math.max(1, Math.ceil(lines.length / perPage)) }, (_, i) => lines.slice(i * perPage, (i + 1) * perPage));
  const objects: string[] = ["<< /Type /Catalog /Pages 2 0 R >>", "", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  const kids: number[] = [];
  for (const pageLines of pages) {
    const text = `BT /F1 10 Tf 14 TL 50 790 Td ${pageLines.map((l) => `(${esc(l)}) '`).join(" ")} ET`;
    objects.push(`<< /Length ${text.length} >>\nstream\n${text}\nendstream`);
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${objects.length} 0 R /Resources << /Font << /F1 3 0 R >> >> >>`);
    kids.push(objects.length);
  }
  objects[1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`;
  let out = "%PDF-1.4\n";
  const offsets = objects.map((obj, i) => {
    const at = out.length;
    out += `${i + 1} 0 obj\n${obj}\nendobj\n`;
    return at;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return out;
}

function reportPdf(r: Report) {
  const pad = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}.` : s.padEnd(n));
  const width = Math.floor(96 / r.columns.length);
  return pdf([
    `${foundation.name} - ${REPORT_TITLES[r.type]}`,
    `${r.from_date} to ${r.to_date}`,
    "",
    ...r.summary.map((s) => `${s.label}: ${cellText(s.value, s.kind, true)}`),
    "",
    r.columns.map((c) => pad(c.label, width)).join(""),
    ...r.rows.map((row) => r.columns.map((c) => pad(cellText(row[c.key], c.kind, true), width)).join("")),
  ]);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const json = (data: unknown, status = 200) =>
  new Response(status === 204 ? null : JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
const fail = (status: number, message: string, errors: Values = {}) => json({ success: false, message, errors }, status);
const ok = (message: string, extra: Values = {}) => json({ success: true, message, ...extra });
const file = (body: string, type: string, name: string) =>
  new Response(body, { status: 200, headers: { "Content-Type": type, "Content-Disposition": `attachment; filename="${name}"` } });

function paginate<T>(items: T[], query: Query): Paginated<T> {
  const page = Math.max(1, Number(query.page) || 1);
  const start = (page - 1) * PAGE_SIZE;
  return {
    count: items.length,
    next: start + PAGE_SIZE < items.length ? `?page=${page + 1}` : null,
    previous: page > 1 ? `?page=${page - 1}` : null,
    results: items.slice(start, start + PAGE_SIZE),
  };
}

const matches = (needle: unknown, ...haystack: (string | null)[]) =>
  !needle || haystack.some((h) => h?.toLowerCase().includes(String(needle).toLowerCase()));
const eq = (filter: unknown, value: unknown) => !filter || String(filter) === String(value);
const between = (iso: string, query: Query) =>
  (!query.from_date || iso.slice(0, 10) >= String(query.from_date)) && (!query.to_date || iso.slice(0, 10) <= String(query.to_date));

/** Read a JSON or multipart body into plain values, turning files into object URLs. */
function readBody(body: unknown): Values {
  if (!(body instanceof FormData)) return (body ?? {}) as Values;
  const out: Values = {};
  for (const [key, value] of body.entries()) out[key] = value instanceof File ? URL.createObjectURL(value) : value === "" ? null : value;
  return out;
}

const required = (values: Values, ...keys: string[]) => {
  const errors: Values = {};
  for (const key of keys) if (!String(values[key] ?? "").trim()) errors[key] = ["This field is required."];
  return Object.keys(errors).length ? errors : null;
};
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const toProfile = (u: MockUser): UserProfile => ({
  id: u.id, username: u.username, email: u.email, first_name: u.first_name, last_name: u.last_name,
  role: u.role, last_login: u.last_login, date_joined: u.date_joined, password_changed_at: u.password_changed_at,
});
const toAdmin = (u: MockUser): AdminUser => ({
  id: u.id, username: u.username, email: u.email, first_name: u.first_name, last_name: u.last_name,
  role: u.role, is_active: u.is_active, last_login: u.last_login, date_joined: u.date_joined,
});
const fullName = (u: { first_name: string; last_name: string; username: string }) => [u.first_name, u.last_name].filter(Boolean).join(" ") || u.username;
// Hybrid mode (NEXT_PUBLIC_MOCK_ROUTES): Django signs the user in, so the token here is a real JWT.
// Mocked routes then act as the first sample user with the same role.
let hybridRole: Role | null = null;
export function setMockRole(role: Role | null) {
  hybridRole = role;
}
const userFromToken = (token: string | null) =>
  users.find((u) => token === `mock-access-${u.id}` && u.is_active) ??
  (token && hybridRole ? users.find((u) => u.role === hybridRole && u.is_active) : undefined);

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

const PUBLIC = ["auth/otp/request/", "auth/token/refresh/"];

/** Server-side capability per route prefix, checked before any handler runs. */
const GUARDS: [RegExp, Capability][] = [
  [/^admin\/users\//, "admins.manage"],
  [/^admin\/settings\//, "settings.foundation"],
  // The overview's per-cause split is totals only, so staff may read it; every other report is Super Admin.
  [/^admin\/reports\/cause\/$/, "overview.totals"],
  [/^admin\/reports\//, "reports.view"],
  [/^admin\/transactions\/[^/]+\/refunds\/$/, "transactions.refund"],
  [/^admin\/transactions\//, "transactions.view"],
  [/^admin\/receipts\/\d+\/resend\/$/, "donations.manage"],
  [/^admin\/donations\/export\/$/, "donations.export"],
  [/^admin\/(donations|receipts)\//, "donations.view"],
  [/^admin\/dashboard\//, "overview.totals"],
  [/^admin\/subscriptions\//, "subscriptions.manage"],
  [/^admin\/reconciliation\//, "donations.manage"],
  [/^admin\/(notification-log|audit-log)\//, "logs.view"],
  [/^admin\/content\//, "content.manage"],
  [/^admin\/inquiries\//, "enquiries.manage"],
];

function route({ method, path, query = {}, body, token }: MockRequest): Response {
  const p = path.replace(/^\//, "");
  let m: RegExpMatchArray | null;

  // --- Auth ----------------------------------------------------------------
  // Sample sign-in: no password. Tokens come back straight away and mocks/two-factor.ts holds them
  // until the sample code is entered, standing in for the emailed code.
  if (p === "auth/otp/request/" && method === "POST") {
    const { email } = readBody(body) as { email?: string };
    const found = users.find((u) => u.email.toLowerCase() === email?.trim().toLowerCase() && u.is_active);
    if (!found) return fail(400, "No active dashboard account uses this email.");
    found.last_login = stamp();
    return json({ access: `mock-access-${found.id}`, refresh: `mock-refresh-${found.id}`, user: toProfile(found) });
  }
  if (p === "auth/token/refresh/" && method === "POST") {
    const refresh = String(readBody(body).refresh ?? "");
    const found = users.find((u) => refresh === `mock-refresh-${u.id}` && u.is_active);
    return found ? json({ access: `mock-access-${found.id}` }) : fail(401, "Token is invalid or expired");
  }

  const me = userFromToken(token);
  if (!PUBLIC.includes(p) && !me) return fail(401, "Authentication credentials were not provided.");
  if (!me) return fail(404, "Not found.");
  const guard = GUARDS.find(([pattern]) => pattern.test(p));
  if (guard && !can(me.role, guard[1])) return fail(403, "You do not have permission to perform this action.");

  if (p === "auth/me/") {
    if (method === "PATCH") {
      const values = readBody(body);
      if (values.email !== undefined && !EMAIL.test(String(values.email))) return fail(400, "Check the form.", { email: ["Enter a valid email address."] });
      for (const key of ["first_name", "last_name", "email"] as const) if (typeof values[key] === "string") me[key] = String(values[key]).trim();
    }
    return json(toProfile(me));
  }
  if (p === "auth/logout/") return ok("Signed out.");
  if (p === "auth/sessions/") return json(me.sessions);
  if (p === "auth/sessions/revoke-others/") {
    const count = me.sessions.filter((s) => !s.current).length;
    me.sessions = me.sessions.filter((s) => s.current);
    return ok(count ? `Signed out of ${count} other session${count === 1 ? "" : "s"}.` : "No other sessions were signed in.");
  }
  if ((m = p.match(/^auth\/sessions\/([^/]+)\/revoke\/$/))) {
    const session = me.sessions.find((s) => s.id === m![1]);
    if (!session) return fail(404, "Not found.");
    if (session.current) return fail(400, "Use Log out to end this session.");
    me.sessions = me.sessions.filter((s) => s !== session);
    return ok(`Signed out of ${session.device}.`);
  }
  if (p === "auth/notification-preferences/") {
    if (method === "PATCH") {
      const values = readBody(body);
      for (const key of Object.keys(me.prefs) as (keyof NotificationPrefs)[]) if (typeof values[key] === "boolean") me.prefs[key] = values[key] as boolean;
    }
    return json(me.prefs);
  }

  // --- Notifications ---------------------------------------------------------
  if (p === "admin/notifications/") return json(notifications(me));
  if (p === "admin/notifications/mark-read/") {
    notifications(me).forEach((n) => me.read.add(n.id));
    return ok("All caught up.");
  }

  // --- Dashboard -------------------------------------------------------------
  if (p === "admin/dashboard/") return json(dashboard(me));
  if (p === "admin/dashboard/stats/") return json(overviewStats());
  if (p === "admin/dashboard/causes/") {
    const today = new Date();
    const fyStart = `${today.getMonth() >= 3 ? today.getFullYear() : today.getFullYear() - 1}-04-01`;
    const from = String(query.from_date || fyStart);
    const to = String(query.to_date || today.toISOString().slice(0, 10));
    if (from > to) return fail(400, "from_date must be on or before to_date.");
    return json(causeAllocation(from, to));
  }
  if (p === "admin/dashboard/trend/") {
    const from = String(query.from_date ?? "");
    const to = String(query.to_date ?? "");
    if (!from || !to || from > to) return fail(400, "Choose a valid date range.");
    return json(report("monthly", from, to).rows.map((r) => ({ month: r.key, label: r.period, total_inr: r.net_inr, count: r.donations })));
  }

  // --- Donations & receipts ---------------------------------------------------
  const findDonation = (id: string) => payments.find((x) => x.id === id);
  const filteredDonations = () =>
    payments.filter((x) => {
      const item = donationItem(x);
      return (
        eq(query.status, item.status) &&
        eq(query.frequency, x.frequency) &&
        eq(query.campaign__slug, x.cause.slug) &&
        between(x.created_at, query) &&
        matches(query.search, item.donor_name, item.donor_email, x.id, x.txn)
      );
    });
  if (p === "admin/donations/") return json(paginate(filteredDonations().map(donationItem), query));
  if (p === "admin/donations/export/") {
    const esc = (v: unknown) => `"${String(v).replace(/"/g, '""')}"`;
    const lines = filteredDonations().map(donationItem).map((d) =>
      [d.id, d.created_at.slice(0, 10), d.donor_name, d.donor_email, d.campaign_name, d.amount_inr, d.refunded_inr, d.frequency, d.status, d.transaction_id, d.receipt_number ?? ""].map(esc).join(","),
    );
    return file(["donation_id,date,donor,email,cause,amount_inr,refunded_inr,type,status,transaction,receipt", ...lines].join("\n"), "text/csv", "donations.csv");
  }
  if ((m = p.match(/^admin\/donations\/([^/]+)\/$/))) {
    const found = findDonation(m[1]);
    return found ? json(donationDetail(found)) : fail(404, "Not found.");
  }
  if ((m = p.match(/^admin\/receipts\/(\d+)\/(download|resend)\/$/))) {
    const found = payments.find((x) => x.receipt?.id === Number(m![1]));
    if (!found?.receipt) return fail(404, "Not found.");
    const receipt = found.receipt;
    if (m[2] === "download") {
      return file(
        pdf([foundation.name, foundation.address, "", `80G donation receipt ${receipt.receipt_number}`, `Financial year ${receipt.financial_year}`, "", `Received from: ${found.donor.full_name}`, `PAN: ${found.donor.pan_masked}`, `Amount: Rs. ${found.amount.toLocaleString("en-IN")}`, `Cause: ${found.cause.name}`, `Date: ${found.paid_at?.slice(0, 10)}`, `Payment: ${found.payment_id}`]),
        "application/pdf",
        `${receipt.receipt_number.replace(/\//g, "-")}.pdf`,
      );
    }
    receipt.status = "sent";
    receipt.email_sent_at = stamp();
    return ok(`Receipt emailed to ${receipt.sent_to_email}.`);
  }

  // --- Transactions & refunds -------------------------------------------------
  const findTxn = (id: string) => payments.find((x) => x.txn === id);
  if (p === "admin/transactions/") {
    const list = payments
      .map(transactionItem)
      .filter((t) => (query.status === "refunded" ? t.status === "refunded" || t.status === "partially_refunded" : eq(query.status, t.status)) && between(t.created_at, query) && matches(query.search, t.id, t.razorpay_payment_id, t.razorpay_order_id, t.donor_name, t.donor_email));
    return json(paginate(list, query));
  }
  if ((m = p.match(/^admin\/transactions\/([^/]+)\/$/))) {
    const found = findTxn(m[1]);
    return found ? json(transactionDetail(found)) : fail(404, "Not found.");
  }
  if ((m = p.match(/^admin\/transactions\/([^/]+)\/refunds\/$/)) && method === "POST") {
    const found = findTxn(m[1]);
    if (!found) return fail(404, "Not found.");
    const status = donationStatus(found);
    if (status !== "paid" && status !== "partially_refunded") return fail(400, "Only successful payments can be refunded.");
    if (pendingRefund(found)) return fail(409, "A refund for this payment is already waiting for Razorpay. Wait for it to finish before starting another.");
    const values = readBody(body);
    const amount = Number(values.amount_inr);
    const reason = String(values.reason ?? "").trim();
    const max = refundable(found);
    const errors: Values = {};
    if (!amount || amount <= 0) errors.amount_inr = ["Enter an amount."];
    else if (amount > max) errors.amount_inr = [`You can refund up to ₹${max.toLocaleString("en-IN")}.`];
    if (!reason) errors.reason = ["Give a reason for the refund."];
    if (Object.keys(errors).length) return fail(400, "Check the form.", errors);
    const refund: Refund = { id: `rf_${hex(10)}`, razorpay_refund_id: `rfnd_${alnum(14)}`, amount_inr: amount, reason, status: "pending", requested_by: fullName(me), requested_at: stamp(), processed_at: null };
    found.refunds.push(refund);
    audit(me, "refunded", "donation", found.txn, null, { amount_inr: amount, reason });
    // Stand-in for Razorpay's refund.processed webhook arriving a few seconds later.
    setTimeout(() => {
      refund.status = "processed";
      refund.processed_at = stamp();
      events.push({ id: `refund-${refund.id}`, kind: "refund", title: "Refund processed", body: `₹${amount.toLocaleString("en-IN")} refunded on ${found.txn}`, href: "/donations", created_at: stamp(), read: false });
    }, 8000);
    return ok("Refund requested. The payment shows as refunded once Razorpay confirms it.", { refund });
  }

  // --- Enquiries ---------------------------------------------------------------
  if (p === "admin/inquiries/") {
    return json(paginate(enquiries.filter((e) => {
      const isVol = e.subject.toLowerCase().includes("volunteer") || (e as any).inquiry_type === "volunteer";
      if (query.inquiry_type === "volunteer" && !isVol) return false;
      if (query.inquiry_type && query.inquiry_type !== "volunteer" && isVol) return false;
      if (query.exclude_inquiry_type === "volunteer" && isVol) return false;
      return eq(query.status, e.status) && matches(query.search, e.full_name, e.email, e.subject, e.organization);
    }), query));
  }
  if ((m = p.match(/^admin\/inquiries\/(\d+)\/$/))) {
    const index = enquiries.findIndex((e) => e.id === Number(m![1]));
    if (index < 0) return fail(404, "Not found.");
    if (method === "DELETE") {
      enquiries.splice(index, 1);
      return json(null, 204);
    }
    if (method === "PATCH") {
      const values = readBody(body);
      if (values.status && !["new", "in_progress", "resolved"].includes(String(values.status))) return fail(400, "Check the form.", { status: ["Not a valid status."] });
      Object.assign(enquiries[index], values, { updated_at: stamp() });
    }
    return json(enquiries[index]);
  }

  // --- Admin accounts -----------------------------------------------------------
  if (p === "admin/users/") {
    if (method === "POST") {
      const values = readBody(body) as Partial<AdminUser>;
      const errors = required(values, "first_name", "username", "email", "role") ?? {};
      if (values.email && !EMAIL.test(values.email)) errors.email = ["Enter a valid email address."];
      if (users.some((u) => u.username === values.username)) errors.username = ["Someone already uses this username."];
      if (users.some((u) => u.email === values.email)) errors.email = ["Someone already uses this email."];
      if (Object.keys(errors).length) return fail(400, "Check the form.", errors);
      const created = user(Math.max(...users.map((u) => u.id)) + 1, values.username!, values.first_name!, values.last_name ?? "", values.role!, 0);
      Object.assign(created, { email: values.email, last_login: null, sessions: [] });
      users.push(created);
      audit(me, "invited", "user", fullName(created), null, { role: created.role, email: created.email });
      events.push({ id: `admin-${created.id}`, kind: "admin", title: "Admin added", body: `${fullName(created)} was added as ${created.role}.`, href: "/admins", created_at: stamp(), read: false });
      return json({ ...toAdmin(created), welcome_email_sent: true, message: `${fullName(created)} was added. A welcome email with sign-in steps was sent to ${created.email}.` }, 201);
    }
    const list = users.filter((u) => eq(query.role, u.role) && eq(query.is_active, u.is_active) && matches(query.search, u.username, u.email, u.first_name, u.last_name));
    return json(paginate(list.map(toAdmin), query));
  }
  if ((m = p.match(/^admin\/users\/(\d+)\/resend-welcome\/$/)) && method === "POST") {
    const target = users.find((u) => u.id === Number(m![1]));
    if (!target) return fail(404, "Not found.");
    if (!target.is_active) return fail(400, "Activate this account before sending sign-in steps.");
    return ok(`Sign-in steps sent to ${target.email}.`);
  }
  if ((m = p.match(/^admin\/users\/(\d+)\/(activate\/|deactivate\/)?$/))) {
    const target = users.find((u) => u.id === Number(m![1]));
    if (!target) return fail(404, "Not found.");
    const action = m[2];
    if (action) {
      if (target.id === me.id) return fail(400, "You can't deactivate your own account.");
      const changed = target.is_active !== (action === "activate/");
      const notify = (readBody(body) as { notify?: boolean }).notify !== false;
      target.is_active = action === "activate/";
      audit(me, target.is_active ? "activated" : "deactivated", "user", fullName(target), { is_active: !target.is_active }, { is_active: target.is_active });
      if (!target.is_active) target.sessions = [];
      events.push({ id: `admin-${target.id}-${Date.now()}`, kind: "admin", title: target.is_active ? "Admin activated" : "Admin deactivated", body: `${fullName(target)}'s account was ${target.is_active ? "activated" : "deactivated"}.`, href: "/admins", created_at: stamp(), read: false });
      // Mirrors AdminUserActiveView: an email only when asked for and the status changed.
      const emailSent = notify && changed ? true : null;
      const message = `${fullName(target)} ${target.is_active ? "activated" : "deactivated"}.${emailSent ? ` We emailed ${target.email} to let them know.` : ""}`;
      return json({ success: true, message, email_sent: emailSent });
    }
    if (method === "PATCH") {
      const values = readBody(body) as Partial<AdminUser>;
      if (values.role && values.role !== target.role && target.id === me.id) return fail(400, "You can't change your own role.");
      const errors = required({ ...target, ...values }, "first_name", "email") ?? {};
      if (values.email && !EMAIL.test(values.email)) errors.email = ["Enter a valid email address."];
      if (values.email && users.some((u) => u.email === values.email && u.id !== target.id)) errors.email = ["Someone already uses this email."];
      if (Object.keys(errors).length) return fail(400, "Check the form.", errors);
      const [before, after] = diff(target as unknown as Values, values);
      for (const key of ["first_name", "last_name", "email", "role"] as const) if (values[key] !== undefined) Object.assign(target, { [key]: values[key] });
      if (Object.keys(after).length) audit(me, "updated", "user", fullName(target), before, after);
    }
    return json(toAdmin(target));
  }

  // --- Website content ---------------------------------------------------------------
  if ((m = p.match(/^admin\/content\/([a-z-]+)\/(?:(\d+)\/)?$/)) && CONTENT[m[1]]) {
    const collection = CONTENT[m[1]];
    const rows = collection.rows as unknown as Values[];
    const kind = m[1] === "gallery" ? "gallery photo" : m[1] === "impact-stats" ? "impact stat" : m[1].replace(/s$/, "");
    // Multipart bodies arrive as strings (and readBody turns "" into null); give fields the
    // types Django's serializers would: booleans, numbers, and "" for blank text.
    const readContent = () => {
      const values = readBody(body);
      if (typeof values.is_active === "string") values.is_active = values.is_active === "true";
      if (typeof values.display_order === "string") values.display_order = Number(values.display_order);
      for (const key of ["title", "caption", "subtitle", "description", "tagline", "icon", "bio", "linkedin", "category"]) if (values[key] === null) values[key] = "";
      return values;
    };
    // The gallery's program is a SlugRelatedField: a program slug or null, and unknown slugs are a 400.
    const badProgram = (values: Values) =>
      m![1] === "gallery" && values.program != null && !programs.some((pr) => pr.slug === values.program)
        ? fail(400, "Check the form.", { program: [`Object with slug=${values.program} does not exist.`] })
        : null;
    if (!m[2]) {
      if (method === "POST") {
        const values = readContent();
        const errors = required(values, ...collection.required);
        if (errors) return fail(400, "Check the form.", errors);
        const invalid = badProgram(values);
        if (invalid) return invalid;
        const row = { ...values, id: Math.max(0, ...rows.map((r) => Number(r.id))) + 1, is_active: values.is_active ?? true, display_order: values.display_order ?? 0, uploaded_at: stamp(), updated_at: stamp() };
        rows.push(row);
        audit(me, m[1] === "gallery" ? "uploaded" : "created", kind, collection.name(row), null, values);
        return json(row, 201);
      }
      // Meta.ordering on the Django models: display_order, then newest upload first.
      const sorted = [...rows].sort((a, b) => Number(a.display_order ?? 0) - Number(b.display_order ?? 0) || String(b.uploaded_at ?? "").localeCompare(String(a.uploaded_at ?? "")));
      if (m[1] !== "gallery") return json(sorted);
      const list = sorted.filter((r) => eq(query.program__slug, r.program) && eq(query.is_active, r.is_active) && matches(query.search, String(r.title), String(r.caption)));
      return json(paginate(list, { ...query, page: query.page ?? 1 }));
    }
    const index = rows.findIndex((r) => r.id === Number(m![2]));
    if (index < 0) return fail(404, "Not found.");
    if (method === "DELETE") {
      const [removed] = rows.splice(index, 1);
      audit(me, "deleted", kind, collection.name(removed), { id: removed.id }, null);
      return new Response(null, { status: 204 });
    }
    if (method === "PATCH") {
      const values = readContent();
      const errors = required({ ...rows[index], ...values }, ...collection.required);
      if (errors) return fail(400, "Check the form.", errors);
      const invalid = badProgram(values);
      if (invalid) return invalid;
      const [before, after] = diff(rows[index], values);
      Object.assign(rows[index], values, { updated_at: stamp() });
      if (Object.keys(after).length) audit(me, "updated", kind, collection.name(rows[index]), before, after);
    }
    return json(rows[index]);
  }

  // --- Monthly donations -------------------------------------------------------------
  if (p === "admin/subscriptions/") {
    const list: Subscription[] = [...subscriptions.values()].map((s) => {
      const first = payments.find((pay) => pay.subscription_id === s.id)!;
      return {
        id: s.id, donor_name: first.donor.full_name, donor_email: first.donor.email, campaign_name: first.cause.name, amount_inr: first.amount,
        status: s.status as Subscription["status"], paid_cycles: s.paid_cycles, total_cycles: 0, razorpay_subscription_id: s.id,
        created_at: s.started_at, cancelled_at: s.cancelled_at ?? null,
      };
    }).sort((a, b) => b.created_at.localeCompare(a.created_at));
    const filtered = list.filter((s) => eq(query.status, s.status) && matches(query.search, s.donor_name, s.donor_email, s.razorpay_subscription_id));
    return json(paginate(filtered, query));
  }
  if ((m = p.match(/^admin\/subscriptions\/([^/]+)\/cancel\/$/)) && method === "POST") {
    const sub = [...subscriptions.values()].find((s) => s.id === m![1]);
    if (!sub) return fail(404, "Not found.");
    if (["cancelled", "completed"].includes(sub.status)) return fail(400, `Subscription is already ${sub.status}.`);
    sub.status = "cancelled";
    sub.cancelled_at = stamp();
    const first = payments.find((pay) => pay.subscription_id === sub.id)!;
    audit(me, "cancelled", "monthly donation", `${first.donor.full_name} · ${first.cause.name}`, { status: "active" }, { status: "cancelled" });
    return ok("Subscription cancelled. Razorpay won't charge the donor again.");
  }

  // --- Reconciliation and logs ----------------------------------------------------------
  if (p === "admin/reconciliation/") return json(paginate(reconciliationRuns.filter((r) => eq(query.status, r.status)), query));
  if (p === "admin/reconciliation/run/" && method === "POST") {
    const today = stamp().slice(0, 10);
    const run = reconcile(today, `rec-today-${Date.now()}`);
    const existing = reconciliationRuns.findIndex((r) => r.run_date === today);
    if (existing >= 0) reconciliationRuns.splice(existing, 1);
    reconciliationRuns.unshift(run);
    return ok(run.status === "matched" ? "Today's totals match Razorpay." : "Today's totals don't match Razorpay. Check the unmatched payments.", { run });
  }
  if (p === "admin/notification-log/") {
    const list = notificationLog.filter((n) => eq(query.channel, n.channel) && eq(query.status, n.status) && matches(query.search, n.recipient, n.template));
    return json(paginate(list, query));
  }
  if ((m = p.match(/^admin\/notification-log\/([^/]+)\/retry\/$/)) && method === "POST") {
    const entry = notificationLog.find((n) => n.id === m![1]);
    if (!entry) return fail(404, "Not found.");
    if (entry.status !== "failed") return fail(400, "Only failed messages can be retried.");
    entry.status = "queued";
    entry.error = "";
    setTimeout(() => Object.assign(entry, { status: "sent", sent_at: stamp() }), 4000);
    return ok(`Queued again for ${entry.recipient}.`);
  }
  if (p === "admin/audit-log/") {
    const list = auditLog.filter((a) => eq(query.entity_type, a.entity_type) && eq(query.user, a.user_name) && matches(query.search, a.entity_label, a.action, a.user_name));
    return json(paginate(list, query));
  }

  // --- Reports --------------------------------------------------------------------
  if ((m = p.match(/^admin\/reports\/(daily|monthly|yearly|cause|transactions|refunds)\/(export\/)?$/))) {
    const from = String(query.from_date ?? "");
    const to = String(query.to_date ?? "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return fail(400, "Choose a start and end date.");
    if (from > to) return fail(400, "The start date must be before the end date.");
    const result = report(m[1] as ReportType, from, to);
    if (!m[2]) return json(result);
    const name = `${m[1]}-report-${from}-to-${to}`;
    if (query.format === "pdf") return file(reportPdf(result), "application/pdf", `${name}.pdf`);
    if (query.format === "xlsx") return file(reportXls(result), "application/vnd.ms-excel", `${name}.xls`);
    return file(reportCsv(result), "text/csv", `${name}.csv`);
  }

  // --- Foundation settings -----------------------------------------------------------
  if (p === "admin/settings/foundation/") {
    if (method === "PATCH") {
      const values = readBody(body);
      const errors = required({ ...foundation, ...values }, "name", "contact_email") ?? {};
      if (values.contact_email && !EMAIL.test(String(values.contact_email))) errors.contact_email = ["Enter a valid email address."];
      if (Object.keys(errors).length) return fail(400, "Check the form.", errors);
      const [before, after] = diff(foundation as unknown as Values, values);
      foundation = { ...foundation, ...(values as Partial<FoundationSettings>), updated_at: stamp() };
      if (Object.keys(after).length) audit(me, "updated", "settings", "Foundation details", before, after);
    }
    return json(foundation);
  }

  return fail(404, `No mock for ${method} /${p}`);
}

/** Answer a request from in-memory data after a short, realistic delay. */
export async function mockFetch(req: MockRequest): Promise<Response> {
  await new Promise((resolve) => setTimeout(resolve, 200));
  return route({ ...req, method: req.method.toUpperCase() });
}
