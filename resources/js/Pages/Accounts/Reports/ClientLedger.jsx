import { Head, Link } from '@inertiajs/react';
import { UserIcon } from '@heroicons/react/24/outline';
import AppLayout from '@/Layouts/AppLayout';
import PageHeader from '@/Components/PageHeader';
import FilterBar from '@/Components/FilterBar';
import ReportActions from '@/Components/ReportActions';
import Badge from '@/Components/Badge';
import { ReportEmpty, ReportSummary, ReportTable, percent, sumBy } from '@/Components/Report';
import { formatBDT, formatDate } from '@/utils/formatters';

export default function ClientLedger({ client, transactions = [], clients = [], filters = {} }) {
    const invoiced = sumBy(transactions.filter(t => t.type === 'invoice'));
    const received = sumBy(transactions.filter(t => t.type === 'receipt'));
    const balance = invoiced - received;

    return (
        <AppLayout>
            <Head title="Client Ledger" />
            <PageHeader title="Client Ledger" subtitle="Invoices and receipts for a client" back={route('accounts.reports.index')}>
                {client && <ReportActions filters={filters} />}
            </PageHeader>
            <div className="p-4 sm:p-6 space-y-4 max-w-6xl">
                <div className="print:hidden">
                    <FilterBar routeName="accounts.reports.client-ledger" filters={filters} fields={[
                        { type: 'select', name: 'client_id', placeholder: 'Select a client…', options: clients.map(c => ({ value: c.id, label: `${c.name} (${c.code})` })) },
                        { type: 'date', name: 'from', label: 'From' },
                        { type: 'date', name: 'to', label: 'To' },
                    ]} />
                </div>

                {client ? (
                    <>
                        <ReportSummary title={client.name} subtitle={[client.code, client.phone].filter(Boolean).join(' · ')}
                            headline={{
                                label: balance < 0 ? 'Paid in advance' : 'Balance due',
                                amount: Math.abs(balance),
                                tone: balance > 0 ? 'loss' : undefined,
                                note: (filters.from || filters.to) && 'For the selected dates only',
                            }}
                            stats={[
                                { label: 'Invoiced', amount: invoiced },
                                { label: 'Received', amount: received, note: invoiced > 0 && `${percent(received, invoiced)} of invoiced` },
                                { label: 'Entries', text: transactions.length },
                            ]} />
                        <ReportTable title="Transactions" rows={transactions} emptyText="No transactions in these dates."
                            columns={[
                                { label: 'Date', cell: t => formatDate(t.date), className: 'whitespace-nowrap' },
                                { label: 'Type', cell: t => <Badge variant={t.type === 'invoice' ? 'warning' : 'success'}>{t.type}</Badge> },
                                {
                                    label: 'Details', className: 'min-w-[12rem] print:min-w-0',
                                    cell: t => (
                                        <>
                                            {t.id ? <Link href={route('accounts.invoices.show', t.id)} className="font-medium hover:text-primary-700 hover:underline">{t.reference}</Link> : <p className="font-medium">{t.reference}</p>}
                                            <p className="text-xs text-gray-500">{t.description}</p>
                                        </>
                                    ),
                                },
                                { label: 'Invoiced', align: 'right', cell: t => (t.type === 'invoice' ? formatBDT(t.amount) : '—'), total: formatBDT(invoiced) },
                                { label: 'Received', align: 'right', cell: t => (t.type === 'receipt' ? formatBDT(t.amount) : '—'), total: formatBDT(received) },
                                { label: 'Balance', align: 'right', cell: t => formatBDT(t.running_balance), className: 'font-medium', total: formatBDT(balance) },
                            ]} />
                    </>
                ) : (
                    <ReportEmpty icon={UserIcon} title="No client selected" text="Choose a client above to see their invoices, receipts and balance." />
                )}
            </div>
        </AppLayout>
    );
}
