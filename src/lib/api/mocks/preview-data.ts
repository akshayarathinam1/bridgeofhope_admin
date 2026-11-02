// Sample data for modules the backend does not serve yet. Shapes follow docs/backend-contract.md.
import type {
  AuditEntry,
  NotificationEntry,
  OrgSettings,
  ReconciliationReport,
  WebhookEvent,
} from "@/types/api";

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

export const sampleSettings: OrgSettings = {
  org_name: "Bridge of Hope Foundation",
  org_email: "contact@bridgeofhope.example",
  org_phone: "+91 98765 43210",
  org_address: "12 Hope Street, Chennai, Tamil Nadu 600001",
  org_pan: "AAATB0000A",
  org_80g_reg_no: "AAATB0000AF20210",
  org_12a_reg_no: "AAATB0000AE20210",
  org_darpan_id: "TN/2021/0000000",
  upi_id: "bridgeofhope@upi",
  bank_account_name: "Bridge of Hope Foundation",
  bank_account_number: "000000000000",
  bank_ifsc: "SBIN0000000",
  bank_name: "State Bank of India",
  social_facebook: "",
  social_instagram: "",
  social_linkedin: "",
  social_youtube: "",
  notify_emails: "admin@bridgeofhope.example",
  updated_at: hoursAgo(72),
};

export const sampleAudit: AuditEntry[] = [
  { id: 9, actor: "priya", actor_role: "admin", action: "update", model: "HeroSection", object_id: "1", object_repr: "Every child deserves a chance", changes: { subtitle: ["Join us", "Join us this monsoon"] }, ip_address: "103.21.4.10", created_at: hoursAgo(1) },
  { id: 8, actor: "akshaya", actor_role: "superadmin", action: "refund", model: "Donation", object_id: "4f1c…a9", object_repr: "₹2,000 · Education Fund", changes: { refunded_inr: [0, 2000] }, ip_address: "49.37.1.22", created_at: hoursAgo(5) },
  { id: 7, actor: "priya", actor_role: "admin", action: "create", model: "GalleryImage", object_id: "41", object_repr: "Health camp, Madurai", changes: {}, ip_address: "103.21.4.10", created_at: hoursAgo(9) },
  { id: 6, actor: "akshaya", actor_role: "superadmin", action: "export", model: "Donation", object_id: "—", object_repr: "CSV export, Oct 2026", changes: {}, ip_address: "49.37.1.22", created_at: hoursAgo(26) },
  { id: 5, actor: "rahul", actor_role: "admin", action: "update", model: "Inquiry", object_id: "88", object_repr: "CSR partnership enquiry", changes: { status: ["new", "in_progress"] }, ip_address: "117.200.8.4", created_at: hoursAgo(30) },
  { id: 4, actor: "akshaya", actor_role: "superadmin", action: "update", model: "User", object_id: "3", object_repr: "rahul", changes: { role: ["superadmin", "admin"] }, ip_address: "49.37.1.22", created_at: hoursAgo(50) },
  { id: 3, actor: "akshaya", actor_role: "superadmin", action: "cancel", model: "Subscription", object_id: "sub_N…", object_repr: "₹500/month · Meals", changes: { status: ["active", "cancelled"] }, ip_address: "49.37.1.22", created_at: hoursAgo(70) },
  { id: 2, actor: "priya", actor_role: "admin", action: "delete", model: "FAQ", object_id: "12", object_repr: "Is my donation tax-free?", changes: {}, ip_address: "103.21.4.10", created_at: hoursAgo(96) },
  { id: 1, actor: "akshaya", actor_role: "superadmin", action: "login", model: "User", object_id: "1", object_repr: "akshaya", changes: {}, ip_address: "49.37.1.22", created_at: hoursAgo(100) },
];

export const sampleNotifications: NotificationEntry[] = [
  { id: 12, channel: "email", recipient: "meera@example.com", template: "donation_receipt", subject: "Your 80G receipt BOH/2026-27/00042", status: "sent", error: "", related: "Receipt BOH/2026-27/00042", created_at: hoursAgo(2) },
  { id: 11, channel: "sms", recipient: "+91 ••••• ••210", template: "login_code", subject: "Sign-in code", status: "sent", error: "", related: "User akshaya", created_at: hoursAgo(3) },
  { id: 10, channel: "email", recipient: "admin@bridgeofhope.example", template: "admin_new_donation", subject: "New donation: ₹5,000", status: "sent", error: "", related: "Donation 9b2e…", created_at: hoursAgo(4) },
  { id: 9, channel: "email", recipient: "arjun@example", template: "donation_receipt", subject: "Your 80G receipt BOH/2026-27/00041", status: "failed", error: "550 Invalid recipient address", related: "Receipt BOH/2026-27/00041", created_at: hoursAgo(20) },
  { id: 8, channel: "email", recipient: "admin@bridgeofhope.example", template: "admin_new_inquiry", subject: "New CSR enquiry from Acme Ltd", status: "sent", error: "", related: "Inquiry 88", created_at: hoursAgo(31) },
  { id: 7, channel: "sms", recipient: "+91 ••••• ••877", template: "login_code", subject: "Sign-in code", status: "failed", error: "Twilio 60203: max send attempts reached", related: "User rahul", created_at: hoursAgo(40) },
  { id: 6, channel: "email", recipient: "kavya@example.com", template: "subscription_charged", subject: "Thank you for your monthly gift", status: "queued", error: "", related: "Subscription sub_N…", created_at: hoursAgo(0.2) },
];

export const sampleWebhooks: WebhookEvent[] = [
  { id: 31, razorpay_event_id: "evt_P8xQ1", event_type: "payment.captured", processed: true, processing_error: "", received_at: hoursAgo(1), processed_at: hoursAgo(1) },
  { id: 30, razorpay_event_id: "evt_P8wZ9", event_type: "subscription.charged", processed: true, processing_error: "", received_at: hoursAgo(6), processed_at: hoursAgo(6) },
  { id: 29, razorpay_event_id: "evt_P8vK2", event_type: "payment.captured", processed: false, processing_error: "Donation not found for order order_P8vJ7", received_at: hoursAgo(14), processed_at: null },
  { id: 28, razorpay_event_id: "evt_P8u03", event_type: "refund.processed", processed: true, processing_error: "", received_at: hoursAgo(28), processed_at: hoursAgo(28) },
  { id: 27, razorpay_event_id: "evt_P8tA4", event_type: "payment.failed", processed: true, processing_error: "", received_at: hoursAgo(33), processed_at: hoursAgo(33) },
];

export function sampleReconciliation(from_date: string, to_date: string): ReconciliationReport {
  return {
    from_date,
    to_date,
    razorpay_count: 128,
    local_count: 127,
    razorpay_total_inr: 412500,
    local_total_inr: 409500,
    mismatches: [
      { id: "m1", kind: "missing_locally", razorpay_payment_id: "pay_P8vJ8", donation_id: null, razorpay_status: "captured", local_status: null, razorpay_amount_inr: 3000, local_amount_inr: null, captured_at: hoursAgo(14) },
      { id: "m2", kind: "status_mismatch", razorpay_payment_id: "pay_P7aB2", donation_id: "c2d1…", razorpay_status: "refunded", local_status: "paid", razorpay_amount_inr: 1000, local_amount_inr: 1000, captured_at: hoursAgo(120) },
    ],
  };
}
