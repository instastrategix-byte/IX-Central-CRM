"use client";

import { useMemo, useState } from "react";
import { Braces, Check, ChevronDown, Copy, Link2, ListTree, Play, Search, SlidersHorizontal } from "lucide-react";
import { ADMIN_API, API_ERRORS, websiteApis, type DocPage, type Endpoint, type Param } from "@/lib/api-docs";

type Website = { key: string; name: string; origin: string; pages: DocPage[] };

const pretty = (value: unknown) => JSON.stringify(value, null, 2);

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [state, setState] = useState<"" | "done" | "failed">("");
  async function copy() {
    try { await navigator.clipboard.writeText(text); setState("done"); } catch { setState("failed"); }
    setTimeout(() => setState(""), 1800);
  }
  return <button type="button" className="api-copy" onClick={() => void copy()}>{state === "done" ? <Check size={12} /> : <Copy size={12} />}{state === "done" ? "Copied" : state === "failed" ? "Select and copy" : label}</button>;
}

function Section({ icon, title, open = false, children }: { icon: React.ReactNode; title: string; open?: boolean; children: React.ReactNode }) {
  return <details className="api-section" open={open}><summary>{icon}<span>{title}</span><ChevronDown size={14} className="api-chevron" /></summary><div className="api-section-body">{children}</div></details>;
}

function Parameters({ params }: { params: Param[] }) {
  if (!params.length) return <p className="api-empty">No parameters required.</p>;
  return <div className="table-wrap"><table><thead><tr><th>Name</th><th>Where</th><th>Type</th><th>Description</th></tr></thead><tbody>
    {params.map((param) => <tr key={`${param.in}-${param.name}`}><td><code>{param.name}</code>{param.required && <span className="api-required">required</span>}</td><td>{param.in}</td><td>{param.type}</td><td>{param.description}</td></tr>)}
  </tbody></table></div>;
}

function requestCode(endpoint: Endpoint, url: string) {
  const query = endpoint.params.filter((param) => param.in === "query" && param.required).map((param) => `${param.name}=${param.name === "date" ? "2027-01-15" : param.name === "type" ? "discovery" : ""}`).join("&");
  if (endpoint.method === "GET") return `const response = await fetch("${url}${query && !url.includes("?") ? `?${query}` : ""}");\nconst result = await response.json();`;
  const headers = endpoint.key ? `{\n    "Content-Type": "application/json",\n    Authorization: \`Bearer \${process.env.LEADS_API_KEY}\`, // server only\n  }` : `{ "Content-Type": "application/json" }`;
  return `const response = await fetch("${url}", {\n  method: "POST",\n  headers: ${headers},\n  body: JSON.stringify(${pretty(endpoint.body).replace(/\n/g, "\n  ")}),\n});\nconst result = await response.json();`;
}

function TryIt({ endpoint, path, site }: { endpoint: Endpoint; path: string; site: string }) {
  const fields = endpoint.params.filter((param) => param.in === "path" || param.in === "query");
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((field) => [field.name, field.name === "site" ? site : field.name === "type" ? "discovery" : ""])));
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ status: number; ms: number; text: string } | null>(null);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    const search = new URLSearchParams();
    let url = path;
    for (const field of fields) {
      const value = values[field.name].trim();
      if (field.in === "path") url = url.replace(`{${field.name}}`, value.split("/").map(encodeURIComponent).join("/"));
      else if (value) search.set(field.name, value);
    }
    setBusy(true);
    const started = performance.now();
    try {
      const response = await fetch(search.size ? `${url}?${search}` : url, { cache: "no-store" });
      const text = await response.text();
      let shown = text;
      try { shown = pretty(JSON.parse(text)); } catch { /* Shown as received. */ }
      setResult({ status: response.status, ms: Math.round(performance.now() - started), text: shown });
    } catch {
      setResult({ status: 0, ms: 0, text: "No response. Check your internet connection and try again." });
    } finally { setBusy(false); }
  }

  return <form className="api-try" onSubmit={send}>
    {fields.map((field) => <label key={field.name}><span className="field-label">{field.name}{field.required ? " (required)" : ""}</span>
      <input className="field-input" type={field.name === "date" ? "date" : "text"} required={field.required} value={values[field.name]} placeholder={field.description} onChange={(event) => setValues({ ...values, [field.name]: event.target.value })} /></label>)}
    <button className="btn btn-primary" disabled={busy}><Play size={12} /> {busy ? "Sending…" : "Send request"}</button>
    {result && <div className="api-result" aria-live="polite"><div className="api-result-head"><span className={result.status >= 200 && result.status < 300 ? "ok" : "bad"}>{result.status ? `Status ${result.status}` : "Failed"}</span>{result.status > 0 && <span>{result.ms} ms</span>}<CopyButton text={result.text} /></div><pre className="code-block">{result.text}</pre></div>}
  </form>;
}

function EndpointCard({ endpoint, number, site, baseUrl }: { endpoint: Endpoint; number: number; site: string; baseUrl: string }) {
  const [open, setOpen] = useState(false);
  const [trying, setTrying] = useState(false);
  const path = endpoint.path.replace("{siteKey}", site);
  const code = requestCode(endpoint, baseUrl + path);
  return <article className="api-card" id={endpoint.id}>
    <header>
      <button type="button" className="api-card-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className={`api-method ${endpoint.method.toLowerCase()}`}>{endpoint.method}</span><code>{path}</code><ChevronDown size={15} className={`api-chevron ${open ? "up" : ""}`} />
      </button>
      {endpoint.method === "GET" && <button type="button" className="api-try-button" aria-expanded={trying} onClick={() => setTrying(!trying)}>Try it</button>}
      <span className="api-number">API #{number}</span>
    </header>
    <div className="api-card-text"><b>{endpoint.label}</b><p>{endpoint.description}</p>{endpoint.note && <p className="api-note">{endpoint.note}</p>}{endpoint.key && <p className="api-note">Needs the website&apos;s private key. Call it from the website&apos;s server, never from browser code.</p>}</div>
    {trying && <TryIt endpoint={endpoint} path={path} site={site} />}
    {open && <div className="api-card-body">
      <Section icon={<SlidersHorizontal size={13} />} title="Parameters" open><Parameters params={endpoint.params} /></Section>
      <Section icon={<ListTree size={13} />} title="Response schema"><div className="table-wrap"><table><thead><tr><th>Field</th><th>Type</th><th>Description</th></tr></thead><tbody>{endpoint.schema.map(([name, type, description]) => <tr key={name}><td><code>{name}</code></td><td className="api-type">{type}</td><td>{description}</td></tr>)}</tbody></table></div></Section>
      <Section icon={<Braces size={13} />} title="Example response" open><div className="api-code"><CopyButton text={pretty(endpoint.example)} /><pre className="code-block">{pretty(endpoint.example)}</pre></div></Section>
      <Section icon={<Link2 size={13} />} title="Example request"><div className="api-code"><CopyButton text={code} /><pre className="code-block">{code}</pre></div></Section>
    </div>}
  </article>;
}

export function ApiDocs({ websites, baseUrl }: { websites: Website[]; baseUrl: string }) {
  const [selected, setSelected] = useState(websites[0]?.key ?? "");
  const [search, setSearch] = useState("");
  const website = websites.find((entry) => entry.key === selected);
  const groups = useMemo(() => {
    if (!website) return [];
    let number = 0;
    return websiteApis(website.key, website.pages).map((group) => ({ title: group.title, endpoints: group.endpoints.map((endpoint) => ({ endpoint, number: ++number })) }));
  }, [website]);
  const total = groups.reduce((sum, group) => sum + group.endpoints.length, 0);
  const term = search.trim().toLowerCase();
  const visible = term ? groups.map((group) => ({ ...group, endpoints: group.endpoints.filter(({ endpoint }) => `${group.title} ${endpoint.label} ${endpoint.path}`.toLowerCase().includes(term)) })).filter((group) => group.endpoints.length) : groups;
  if (!website) return <div className="page-content"><p>No active website was found.</p></div>;
  const siteBase = `${baseUrl}/api/v1/sites/${website.key}`;

  return <div className="page-content api-docs">
    <div className="page-heading"><div><h1 className="page-title">API documentation</h1><p className="page-description">Choose a website to see all of its APIs, including one for every published page.</p></div></div>
    <div className="api-tabs" role="group" aria-label="Website">{websites.map((entry) => <button type="button" key={entry.key} aria-pressed={entry.key === selected} onClick={() => { setSelected(entry.key); setSearch(""); }}>{entry.name}<span>{entry.pages.length} pages</span></button>)}</div>
    <div className="api-layout">
      <nav className="api-contents" aria-label="API contents">
        <div className="api-search"><Search size={13} /><input aria-label="Find an API" placeholder="Find an API" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
        {visible.map((group) => <div key={group.title}><div className="api-contents-title">{group.title}</div>{group.endpoints.map(({ endpoint }) => <a key={endpoint.id} href={`#${endpoint.id}`}><span className={`api-method ${endpoint.method.toLowerCase()}`}>{endpoint.method}</span>{endpoint.label}</a>)}</div>)}
        <div className="api-contents-title">Reference</div><a href="#errors">Error codes</a><a href="#admin-api">Console API</a>
      </nav>
      <div className="api-main">
        <section className="api-hero"><h2>{website.name} API</h2><p>JSON API for the pages, blogs, products, forms and bookings of <a href={website.origin} target="_blank" rel="noreferrer">{website.origin.replace("https://", "")}</a>.</p>
          <div className="api-base"><code>{siteBase}</code><CopyButton text={siteBase} /></div>
          <ul><li>{total} APIs</li><li>Reading needs no key</li><li>Published records only</li><li>JSON responses</li></ul>
        </section>
        {!visible.length && <div className="panel api-empty">No API matches “{search}”.</div>}
        {visible.map((group) => <section key={group.title}><h2 className="api-group-title">{group.title}</h2>{group.endpoints.map(({ endpoint, number }) => <EndpointCard key={`${website.key}-${endpoint.id}`} endpoint={endpoint} number={number} site={website.key} baseUrl={baseUrl} />)}</section>)}
        <section id="errors" className="api-reference"><h2 className="api-group-title">Error codes</h2><div className="panel"><p className="section-subtitle">Errors return JSON with a “message”. The website server API uses “error” instead.</p><div className="table-wrap"><table><tbody>{API_ERRORS.map(([code, text]) => <tr key={code}><td className="table-primary">{code}</td><td>{text}</td></tr>)}</tbody></table></div></div></section>
        <section id="admin-api" className="api-reference"><h2 className="api-group-title">Console API</h2><div className="panel"><p className="section-subtitle">Used by this console only. It needs an administrator sign-in and must not be called from a website.</p><div className="table-wrap"><table><tbody>{ADMIN_API.map(([name, path, actions]) => <tr key={path}><td className="table-primary">{name}</td><td><code>{path}</code></td><td>{actions}</td></tr>)}</tbody></table></div></div></section>
      </div>
    </div>
  </div>;
}
