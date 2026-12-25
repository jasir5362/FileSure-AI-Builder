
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

type FinancialRecord = {
  financial_year?: string | null;
  revenue?: number;
  profit?: number;
  unit?: string;
  note?: string;
};

type Anomaly = {
  title: string;
  description: string;
  severity: string;
};

type Props = {
  filings: FinancialRecord[];
  anomalies: {
    title: string;
    description: string;
    severity: "high" | "medium" | "low";
  }[];
};

export default function FinancialDashboard({ filings, anomalies }: Props) {
  const latestByYear = new Map<string, FinancialRecord>();

  filings
    .filter(
      (filing) =>
        filing.revenue !== undefined &&
        filing.profit !== undefined &&
        filing.financial_year
    )
    .forEach((filing) => {
      const year = String(filing.financial_year);
      const existing = latestByYear.get(year);

      if (
        !existing ||
        String(filing.note || "").toLowerCase().includes("revised")
      ) {
        latestByYear.set(year, filing);
      }
    });

  const chartData = Array.from(latestByYear.entries())
    .map(([year, filing]) => {
      const unit = String(filing.unit || "").toLowerCase();

      const multiplier = unit.includes("crore")
        ? 100
        : unit.includes("lakh")
          ? 1
          : 1 / 100000;

      return {
        year,
        revenue: Number(filing.revenue) * multiplier,
        profit: Number(filing.profit) * multiplier,
      };
    })
    .sort((a, b) => a.year.localeCompare(b.year));
    const allFinancialYears = [
  "2016-17",
  "2017-18",
  "2018-19",
  "2019-20",
  "2020-21",
  "2021-22",
  "2022-23",
  "2023-24",
  "2024-25",
];

const chartDataWithGaps = allFinancialYears.map((year) => {
  const record = chartData.find((item) => item.year === year);

  return {
    year,
    revenue: record?.revenue ?? null,
    profit: record?.profit ?? null,
  };
});
  // Insert missing financial years as gaps in the charts.

  const latest = chartData[chartData.length - 1];
  const previous = chartData[chartData.length - 2];

  const growth =
    latest && previous && previous.revenue !== 0
      ? ((latest.revenue - previous.revenue) / previous.revenue) * 100
      : null;

  return (
    <section className="financial-dashboard">
      <h2>Financial Performance</h2>
      <p>Annual financial figures, normalized to ₹ lakhs.</p>

      <div className="financial-summary">
        <div className="profile-card">
          <h3>Latest Revenue</h3>
          <h2>{latest ? `₹${latest.revenue.toFixed(2)} L` : "N/A"}</h2>
        </div>

        <div className="profile-card">
          <h3>Latest Profit / Loss</h3>
          <h2>{latest ? `₹${latest.profit.toFixed(2)} L` : "N/A"}</h2>
        </div>

        <div className="profile-card">
          <h3>Revenue Growth</h3>
          <h2>
            {growth === null ? "N/A" : `${growth.toFixed(1)}%`}
          </h2>
        </div>
      </div>

      <div className="profile-card chart-card">
        <h3>Revenue Trend (₹ Lakhs)</h3>
        <ResponsiveContainer width="100%" height={300}>
         <LineChart data={chartDataWithGaps}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey="year" stroke="#94a3b8" />
            <YAxis stroke="#94a3b8" />
            <Tooltip />
            <Legend />
            <Line
              type="monotone"
              dataKey="revenue"
              name="Revenue"
              stroke="#22d3ee"
              strokeWidth={3}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="profile-card chart-card">
        <h3>Profit / Loss Trend (₹ Lakhs)</h3>
        <ResponsiveContainer width="100%" height={300}>
         <LineChart data={chartDataWithGaps}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey="year" stroke="#94a3b8" />
            <YAxis stroke="#94a3b8" />
            <Tooltip />
            <Legend />
            <Line
              type="monotone"
              dataKey="profit"
              name="Profit / Loss"
              stroke="#34d399"
              strokeWidth={3}
            />
          </LineChart>
        </ResponsiveContainer>
        </div>
              <div className="profile-card insights-card">
        <h2>Financial Insights</h2>
        <p>
          Key observations based on the company's reported financial records.
        </p>

        {anomalies.map((item, index) => (
          <div className="insight-item" key={`${item.title}-${index}`}>
            <div>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </div>
            <span className={`severity ${item.severity}`}>
              {item.severity.toUpperCase()}
            </span>
          </div>
        ))}
      </div>
      

    </section>
  );
}
