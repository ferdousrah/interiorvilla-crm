import { Head, Link, router } from '@inertiajs/react';
import { useState } from 'react';
import { ArrowTrendingDownIcon, ArrowTrendingUpIcon, ChartPieIcon } from '@heroicons/react/24/outline';
import AppLayout from '@/Layouts/AppLayout';
import PageHeader from '@/Components/PageHeader';
import ReportActions from '@/Components/ReportActions';
import SearchSelect from '@/Components/SearchSelect';
import { ReportEmpty, ReportSummary, ReportTable, ShareBar, percent, sumBy } from '@/Components/Report';
import Badge from '@/Components/Badge';
import { formatBDT, formatDate } from '@/utils/formatters';

const COST_TYPES = [
    { key: 'purchase', label: 'Purchases', color: '#2563eb' },
    { key: 'expense', label: 'Other expenses', color: '#d97706' },
    { key: 'work', label: 'Vendor work', color: '#7c3aed' },
];
const PROFIT_COLOR = '#059669';

/** What is left to pay on a row; an overpaid row has nothing due. */
const dueOn = row => Math.max(0, row.amount - row.paid);

function Due({ amount }) {
    return amount > 0 ? <span className="text-red-600">{formatBDT(amount)}</span> : '—';
}

function TypeTag({ type }) {
    const found = COST_TYPES.find(t => t.key === type);
    return found && (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap print:whitespace-normal">
            <span className="w-2 h-2 rounded-sm flex-shrink-0" style={{ backgroundColor: found.color, printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }} /> {found.label}
        </span>
    );
}

function Report({ project, revenue, expenses, profit }) {
    const totalRevenue = sumBy(revenue);
    const totalExpense = sumBy(expenses);
    const contract = parseFloat(project.contract_value ?? 0) || 0;
    const isProfit = profit >= 0;
    const costs = COST_TYPES.map(t => ({ ...t, amount: sumBy(expenses.filter(e => e.type === t.key)) }));

    return (
        <div className="space-y-4">
            <ReportSummary title={project.name} badge={<Badge status={project.status} />}
                subtitle={[project.code, project.client?.name].filter(Boolean).join(' · ')}
                headline={{
                    label: isProfit ? 'Net profit' : 'Net loss',
                    amount: Math.abs(profit),
                    tone: isProfit ? 'profit' : 'loss',
                    icon: isProfit ? ArrowTrendingUpIcon : ArrowTrendingDownIcon,
                    note: totalRevenue > 0 && `${percent(Math.abs(profit), totalRevenue)} of revenue`,
                }}
                stats={[
                    { label: 'Contract value', amount: contract },
                    { label: 'Revenue', amount: totalRevenue, note: contract > 0 && `${percent(totalRevenue, contract)} of contract invoiced` },
                    { label: 'Expenses', amount: totalExpense, note: totalRevenue > 0 && `${percent(totalExpense, totalRevenue)} of revenue` },
                ]}>
                <Link href={route('projects.show', project.id)} className="inline-block text-sm text-primary-700 hover:underline mt-2 print:hidden">View project</Link>
            </ReportSummary>

            {expenses.length > 0 && (
                <ShareBar title={isProfit ? 'Where the revenue went' : 'Where the money was spent'}
                    parts={[...costs, { key: 'profit', label: 'Profit', color: PROFIT_COLOR, amount: profit }]}>
                    {!isProfit && totalRevenue > 0 && (
                        <p className="text-sm text-red-600 mt-4">Costs are {formatBDT(-profit)} more than the revenue.</p>
                    )}
                </ShareBar>
            )}

            <ReportTable title="Revenue" rows={revenue} rowKey={r => r.id} emptyText="No invoices for this project yet."
                columns={[
                    { label: 'Date', cell: r => formatDate(r.date), className: 'whitespace-nowrap' },
                    { label: 'Invoice', cell: r => <Link href={route('accounts.invoices.show', r.id)} className="font-medium whitespace-nowrap hover:text-primary-700 hover:underline">{r.code}</Link> },
                    { label: 'Due date', cell: r => formatDate(r.due_date), className: 'whitespace-nowrap' },
                    { label: 'Status', cell: r => <Badge status={r.status} /> },
                    { label: 'Amount', align: 'right', cell: r => formatBDT(r.amount), className: 'font-medium', total: formatBDT(totalRevenue) },
                    { label: 'Received', align: 'right', cell: r => formatBDT(r.paid), total: formatBDT(sumBy(revenue, 'paid')) },
                    { label: 'Due', align: 'right', cell: r => <Due amount={dueOn(r)} />, total: formatBDT(revenue.reduce((t, r) => t + dueOn(r), 0)) },
                ]} />

            <ReportTable title="Expenses" rows={expenses} emptyText="No costs recorded yet, so the profit above is the full revenue."
                columns={[
                    { label: 'Date', cell: e => formatDate(e.date), className: 'whitespace-nowrap' },
                    {
                        label: 'Reference', className: 'font-medium whitespace-nowrap',
                        cell: e => (e.type === 'purchase'
                            ? <Link href={route('procurement.purchase-orders.show', e.id)} className="hover:text-primary-700 hover:underline">{e.code}</Link>
                            : e.code),
                    },
                    { label: 'Type', cell: e => <TypeTag type={e.type} /> },
                    { label: 'Vendor', cell: e => e.vendor || '—' },
                    {
                        label: 'Details', className: 'min-w-[14rem] print:min-w-0',
                        cell: e => <>{e.details || '—'}{e.note && e.note !== e.details && <p className="text-xs print:text-[10px] text-gray-500">{e.note}</p>}</>,
                    },
                    { label: 'Amount', align: 'right', cell: e => formatBDT(e.amount), className: 'font-medium', total: formatBDT(totalExpense) },
                    { label: 'Paid', align: 'right', cell: e => formatBDT(e.paid), total: formatBDT(sumBy(expenses, 'paid')) },
                    { label: 'Due', align: 'right', cell: e => <Due amount={dueOn(e)} />, total: formatBDT(expenses.reduce((t, e) => t + dueOn(e), 0)) },
                ]} />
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
            <div className="p-4 sm:p-6 space-y-4">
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
                    <ReportEmpty icon={ChartPieIcon} title="No project selected" text="Choose a project above to see its revenue, costs and profit." />
                )}
            </div>
        </AppLayout>
    );
}
