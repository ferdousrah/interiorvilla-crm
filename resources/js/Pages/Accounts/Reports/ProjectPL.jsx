import { Head, Link, router } from '@inertiajs/react';
import { useState } from 'react';
import { ArrowTrendingDownIcon, ArrowTrendingUpIcon, ChartPieIcon } from '@heroicons/react/24/outline';
import AppLayout from '@/Layouts/AppLayout';
import PageHeader from '@/Components/PageHeader';
import ReportActions from '@/Components/ReportActions';
import SearchSelect from '@/Components/SearchSelect';
import Badge from '@/Components/Badge';
import { formatBDT, formatDate } from '@/utils/formatters';

const COST_TYPES = [
    { key: 'purchase', label: 'Purchases', color: '#2563eb' },
    { key: 'expense', label: 'Other expenses', color: '#d97706' },
    { key: 'work', label: 'Vendor work', color: '#7c3aed' },
];
const PROFIT_COLOR = '#059669';

const sum = rows => rows.reduce((total, row) => total + parseFloat(row.amount), 0);
const percent = (part, whole) => `${((part / whole) * 100).toFixed(1)}%`;

function Stat({ label, value, note }) {
    return (
        <div className="px-5 py-4">
            <p className="text-sm text-gray-500">{label}</p>
            <p className="text-lg font-semibold mt-0.5 tabular-nums text-gray-900">{formatBDT(value)}</p>
            {note && <p className="text-xs text-gray-500 mt-0.5">{note}</p>}
        </div>
    );
}

/** Splits the revenue into each kind of cost and what is left as profit. */
function Breakdown({ costs, revenue, profit }) {
    const parts = [
        ...costs.filter(c => c.amount > 0),
        ...(profit > 0 ? [{ key: 'profit', label: 'Profit', color: PROFIT_COLOR, amount: profit }] : []),
    ];
    const whole = sum(parts);
    if (whole <= 0) return null;

    return (
        <section className="card p-5">
            <h2 className="text-sm font-semibold text-gray-900">{profit >= 0 ? 'Where the revenue went' : 'Where the money was spent'}</h2>
            <div className="flex gap-0.5 h-4 mt-4 rounded overflow-hidden" aria-hidden="true"
                style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}>
                {parts.map(p => (
                    <div key={p.key} title={`${p.label}: ${formatBDT(p.amount)} (${percent(p.amount, whole)})`}
                        className="h-full hover:opacity-80 transition-opacity"
                        style={{ flex: `${p.amount} 0 0`, minWidth: 4, backgroundColor: p.color }} />
                ))}
            </div>
            <ul className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
                {parts.map(p => (
                    <li key={p.key} className="flex items-start gap-2">
                        <span className="w-2.5 h-2.5 rounded-sm mt-1.5 flex-shrink-0" style={{ backgroundColor: p.color, printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }} />
                        <div>
                            <p className="text-sm text-gray-600">{p.label} <span className="text-gray-500">{percent(p.amount, whole)}</span></p>
                            <p className="text-sm font-medium tabular-nums text-gray-900">{formatBDT(p.amount)}</p>
                        </div>
                    </li>
                ))}
            </ul>
            {profit < 0 && revenue > 0 && (
                <p className="text-sm text-red-600 mt-4">Costs are {formatBDT(-profit)} more than the revenue.</p>
            )}
        </section>
    );
}

function Entries({ title, rows, total, totalLabel, emptyText, href, tag }) {
    return (
        <section className="card overflow-hidden flex flex-col">
            <div className="px-5 py-4 flex items-baseline justify-between gap-3 border-b border-gray-100">
                <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
                {rows.length > 0 && <span className="text-xs text-gray-500">{rows.length} {rows.length === 1 ? 'entry' : 'entries'}</span>}
            </div>
            {rows.length === 0 ? (
                <p className="px-5 py-10 text-center text-sm text-gray-500 flex-1">{emptyText}</p>
            ) : (
                <ul className="divide-y divide-gray-100 flex-1">
                    {rows.map((row, i) => {
                        const url = href(row);
                        return (
                            <li key={i} className="px-5 py-3 flex items-start justify-between gap-4">
                                <div className="min-w-0">
                                    {url
                                        ? <Link href={url} className="text-sm font-medium text-gray-900 hover:text-primary-700 hover:underline break-words">{row.description}</Link>
                                        : <p className="text-sm font-medium text-gray-900 break-words">{row.description}</p>}
                                    <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-gray-500">
                                        <span>{formatDate(row.date)}</span>
                                        {tag(row)}
                                    </div>
                                </div>
                                <span className="text-sm tabular-nums text-gray-900 whitespace-nowrap">{formatBDT(row.amount)}</span>
                            </li>
                        );
                    })}
                </ul>
            )}
            <div className="px-5 py-3 flex justify-between gap-4 bg-gray-50 border-t border-gray-100 text-sm font-semibold text-gray-900">
                <span>{totalLabel}</span>
                <span className="tabular-nums">{formatBDT(total)}</span>
            </div>
        </section>
    );
}

function Report({ project, revenue, expenses, profit }) {
    const totalRevenue = sum(revenue);
    const totalExpense = sum(expenses);
    const contract = parseFloat(project.contract_value ?? 0) || 0;
    const isProfit = profit >= 0;
    const TrendIcon = isProfit ? ArrowTrendingUpIcon : ArrowTrendingDownIcon;
    const costs = COST_TYPES.map(t => ({ ...t, amount: sum(expenses.filter(e => e.type === t.key)) }));

    return (
        <div className="space-y-4">
            <section className="card overflow-hidden">
                <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-lg font-semibold text-gray-900 break-words">{project.name}</h2>
                            <Badge status={project.status} />
                        </div>
                        <p className="text-sm text-gray-500 mt-1">{[project.code, project.client?.name].filter(Boolean).join(' · ')}</p>
                        <Link href={route('projects.show', project.id)} className="inline-block text-sm text-primary-700 hover:underline mt-2 print:hidden">View project</Link>
                    </div>
                    <div className="sm:text-right flex-shrink-0">
                        <p className={`flex items-center sm:justify-end gap-1.5 text-sm font-medium ${isProfit ? 'text-emerald-700' : 'text-red-600'}`}>
                            <TrendIcon className="w-4 h-4" /> {isProfit ? 'Net profit' : 'Net loss'}
                        </p>
                        <p className={`text-3xl font-bold mt-1 tabular-nums ${isProfit ? 'text-emerald-700' : 'text-red-600'}`}>{formatBDT(Math.abs(profit))}</p>
                        {totalRevenue > 0 && <p className="text-sm text-gray-500 mt-1">{percent(Math.abs(profit), totalRevenue)} of revenue</p>}
                    </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 border-t border-gray-100 divide-y sm:divide-y-0 sm:divide-x divide-gray-100">
                    <Stat label="Contract value" value={contract} />
                    <Stat label="Revenue" value={totalRevenue} note={contract > 0 ? `${percent(totalRevenue, contract)} of contract invoiced` : null} />
                    <Stat label="Expenses" value={totalExpense} note={totalRevenue > 0 ? `${percent(totalExpense, totalRevenue)} of revenue` : null} />
                </div>
            </section>

            {expenses.length > 0 && <Breakdown costs={costs} revenue={totalRevenue} profit={profit} />}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                <Entries title="Revenue" rows={revenue} total={totalRevenue} totalLabel="Total revenue"
                    emptyText="No invoices for this project yet."
                    href={row => route('accounts.invoices.show', row.id)}
                    tag={row => <Badge status={row.status} />} />
                <Entries title="Expenses" rows={expenses} total={totalExpense} totalLabel="Total expenses"
                    emptyText="No costs recorded yet, so the profit above is the full revenue."
                    href={row => (row.type === 'purchase' ? route('procurement.purchase-orders.show', row.id) : null)}
                    tag={row => {
                        const type = COST_TYPES.find(t => t.key === row.type);
                        return type && (
                            <span className="inline-flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: type.color }} /> {type.label}
                            </span>
                        );
                    }} />
            </div>
        </div>
    );
}

export default function ProjectPL({ project, revenue = [], expenses = [], profit = 0, projects = [], filters = {} }) {
    const [projectId, setProjectId] = useState(filters?.project_id ?? '');

    function pickProject(id) {
        setProjectId(id);
        router.get(route('accounts.reports.project-pl'), id ? { project_id: id } : {}, { preserveState: true, replace: true });
    }

    return (
        <AppLayout>
            <Head title="Project P&L" />
            <PageHeader title="Project Profit & Loss" subtitle="Invoiced revenue against project costs" back={route('accounts.reports.index')}>
                {project && <ReportActions filters={{ project_id: project.id }} />}
            </PageHeader>
            <div className="p-4 sm:p-6 space-y-4 max-w-6xl">
                <div className="max-w-sm print:hidden">
                    <label className="form-label">Project</label>
                    <SearchSelect className="form-input" value={projectId} onChange={e => pickProject(e.target.value)}>
                        <option value="">Select a project…</option>
                        {projects.map(p => <option key={p.id} value={p.id}>{p.name} ({p.code})</option>)}
                    </SearchSelect>
                </div>

                {project ? (
                    <Report project={project} revenue={revenue} expenses={expenses} profit={profit} />
                ) : (
                    <div className="card px-6 py-16 text-center">
                        <ChartPieIcon className="w-10 h-10 text-gray-300 mx-auto" />
                        <p className="text-sm font-medium text-gray-900 mt-3">No project selected</p>
                        <p className="text-sm text-gray-500 mt-1">Choose a project above to see its revenue, costs and profit.</p>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
