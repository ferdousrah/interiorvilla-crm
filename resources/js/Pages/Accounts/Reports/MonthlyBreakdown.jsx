import { Head, router } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import PageHeader from '@/Components/PageHeader';
import ReportActions from '@/Components/ReportActions';
import { ReportSummary, ReportTable, ShareMeter } from '@/Components/Report';
import { formatBDT, formatDate } from '@/utils/formatters';

/** Monthly Income and Monthly Expense share this page; `kind` picks the wording. */
export default function MonthlyBreakdown({ kind, month, monthLabel, groups = [], rows = [], total = 0, prevTotal = 0, prevLabel }) {
    const isIncome = kind === 'income';
    const title = isIncome ? 'Monthly Income' : 'Monthly Expense';
    const routeName = isIncome ? 'accounts.reports.monthly-income' : 'accounts.reports.monthly-expense';
    const groupLabel = isIncome ? 'Income source' : 'Category';

    function pickMonth(value) {
        if (value) router.get(route(routeName), { month: value }, { preserveState: true, replace: true });
    }

    const change = total - prevTotal;
    const changePct = prevTotal > 0 ? ` (${Math.abs((change / prevTotal) * 100).toFixed(1)}%)` : '';

    return (
        <AppLayout>
            <Head title={`${title} — ${monthLabel}`} />
            <PageHeader title={title} subtitle={isIncome ? 'Money received in a month' : 'Money paid out in a month'} back={route('accounts.reports.index')}>
                <ReportActions filters={{ month }} />
            </PageHeader>
            <div className="p-4 sm:p-6 space-y-4 max-w-6xl">
                <div className="w-52 print:hidden">
                    <label className="form-label" htmlFor="month">Month</label>
                    <input id="month" type="month" className="form-input" value={month} onChange={e => pickMonth(e.target.value)} />
                </div>

                <ReportSummary title={monthLabel} subtitle="Cash basis"
                    headline={{ label: isIncome ? 'Total income' : 'Total expense', amount: total, tone: isIncome && total > 0 ? 'profit' : undefined }}
                    stats={[
                        { label: prevLabel, amount: prevTotal },
                        { label: 'Change', amount: Math.abs(change), note: change === 0 ? `Same as ${prevLabel}` : `${change > 0 ? 'More' : 'Less'} than ${prevLabel}${changePct}` },
                        { label: 'Entries', text: rows.length },
                    ]} />

                <ReportTable title={isIncome ? 'By income source' : 'By category'} rows={groups} rowKey={g => g.name} emptyText={`Nothing recorded in ${monthLabel}.`}
                    count={`${groups.length} ${isIncome ? (groups.length === 1 ? 'source' : 'sources') : (groups.length === 1 ? 'category' : 'categories')}`}
                    columns={[
                        { label: groupLabel, cell: g => g.name, className: 'font-medium' },
                        { label: 'Share', cell: g => <ShareMeter amount={g.amount} total={total} color={isIncome ? '#059669' : '#e2571b'} />, className: 'w-2/5' },
                        { label: 'Entries', align: 'right', cell: g => g.count, total: rows.length },
                        { label: 'Amount', align: 'right', cell: g => formatBDT(g.amount), className: 'font-medium', total: formatBDT(total) },
                    ]} />

                {rows.length > 0 && (
                    <ReportTable title="All entries" rows={rows}
                        columns={[
                            { label: 'Date', cell: r => formatDate(r.date), className: 'whitespace-nowrap' },
                            { label: 'Details', cell: r => <><p className="font-medium">{r.description || '—'}</p><p className="text-xs text-gray-500">{r.code}</p></>, className: 'min-w-[12rem] print:min-w-0' },
                            { label: isIncome ? 'Client' : 'Project', cell: r => r.party },
                            { label: groupLabel, cell: r => r.group, className: '!text-gray-600' },
                            { label: 'Amount', align: 'right', cell: r => formatBDT(r.amount), className: 'font-medium', total: formatBDT(total) },
                        ]} />
                )}
            </div>
        </AppLayout>
    );
}
