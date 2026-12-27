import { Head, Link } from '@inertiajs/react';
import {
    ArrowDownTrayIcon, ArrowUpTrayIcon, BanknotesIcon, BuildingLibraryIcon, BuildingStorefrontIcon, ChartBarIcon,
    ChevronRightIcon, DocumentChartBarIcon, HomeModernIcon, ReceiptPercentIcon, ScaleIcon, UserIcon,
} from '@heroicons/react/24/outline';
import AppLayout from '@/Layouts/AppLayout';
import PageHeader from '@/Components/PageHeader';

const SECTIONS = [
    {
        title: 'Profit and performance',
        reports: [
            { name: 'Profit & Loss', description: 'Net profit for a month, any period, or overall', route: 'profit-loss', icon: DocumentChartBarIcon },
            { name: 'Project P&L', description: 'Revenue, costs and profit of one project', route: 'project-pl', icon: HomeModernIcon },
            { name: 'Income vs Expense', description: 'Month-by-month comparison for a year', route: 'income-vs-expense', icon: ChartBarIcon },
            { name: 'Monthly Income', description: 'Money received in a month, by income source', route: 'monthly-income', icon: BanknotesIcon },
            { name: 'Monthly Expense', description: 'Money paid out in a month, by category', route: 'monthly-expense', icon: ReceiptPercentIcon },
        ],
    },
    {
        title: 'Clients and vendors',
        reports: [
            { name: 'Receivables', description: 'Invoices that clients still have to pay', route: 'receivables', icon: ArrowDownTrayIcon },
            { name: 'Payables', description: 'Purchases that still have to be paid', route: 'payables', icon: ArrowUpTrayIcon },
            { name: 'Client Ledger', description: 'Invoices and receipts for a client', route: 'client-ledger', icon: UserIcon },
            { name: 'Vendor Ledger', description: 'Purchases and payments for a vendor', route: 'vendor-ledger', icon: BuildingStorefrontIcon },
        ],
    },
    {
        title: 'Accounts',
        reports: [
            { name: 'Cash & Bank Statement', description: 'Money in and out of an account', route: 'cash-bank', icon: BuildingLibraryIcon },
            { name: 'Trial Balance', description: 'All account balances on a date', route: 'trial-balance', icon: ScaleIcon },
        ],
    },
];

export default function ReportsIndex() {
    return (
        <AppLayout>
            <Head title="Financial Reports" />
            <PageHeader title="Financial Reports" subtitle="Accounting reports and statements" />
            <div className="p-4 sm:p-6 space-y-8 max-w-6xl">
                {SECTIONS.map(section => (
                    <section key={section.title}>
                        <h2 className="text-sm font-semibold text-gray-900 mb-3">{section.title}</h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            {section.reports.map(r => (
                                <Link key={r.route} href={route(`accounts.reports.${r.route}`)} className="card-hover p-4 flex items-center gap-4 group">
                                    <r.icon className="w-6 h-6 text-primary-600 flex-shrink-0" />
                                    <div className="min-w-0 flex-1">
                                        <h3 className="text-sm font-semibold text-gray-900 group-hover:text-primary-700">{r.name}</h3>
                                        <p className="text-sm text-gray-500 mt-0.5">{r.description}</p>
                                    </div>
                                    <ChevronRightIcon className="w-4 h-4 text-gray-300 group-hover:text-primary-600 flex-shrink-0" />
                                </Link>
                            ))}
                        </div>
                    </section>
                ))}
            </div>
        </AppLayout>
    );
}
