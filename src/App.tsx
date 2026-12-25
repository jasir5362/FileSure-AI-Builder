import { lazy, Suspense, useState } from "react";

const CompanyProfile = lazy(
  () => import("./components/CompanyProfile")
);
import filingData from "./data/filings.json";

type Filing = {
  id: string;
  form?: string;
  filed?: string;
  financial_year?: string | null;
  directors?: string[];
  capital_inr?: number;
  revenue?: number;
  profit?: number;
  unit?: string;
};

type Dataset = {
  note: string;
  company: string;
  filings: Filing[];
};

const database = filingData as unknown as Dataset;

function formatMoney(value?: number) {
  if (value === undefined) return "Not available";

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function App() {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Filing | null>(null);
  const [showProfile, setShowProfile] = useState(false);


  const results = database.filings.filter((filing) =>
    [
      filing.id,
      filing.form,
      filing.filed,
      filing.financial_year,
      database.company,
    ]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase())
  );

  const financialRecords = database.filings.filter(
    (filing) => filing.revenue !== undefined
  );

  if (showProfile) {
  return (
    <Suspense
  fallback={<div className="loading">Loading Company Profile...</div>}
>
  <CompanyProfile
    company={database.company}
    filings={database.filings}
    onBack={() => setShowProfile(false)}
  />
</Suspense>
  );
}

  return (
    <div className="app">
      <aside className="sidebar">
        <h2>FileSure<span>.</span></h2>
        <p className="nav-label">WORKSPACE</p>

        <div className="nav active">◈ Dashboard</div>
        <div
  className="nav"
  onClick={() => setShowProfile(true)}
>
  Company Profile
</div>
        <div className="nav">▤ Financial Reports</div>
        <div className="nav">◉ Analytics</div>
        <div className="nav">⚙ Settings</div>

        <div className="sidebar-bottom">
          <div className="avatar">JK</div>
          <div>
            <strong>Jasir Khan</strong>
            <small>Workspace Owner</small>
          </div>
        </div>
      </aside>

      <main className="main">
        <header>
          <div>
            <h1>Company Intelligence</h1>
            <p>Welcome to your financial intelligence workspace.</p>
          </div>
          <div className="status">● SYSTEM ONLINE</div>
        </header>

        <section className="hero">
          <div>
            <span className="eyebrow">FILESURE INTELLIGENCE</span>
            <h2>Understand companies.<br />Discover the numbers.</h2>
            <p>
              Search company filings and explore financial
              information in one place.
            </p>
          </div>
          <div className="hero-icon">◈</div>
        </section>

      

        <section className="search-section">
          <h2>Search Company Filings</h2>
          <p>
            Search by company name, filing ID, financial year or form.
          </p>

          <div className="search-box">
            <span>⌕</span>
            <input
              placeholder="Try S1014 or Accounts..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setSelected(null);
              }}
            />
            <button onClick={() => setSelected(null)}>
              Search →
            </button>
          </div>

          {search.trim() && (
            <p style={{ marginTop: 14 }}>
              {results.length} matching filing(s) found
            </p>
          )}
        </section>

        <section className="stats">
          <div className="stat-card">
            <span>TOTAL FILINGS</span>
            <h2>{database.filings.length}</h2>
            <small>Records in local database</small>
          </div>

          <div className="stat-card">
            <span>FINANCIAL RECORDS</span>
            <h2>{financialRecords.length}</h2>
            <small>Records containing revenue data</small>
          </div>

          <div className="stat-card">
            <span>COMPANY</span>
            <h2 style={{ fontSize: 17 }}>{database.company}</h2>
            <small>Loaded from JSON database</small>
          </div>
        </section>

        <section style={{ marginTop: 35 }}>
          <h2 style={{ fontSize: 18, marginBottom: 18 }}>
            {selected ? "Filing Details" : "Search Results"}
          </h2>

          {selected ? (
            <div className="stat-card">
              <button onClick={() => setSelected(null)}>
                ← Back to results
              </button>

              <h2>{selected.id}</h2>
              <p>Company: {database.company}</p>
              <p>Form: {selected.form || "Not available"}</p>
              <p>Filed: {selected.filed || "Not available"}</p>
              <p>Financial Year: {selected.financial_year || "N/A"}</p>
              <p>Capital: {formatMoney(selected.capital_inr)}</p>
              <p>Revenue: {formatMoney(selected.revenue)}</p>
              <p>
                Profit / Loss: {formatMoney(selected.profit)}
              </p>

              <h3 style={{ marginTop: 20 }}>Directors</h3>
              {selected.directors?.length ? (
                selected.directors.map((director) => (
                  <p key={director}>• {director}</p>
                ))
              ) : (
                <p>Not available</p>
              )}
            </div>
          ) : (
            <div className="stat-card">
              {results.length === 0 ? (
                <p>No matching filings found.</p>
              ) : (
                results.map((filing) => (
                  <div
                    key={filing.id}
                    onClick={() => setSelected(filing)}
                    style={{
                      padding: 17,
                      borderBottom: "1px solid #263650",
                      cursor: "pointer",
                    }}
                  >
                    <strong style={{ color: "#4dcaff" }}>
                      {filing.id}
                    </strong>
                    <p style={{ marginTop: 7 }}>
                      {filing.form || "Filing"} ·{" "}
                      {filing.filed || "Date unavailable"}
                    </p>
                    <small>
                      {filing.financial_year || "No financial year"}
                    </small>
                    <p style={{ marginTop: 8, fontSize: 12 }}>
                      Revenue: {formatMoney(filing.revenue)}
                      {" · "}
                      Profit/Loss: {formatMoney(filing.profit)}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}
        </section>

        <footer>
          FileSure © 2026 · Company Intelligence, Made Simple.
        </footer>
      </main>
    </div>
  );
}

export default App;
