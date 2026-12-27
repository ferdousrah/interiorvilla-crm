import { Head, router } from '@inertiajs/react';
import { useState } from 'react';
import dayjs from 'dayjs';
import { ArrowTrendingDownIcon, ArrowTrendingUpIcon } from '@heroicons/react/24/outline';
import AppLayout from '@/Layouts/AppLayout';
import PageHeader from '@/Components/PageHeader';
import ReportActions from '@/Components/ReportActions';
import { ReportSummary, ReportTable, ShareMeter, percent } from '@/Components/Report';
import { formatBDT } from '@/utils/formatters';

const fmt = d => d.format('YYYY-MM-DD');
const PRESETS = [
    { key: 'this_month', label: 'This month', range: () => [fmt(dayjs().startOf('month')), fmt(dayjs().endOf('month'))] },
    { key: 'last_month', label: 'Last month', range: () => { const m = dayjs().subtract(1, 'month'); return [fmt(m.startOf('month')), fmt(m.endOf('month'))]; } },
    { key: 'this_year', label: 'This year', range: () => [fmt(dayjs().startOf('year')), fmt(dayjs().endOf('year'))] },
    { key: 'overall', label: 'Overall', range: () => ['', ''] },
];

function GroupTable({ title, groups, total, color, emptyText }) {
    return (
        <ReportTable title={title} rows={groups} rowKey={g => g.name} emptyText={emptyText}
            count={`${groups.length} ${groups.length === 1 ? 'group' : 'groups'}`}
            columns={[
                { label: 'Name', cell: g => <><p className="font-medium">{g.name}</p><p className="text-xs text-gray-500">{g.count} {g.count === 1 ? 'entry' : 'entries'}</p></> },
                { label: 'Share', cell: g => <ShareMeter amount={g.amount} total={total} color={color} />, className: 'w-1/3' },
                { label: 'Amount', align: 'right', cell: g => formatBDT(g.amount), total: formatBDT(total) },
            ]} />
    );
}

export default function ProfitLoss({ filters = {}, periodLabel, incomeGroups = [], expenseGroups = [], totalIncome = 0, totalExpense = 0, netProfit = 0 }) {
    const [from, setFrom] = useState(filters.from ?? '');
    const [to, setTo] = useState(filters.to ?? '');

    function go(f, t) {
        setFrom(f); setTo(t);
        const params = {};
        if (f) params.from = f;
        if (t) params.to = t;
        router.get(route('accounts.reports.profit-loss'), params, { preserveState: true, replace: true });
    }

    const activePreset = PRESETS.find(p => { const [f, t] = p.range(); return f === (filters.from ?? '') && t === (filters.to ?? ''); })?.key;
    const isProfit = netProfit >= 0;

    return (
        <AppLayout>
            <Head title="Profit & Loss" />
            <PageHeader title="Profit & Loss" subtitle="Money received against money paid out" back={route('accounts.reports.index')}>
                <ReportActions filters={filters} />
            </PageHeader>
            <div className="p-4 sm:p-6 space-y-4 max-w-6xl">
                <div className="flex flex-wrap items-end gap-3 print:hidden">
                    <div className="flex flex-wrap gap-2">
                        {PRESETS.map(p => (
                            <button key={p.key} type="button" onClick={() => go(...p.range())}
                                className={`px-3 py-2 rounded-lg border text-sm ${activePreset === p.key ? 'border-primary-500 bg-primary-50 text-primary-700 font-medium' : 'border-gray-200 text-gray-600 hover:border-gray-300'}`}>
                                {p.label}
                            </button>
                        ))}
                    </div>
                    <form onSubmit={e => { e.preventDefault(); go(from, to); }} className="flex items-end gap-2">
                        <div className="flex flex-col gap-1">
                            <label className="text-xs text-gray-500">From</label>
                            <input type="date" className="form-input text-sm" value={from} onChange={e => setFrom(e.target.value)} />
                        </div>
                        <div className="flex flex-col gap-1">
                            <label className="text-xs text-gray-500">To</label>
                            <input type="date" className="form-input text-sm" value={to} onChange={e => setTo(e.target.value)} />
                        </div>
                        <button type="submit" className="btn btn-secondary text-sm">Apply</button>
                    </form>
                </div>

                <ReportSummary title={periodLabel} subtitle="Cash basis"
                    headline={{
                        label: isProfit ? 'Net profit' : 'Net loss',
                        amount: Math.abs(netProfit),
                        tone: isProfit ? 'profit' : 'loss',
                        icon: isProfit ? ArrowTrendingUpIcon : ArrowTrendingDownIcon,
                    }}
                    stats={[
                        { label: 'Total income', amount: totalIncome },
                        { label: 'Total expense', amount: totalExpense, note: totalIncome > 0 && `${percent(totalExpense, totalIncome)} of income` },
                        { label: isProfit ? 'Profit margin' : 'Loss against income', text: totalIncome > 0 ? percent(Math.abs(netProfit), totalIncome) : '—' },
                    ]} />

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
                    <GroupTable title="Income" groups={incomeGroups} total={totalIncome} color="#059669" emptyText="No income in this period." />
                    <GroupTable title="Expense" groups={expenseGroups} total={totalExpense} color="#e2571b" emptyText="No expense in this period." />
                </div>
            </div>
        </AppLayout>
    );
}
