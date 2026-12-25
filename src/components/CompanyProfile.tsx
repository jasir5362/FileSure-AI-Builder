import FinancialDashboard from "./FinancialDashboard";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

interface CompanyProfileProps {
  company: string;
  filings: any[];
  onBack: () => void;
}

export default function CompanyProfile({
  company,
  filings,
  onBack,
}: CompanyProfileProps) {
  const latest = [...filings].sort(
    (a, b) =>
      new Date(b.filed).getTime() -
      new Date(a.filed).getTime()
  )[0];
  const financialRecords = filings.filter(
  (filing) =>
    filing.revenue !== undefined ||
    filing.profit !== undefined
);

const latestFinancial = [...financialRecords].sort(
  (a, b) =>
    new Date(b.filed).getTime() -
    new Date(a.filed).getTime()
)[0];

const totalFilings = filings.length;

const totalFinancialRecords = financialRecords.length;
const parseFiledDate = (value: unknown): number => {
  const dateText = String(value || "");

  const dmy = dateText.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/
  );

  if (dmy) {
    return new Date(
      Number(dmy[3]),
      Number(dmy[2]) - 1,
      Number(dmy[1])
    ).getTime();
  }

  const parsed = Date.parse(dateText);
  return Number.isNaN(parsed) ? 0 : parsed;
};

// Keep the latest filed financial statement for each year.
const latestByYear = new Map<string, any>();

financialRecords.forEach((filing) => {
  const year = String(filing.financial_year || "");
  const existing = latestByYear.get(year);

  if (
  !existing ||
  parseFiledDate(filing.filed) > parseFiledDate(existing.filed) ||
  (
    parseFiledDate(filing.filed) === parseFiledDate(existing.filed) &&
    String(filing.note || "").toLowerCase().includes("revised")
  )
) {
  latestByYear.set(year, filing);
}
});

const chartData = Array.from(latestByYear.values())
  .map((filing) => {
    const unit = String(filing.unit || "").toLowerCase();

    let multiplier = 1;

    if (unit.includes("lakh")) {
      multiplier = 100000;
    } else if (unit.includes("crore")) {
      multiplier = 10000000;
    }

    return {
      year: String(filing.financial_year),
      revenue: Number(filing.revenue) * multiplier,
      profit: Number(filing.profit) * multiplier,
      filingId: filing.id,
    };
  })
  .sort((a, b) => a.year.localeCompare(b.year));
  // Insert missing financial years as null values so charts show gaps.
const chartDataWithGaps = chartData.flatMap((record, index, records) => {
  const next = records[index + 1];

  if (!next) return [record];

  const currentYear = Number(record.year.slice(0, 4));
  const nextYear = Number(next.year.slice(0, 4));

  const missingRecords = [];

  for (let year = currentYear + 1; year < nextYear; year++) {
    missingRecords.push({
      year: `${year}-${String((year + 1) % 100).padStart(2, "0")}`,
      revenue: null,
      profit: null,
      filingId: "Missing",
    });
  }

  return [record, ...missingRecords];
});
  const anomalies: {
  title: string;
  description: string;
  severity: "high" | "medium" | "low";
}[] = [];

// 1. Detect duplicate filing IDs
const filingIds = filings.map((filing) => filing.id);
const duplicateIds = filingIds.filter(
  (id, index) => filingIds.indexOf(id) !== index
);

if (duplicateIds.length > 0) {
  anomalies.push({
    title: "Duplicate Filing ID",
    description: `Filing ID ${[...new Set(duplicateIds)].join(", ")} appears more than once. Verify whether these are duplicate records or separate versions.`,
    severity: "high",
  });
}

// 2. Detect missing financial years
const years = [
  ...new Set(
    financialRecords.map((filing) => filing.financial_year)
  ),
].sort();

for (let i = 1; i < years.length; i++) {
  const previous = Number(years[i - 1].slice(0, 4));
  const current = Number(years[i].slice(0, 4));

  if (current - previous > 1) {
    anomalies.push({
      title: "Missing Financial Year",
      description: `Financial records are missing between ${years[i - 1]} and ${years[i]}.`,
      severity: "medium",
    });
  }
}

// 3. Detect revised accounts
const revisedYears = financialRecords
  .filter((filing) =>
    String(filing.form || "").toLowerCase().includes("revised")
  )
  .map((filing) => filing.financial_year);

if (revisedYears.length > 0) {
  anomalies.push({
    title: "Revised Financial Statements",
    description: `Revised filings detected for: ${[...new Set(revisedYears)].join(", ")}. Compare original and revised figures.`,
    severity: "medium",
  });
}

// 4. Detect unusual revenue changes between consecutive years
for (let i = 1; i < chartData.length; i++) {
  const previous = chartData[i - 1];
  const current = chartData[i];

  const previousYear = Number(previous.year.slice(0, 4));
  const currentYear = Number(current.year.slice(0, 4));

  // Skip missing financial years.
  if (currentYear - previousYear !== 1) {
    continue;
  }

  // Values are already normalized to INR.
  if (
    Number.isFinite(previous.revenue) &&
    Number.isFinite(current.revenue) &&
    previous.revenue > 0 &&
    current.revenue >= 0
  ) {
    const change =
      ((current.revenue - previous.revenue) /
        previous.revenue) *
      100;

    if (Math.abs(change) >= 80) {
      anomalies.push({
        title: "Unusual Revenue Change",
        description:
          `Revenue changed by ${change.toFixed(1)}% ` +
          `from ₹${(previous.revenue / 100000).toFixed(2)} lakh ` +
          `in FY ${previous.year} to ` +
          `₹${(current.revenue / 100000).toFixed(2)} lakh ` +
          `in FY ${current.year}. ` +
          "Figures are unit-normalized. Verify the reported values and business context.",
        severity: "high",
      });
    }
  }
}

// 5. Detect negative profit
const lossYears = chartData.filter(
  (record) => record.profit < 0
);

if (lossYears.length > 0) {
  anomalies.push({
    title: "Reported Financial Loss",
    description: `Negative profit reported for: ${lossYears.map((record) => record.year).join(", ")}.`,
    severity: "medium",
  });
}
// 6. Detect loan repayment before loan registration
const loanRegistrations = filings.filter(
  (filing) =>
    String(filing.form || "").toLowerCase().includes("loan registered")
);

const loanRepayments = filings.filter(
  (filing) =>
    String(filing.form || "").toLowerCase().includes("loan repaid")
);

loanRepayments.forEach((repayment) => {
  const earlierRegistration = loanRegistrations.find(
    (registration) =>
      parseFiledDate(registration.filed) >
      parseFiledDate(repayment.filed)
  );

  if (earlierRegistration) {
    anomalies.push({
      title: "Loan Chronology Inconsistency",
      description: `Loan repayment filing ${repayment.id} is dated before loan registration filing ${earlierRegistration.id}. Verify the dates and filing sequence.`,
      severity: "high",
    });
  }
});

// 7. Detect inconsistent filing date formats
const dateFormats = filings
  .map((filing) => String(filing.filed || ""))
  .filter(Boolean);

const hasSlashDates = dateFormats.some((date) =>
  /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(date)
);

const hasIsoDates = dateFormats.some((date) =>
  /^\d{4}-\d{2}-\d{2}$/.test(date)
);

if (hasSlashDates && hasIsoDates) {
  anomalies.push({
    title: "Inconsistent Date Formats",
    description:
      "Filing dates use both DD/MM/YYYY and YYYY-MM-DD formats. Standardize dates to improve consistency.",
    severity: "low",
  });
}
// 8. Detect duplicate records and possible financial revisions

const filingsById = new Map<string, any[]>();

filings.forEach((filing) => {
  const id = String(filing.id || "").trim();

  if (!id) return;

  const existing = filingsById.get(id) || [];
  existing.push(filing);
  filingsById.set(id, existing);
});

// Detect repeated filing IDs with matching financial information
const exactDuplicates: string[] = [];

filingsById.forEach((records, id) => {
  if (records.length < 2) return;

  const first = records[0];

  const sameRecords = records.every((record) =>
  String(record.form || "") === String(first.form || "") &&
  String(record.financial_year || "") === String(first.financial_year || "") &&
  Number(record.revenue ?? 0) === Number(first.revenue ?? 0) &&
  Number(record.profit ?? 0) === Number(first.profit ?? 0) &&
  String(record.unit || "").toLowerCase() ===
    String(first.unit || "").toLowerCase() &&
  parseFiledDate(record.filed) === parseFiledDate(first.filed)
);

  if (sameRecords) {
    exactDuplicates.push(id);
  }
});

if (exactDuplicates.length > 0) {
  anomalies.push({
    title: "Potential Duplicate Filing Records",
    description: `Filing IDs ${exactDuplicates.join(", ")} appear multiple times with matching financial information and equivalent dates. Review the records for duplication.`,
    severity: "medium",
  });
}

// Detect multiple accounts filings for the same financial year
const accountsByYear = new Map<string, any[]>();

filings
  .filter((filing) =>
    String(filing.form || "").toLowerCase() === "accounts" &&
    filing.financial_year
  )
  .forEach((filing) => {
    const year = String(filing.financial_year);
    const existing = accountsByYear.get(year) || [];

    existing.push(filing);
    accountsByYear.set(year, existing);
  });

accountsByYear.forEach((records, year) => {
  if (records.length < 2) return;

  const uniqueIds = [...new Set(records.map((record) => record.id))];

  const figuresDiffer = records.some(
    (record) =>
      Number(record.revenue) !== Number(records[0].revenue) ||
      Number(record.profit) !== Number(records[0].profit)
  );

  if (uniqueIds.length > 1 && figuresDiffer) {
    const revisedRecord = records.find(
      (record) =>
        String(record.note || "").toLowerCase().includes("revised")
    );

    anomalies.push({
      title: revisedRecord
        ? "Revised Financial Filing"
        : "Multiple Financial Filings",
      description: `Multiple accounts filings exist for FY ${year}: ${uniqueIds.join(", ")}. ${
        revisedRecord
          ? `Filing ${revisedRecord.id} is marked as revised.`
          : "The reported financial figures differ and should be reviewed."
      }`,
      severity: "medium",
    });
  }
});
// Prepare chronological company filing timeline
const timelineEvents = [...filings]
  .sort(
    (a, b) =>
      parseFiledDate(a.filed) - parseFiledDate(b.filed)
  )
  .map((filing) => {
    let title = filing.form || "Company Filing";
    let description = `Form: ${filing.form || "Not specified"}`;

    if (filing.form === "Incorporation") {
      title = "Company Incorporated";
      description = "The company was officially incorporated.";
   } else if (filing.form === "Accounts") {
  title = filing.note === "Revised"
    ? "Revised Financial Statement Filed"
    : "Financial Statement Filed";

  description = `Financial year: ${filing.financial_year || "Not specified"}${
    filing.note === "Revised" ? " | Revised filing" : ""
  }`;
    } else if (
  String(filing.form).toLowerCase() === "director joined"
) {
  title = "Director Appointed";
  description = `${filing.name || "A new director"} joined the company.`;
} else if (
  String(filing.form).toLowerCase() === "director left"
) {
  title = "Director Resigned";
  description = `${filing.name || "A director"} left the company.`;
    } else if (filing.form === "Loan Registered") {
      title = "Loan Registered";
      description = "A loan was registered with the company.";
    } else if (filing.form === "Loan Repaid") {
      title = "Loan Repaid";
      description = "A loan repayment was recorded.";
    } else if (filing.form === "Share Allotment") {
      title = "Shares Allotted";
      description = "The company recorded a share allotment.";
    }
    else if (filing.form === "Annual return") {
  title = "Annual Return Filed";
  description = "The company submitted its annual return.";
}

if (filing.form === "Accounts") {
  const unit = String(filing.unit || "").toLowerCase();

  const multiplier = unit.includes("crore")
    ? 10000000
    : unit.includes("lakh")
      ? 100000
      : 1;

  const revenue = Number(filing.revenue);
  const profit = Number(filing.profit);

  description =
    `Financial year: ${filing.financial_year || "N/A"} | ` +
    `Revenue: ₹${(revenue * multiplier).toLocaleString("en-IN")} | ` +
    `Profit/Loss: ₹${(profit * multiplier).toLocaleString("en-IN")}`;

  if (filing.note === "Revised") {
    description += " | Revised filing";
  }
}
if (filing.capital_inr !== undefined) {
  description += ` | Capital: ₹${Number(
    filing.capital_inr
  ).toLocaleString("en-IN")}`;
}

if (filing.raised_inr !== undefined) {
  description += ` | Amount raised: ₹${Number(
    filing.raised_inr
  ).toLocaleString("en-IN")}`;
}

if (filing.amount_inr !== undefined) {
  description += ` | Loan amount: ₹${Number(
    filing.amount_inr
  ).toLocaleString("en-IN")}`;
}    
return {
      ...filing,
      timelineTitle: title,
      timelineDescription: description,
    };
  });
  return (
    <div className="company-profile">
      <button onClick={onBack}>← Back</button>

      <h1>{company}</h1>
      <p>Company Financial Profile</p>

      <div className="profile-card">
        <h3>Company Overview</h3>
        <p>Latest Filing: {latest?.filed || "N/A"}</p>
        <p>Financial Year: {latest?.financial_year || "N/A"}</p>
        <p>Form: {latest?.form || "N/A"}</p>
       <p>
  Capital: {
    filings.find((filing) =>
      String(filing.form || "").toLowerCase().includes("incorporation")
    )?.capital_inr?.toLocaleString("en-IN") ?? "Not available"
  }
</p>
      </div>
      <div className="financial-summary">
  <div className="profile-card">
    <h3>Total Filings</h3>
    <h2>{totalFilings}</h2>
    <p>Company filing records</p>
  </div>

  <div className="profile-card">
    <h3>Financial Records</h3>
    <h2>{totalFinancialRecords}</h2>
    <p>Records containing financial data</p>
  </div>

  <div className="profile-card">
    <h3>Latest Revenue</h3>
    <h2>
      {latestFinancial?.revenue !== undefined
        ? latestFinancial.revenue.toLocaleString("en-IN")
        : "Not available"}
    </h2>
    <p>Latest available financial record</p>
  </div>

  <div className="profile-card">
    <h3>Latest Profit / Loss</h3>
    <h2>
      {latestFinancial?.profit !== undefined
        ? latestFinancial.profit.toLocaleString("en-IN")
        : "Not available"}
    </h2>
    <p>Latest available financial record</p>
  </div>
</div>

     <div className="profile-card timeline-card">
  <h3>Company Filing Timeline</h3>
  <p>Key events in the company's journey, arranged chronologically.</p>

  <div className="timeline">
    {timelineEvents.map((event, index) => (
      <div
        className="timeline-item"
        key={`${event.id}-${event.filed}-${index}`}
      >
        <div className="timeline-marker" />

        <div className="timeline-content">
          <span className="timeline-date">{event.filed}</span>

          <h4>{event.timelineTitle}</h4>

          <p>{event.timelineDescription}</p>

          <small>
            Filing ID: {event.id}
          </small>
        </div>
      </div>
    ))}
  </div>
</div>
     <div className="charts-grid">
  <div className="profile-card chart-card">
    <h3>Revenue Trend</h3>
    <p>Revenue across financial years (₹ lakh)</p>

    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={chartDataWithGaps}>
        <CartesianGrid strokeDasharray="3 3" stroke="#30445a" />
        <XAxis dataKey="year" stroke="#9db1c6" />
        <YAxis
          stroke="#9db1c6"
          tickFormatter={(value) => (value / 100000).toFixed(0)}
        />
        <Tooltip
          formatter={(value) =>
            `₹${(Number(value) / 100000).toLocaleString("en-IN")} lakh`
          }
        />
        <Legend />
        <Line
          type="monotone"
          dataKey="revenue"
          name="Revenue"
          stroke="#42d6d0"
          strokeWidth={3}
          dot={{ r: 4 }}
        />
      </LineChart>
    </ResponsiveContainer>
  </div>

  <div className="profile-card chart-card">
    <h3>Profit / Loss Trend</h3>
    <p>Profit or loss across financial years (₹ lakh)</p>

    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={chartDataWithGaps}>
        <CartesianGrid strokeDasharray="3 3" stroke="#30445a" />
        <XAxis dataKey="year" stroke="#9db1c6" />
        <YAxis
          stroke="#9db1c6"
          tickFormatter={(value) => (value / 100000).toFixed(0)}
        />
        <Tooltip
          formatter={(value) =>
            `₹${(Number(value) / 100000).toLocaleString("en-IN")} lakh`
          }
        />
        <Legend />
        <Line
          type="monotone"
          dataKey="profit"
          name="Profit / Loss"
          stroke="#f5a65b"
          strokeWidth={3}
          dot={{ r: 4 }}
        />
      </LineChart>
    </ResponsiveContainer>
  </div>
</div>
      <div className="profile-card anomaly-section">
  <h3>Data Quality & Anomaly Report</h3>

  <p>
    {anomalies.length} potential issue(s) detected in the filing data.
  </p>

  {anomalies.length === 0 ? (
    <p>No potential anomalies detected.</p>
  ) : (
    anomalies.map((anomaly, index) => (
      <div
        className={`anomaly-item ${anomaly.severity}`}
        key={`${anomaly.title}-${index}`}
      >
        <div className="anomaly-heading">
          <strong>{anomaly.title}</strong>
          <span>{anomaly.severity.toUpperCase()}</span>
        </div>

        <p>{anomaly.description}</p>
      </div>
    ))
  )}
</div>
<div className="profile-card">
  <FinancialDashboard
    filings={filings}
    anomalies={anomalies}
  />
</div>
      <div className="profile-card">
        <h3>Filing History</h3>
        <p>Total Filings: {filings.length}</p>

        {filings.map((filing) => (
          <div key={filing.id}>
            {filing.id} — {filing.form} — {filing.filed}
          </div>
        ))}
      </div>
    </div>
  );
}
