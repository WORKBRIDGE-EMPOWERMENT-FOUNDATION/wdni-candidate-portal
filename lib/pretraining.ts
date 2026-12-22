export const PRE_STATUS: Record<string, { label: string; cls: string }> = {
  none: { label: "Not requested", cls: "bg-mist text-muted" },
  requested: { label: "Requested", cls: "bg-accent-soft text-navy-950" },
  needs_changes: { label: "Needs changes", cls: "bg-orange-50 text-orange-800" },
  submitted: { label: "To review", cls: "bg-accent text-navy-950" },
  verified: { label: "Verified", cls: "bg-brand-50 text-brand-dark" },
};
