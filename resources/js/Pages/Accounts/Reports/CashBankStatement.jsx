import { Head } from '@inertiajs/react';
import { BuildingLibraryIcon } from '@heroicons/react/24/outline';
import AppLayout from '@/Layouts/AppLayout';
import PageHeader from '@/Components/PageHeader';
import FilterBar from '@/Components/FilterBar';
import ReportActions from '@/Components/ReportActions';
import { ReportEmpty, ReportSummary, ReportTable, sumBy } from '@/Components/Report';
import { formatBDT, formatDate } from '@/utils/formatters';

export default function CashBankStatement({ accountHead, transactions = [], accountHeads = [], filters = {}, openingBalance, closingBalance }) {
    const moneyIn = sumBy(transactions, 'debit');
    const moneyOut = sumBy(transactions, 'credit');

    return (
        <AppLayout>
            <Head title="Cash & Bank Statement" />
            <PageHeader title="Cash & Bank Statement" subtitle="Money in and out of an account" back={route('accounts.reports.index')}>
                {accountHead && <ReportActions filters={filters} />}
            </PageHeader>
            <div className="p-4 sm:p-6 space-y-4 max-w-6xl">
                <div className="print:hidden">
                    <FilterBar routeName="accounts.reports.cash-bank" filters={filters} fields={[
                        { type: 'select', name: 'account_head_id', placeholder: 'Select an account…', options: accountHeads.map(h => ({ value: h.id, label: `${h.code} - ${h.name}` })) },
                        { type: 'date', name: 'from', label: 'From' },
                        { type: 'date', name: 'to', label: 'To' },
                    ]} />
                </div>

                {accountHead ? (
                    <>
                        <ReportSummary title={accountHead.name} subtitle={accountHead.code}
                            headline={{ label: 'Closing balance', amount: closingBalance, tone: closingBalance < 0 ? 'loss' : undefined, note: filters.to && `On ${formatDate(filters.to)}` }}
                            stats={[
                                { label: 'Opening balance', amount: openingBalance, note: filters.from && `Before ${formatDate(filters.from)}` },
                                { label: 'Money in', amount: moneyIn },
                                { label: 'Money out', amount: moneyOut },
                            ]} />
                        <ReportTable title="Transactions" rows={transactions} emptyText="No transactions in these dates."
                            columns={[
                                { label: 'Date', cell: t => formatDate(t.date), className: 'whitespace-nowrap' },
                                { label: 'Description', cell: t => t.description || '—', className: 'min-w-[12rem] print:min-w-0' },
                                { label: 'Source', cell: t => (t.reference ? t.reference.replace(/_/g, ' ') : '—'), className: '!text-gray-600 first-letter:uppercase' },
                                { label: 'Money in', align: 'right', cell: t => (t.debit > 0 ? formatBDT(t.debit) : '—'), total: formatBDT(moneyIn) },
                                { label: 'Money out', align: 'right', cell: t => (t.credit > 0 ? formatBDT(t.credit) : '—'), total: formatBDT(moneyOut) },
                                { label: 'Balance', align: 'right', cell: t => formatBDT(t.running_balance), className: 'font-medium', total: formatBDT(closingBalance) },
                            ]} />
                    </>
                ) : (
                    <ReportEmpty icon={BuildingLibraryIcon} title="No account selected" text="Choose a cash or bank account above to see its statement." />
                )}
            </div>
        </AppLayout>
    );
}
