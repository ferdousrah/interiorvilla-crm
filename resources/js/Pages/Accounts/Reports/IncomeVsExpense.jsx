import { Head, Link, router } from '@inertiajs/react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { ArrowTrendingDownIcon, ArrowTrendingUpIcon } from '@heroicons/react/24/outline';
import AppLayout from '@/Layouts/AppLayout';
import PageHeader from '@/Components/PageHeader';
import ReportActions from '@/Components/ReportActions';
import SearchSelect from '@/Components/SearchSelect';
import { ReportSummary, ReportTable, percent } from '@/Components/Report';
import { formatBDT } from '@/utils/formatters';

// Validated as a colourblind-safe pair on a white surface.
const INCOME = '#059669';
const EXPENSE = '#e2571b';

/** 12,50,000 → "12.5L", 45,000 → "45K" — keeps the axis readable. */
function compact(n) {
    const abs = Math.abs(n);
    if (abs >= 1e7) return `${(n / 1e7).toFixed(1).replace(/\.0$/, '')}Cr`;
    if (abs >= 1e5) return `${(n / 1e5).toFixed(1).replace(/\.0$/, '')}L`;
    if (abs >= 1e3) return `${(n / 1e3).toFixed(0)}K`;
    return String(n);
}

function ChartTooltip({ active, payload, label, year }) {
    if (!active || !payload?.length) return null;
    const row = payload[0].payload;
    return (
        <div className="bg-white border border-gray-200 rounded-lg shadow-lg px-3 py-2 text-xs">
            <p className="font-semibold text-gray-900 mb-1">{label} {year}</p>
            {payload.map(p => (
                <p key={p.dataKey} className="flex items-center gap-2 text-gray-700">
                    <span className="w-2.5 h-2.5 rounded-sm" style={{ background: p.color }} />
                    {p.name}: <span className="font-semibold tabular-nums text-gray-900">{formatBDT(p.value)}</span>
                </p>
            ))}
            <p className="mt-1 pt-1 border-t border-gray-100 text-gray-700">
                Net: <span className="font-semibold tabular-nums text-gray-900">{formatBDT(row.net)}</span>
            </p>
        </div>
    );
}

export default function IncomeVsExpense({ year, years = [], months = [], totals = {} }) {
    const isProfit = totals.net >= 0;
    const hasData = months.some(m => m.income > 0 || m.expense > 0);

    return (
        <AppLayout>
            <Head title={`Income vs Expense — ${year}`} />
            <PageHeader title="Income vs Expense" subtitle="Month-by-month comparison for a year" back={route('accounts.reports.index')}>
                <ReportActions filters={{ year }} />
            </PageHeader>
            <div className="p-4 sm:p-6 space-y-4 max-w-6xl">
                <div className="w-40 print:hidden">
                    <label className="form-label">Year</label>
                    <SearchSelect className="form-input" value={year}
                        onChange={e => router.get(route('accounts.reports.income-vs-expense'), { year: e.target.value }, { preserveState: true, replace: true })}>
                        {years.map(y => <option key={y} value={y}>{y}</option>)}
                    </SearchSelect>
                </div>

                <ReportSummary title={String(year)} subtitle="Cash basis"
                    headline={{
                        label: isProfit ? 'Net profit' : 'Net loss',
                        amount: Math.abs(totals.net),
                        tone: isProfit ? 'profit' : 'loss',
                        icon: isProfit ? ArrowTrendingUpIcon : ArrowTrendingDownIcon,
                    }}
                    stats={[
                        { label: 'Income', amount: totals.income },
                        { label: 'Expense', amount: totals.expense },
                        { label: 'Expense against income', text: totals.income > 0 ? percent(totals.expense, totals.income) : '—' },
                    ]} />

                <section className="card p-5 print:hidden">
                    <h2 className="text-sm font-semibold text-gray-900 mb-4">Income and expense by month</h2>
                    {hasData ? (
                        <div className="h-72">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={months} barGap={2} barCategoryGap="22%" margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                                    <CartesianGrid vertical={false} stroke="#f1f1ef" />
                                    <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: '#e5e7eb' }} tick={{ fontSize: 12, fill: '#6b7280' }} />
                                    <YAxis tickFormatter={compact} tickLine={false} axisLine={false} width={48} tick={{ fontSize: 12, fill: '#6b7280' }} />
                                    <Tooltip content={<ChartTooltip year={year} />} cursor={{ fill: '#f9fafb' }} />
                                    <Legend itemSorter={null} iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12, color: '#374151' }}
                                        formatter={value => <span style={{ color: '#374151' }}>{value}</span>} />
                                    <Bar dataKey="income" name="Income" fill={INCOME} radius={[4, 4, 0, 0]} maxBarSize={22} />
                                    <Bar dataKey="expense" name="Expense" fill={EXPENSE} radius={[4, 4, 0, 0]} maxBarSize={22} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    ) : (
                        <p className="py-16 text-center text-sm text-gray-400">No income or expense recorded in {year}.</p>
                    )}
                </section>

                <ReportTable title="Monthly figures" rows={months} rowKey={m => m.key} count="12 months"
                    columns={[
                        { label: 'Month', cell: m => `${m.label} ${year}`, className: 'font-medium whitespace-nowrap' },
                        { label: 'Income', align: 'right', cell: m => (m.income ? formatBDT(m.income) : '—'), total: formatBDT(totals.income) },
                        { label: 'Expense', align: 'right', cell: m => (m.expense ? formatBDT(m.expense) : '—'), total: formatBDT(totals.expense) },
                        {
                            label: 'Net', align: 'right', className: 'font-medium',
                            cell: m => (m.income || m.expense ? <span className={m.net < 0 ? 'text-red-600' : ''}>{formatBDT(m.net)}</span> : '—'),
                            total: <span className={totals.net < 0 ? 'text-red-600' : ''}>{formatBDT(totals.net)}</span>,
                        },
                        {
                            label: 'Details', align: 'right', print: false, total: '',
                            cell: m => (
                                <span className="inline-flex gap-3">
                                    <Link href={route('accounts.reports.monthly-income', { month: m.key })} className="text-primary-700 hover:underline">Income</Link>
                                    <Link href={route('accounts.reports.monthly-expense', { month: m.key })} className="text-primary-700 hover:underline">Expense</Link>
                                </span>
                            ),
                        },
                    ]} />
            </div>
        </AppLayout>
    );
}
