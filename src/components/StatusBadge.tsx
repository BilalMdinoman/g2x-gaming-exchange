const MAP: Record<string, { label: string; cls: string }> = {
  DRAFT: { label: "Draft", cls: "badge-muted" },
  PENDING_REVIEW: { label: "Pending review", cls: "badge-pending" },
  APPROVED: { label: "Approved", cls: "badge-success" },
  ACTIVE: { label: "Active", cls: "badge-success" },
  REJECTED: { label: "Rejected", cls: "badge-danger" },
  SOLD: { label: "Sold", cls: "badge-brand" },
  SUSPENDED: { label: "Suspended", cls: "badge-danger" },
  REMOVED: { label: "Removed", cls: "badge-muted" },
};

export function StatusBadge({ status }: { status: string }) {
  const s = MAP[status] ?? { label: status, cls: "badge-muted" };
  return <span className={s.cls}>{s.label}</span>;
}
