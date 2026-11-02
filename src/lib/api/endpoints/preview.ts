// Modules whose backend endpoints don't exist yet. With USE_MOCKS they return sample data;
// otherwise they call the endpoints described in docs/backend-contract.md.
import { api } from "@/lib/api/client";
import { USE_MOCKS } from "@/lib/config";
import {
  sampleAudit,
  sampleNotifications,
  sampleReconciliation,
  sampleSettings,
  sampleWebhooks,
} from "@/lib/api/mocks/preview-data";
import type {
  AuditEntry,
  NotificationEntry,
  OrgSettings,
  Paginated,
  ReconciliationReport,
  WebhookEvent,
} from "@/types/api";

type Query = Record<string, string | number | undefined>;

const delay = <T>(value: T) => new Promise<T>((resolve) => setTimeout(() => resolve(value), 250));

let localSettings = { ...sampleSettings };

function page<T>(items: T[], filter: (item: T) => boolean): Paginated<T> {
  const results = items.filter(filter);
  return { count: results.length, next: null, previous: null, results };
}

const matches = (needle: string | number | undefined, ...haystack: string[]) =>
  !needle || haystack.some((h) => h.toLowerCase().includes(String(needle).toLowerCase()));

export const settingsApi = {
  get: () => (USE_MOCKS ? delay(localSettings) : api<OrgSettings>("admin/settings/")),
  update: (values: Partial<OrgSettings>) => {
    if (!USE_MOCKS) return api<OrgSettings>("admin/settings/", { method: "PATCH", body: values });
    localSettings = { ...localSettings, ...values, updated_at: new Date().toISOString() };
    return delay(localSettings);
  },
};

export const auditApi = {
  list: (query: Query) =>
    USE_MOCKS
      ? delay(
          page(
            sampleAudit,
            (e) =>
              (!query.action || e.action === query.action) &&
              matches(query.search, e.actor, e.model, e.object_repr),
          ),
        )
      : api<Paginated<AuditEntry>>("admin/audit-log/", { query }),
};

export const notificationsApi = {
  list: (query: Query) =>
    USE_MOCKS
      ? delay(
          page(
            sampleNotifications,
            (n) =>
              (!query.channel || n.channel === query.channel) &&
              (!query.status || n.status === query.status) &&
              matches(query.search, n.recipient, n.subject, n.template),
          ),
        )
      : api<Paginated<NotificationEntry>>("admin/notifications/", { query }),
  retry: (id: number) =>
    USE_MOCKS
      ? delay({ success: true, message: "Queued for retry." })
      : api<{ success: boolean; message: string }>(`admin/notifications/${id}/retry/`, { method: "POST" }),
};

export const reconciliationApi = {
  webhooks: (query: Query) =>
    USE_MOCKS
      ? delay(page(sampleWebhooks, (w) => !query.processed || String(w.processed) === query.processed))
      : api<Paginated<WebhookEvent>>("admin/webhook-events/", { query }),
  reprocess: (id: number) =>
    USE_MOCKS
      ? delay({ success: true, message: "Event reprocessed." })
      : api<{ success: boolean; message: string }>(`admin/webhook-events/${id}/reprocess/`, { method: "POST" }),
  report: (from_date: string, to_date: string) =>
    USE_MOCKS
      ? delay(sampleReconciliation(from_date, to_date))
      : api<ReconciliationReport>("admin/reconciliation/", { query: { from_date, to_date } }),
};
