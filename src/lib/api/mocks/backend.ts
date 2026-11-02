// In-memory stand-in for the Django API. With USE_MOCKS, client.ts sends every request here
// instead of the network. State lives for the page session; a reload starts fresh.
import type {
  AboutSection,
  AdminUser,
  Campaign,
  DashboardStats,
  DonationDetail,
  DonationListItem,
  DonationStatus,
  FAQ,
  GalleryImage,
  HeroSection,
  ImpactStat,
  Inquiry,
  Paginated,
  PolicyPage,
  Program,
  SubscriptionItem,
  TeamMember,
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

// Deterministic pseudo-random numbers so the sample data is the same on every load.
let seed = 42;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = <T>(items: T[]) => items[Math.floor(rand() * items.length)];
const hex = (n: number) => Array.from({ length: n }, () => Math.floor(rand() * 16).toString(16)).join("");

/** Inline SVG placeholder so sample images need no network. */
function placeholder(label: string, hue: number): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue},55%,58%)"/><stop offset="1" stop-color="hsl(${(hue + 40) % 360},60%,38%)"/></linearGradient></defs><rect width="800" height="500" fill="url(#g)"/><text x="400" y="260" font-family="sans-serif" font-size="34" fill="white" text-anchor="middle">${label}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// ---------------------------------------------------------------------------
// Sample data
// ---------------------------------------------------------------------------

const users: AdminUser[] = [
  { id: 1, username: "dev_superadmin", email: "akshaya@bridgeofhope.example", first_name: "Akshaya", last_name: "R", role: "superadmin", is_active: true, last_login: hoursAgo(2), date_joined: daysAgo(400) },
  { id: 2, username: "dev_staff", email: "priya@bridgeofhope.example", first_name: "Priya", last_name: "S", role: "admin", is_active: true, last_login: hoursAgo(20), date_joined: daysAgo(300) },
  { id: 3, username: "rahul", email: "rahul@bridgeofhope.example", first_name: "Rahul", last_name: "K", role: "admin", is_active: true, last_login: daysAgo(3), date_joined: daysAgo(200) },
  { id: 4, username: "divya", email: "divya@bridgeofhope.example", first_name: "Divya", last_name: "M", role: "admin", is_active: false, last_login: daysAgo(60), date_joined: daysAgo(250) },
];

const programs: Program[] = [
  { id: 1, slug: "education", name: "Education", tagline: "Books, fees and tutoring for every child", description: "We support school fees, uniforms and evening tutoring for children from low-income families.", icon: "graduation-cap", cover_image: placeholder("Education", 220), display_order: 0, is_active: true, created_at: daysAgo(500) },
  { id: 2, slug: "health", name: "Health camps", tagline: "Free check-ups in rural Tamil Nadu", description: "Monthly medical camps with doctors, medicines and follow-up care.", icon: "stethoscope", cover_image: placeholder("Health camps", 150), display_order: 1, is_active: true, created_at: daysAgo(480) },
  { id: 3, slug: "meals", name: "Meals", tagline: "A hot meal every school day", description: "Nutritious mid-day meals for children at partner schools.", icon: "utensils", cover_image: placeholder("Meals", 30), display_order: 2, is_active: true, created_at: daysAgo(450) },
  { id: 4, slug: "women", name: "Women's livelihoods", tagline: "Skills and small loans for women", description: "Tailoring, digital skills and micro-credit for women-led households.", icon: "sparkles", cover_image: placeholder("Livelihoods", 300), display_order: 3, is_active: false, created_at: daysAgo(120) },
];

function campaign(id: number, slug: string, name: string, program: string, goal: number, status: Campaign["status"], featured: boolean, hue: number): Campaign {
  return {
    id, slug, name, program, status,
    tagline: `Help us reach ₹${goal.toLocaleString("en-IN")}`,
    description: `Every rupee given to ${name} goes straight to the ${program} program.`,
    cover_image: placeholder(name, hue), icon: "heart", display_order: id - 1,
    goal_inr: goal, raised_inr: 0, progress_percent: 0, donor_count: 0,
    is_featured: featured, allow_custom_amount: true, ends_at: status === "active" ? daysAgo(-60) : null,
    preset_amounts: [
      { id: id * 10 + 1, amount_inr: 500, label: "A month of meals", is_default: false },
      { id: id * 10 + 2, amount_inr: 1000, label: "School supplies", is_default: true },
      { id: id * 10 + 3, amount_inr: 2500, label: "A term's fees", is_default: false },
    ],
    created_at: daysAgo(200 - id * 10), updated_at: daysAgo(5),
  };
}

const campaigns: Campaign[] = [
  campaign(1, "education-fund", "Education Fund", "education", 500000, "active", true, 220),
  campaign(2, "monsoon-meals", "Monsoon Meals", "meals", 200000, "active", false, 30),
  campaign(3, "health-camp-madurai", "Health Camp Madurai", "health", 300000, "active", false, 150),
  campaign(4, "winter-blankets-2025", "Winter Blankets 2025", "health", 100000, "completed", false, 260),
  campaign(5, "sewing-machines", "Sewing Machines", "women", 150000, "paused", false, 300),
];

const donorNames = ["Meera Iyer", "Arjun Nair", "Kavya Reddy", "Rohan Gupta", "Ananya Das", "Vikram Shah", "Sneha Pillai", "Karthik Rao", "Fatima Khan", "Joseph Thomas", "Lakshmi Menon", "Aditya Joshi", "Neha Verma", "Suresh Kumar", "Pooja Bhat"];
const cities = [["Chennai", "Tamil Nadu"], ["Bengaluru", "Karnataka"], ["Mumbai", "Maharashtra"], ["Kochi", "Kerala"], ["Hyderabad", "Telangana"], ["Delhi", "Delhi"]];
const emailOf = (name: string) => `${name.toLowerCase().replace(/\s+/g, ".")}@example.com`;

const donations: DonationDetail[] = [];
for (let i = 0; i < 64; i++) {
  const name = pick(donorNames);
  const camp = pick(campaigns.slice(0, 4));
  const frequency = rand() < 0.25 ? "monthly" : "one_time";
  const amount = pick([500, 500, 1000, 1000, 2000, 2500, 5000, 10000]);
  const status: DonationStatus = i === 3 ? "refunded" : i === 9 ? "partially_refunded" : rand() < 0.08 ? "failed" : rand() < 0.05 ? "created" : "paid";
  const created = hoursAgo(i * 62 + rand() * 40);
  const paid = status !== "failed" && status !== "created";
  const [city, state] = pick(cities);
  const fy = "2026-27";
  const receiptNo = paid ? `BOH/${fy}/${String(100 - i).padStart(5, "0")}` : null;
  donations.push({
    id: `${hex(8)}-${hex(4)}-${hex(4)}-${hex(4)}-${hex(12)}`,
    donor_name: name,
    donor_email: emailOf(name),
    campaign_name: camp.name,
    campaign_slug: camp.slug,
    amount_inr: amount,
    refunded_inr: status === "refunded" ? amount : status === "partially_refunded" ? amount / 2 : 0,
    frequency,
    status,
    razorpay_order_id: `order_${hex(14)}`,
    razorpay_payment_id: paid || status === "failed" ? `pay_${hex(14)}` : null,
    receipt_number: receiptNo,
    created_at: created,
    paid_at: paid ? created : null,
    donor: { id: donorNames.indexOf(name) + 1, full_name: name, email: emailOf(name), phone: `+91 98${Math.floor(rand() * 1e8).toString().padStart(8, "0")}`, pan_number: `ABCPD${1000 + i}K`, city, state },
    donor_details_at_checkout: { name, email: emailOf(name), city },
    subscription: null,
    razorpay_subscription_id: frequency === "monthly" ? `sub_${hex(14)}` : null,
    campaign_total_updated: paid,
    ip_address: `49.37.${Math.floor(rand() * 255)}.${Math.floor(rand() * 255)}`,
    user_agent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0",
    receipt: receiptNo
      ? { id: 1000 + i, receipt_number: receiptNo, financial_year: fy, status: i % 11 === 5 ? "generated" : "sent", sent_to_email: emailOf(name), email_sent_at: i % 11 === 5 ? null : created, pdf_ready: true }
      : null,
    updated_at: created,
  });
}

function recomputeCampaignTotals() {
  for (const c of campaigns) {
    const paid = donations.filter((d) => d.campaign_slug === c.slug && d.paid_at);
    c.raised_inr = paid.reduce((sum, d) => sum + d.amount_inr - d.refunded_inr, 0);
    c.donor_count = new Set(paid.map((d) => d.donor_email)).size;
    c.progress_percent = c.goal_inr ? Math.min(100, Math.round((c.raised_inr / c.goal_inr) * 100)) : 0;
  }
}
recomputeCampaignTotals();

const subscriptions: SubscriptionItem[] = donations
  .filter((d) => d.razorpay_subscription_id)
  .map((d, i) => ({
    id: `${hex(8)}-${hex(4)}`,
    donor_name: d.donor_name,
    donor_email: d.donor_email,
    campaign_name: d.campaign_name,
    amount_inr: d.amount_inr,
    status: i % 7 === 3 ? "cancelled" : i % 9 === 4 ? "halted" : "active",
    paid_cycles: 1 + (i % 10),
    total_cycles: 12,
    razorpay_subscription_id: d.razorpay_subscription_id!,
    created_at: d.created_at,
    cancelled_at: i % 7 === 3 ? hoursAgo(i * 10) : null,
  }));

const inquiryRows: [string, string, Inquiry["inquiry_type"], string, Inquiry["status"]][] = [
  ["Acme Ltd", "CSR partnership enquiry", "csr", "We'd like to fund a full year of the meals program for two schools.", "new"],
  ["", "Volunteering on weekends", "volunteer", "I'm a teacher and can help with tutoring on Saturdays.", "new"],
  ["", "Receipt not received", "donation", "I donated ₹2,000 last week but haven't got my 80G receipt.", "in_progress"],
  ["The Hindu", "Story on health camps", "media", "We're writing a feature on rural health camps and would love to visit.", "responded"],
  ["", "Donating old books", "general", "Can I drop off children's books at your office?", "new"],
  ["Infosys Foundation", "Matching gift programme", "csr", "Our employees want to set up matching donations.", "in_progress"],
  ["", "Internship", "other", "I'm a social work student looking for a summer internship.", "closed"],
  ["", "Monthly donation change", "donation", "Please move my monthly gift from Meals to Education.", "responded"],
];
const inquiries: Inquiry[] = inquiryRows.map(([org, subject, type, message, status], i) => {
  const name = donorNames[(i * 3) % donorNames.length];
  return { id: 90 - i, full_name: name, email: emailOf(name), phone: "+91 98765 4321" + i, organization: org, inquiry_type: type, subject, message, status, admin_notes: status === "responded" ? "Replied by email." : "", ip_address: "103.21.4.10", created_at: hoursAgo(i * 19 + 2), updated_at: hoursAgo(i * 19) };
});

const hero: HeroSection[] = [
  { id: 1, title: "Every child deserves a chance", subtitle: "Join us this monsoon", description: "Bridge of Hope funds education, meals and health care for children across Tamil Nadu.", cta_text: "Donate now", cta_link: "/donate", background_image: placeholder("Hero", 210), is_active: true, updated_at: hoursAgo(1) },
];

const impactStats: ImpactStat[] = [
  { id: 1, label: "Children in school", value: "2,400+", icon: "graduation-cap", display_order: 0, is_active: true },
  { id: 2, label: "Meals served", value: "1.2 lakh", icon: "utensils", display_order: 1, is_active: true },
  { id: 3, label: "Health camps", value: "85", icon: "stethoscope", display_order: 2, is_active: true },
  { id: 4, label: "Volunteers", value: "320", icon: "users", display_order: 3, is_active: true },
];

const about: AboutSection[] = [
  { id: 1, section_type: "mission", title: "Our mission", content: "To give every child in our communities the education, food and care they need to thrive.", image: null, updated_at: daysAgo(30) },
  { id: 2, section_type: "vision", title: "Our vision", content: "A Tamil Nadu where no child leaves school because of poverty.", image: null, updated_at: daysAgo(30) },
  { id: 3, section_type: "story", title: "Our story", content: "Started in 2012 by a group of teachers in Chennai, Bridge of Hope now works with 40 schools.", image: placeholder("Our story", 40), updated_at: daysAgo(90) },
  { id: 4, section_type: "values", title: "Our values", content: "Dignity, transparency and community ownership.", image: null, updated_at: daysAgo(90) },
];

const team: TeamMember[] = [
  { id: 1, name: "Dr. Revathi Subramanian", role: "Founder & Director", bio: "Former school principal with 25 years in education.", photo: placeholder("RS", 200), linkedin: "", display_order: 0, is_active: true },
  { id: 2, name: "Anand Krishnan", role: "Programs Lead", bio: "Runs our education and meals programs.", photo: placeholder("AK", 120), linkedin: "", display_order: 1, is_active: true },
  { id: 3, name: "Dr. Sarah Joseph", role: "Health Coordinator", bio: "Organises our monthly health camps.", photo: placeholder("SJ", 330), linkedin: "", display_order: 2, is_active: true },
];

const galleryTitles: [string, string, string][] = [
  ["Health camp, Madurai", "health", "events"], ["New classroom library", "education", "programs"], ["Mid-day meals", "meals", "programs"],
  ["Volunteer day", "education", "events"], ["Eye check-up drive", "health", "events"], ["Annual day 2026", "education", "events"],
  ["Kitchen team", "meals", "people"], ["Tailoring class", "women", "programs"], ["Science fair", "education", "events"],
];
const gallery: GalleryImage[] = galleryTitles.map(([title, program, category], i) => ({
  id: 41 - i, title, caption: `${title} — photo by our volunteers.`, image: placeholder(title, (i * 37) % 360), program, category, display_order: i, is_active: i !== 6, uploaded_at: daysAgo(i * 6 + 1),
}));

const faqs: FAQ[] = [
  { id: 1, question: "Is my donation tax-deductible?", answer: "Yes. Donations qualify for deduction under Section 80G. We email your receipt automatically.", display_order: 0, is_active: true },
  { id: 2, question: "Can I cancel a monthly donation?", answer: "Yes, any time. Reply to your receipt email or contact us.", display_order: 1, is_active: true },
  { id: 3, question: "How is my money used?", answer: "Over 85% goes directly to programs. Our annual report has the full breakdown.", display_order: 2, is_active: true },
  { id: 4, question: "Can I volunteer?", answer: "We'd love that. Use the contact form and pick 'Volunteer'.", display_order: 3, is_active: true },
];

const pages: PolicyPage[] = [
  { id: 1, slug: "privacy", title: "Privacy policy", body: "We collect only what we need to process your donation and send your receipt.", is_published: true, updated_at: daysAgo(40) },
  { id: 2, slug: "terms", title: "Terms of use", body: "By using this site you agree to these terms.", is_published: true, updated_at: daysAgo(40) },
  { id: 3, slug: "refunds", title: "Refund policy", body: "Contact us within 7 days of a donation for a refund.", is_published: true, updated_at: daysAgo(40) },
];

const content: Record<string, { id: number }[]> = {
  hero, "impact-stats": impactStats, about, team, programs, gallery, faqs, pages,
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const json = (data: unknown, status = 200) =>
  new Response(status === 204 ? null : JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
const fail = (status: number, message: string, errors: Values = {}) => json({ success: false, message, errors }, status);
const ok = (message: string) => json({ success: true, message });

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

/** Read a JSON or multipart body into plain values, turning files into object URLs. */
function readBody(body: unknown, current?: Values): Values {
  if (!(body instanceof FormData)) return (body ?? {}) as Values;
  const out: Values = {};
  for (const [key, value] of body.entries()) {
    if (value instanceof File) out[key] = URL.createObjectURL(value);
    else if (value === "" && (current?.[key] === null || key.match(/image|photo/))) out[key] = null;
    else if (value === "true" || value === "false") out[key] = value === "true";
    else if (typeof current?.[key] === "number" || key === "display_order") out[key] = Number(value);
    else out[key] = value;
  }
  return out;
}

const nextId = (items: { id: number }[]) => Math.max(0, ...items.map((i) => i.id)) + 1;
const toProfile = ({ is_active: _active, ...u }: AdminUser): UserProfile => (void _active, u);
const userFromToken = (token: string | null) => users.find((u) => token === `mock-access-${u.id}` && u.is_active);

function dashboard(): DashboardStats {
  const paid = donations.filter((d) => d.paid_at);
  const months: DashboardStats["monthly_trend"] = [];
  for (let m = 5; m >= 0; m--) {
    const date = new Date(now);
    date.setDate(1);
    date.setMonth(date.getMonth() - m);
    const key = date.toISOString().slice(0, 7);
    const inMonth = paid.filter((d) => d.paid_at!.startsWith(key));
    months.push({ month: date.toLocaleString("en-IN", { month: "short" }), total_inr: inMonth.reduce((s, d) => s + d.amount_inr - d.refunded_inr, 0), count: inMonth.length });
  }
  return {
    kpis: {
      total_raised_inr: paid.reduce((s, d) => s + d.amount_inr - d.refunded_inr, 0),
      total_donations_count: paid.length,
      total_donors_count: new Set(paid.map((d) => d.donor_email)).size,
      active_campaigns_count: campaigns.filter((c) => c.status === "active").length,
      active_subscriptions_count: subscriptions.filter((s) => s.status === "active").length,
      new_inquiries_count: inquiries.filter((i) => i.status === "new").length,
      pending_receipts_count: donations.filter((d) => d.receipt && d.receipt.status !== "sent").length,
    },
    recent_donations: donations.slice(0, 8).map(toListItem),
    monthly_trend: months,
  };
}

const LIST_KEYS = ["id", "donor_name", "donor_email", "campaign_name", "campaign_slug", "amount_inr", "refunded_inr", "frequency", "status", "razorpay_order_id", "razorpay_payment_id", "receipt_number", "created_at", "paid_at"] as const;
const toListItem = (d: DonationDetail) => Object.fromEntries(LIST_KEYS.map((k) => [k, d[k]])) as unknown as DonationListItem;

function filterDonations(query: Query) {
  return donations.filter(
    (d) =>
      eq(query.status, d.status) &&
      eq(query.frequency, d.frequency) &&
      eq(query.campaign__slug, d.campaign_slug) &&
      (!query.from_date || d.created_at.slice(0, 10) >= String(query.from_date)) &&
      (!query.to_date || d.created_at.slice(0, 10) <= String(query.to_date)) &&
      matches(query.search, d.donor_name, d.donor_email, d.razorpay_payment_id, d.receipt_number),
  );
}

function csv(rows: DonationDetail[]) {
  const header = ["id", "date", "donor", "email", "campaign", "amount_inr", "refunded_inr", "status", "payment_id", "receipt"];
  const lines = rows.map((d) =>
    [d.id, d.created_at, d.donor_name, d.donor_email, d.campaign_name, d.amount_inr, d.refunded_inr, d.status, d.razorpay_payment_id ?? "", d.receipt_number ?? ""]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
      .join(","),
  );
  return [header.join(","), ...lines].join("\n");
}

/** A one-page PDF with the receipt number on it. */
function receiptPdf(receiptNumber: string) {
  const text = `BT /F1 18 Tf 72 720 Td (Bridge of Hope - Sample 80G receipt ${receiptNumber}) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((obj, i) => {
    const at = pdf.length;
    pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
    return at;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return pdf;
}

const file = (body: string, type: string, name: string) =>
  new Response(body, { status: 200, headers: { "Content-Type": type, "Content-Disposition": `attachment; filename="${name}"` } });

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

const PUBLIC = ["auth/token/", "auth/token/refresh/"];
const SUPERADMIN_ONLY = /^admin\/(donations|subscriptions|receipts|campaigns|users)\//;

function route({ method, path, query = {}, body, token }: MockRequest): Response {
  const p = path.replace(/^\//, "");
  let m: RegExpMatchArray | null;

  // --- Auth --------------------------------------------------------------
  if (p === "auth/token/" && method === "POST") {
    const { username, password } = readBody(body) as { username?: string; password?: string };
    const user = users.find((u) => u.username === username && u.is_active);
    if (!user || !password) return fail(401, "No active account found with the given credentials");
    user.last_login = new Date().toISOString();
    return json({ access: `mock-access-${user.id}`, refresh: `mock-refresh-${user.id}`, user: toProfile(user) });
  }
  if (p === "auth/token/refresh/" && method === "POST") {
    const refresh = String(readBody(body).refresh ?? "");
    const user = users.find((u) => refresh === `mock-refresh-${u.id}` && u.is_active);
    return user ? json({ access: `mock-access-${user.id}` }) : fail(401, "Token is invalid or expired");
  }

  const me = userFromToken(token);
  if (!PUBLIC.includes(p) && !me) return fail(401, "Authentication credentials were not provided.");
  if (SUPERADMIN_ONLY.test(p) && me!.role !== "superadmin") return fail(403, "You do not have permission to perform this action.");

  if (p === "auth/me/") return json(toProfile(me!));
  if (p === "auth/logout/") return ok("Signed out.");
  if (p === "auth/change-password/") return ok("Password changed.");

  // --- Dashboard ---------------------------------------------------------
  if (p === "admin/dashboard/") return json(dashboard());

  // --- Donations & receipts ---------------------------------------------
  if (p === "admin/donations/") return json(paginate(filterDonations(query).map(toListItem), query));
  if (p === "admin/donations/export/") return file(csv(filterDonations(query)), "text/csv", "donations.csv");
  if ((m = p.match(/^admin\/donations\/([^/]+)\/(refund\/)?$/))) {
    const donation = donations.find((d) => d.id === m![1]);
    if (!donation) return fail(404, "Not found.");
    if (!m[2]) return json(donation);
    const { amount_inr } = readBody(body) as { amount_inr?: number };
    const refundable = donation.amount_inr - donation.refunded_inr;
    const amount = amount_inr ? Number(amount_inr) : refundable;
    if (donation.status !== "paid" && donation.status !== "partially_refunded") return fail(400, "Only paid donations can be refunded.");
    if (amount <= 0 || amount > refundable) return fail(400, `You can refund up to ₹${refundable}.`);
    donation.refunded_inr += amount;
    donation.status = donation.refunded_inr >= donation.amount_inr ? "refunded" : "partially_refunded";
    donation.updated_at = new Date().toISOString();
    recomputeCampaignTotals();
    return ok(`Refund of ₹${amount} started.`);
  }
  if ((m = p.match(/^admin\/receipts\/(\d+)\/(download|resend|regenerate)\/$/))) {
    const donation = donations.find((d) => d.receipt?.id === Number(m![1]));
    if (!donation?.receipt) return fail(404, "Not found.");
    const receipt = donation.receipt;
    if (m[2] === "download") return file(receiptPdf(receipt.receipt_number), "application/pdf", `${receipt.receipt_number.replace(/\//g, "-")}.pdf`);
    if (m[2] === "resend") {
      receipt.status = "sent";
      receipt.email_sent_at = new Date().toISOString();
      return ok(`Receipt sent to ${receipt.sent_to_email}.`);
    }
    receipt.pdf_ready = true;
    return ok("Receipt regenerated.");
  }

  // --- Subscriptions -----------------------------------------------------
  if (p === "admin/subscriptions/") {
    return json(paginate(subscriptions.filter((s) => eq(query.status, s.status) && matches(query.search, s.donor_name, s.donor_email, s.razorpay_subscription_id)), query));
  }
  if ((m = p.match(/^admin\/subscriptions\/([^/]+)\/cancel\/$/))) {
    const sub = subscriptions.find((s) => s.id === m![1]);
    if (!sub) return fail(404, "Not found.");
    sub.status = "cancelled";
    sub.cancelled_at = new Date().toISOString();
    return ok("Monthly donation cancelled.");
  }

  // --- Campaigns ---------------------------------------------------------
  if (p === "admin/campaigns/") {
    if (method === "POST") {
      const values = readBody(body);
      if (!values.name) return fail(400, "Check the form.", { name: ["This field is required."] });
      const id = nextId(campaigns);
      const created: Campaign = { ...campaign(id, String(values.slug || `campaign-${id}`), String(values.name), "", 0, "active", false, id * 50), cover_image: null, ...values } as Campaign;
      campaigns.push(created);
      recomputeCampaignTotals();
      return json(created, 201);
    }
    return json(paginate(campaigns, query));
  }
  if ((m = p.match(/^admin\/campaigns\/(\d+)\/$/))) {
    const index = campaigns.findIndex((c) => c.id === Number(m![1]));
    if (index < 0) return fail(404, "Not found.");
    if (method === "DELETE") {
      campaigns.splice(index, 1);
      return json(null, 204);
    }
    if (method === "PATCH") {
      Object.assign(campaigns[index], readBody(body, campaigns[index] as unknown as Values), { updated_at: new Date().toISOString() });
      recomputeCampaignTotals();
    }
    return json(campaigns[index]);
  }

  // --- Inquiries ---------------------------------------------------------
  if (p === "admin/inquiries/") {
    return json(paginate(inquiries.filter((i) => eq(query.status, i.status) && eq(query.inquiry_type, i.inquiry_type) && matches(query.search, i.full_name, i.email, i.subject, i.organization)), query));
  }
  if ((m = p.match(/^admin\/inquiries\/(\d+)\/$/))) {
    const inquiry = inquiries.find((i) => i.id === Number(m![1]));
    if (!inquiry) return fail(404, "Not found.");
    if (method === "PATCH") Object.assign(inquiry, readBody(body), { updated_at: new Date().toISOString() });
    return json(inquiry);
  }

  // --- Users -------------------------------------------------------------
  if (p === "admin/users/") {
    if (method === "POST") {
      const values = readBody(body) as Partial<AdminUser> & { password?: string };
      if (users.some((u) => u.username === values.username)) return fail(400, "Check the form.", { username: ["A user with that username already exists."] });
      const { password: _pw, ...rest } = values;
      void _pw;
      const created: AdminUser = { id: nextId(users), username: "", email: "", first_name: "", last_name: "", role: "admin", ...rest, is_active: true, last_login: null, date_joined: new Date().toISOString() };
      users.push(created);
      return json(created, 201);
    }
    return json(paginate(users.filter((u) => matches(query.search, u.username, u.email, u.first_name, u.last_name)), query));
  }
  if ((m = p.match(/^admin\/users\/(\d+)\/(activate\/|deactivate\/)?$/))) {
    const user = users.find((u) => u.id === Number(m![1]));
    if (!user) return fail(404, "Not found.");
    if (m[2]) {
      if (user.id === me!.id) return fail(400, "You can't deactivate your own account.");
      user.is_active = m[2] === "activate/";
      return ok(user.is_active ? "User activated." : "User deactivated.");
    }
    if (method === "PATCH") {
      const { password: _pw, ...rest } = readBody(body);
      void _pw;
      Object.assign(user, rest);
    }
    return json(user);
  }

  // --- Content (unpaginated CRUD) ---------------------------------------
  if ((m = p.match(/^admin\/content\/([a-z-]+)\/(?:(\d+)\/)?$/)) && content[m[1]]) {
    const items = content[m[1]] as (Values & { id: number })[];
    if (!m[2]) {
      if (method === "POST") {
        const created = { id: nextId(items), display_order: items.length, is_active: true, updated_at: new Date().toISOString(), ...readBody(body) } as Values & { id: number };
        if (m[1] === "gallery") created.uploaded_at = new Date().toISOString();
        items.push(created);
        return json(created, 201);
      }
      return json([...items].sort((a, b) => Number(a.display_order ?? 0) - Number(b.display_order ?? 0)));
    }
    const index = items.findIndex((i) => i.id === Number(m![2]));
    if (index < 0) return fail(404, "Not found.");
    if (method === "DELETE") {
      items.splice(index, 1);
      return json(null, 204);
    }
    if (method === "PATCH" || method === "PUT") {
      Object.assign(items[index], readBody(body, items[index]));
      if ("updated_at" in items[index]) items[index].updated_at = new Date().toISOString();
    }
    return json(items[index]);
  }

  return fail(404, `No mock for ${method} /${p}`);
}

/** Answer a request from in-memory data after a short, realistic delay. */
export async function mockFetch(req: MockRequest): Promise<Response> {
  await new Promise((resolve) => setTimeout(resolve, 200));
  return route({ ...req, method: req.method.toUpperCase() });
}
