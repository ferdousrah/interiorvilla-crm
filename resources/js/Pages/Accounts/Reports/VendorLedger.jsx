import { Head, Link } from '@inertiajs/react';
import { BuildingStorefrontIcon } from '@heroicons/react/24/outline';
import AppLayout from '@/Layouts/AppLayout';
import PageHeader from '@/Components/PageHeader';
import FilterBar from '@/Components/FilterBar';
import ReportActions from '@/Components/ReportActions';
import Badge from '@/Components/Badge';
import { ReportEmpty, ReportSummary, ReportTable, percent, sumBy } from '@/Components/Report';
import { formatBDT, formatDate } from '@/utils/formatters';

export default function VendorLedger({ vendor, transactions = [], vendors = [], filters = {} }) {
    const billed = sumBy(transactions.filter(t => t.type === 'purchase_order'));
    const paid = sumBy(transactions.filter(t => t.type === 'payment'));
    const balance = billed - paid;

    return (
        <AppLayout>
            <Head title="Vendor Ledger" />
            <PageHeader title="Vendor Ledger" subtitle="Purchases and payments for a vendor" back={route('accounts.reports.index')}>
                {vendor && <ReportActions filters={filters} />}
            </PageHeader>
            <div className="p-4 sm:p-6 space-y-4 max-w-6xl">
                <div className="print:hidden">
                    <FilterBar routeName="accounts.reports.vendor-ledger" filters={filters} fields={[
                        { type: 'select', name: 'vendor_id', placeholder: 'Select a vendor…', options: vendors.map(v => ({ value: v.id, label: `${v.name} (${v.code})` })) },
                        { type: 'date', name: 'from', label: 'From' },
                        { type: 'date', name: 'to', label: 'To' },
                    ]} />
                </div>

                {vendor ? (
                    <>
                        <ReportSummary title={vendor.name} subtitle={[vendor.code, vendor.phone].filter(Boolean).join(' · ')}
                            headline={{
                                label: balance < 0 ? 'Paid in advance' : 'Still to pay',
                                amount: Math.abs(balance),
                                tone: balance > 0 ? 'loss' : undefined,
                                note: (filters.from || filters.to) && 'For the selected dates only',
                            }}
                            stats={[
                                { label: 'Purchases and work', amount: billed },
                                { label: 'Paid', amount: paid, note: billed > 0 && `${percent(paid, billed)} of the total` },
                                { label: 'Entries', text: transactions.length },
                            ]} />
                        <ReportTable title="Transactions" rows={transactions} emptyText="No transactions in these dates."
                            columns={[
                                { label: 'Date', cell: t => formatDate(t.date), className: 'whitespace-nowrap' },
                                { label: 'Type', cell: t => <Badge variant={t.type === 'purchase_order' ? 'warning' : 'success'}>{t.type === 'payment' ? 'payment' : (t.label ?? 'purchase')}</Badge> },
                                {
                                    label: 'Details', className: 'min-w-[12rem] print:min-w-0',
                                    cell: t => (
                                        <>
                                            {t.id ? <Link href={route('procurement.purchase-orders.show', t.id)} className="font-medium hover:text-primary-700 hover:underline">{t.reference}</Link> : <p className="font-medium">{t.reference}</p>}
                                            <p className="text-xs text-gray-500">{t.description}</p>
                                        </>
                                    ),
                                },
                                { label: 'Amount', align: 'right', cell: t => (t.type === 'purchase_order' ? formatBDT(t.amount) : '—'), total: formatBDT(billed) },
                                { label: 'Paid', align: 'right', cell: t => (t.type === 'payment' ? formatBDT(t.amount) : '—'), total: formatBDT(paid) },
                                { label: 'Balance', align: 'right', cell: t => formatBDT(t.running_balance), className: 'font-medium', total: formatBDT(balance) },
                            ]} />
                    </>
                ) : (
                    <ReportEmpty icon={BuildingStorefrontIcon} title="No vendor selected" text="Choose a vendor above to see their purchases, payments and balance." />
                )}
            </div>
        </AppLayout>
    );
}
