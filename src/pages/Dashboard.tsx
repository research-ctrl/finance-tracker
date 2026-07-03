import { useMemo } from 'react';
import type { ReactNode } from 'react';
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from 'recharts';
import { useData } from '../state/DataContext';
import { KpiCard, PageHeader, Spinner, EmptyState } from '../components/ui';
import { IconWallet, IconCheck, IconClock, IconLayers } from '../components/icons';
import { inr, inrCompact, monthLabel, STATUS_COLORS } from '../lib/format';
import {
  aggregateByCategory, computeTotals, futureCashTimeline, withMeta,
} from '../lib/selectors';

const AXIS = { fontSize: 11, fill: '#94a3b8' };

function ChartCard({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="card p-5">
      <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
      {subtitle && <p className="mb-1 text-xs text-slate-500">{subtitle}</p>}
      <div className="mt-3">{children}</div>
    </div>
  );
}

export default function Dashboard() {
  const { categories, vendors, lineItems, paidMap, loading, projects, selectedProjectId } = useData();

  const { totals, catAgg, timeline, statusData } = useMemo(() => {
    const meta = withMeta(lineItems, vendors, categories, paidMap);
    const t = computeTotals(lineItems, paidMap);
    const agg = aggregateByCategory(meta, categories);
    const tl = futureCashTimeline(meta);
    const sData = [
      { status: 'Paid' as const, label: 'Paid', amount: t.paid },
      { status: 'Upcoming' as const, label: 'Outstanding', amount: t.futureCash },
      { status: 'Commitment' as const, label: 'Commitment', amount: t.commitment },
    ];
    return { totals: t, catAgg: agg, timeline: tl, statusData: sData };
  }, [lineItems, vendors, categories, paidMap]);

  if (loading) return <div className="py-10"><Spinner /></div>;

  const projectName = projects.find((p) => p.id === selectedProjectId)?.name ?? 'this project';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Project cash overview"
        subtitle={`${projectName} — cash plan across ${categories.length} categories and ${vendors.length} vendors.`}
      />

      {lineItems.length === 0 ? (
        <EmptyState title="No data for this project yet" hint="Add categories, vendors and line items from the Vendors tab." />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            <KpiCard title="Future cash needed" value={inrCompact(totals.futureCash)} sub={`${inr(totals.futureCash)} outstanding`} accent={STATUS_COLORS.Upcoming} icon={<IconWallet />} />
            <KpiCard title="Paid so far" value={inrCompact(totals.paid)} sub={`${totals.paidCount} paid · ${totals.partialCount} partial`} accent={STATUS_COLORS.Paid} icon={<IconCheck />} />
            <KpiCard title="Outstanding payments" value={String(totals.outstandingCount)} sub="items with cash due" accent="#4f46e5" icon={<IconClock />} />
            <KpiCard title="Line items" value={String(totals.itemCount)} sub={`${vendors.length} vendors`} accent="#64748b" icon={<IconLayers />} />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ChartCard title="Outstanding cash by category" subtitle="Remaining to pay after payments made">
              <div style={{ width: '100%', height: 300 }}>
                <ResponsiveContainer>
                  <BarChart data={catAgg} layout="vertical" margin={{ left: 8, right: 16, top: 4, bottom: 4 }}>
                    <CartesianGrid horizontal={false} stroke="#eef2f6" />
                    <XAxis type="number" tickFormatter={(v) => inrCompact(v)} tick={AXIS} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="name" width={130} tick={AXIS} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(v: number) => inr(v)} cursor={{ fill: '#f8fafc' }} />
                    <Bar dataKey="outstanding" name="Outstanding" radius={[0, 5, 5, 0]} maxBarSize={26}>
                      {catAgg.map((c) => <Cell key={c.id} fill={c.color} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            <ChartCard title="Share of outstanding cash" subtitle="Proportion of remaining cash by category">
              <div style={{ width: '100%', height: 300 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={catAgg.filter((c) => c.outstanding > 0)} dataKey="outstanding" nameKey="name"
                      cx="50%" cy="50%" innerRadius={58} outerRadius={95} paddingAngle={2} stroke="#fff" strokeWidth={2}>
                      {catAgg.map((c) => <Cell key={c.id} fill={c.color} />)}
                    </Pie>
                    <Tooltip formatter={(v: number) => inr(v)} />
                    <Legend wrapperStyle={{ fontSize: 11 }} iconType="circle" />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            <ChartCard
              title="Outstanding cash by month"
              subtitle={timeline.undatedCount > 0
                ? `${timeline.undatedCount} payment(s) totalling ${inr(timeline.undatedAmount)} are date-TBC and not shown below`
                : 'Scheduled outstanding payments by month'}
            >
              <div style={{ width: '100%', height: 300 }}>
                <ResponsiveContainer>
                  <BarChart data={timeline.points} margin={{ left: 8, right: 8, top: 4, bottom: 4 }}>
                    <CartesianGrid vertical={false} stroke="#eef2f6" />
                    <XAxis dataKey="key" tickFormatter={monthLabel} tick={AXIS} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={(v) => inrCompact(v)} tick={AXIS} width={64} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(v: number) => inr(v)} labelFormatter={monthLabel} cursor={{ fill: '#f8fafc' }} />
                    <Bar dataKey="amount" name="Outstanding" fill={STATUS_COLORS.Upcoming} radius={[5, 5, 0, 0]} maxBarSize={44} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            <ChartCard title="Paid vs outstanding vs commitment" subtitle="Totals across the project">
              <div style={{ width: '100%', height: 300 }}>
                <ResponsiveContainer>
                  <BarChart data={statusData} margin={{ left: 8, right: 8, top: 4, bottom: 4 }}>
                    <CartesianGrid vertical={false} stroke="#eef2f6" />
                    <XAxis dataKey="label" tick={AXIS} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={(v) => inrCompact(v)} tick={AXIS} width={64} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(v: number) => inr(v)} cursor={{ fill: '#f8fafc' }} />
                    <Bar dataKey="amount" name="Amount" radius={[5, 5, 0, 0]} maxBarSize={80}>
                      {statusData.map((d) => <Cell key={d.status} fill={STATUS_COLORS[d.status]} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          </div>
        </>
      )}
    </div>
  );
}
