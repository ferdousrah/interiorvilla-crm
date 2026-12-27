import { Head, Link } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import PageHeader from '@/Components/PageHeader';
import FilterBar from '@/Components/FilterBar';
import ReportActions from '@/Components/ReportActions';
import Badge from '@/Components/Badge';
import { ReportSummary, ReportTable, ShareBar, percent, sumBy } from '@/Components/Report';
import { formatBDT, formatDate } from '@/utils/formatters';

// Not due is neutral; the overdue steps go from light to dark as they get older.
const AGING = [
    { key: 'current', label: 'Not due yet', color: '#94a3b8' },
    { key: '1-30', label: '1–30 days late', color: '#fb923c' },
    { key: '31-60', label: '31–60 days late', color: '#ea580c' },
    { key: '61-90', label: '61–90 days late', color: '#b93c0c' },
    { key: '90+', label: 'Over 90 days late', color: '#7c2d12' },
];

export default function Receivables({ invoices = [], totalReceivable = 0, filters = {} }) {
    const aging = AGING.map(a => ({ ...a, amount: sumBy(invoices.filter(i => i.aging_bucket === a.key), 'balance_due') }));
    const late = invoices.filter(i => i.aging_bucket !== 'current');
    const lateAmount = sumBy(late, 'balance_due');
    const isFiltered = Object.values(filters).some(Boolean);

    return (
        <AppLayout>
            <Head title="Receivables Report" />
            <PageHeader title="Receivables" subtitle="Invoices that clients still have to pay" back={route('accounts.reports.index')}>
                <ReportActions filters={filters} />
            </PageHeader>
            <div className="p-4 sm:p-6 space-y-4 max-w-6xl">
                <div className="print:hidden">
                    <FilterBar routeName="accounts.reports.receivables" filters={filters} fields={[
                        { type: 'search', name: 'search', placeholder: 'Invoice code, client…' },
                        { type: 'select', name: 'due', placeholder: 'Due: all', options: [{ value: 'overdue', label: 'Overdue' }, { value: 'not_due', label: 'Not due yet' }] },
                        { type: 'date', name: 'from', label: 'From' },
                        { type: 'date', name: 'to', label: 'To' },
                    ]} />
                </div>

                <ReportSummary title="Total to receive" subtitle={isFiltered ? 'Matching invoices only' : 'All unpaid invoices'}
                    headline={{ label: 'Outstanding', amount: totalReceivable }}
                    stats={[
                        { label: 'Overdue', amount: lateAmount, tone: lateAmount > 0 ? 'loss' : 'neutral', note: totalReceivable > 0 && `${percent(lateAmount, totalReceivable)} of outstanding` },
                        { label: 'Not due yet', amount: totalReceivable - lateAmount },
                        { label: 'Unpaid invoices', text: invoices.length, note: late.length > 0 && `${late.length} overdue` },
                    ]} />

                {lateAmount > 0 && <ShareBar title="How late the money is" parts={aging} />}

                <ReportTable title="Unpaid invoices" rows={invoices} rowKey={i => i.id}
                    count={`${invoices.length} ${invoices.length === 1 ? 'invoice' : 'invoices'}`}
                    emptyText={isFiltered ? 'No unpaid invoice matches these filters.' : 'No unpaid invoices.'}
                    columns={[
                        {
                            label: 'Invoice', className: 'min-w-[10rem] print:min-w-0',
                            cell: i => (
                                <>
                                    <Link href={route('accounts.invoices.show', i.id)} className="font-medium hover:text-primary-700 hover:underline">{i.code}</Link>
                                    <p className="text-xs text-gray-500">{i.client?.name ?? i.lead?.name ?? '—'}</p>
                                </>
                            ),
                        },
                        { label: 'Date', cell: i => formatDate(i.invoice_date), className: 'whitespace-nowrap' },
                        {
                            label: 'Due date', className: 'whitespace-nowrap',
                            cell: i => {
                                const days = Math.round(i.overdue_days);
                                return <>{formatDate(i.due_date)}{days > 0 && <p className="text-xs text-red-600">{days} {days === 1 ? 'day' : 'days'} late</p>}</>;
                            },
                        },
                        { label: 'Status', cell: i => <Badge status={i.status} /> },
                        { label: 'Total', align: 'right', cell: i => formatBDT(i.grand_total), total: formatBDT(sumBy(invoices, 'grand_total')) },
                        { label: 'Received', align: 'right', cell: i => formatBDT(i.paid_amount), total: formatBDT(sumBy(invoices, 'paid_amount')) },
                        { label: 'Balance', align: 'right', cell: i => formatBDT(i.balance_due), className: 'font-semibold', total: formatBDT(totalReceivable) },
                    ]} />
            </div>
        </AppLayout>
    );
}
