"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Activity, BookOpen, CalendarDays, ChevronRight, FileText, LayoutDashboard, Link2, LogOut,
  Mail, Menu, Package, Settings2, Globe2, Users, X,
} from "lucide-react";

const navigation = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Websites", href: "/dashboard/sites", icon: Globe2 },
  { group: "CONTENT" },
  { label: "Pages & SEO", href: "/dashboard/pages", icon: FileText },
  { label: "Blog manager", href: "/dashboard/blogs", icon: BookOpen },
  { label: "Affiliate products", href: "/dashboard/products", icon: Package },
  { group: "CUSTOMERS" },
  { label: "Leads inbox", href: "/dashboard/leads", icon: Users },
  { label: "Meeting bookings", href: "/dashboard/bookings", icon: CalendarDays },
  { label: "Email studio", href: "/dashboard/email", icon: Mail },
  { group: "DEVELOPERS" },
  { label: "API centre", href: "/dashboard/api", icon: Link2 },
  { label: "Integrations", href: "/dashboard/settings", icon: Settings2 },
];

const titles: Record<string, string> = {
  "/dashboard": "Overview",
  "/dashboard/sites": "Websites",
  "/dashboard/pages": "Pages & SEO",
  "/dashboard/blogs": "Blog manager",
  "/dashboard/products": "Affiliate products",
  "/dashboard/leads": "Leads inbox",
  "/dashboard/bookings": "Meeting bookings",
  "/dashboard/email": "Email studio",
  "/dashboard/api": "API centre",
  "/dashboard/settings": "Integrations & settings",
};

export function DashboardShell({ children, admin }: { children: React.ReactNode; admin: { name: string; email: string } }) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function logout() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="app-frame">
      <aside className={`sidebar ${menuOpen ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">IX</div>
          <div><div className="brand-name">Unified CMS</div><div className="brand-sub">Multi-site console</div></div>
          <button className="modal-close" onClick={() => setMenuOpen(false)} style={{ marginLeft: "auto", display: "none" }} aria-label="Close menu"><X size={16} /></button>
        </div>
        <div className="nav-caption">Workspace</div>
        <nav className="nav-list">
          {navigation.map((item, index) => "group" in item ? (
            <div className="nav-caption" key={`${item.group}-${index}`}>{item.group}</div>
          ) : (
            <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)} className={`nav-link ${pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`)) ? "active" : ""}`}>
              <item.icon /><span>{item.label}</span>
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="user-mini">
            <div className="avatar">{admin.name.slice(0, 1).toUpperCase()}</div>
            <div><div className="user-name">{admin.name}</div><div className="user-email">{admin.email}</div></div>
          </div>
          <button onClick={logout} className="sidebar-logout" disabled={loggingOut}><LogOut size={15} /> {loggingOut ? "Signing out…" : "Sign out"}</button>
        </div>
      </aside>
      {menuOpen && <button aria-label="Close navigation" onClick={() => setMenuOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 25, background: "rgba(9,18,25,.38)", border: 0 }} />}
      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu" aria-label="Open menu" onClick={() => setMenuOpen(true)}><Menu size={20} /></button>
            <div><div className="breadcrumb">Workspace <ChevronRight size={10} style={{ display: "inline", verticalAlign: "middle" }} /> CMS Console</div><div className="topbar-title">{titles[pathname] || "CMS Console"}</div></div>
          </div>
          <div className="topbar-right"><div className="top-chip"><span /> Signed in</div><div className="avatar" style={{ width: 30, height: 30, fontSize: 11 }}>{admin.name.slice(0, 1).toUpperCase()}</div></div>
        </header>
        {children}
      </main>
    </div>
  );
}
