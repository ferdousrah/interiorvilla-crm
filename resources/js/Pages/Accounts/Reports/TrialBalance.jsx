import { Head } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import PageHeader from '@/Components/PageHeader';
import FilterBar from '@/Components/FilterBar';
import ReportActions from '@/Components/ReportActions';
import { ReportSummary, ReportTable, sumBy } from '@/Components/Report';
import { formatBDT, formatDate } from '@/utils/formatters';

export default function TrialBalance({ balances = [], asOf }) {
    const debit = sumBy(balances, 'debit');
    const credit = sumBy(balances, 'credit');
    const difference = Math.round((debit - credit) * 100) / 100;

    return (
        <AppLayout>
            <Head title="Trial Balance" />
            <PageHeader title="Trial Balance" subtitle="All account balances on a date" back={route('accounts.reports.index')}>
                <ReportActions filters={{ as_of: asOf }} />
            </PageHeader>
            <div className="p-4 sm:p-6 space-y-4 max-w-6xl">
                <div className="print:hidden">
                    <FilterBar routeName="accounts.reports.trial-balance" filters={{ as_of: asOf }} fields={[{ type: 'date', name: 'as_of', label: 'As of' }]} />
                </div>

                <ReportSummary title={`As of ${formatDate(asOf)}`} stats={[
                    { label: 'Total debit', amount: debit },
                    { label: 'Total credit', amount: credit },
                    {
                        label: 'Difference',
                        amount: Math.abs(difference),
                        tone: difference === 0 ? 'neutral' : 'loss',
                        note: difference === 0 ? 'Debit and credit match' : `${difference > 0 ? 'Debit' : 'Credit'} is higher`,
                    },
                ]} />

                <ReportTable title="Account balances" rows={balances} rowKey={b => b.id} emptyText="No account has a balance on this date."
                    count={`${balances.length} ${balances.length === 1 ? 'account' : 'accounts'}`}
                    columns={[
                        { label: 'Account', cell: b => <><p className="font-medium">{b.name}</p><p className="text-xs text-gray-500">{b.code}</p></> },
                        { label: 'Group', cell: b => b.group ?? '—', className: '!text-gray-600' },
                        { label: 'Debit', align: 'right', cell: b => (b.debit > 0 ? formatBDT(b.debit) : '—'), total: formatBDT(debit) },
                        { label: 'Credit', align: 'right', cell: b => (b.credit > 0 ? formatBDT(b.credit) : '—'), total: formatBDT(credit) },
                    ]} />
            </div>
        </AppLayout>
    );
}
