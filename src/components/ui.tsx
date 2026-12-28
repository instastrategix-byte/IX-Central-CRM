"use client";

import { useEffect, useState } from "react";
import { X, Search, Plus, RefreshCw } from "lucide-react";

export type Site = { site_key: string; name: string; domain: string; origin: string; description?: string };

export async function api<T = any>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, headers: { ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }), ...(init?.headers || {}) } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || `Request failed (${response.status})`);
  return data as T;
}

export function useSites() {
  const [sites, setSites] = useState<Site[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { api<{ data: Site[] }>("/api/admin/sites").then((r) => setSites(r.data)).catch(() => {}).finally(() => setLoading(false)); }, []);
  return { sites, loading };
}

export function PageHeader({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: React.ReactNode }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1 className="page-title">{title}</h1><p className="page-description">{description}</p></div>{action}</div>;
}

export function SiteSelect({ sites, value, onChange, allLabel = "All websites" }: { sites: Site[]; value: string; onChange: (value: string) => void; allLabel?: string }) {
  return <select className="field-select" value={value} onChange={(e) => onChange(e.target.value)} style={{ width: "auto", minWidth: 175 }}><option value="">{allLabel}</option>{sites.map((site) => <option key={site.site_key} value={site.site_key}>{site.name}</option>)}</select>;
}

export function Modal({ title, subtitle, onClose, children, width = 760 }: { title: string; subtitle?: string; onClose: () => void; children: React.ReactNode; width?: number }) {
  return <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}><div className="modal" style={{ maxWidth: width }}><div className="modal-header"><div><h2 className="modal-title">{title}</h2>{subtitle && <p className="section-subtitle">{subtitle}</p>}</div><button className="modal-close" onClick={onClose} aria-label="Close"><X size={16} /></button></div>{children}</div></div>;
}

export function Notice({ message, error = false, onClose }: { message: string; error?: boolean; onClose: () => void }) {
  useEffect(() => { const timer = setTimeout(onClose, 4200); return () => clearTimeout(timer); }, [onClose]);
  return <div className={`toast ${error ? "error" : ""}`}>{message}</div>;
}

export function EmptyState({ title, description, icon = <Search size={18} /> }: { title: string; description: string; icon?: React.ReactNode }) {
  return <div className="empty-state"><div className="empty-icon">{icon}</div><div style={{ color: "#43525d", fontWeight: 700, marginBottom: 5 }}>{title}</div><div>{description}</div></div>;
}

export function TableToolbar({ search, onSearch, site, onSite, sites, children }: { search?: string; onSearch?: (value: string) => void; site?: string; onSite?: (value: string) => void; sites?: Site[]; children?: React.ReactNode }) {
  return <div className="toolbar">{onSearch && <div style={{ position: "relative" }}><Search size={14} style={{ position: "absolute", top: 11, left: 11, color: "#9ba7af" }} /><input className="search-input" style={{ paddingLeft: 32 }} placeholder="Search records…" value={search || ""} onChange={(e) => onSearch(e.target.value)} /></div>}{sites && onSite && <SiteSelect sites={sites} value={site || ""} onChange={onSite} />}{children}</div>;
}

export function FormField({ label, children, hint, full = false }: { label: string; children: React.ReactNode; hint?: string; full?: boolean }) {
  return <div className={`form-field ${full ? "full" : ""}`}><label className="field-label">{label}</label>{children}{hint && <div className="field-hint">{hint}</div>}</div>;
}

export function ReloadButton({ onClick, loading = false }: { onClick: () => void; loading?: boolean }) {
  return <button className="btn" onClick={onClick} disabled={loading}><RefreshCw size={13} /> {loading ? "Refreshing" : "Refresh"}</button>;
}

export function CreateButton({ onClick, label = "Create new" }: { onClick: () => void; label?: string }) {
  return <button className="btn btn-primary" onClick={onClick}><Plus size={14} /> {label}</button>;
}

export function statusClass(status: string) {
  return `status ${status.toLowerCase().replace(/[^a-z]/g, "-")}`;
}
