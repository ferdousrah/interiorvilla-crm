import { Head, Link } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import PageHeader from '@/Components/PageHeader';
import FilterBar from '@/Components/FilterBar';
import ReportActions from '@/Components/ReportActions';
import Badge from '@/Components/Badge';
import { ReportSummary, ReportTable, percent, sumBy } from '@/Components/Report';
import { formatBDT, formatDate } from '@/utils/formatters';

export default function Payables({ purchaseOrders = [], totalPayable = 0, filters = {}, vendors = [], projects = [] }) {
    const total = sumBy(purchaseOrders, 'grand_total');
    const paid = sumBy(purchaseOrders, 'amount_paid');
    const vendorCount = new Set(purchaseOrders.map(po => po.vendor_id)).size;
    const isFiltered = Object.values(filters).some(Boolean);

    return (
        <AppLayout>
            <Head title="Payables Report" />
            <PageHeader title="Payables" subtitle="Purchases that still have to be paid" back={route('accounts.reports.index')}>
                <ReportActions filters={filters} />
            </PageHeader>
            <div className="p-4 sm:p-6 space-y-4 max-w-6xl">
                <div className="print:hidden">
                    <FilterBar routeName="accounts.reports.payables" filters={filters} fields={[
                        { type: 'search', name: 'search', placeholder: 'PO code…' },
                        { type: 'select', name: 'vendor_id', placeholder: 'All vendors', options: vendors.map(o => ({ value: o.id, label: o.name })) },
                        { type: 'select', name: 'project_id', placeholder: 'All projects', options: projects.map(o => ({ value: o.id, label: o.name })) },
                        { type: 'date', name: 'from', label: 'From' },
                        { type: 'date', name: 'to', label: 'To' },
                    ]} />
                </div>

                <ReportSummary title="Total to pay" subtitle={isFiltered ? 'Matching purchases only' : 'All unpaid purchases'}
                    headline={{ label: 'Outstanding', amount: totalPayable }}
                    stats={[
                        { label: 'Purchase value', amount: total },
                        { label: 'Already paid', amount: paid, note: total > 0 && `${percent(paid, total)} of purchase value` },
                        { label: 'Unpaid purchases', text: purchaseOrders.length, note: vendorCount > 0 && `From ${vendorCount} ${vendorCount === 1 ? 'vendor' : 'vendors'}` },
                    ]} />

                <ReportTable title="Unpaid purchases" rows={purchaseOrders} rowKey={po => po.id}
                    count={`${purchaseOrders.length} ${purchaseOrders.length === 1 ? 'purchase' : 'purchases'}`}
                    emptyText={isFiltered ? 'No unpaid purchase matches these filters.' : 'No unpaid purchases.'}
                    columns={[
                        {
                            label: 'Purchase', className: 'min-w-[10rem] print:min-w-0',
                            cell: po => (
                                <>
                                    <Link href={route('procurement.purchase-orders.show', po.id)} className="font-medium hover:text-primary-700 hover:underline">{po.code}</Link>
                                    <p className="text-xs text-gray-500">{po.vendor?.name ?? '—'}</p>
                                </>
                            ),
                        },
                        { label: 'Date', cell: po => formatDate(po.order_date), className: 'whitespace-nowrap' },
                        { label: 'Status', cell: po => <Badge status={po.status} /> },
                        { label: 'Total', align: 'right', cell: po => formatBDT(po.grand_total), total: formatBDT(total) },
                        { label: 'Paid', align: 'right', cell: po => formatBDT(po.amount_paid), total: formatBDT(paid) },
                        { label: 'Balance', align: 'right', cell: po => formatBDT(po.balance_due), className: 'font-semibold', total: formatBDT(totalPayable) },
                    ]} />
            </div>
        </AppLayout>
    );
}
