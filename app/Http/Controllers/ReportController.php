<?php

namespace App\Http\Controllers;

use App\Models\AccountHead;
use App\Models\Client;
use App\Models\ClientReceipt;
use App\Models\Expense;
use App\Models\Invoice;
use App\Models\JournalLine;
use App\Models\Project;
use App\Models\Setting;
use App\Models\Vendor;
use App\Models\VendorPayment;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Inertia\Inertia;

class ReportController extends Controller
{
    public function index()
    {
        $this->authorize('viewAny', Invoice::class);
        return Inertia::render('Accounts/Reports/Index');
    }

    /** Trial Balance */
    public function trialBalance(Request $request)
    {
        $this->authorize('viewAny', Invoice::class);

        $asOf = $request->get('as_of') ?: now()->toDateString();

        $balances = AccountHead::with('group')
            ->where('is_active', true)
            ->orderBy('code')
            ->get()
            ->map(function ($account) use ($asOf) {
                $debit  = (float) $account->journalLines()
                    ->whereHas('journal', fn ($q) => $q->whereDate('entry_date', '<=', $asOf))
                    ->where('type', 'debit')->sum('amount');
                $credit = (float) $account->journalLines()
                    ->whereHas('journal', fn ($q) => $q->whereDate('entry_date', '<=', $asOf))
                    ->where('type', 'credit')->sum('amount');

                $opening = (float) ($account->opening_balance ?? 0);
                $net = $opening + $debit - $credit;

                return [
                    'id'     => $account->id,
                    'code'   => $account->code,
                    'name'   => $account->name,
                    'group'  => $account->group?->name,
                    'debit'  => $net > 0 ? $net  : 0,
                    'credit' => $net < 0 ? -$net : 0,
                ];
            })
            ->filter(fn ($b) => $b['debit'] > 0 || $b['credit'] > 0)
            ->values();

        return $this->render($request, 'Accounts/Reports/TrialBalance', 'reports.pdf.trial-balance', [
            'balances' => $balances,
            'asOf'     => $asOf,
        ], "Trial-Balance-{$asOf}");
    }

    /** Client Ledger */
    public function clientLedger(Request $request)
    {
        $this->authorize('viewAny', Invoice::class);

        $clientId = $request->get('client_id');
        $from     = $request->get('from');
        $to       = $request->get('to');

        $client = $clientId ? Client::find($clientId) : null;
        $transactions = collect();

        if ($client) {
            $invoices = $client->invoices()
                ->where('status', '!=', 'cancelled')
                ->when($from, fn ($q) => $q->whereDate('invoice_date', '>=', $from))
                ->when($to,   fn ($q) => $q->whereDate('invoice_date', '<=', $to))
                ->get()
                ->map(fn ($i) => [
                    'date'        => (string) $i->invoice_date?->toDateString(),
                    'type'        => 'invoice',
                    'id'          => $i->id,
                    'reference'   => $i->code,
                    'description' => 'Invoice raised',
                    'amount'      => (float) $i->grand_total,
                ]);

            $receipts = $client->receipts()
                ->when($from, fn ($q) => $q->whereDate('receipt_date', '>=', $from))
                ->when($to,   fn ($q) => $q->whereDate('receipt_date', '<=', $to))
                ->get()
                ->map(fn ($r) => [
                    'date'        => (string) $r->receipt_date?->toDateString(),
                    'type'        => 'receipt',
                    'reference'   => $r->code,
                    'description' => ucfirst(str_replace('_', ' ', $r->payment_method ?? 'payment')) . ' received',
                    'amount'      => (float) $r->amount,
                ]);

            // toBase(): a client with receipts but no invoices leaves an Eloquent collection, which can't merge plain rows.
            $transactions = $invoices->toBase()->merge($receipts)->sortBy('date')->values();

            // Running balance (invoice increases, receipt decreases)
            $balance = 0;
            $transactions = $transactions->map(function ($t) use (&$balance) {
                $balance += $t['type'] === 'invoice' ? $t['amount'] : -$t['amount'];
                $t['running_balance'] = $balance;
                return $t;
            });
        }

        return $this->render($request, 'Accounts/Reports/ClientLedger', 'reports.pdf.client-ledger', [
            'client'       => $client,
            'transactions' => $transactions,
            'clients'      => Client::where('is_active', true)->orderBy('name')->get(['id', 'name', 'code', 'phone']),
            'filters'      => ['client_id' => $clientId, 'from' => $from, 'to' => $to],
        ], $client ? "Client-Ledger-{$client->code}" : 'Client-Ledger');
    }

    /** Vendor Ledger */
    public function vendorLedger(Request $request)
    {
        $this->authorize('viewAny', Invoice::class);

        $vendorId = $request->get('vendor_id');
        $from     = $request->get('from');
        $to       = $request->get('to');

        $vendor = $vendorId ? Vendor::find($vendorId) : null;
        $transactions = collect();

        if ($vendor) {
            $pos = $vendor->purchaseOrders()
                ->whereNotIn('status', ['cancelled', 'draft'])
                ->when($from, fn ($q) => $q->whereDate('order_date', '>=', $from))
                ->when($to,   fn ($q) => $q->whereDate('order_date', '<=', $to))
                ->get()
                ->map(fn ($p) => [
                    'date'        => (string) $p->order_date?->toDateString(),
                    'type'        => 'purchase_order',
                    'id'          => $p->id,
                    'reference'   => $p->code,
                    'description' => 'Purchase order placed',
                    'amount'      => (float) $p->grand_total,
                ]);

            $payments = $vendor->payments()
                ->with(['project:id,name', 'costHead:id,name', 'purchaseOrder:id,code'])
                ->when($from, fn ($q) => $q->whereDate('payment_date', '>=', $from))
                ->when($to,   fn ($q) => $q->whereDate('payment_date', '<=', $to))
                ->get()
                ->flatMap(function ($p) {
                    $date = (string) $p->payment_date?->toDateString();
                    $rows = [];
                    if ($p->isDirectCost()) {
                        $rows[] = [
                            'date'        => $date,
                            'type'        => 'purchase_order',
                            'label'       => 'work',
                            'reference'   => $p->code,
                            'description' => trim(($p->costHead?->name ?? 'Work') . ($p->project ? " · {$p->project->name}" : '')),
                            'amount'      => (float) $p->amount,
                        ];
                    }
                    $rows[] = [
                        'date'        => $date,
                        'type'        => 'payment',
                        'reference'   => $p->code,
                        'description' => $p->purchaseOrder ? "Payment for {$p->purchaseOrder->code}" : 'Payment made',
                        'amount'      => (float) $p->amount,
                    ];
                    return $rows;
                });

            // toBase(): with no purchases $pos is still an Eloquent collection, which can't merge plain rows.
            $transactions = $pos->toBase()->merge($payments)->sortBy('date')->values();

            $balance = 0;
            $transactions = $transactions->map(function ($t) use (&$balance) {
                $balance += $t['type'] === 'purchase_order' ? $t['amount'] : -$t['amount'];
                $t['running_balance'] = $balance;
                return $t;
            });
        }

        return $this->render($request, 'Accounts/Reports/VendorLedger', 'reports.pdf.vendor-ledger', [
            'vendor'       => $vendor,
            'transactions' => $transactions,
            'vendors'      => Vendor::where('is_active', true)->orderBy('name')->get(['id', 'name', 'code', 'phone']),
            'filters'      => ['vendor_id' => $vendorId, 'from' => $from, 'to' => $to],
        ], $vendor ? "Vendor-Ledger-{$vendor->code}" : 'Vendor-Ledger');
    }

    /** Cash & Bank Statement */
    public function cashBankStatement(Request $request)
    {
        $this->authorize('viewAny', Invoice::class);

        $accountId = $request->get('account_head_id');
        $from      = $request->get('from');
        $to        = $request->get('to');

        $accountHead = $accountId ? AccountHead::find($accountId) : null;
        $transactions = collect();
        $openingBalance = null;
        $closingBalance = null;

        if ($accountHead) {
            // Opening = sum of debits - credits BEFORE from-date (or 0 if no from-date)
            if ($from) {
                $openingDebit  = (float) $accountHead->journalLines()
                    ->whereHas('journal', fn ($q) => $q->whereDate('entry_date', '<', $from))
                    ->where('type', 'debit')->sum('amount');
                $openingCredit = (float) $accountHead->journalLines()
                    ->whereHas('journal', fn ($q) => $q->whereDate('entry_date', '<', $from))
                    ->where('type', 'credit')->sum('amount');
                $openingBalance = (float) ($accountHead->opening_balance ?? 0) + $openingDebit - $openingCredit;
            } else {
                $openingBalance = (float) ($accountHead->opening_balance ?? 0);
            }

            $lines = JournalLine::with('journal')
                ->where('account_head_id', $accountHead->id)
                ->when($from, fn ($q) => $q->whereHas('journal', fn ($j) => $j->whereDate('entry_date', '>=', $from)))
                ->when($to,   fn ($q) => $q->whereHas('journal', fn ($j) => $j->whereDate('entry_date', '<=', $to)))
                ->get()
                ->sortBy(fn ($l) => $l->journal?->entry_date)
                ->values();

            $balance = $openingBalance;
            $transactions = $lines->map(function ($l) use (&$balance) {
                $debit  = $l->type === 'debit'  ? (float) $l->amount : 0.0;
                $credit = $l->type === 'credit' ? (float) $l->amount : 0.0;
                $balance += $debit - $credit;
                return [
                    'date'            => (string) $l->journal?->entry_date?->toDateString(),
                    'description'    => $l->journal?->description ?? '',
                    'reference'      => $l->journal?->reference_type,
                    'debit'          => $debit,
                    'credit'         => $credit,
                    'running_balance'=> $balance,
                ];
            });
            $closingBalance = $balance;
        }

        return $this->render($request, 'Accounts/Reports/CashBankStatement', 'reports.pdf.cash-bank-statement', [
            'accountHead'    => $accountHead,
            'transactions'   => $transactions,
            'openingBalance' => $openingBalance,
            'closingBalance' => $closingBalance,
            'accountHeads'   => AccountHead::whereHas('group', fn ($q) => $q->where('type', 'asset'))
                ->where('is_active', true)->orderBy('code')->get(['id', 'code', 'name']),
            'filters'        => ['account_head_id' => $accountId, 'from' => $from, 'to' => $to],
        ], $accountHead ? "Cash-Bank-{$accountHead->code}" : 'Cash-Bank-Statement');
    }

    /** Project P&L */
    public function projectPL(Request $request)
    {
        $this->authorize('viewAny', Invoice::class);

        $projectId = $request->get('project_id');
        $project = null;
        $revenue = collect();
        $expenses = collect();
        $profit = 0;

        if ($projectId) {
            $project = Project::with([
                'client:id,name', 'invoices',
                'purchaseOrders' => fn ($q) => $q->with(['vendor:id,name', 'items'])->withSum('payments', 'amount'),
                'expenses' => fn ($q) => $q->where('status', 'approved')->with(['accountHead', 'category']),
            ])
                ->find($projectId);

            if ($project) {
                // toBase(): an empty Eloquent collection stays one after map() and cannot merge plain arrays.
                $revenue = $project->invoices->toBase()->where('status', '!=', 'cancelled')->map(fn ($i) => [
                    'id'          => $i->id,
                    'status'      => $i->status,
                    'code'        => $i->code,
                    'due_date'    => $i->due_date?->toDateString(),
                    'paid'        => (float) $i->paid_amount,
                    'description' => "Invoice {$i->code}",
                    'amount'      => (float) $i->grand_total,
                    'date'        => (string) $i->invoice_date?->toDateString(),
                ])->sortBy('date')->values();

                $poLines = $project->purchaseOrders->toBase()
                    ->whereNotIn('status', ['cancelled'])
                    ->map(fn ($p) => [
                        'type'        => 'purchase',
                        'id'          => $p->id,
                        'code'        => $p->code,
                        'vendor'      => $p->vendor?->name,
                        'details'     => $p->items->pluck('description')->filter()->implode(', '),
                        'paid'        => (float) $p->payments_sum_amount,
                        'description' => "Purchase {$p->code}",
                        'amount'      => (float) $p->grand_total,
                        'date'        => (string) $p->order_date?->toDateString(),
                    ]);

                $expenseLines = $project->expenses->toBase()->map(fn ($e) => [
                    'type'        => 'expense',
                    'code'        => $e->code,
                    'details'     => $e->description,
                    'note'        => $e->category?->name ?? $e->accountHead?->name,
                    'paid'        => (float) $e->amount,
                    'description' => $e->description ?: ($e->category?->name ?? $e->accountHead?->name ?? 'Expense'),
                    'amount'      => (float) $e->amount,
                    'date'        => (string) $e->expense_date?->toDateString(),
                ]);

                // Work paid straight to a vendor (carpenter, painter…) — purchases are already counted above.
                $directLines = VendorPayment::with(['vendor:id,name', 'costHead:id,name'])
                    ->where('project_id', $project->id)->whereNull('po_id')->whereNotNull('cost_head_id')
                    ->get()->toBase()
                    ->map(fn ($p) => [
                        'type'        => 'work',
                        'code'        => $p->code,
                        'vendor'      => $p->vendor?->name,
                        'details'     => $p->costHead?->name ?? 'Work',
                        'note'        => $p->notes,
                        'paid'        => (float) $p->amount,
                        'description' => trim(($p->vendor?->name ?? 'Vendor') . ' · ' . ($p->costHead?->name ?? 'Work') . " ({$p->code})"),
                        'amount'      => (float) $p->amount,
                        'date'        => (string) $p->payment_date?->toDateString(),
                    ]);

                $expenses = $poLines->merge($expenseLines)->merge($directLines)->sortBy('date')->values();

                $totalRev = $revenue->sum('amount');
                $totalExp = $expenses->sum('amount');
                $profit = $totalRev - $totalExp;
            }
        }

        return $this->render($request, 'Accounts/Reports/ProjectPL', 'reports.pdf.project-pl', [
            'project'  => $project,
            'revenue'  => $revenue,
            'expenses' => $expenses,
            'profit'   => $profit,
            'projects' => Project::orderBy('name')->get(['id', 'name', 'code', 'contract_value']),
            'filters'  => ['project_id' => $projectId],
        ], $project ? "Project-PL-{$project->code}" : 'Project-PL');
    }

    /** Outstanding Receivables (unpaid invoices) */
    public function receivables(Request $request)
    {
        $this->authorize('viewAny', Invoice::class);

        $invoices = Invoice::with(['client', 'lead'])
            ->whereNotIn('status', ['paid', 'cancelled'])
            ->when($request->search, fn($q, $s) => $q->where(fn($q) => $q
                ->where('code', 'like', "%{$s}%")
                ->orWhereHas('client', fn($c) => $c->where('name', 'like', "%{$s}%"))
                ->orWhereHas('lead', fn($l) => $l->where('name', 'like', "%{$s}%"))))
            ->when($request->due === 'overdue', fn($q) => $q->whereDate('due_date', '<', today()))
            ->when($request->due === 'not_due', fn($q) => $q->where(fn($q) => $q->whereNull('due_date')->orWhereDate('due_date', '>=', today())))
            ->when($request->from, fn($q, $d) => $q->whereDate('invoice_date', '>=', $d))
            ->when($request->to, fn($q, $d) => $q->whereDate('invoice_date', '<=', $d))
            ->orderBy('due_date')
            ->get()
            ->map(function ($invoice) {
                $days = now()->startOfDay()->diffInDays($invoice->due_date, false);
                $invoice->overdue_days = $days < 0 ? abs($days) : 0;
                $invoice->aging_bucket = $this->agingBucket((int) $days);
                $invoice->balance_due  = (float) $invoice->grand_total - (float) $invoice->paid_amount;
                if ($days < 0 && $invoice->status !== 'overdue') {
                    $invoice->status = 'overdue';
                }
                return $invoice;
            })
            ->filter(fn ($i) => $i->balance_due > 0)
            ->values();

        $totalReceivable = (float) $invoices->sum('balance_due');

        return $this->render($request, 'Accounts/Reports/Receivables', 'reports.pdf.receivables', [
            'invoices'        => $invoices,
            'totalReceivable' => $totalReceivable,
            'filters'         => $request->only(['search', 'due', 'from', 'to']),
        ], 'Receivables-' . now()->toDateString());
    }

    /** Outstanding Payables — grouped by PO so the report matches the UI */
    public function payables(Request $request)
    {
        $this->authorize('viewAny', Invoice::class);

        // Build a per-PO payables list (outstanding = grand_total - allocated vendor_payments)
        $pos = \App\Models\PurchaseOrder::with('vendor')
            ->whereNotIn('status', ['cancelled', 'draft'])
            ->when($request->search, fn($q, $s) => $q->where('code', 'like', "%{$s}%"))
            ->when($request->vendor_id, fn($q, $v) => $q->where('vendor_id', $v))
            ->when($request->project_id, fn($q, $p) => $q->where('project_id', $p))
            ->when($request->from, fn($q, $d) => $q->whereDate('order_date', '>=', $d))
            ->when($request->to, fn($q, $d) => $q->whereDate('order_date', '<=', $d))
            ->orderBy('order_date')
            ->get();

        // Total payments per PO (via vendor_payments.po_id)
        $paidByPo = \App\Models\VendorPayment::selectRaw('po_id, SUM(amount) as total')
            ->whereNotNull('po_id')
            ->groupBy('po_id')
            ->pluck('total', 'po_id');

        $purchaseOrders = $pos->map(function ($po) use ($paidByPo) {
            $po->amount_paid  = (float) ($paidByPo[$po->id] ?? 0);
            $po->balance_due  = max(0, (float) $po->grand_total - $po->amount_paid);
            return $po;
        })
        ->filter(fn ($po) => $po->balance_due > 0)
        ->values();

        $totalPayable = (float) $purchaseOrders->sum('balance_due');

        return $this->render($request, 'Accounts/Reports/Payables', 'reports.pdf.payables', [
            'purchaseOrders' => $purchaseOrders,
            'totalPayable'   => $totalPayable,
            'vendors'        => Vendor::orderBy('name')->get(['id', 'name']),
            'projects'       => Project::orderBy('name')->get(['id', 'name']),
            'filters'        => $request->only(['search', 'vendor_id', 'project_id', 'from', 'to']),
        ], 'Payables-' . now()->toDateString());
    }

    // ── Income & expense reports ──────────────────────────────────────────
    // Cash basis, same as the accounts dashboard: income is money received
    // from clients, expense is approved expenses plus payments to vendors.

    public function monthlyIncome(Request $request)
    {
        return $this->monthlyBreakdown($request, 'income');
    }

    public function monthlyExpense(Request $request)
    {
        return $this->monthlyBreakdown($request, 'expense');
    }

    private function monthlyBreakdown(Request $request, string $kind)
    {
        $this->authorize('viewAny', Invoice::class);

        $month = preg_match('/^\d{4}-\d{2}$/', (string) $request->get('month')) ? $request->get('month') : now()->format('Y-m');
        $start = Carbon::createFromFormat('Y-m-d', $month . '-01')->startOfDay();
        $prev  = $start->copy()->subMonthNoOverflow();

        $fetch = fn (Carbon $from) => $kind === 'income'
            ? $this->incomeRows($from->toDateString(), $from->copy()->endOfMonth()->toDateString())
            : $this->expenseRows($from->toDateString(), $from->copy()->endOfMonth()->toDateString());

        $rows = $fetch($start);

        return $this->render($request, 'Accounts/Reports/MonthlyBreakdown', 'reports.pdf.monthly-breakdown', [
            'kind'       => $kind,
            'month'      => $month,
            'monthLabel' => $start->format('F Y'),
            'groups'     => $this->groupTotals($rows),
            'rows'       => $rows,
            'total'      => round($rows->sum('amount'), 2),
            'prevTotal'  => round($fetch($prev)->sum('amount'), 2),
            'prevLabel'  => $prev->format('F Y'),
        ], ($kind === 'income' ? 'Monthly-Income-' : 'Monthly-Expense-') . $month);
    }

    public function incomeVsExpense(Request $request)
    {
        $this->authorize('viewAny', Invoice::class);

        $firstYear = (int) substr((string) collect([
            ClientReceipt::min('receipt_date'),
            Expense::where('status', 'approved')->min('expense_date'),
            VendorPayment::min('payment_date'),
        ])->filter()->min(), 0, 4) ?: now()->year;
        $years = range(now()->year, min($firstYear, now()->year));

        $year = (int) $request->get('year') ?: now()->year;

        $byMonth = fn (Collection $rows) => $rows->groupBy(fn ($r) => substr($r['date'], 0, 7))->map->sum('amount');
        $income  = $byMonth($this->incomeRows("{$year}-01-01", "{$year}-12-31"));
        $expense = $byMonth($this->expenseRows("{$year}-01-01", "{$year}-12-31"));

        $months = collect(range(1, 12))->map(function ($m) use ($year, $income, $expense) {
            $key = sprintf('%d-%02d', $year, $m);
            $in  = round((float) ($income[$key] ?? 0), 2);
            $out = round((float) ($expense[$key] ?? 0), 2);
            return [
                'key'     => $key,
                'label'   => Carbon::create($year, $m, 1)->format('M'),
                'income'  => $in,
                'expense' => $out,
                'net'     => round($in - $out, 2),
            ];
        });

        return $this->render($request, 'Accounts/Reports/IncomeVsExpense', 'reports.pdf.income-vs-expense', [
            'year'   => $year,
            'years'  => $years,
            'months' => $months,
            'totals' => [
                'income'  => round($months->sum('income'), 2),
                'expense' => round($months->sum('expense'), 2),
                'net'     => round($months->sum('net'), 2),
            ],
        ], "Income-vs-Expense-{$year}");
    }

    public function profitLoss(Request $request)
    {
        $this->authorize('viewAny', Invoice::class);

        $from = $request->get('from') ?: null;
        $to   = $request->get('to') ?: null;

        $income  = $this->incomeRows($from, $to);
        $expense = $this->expenseRows($from, $to);

        $totalIncome  = round($income->sum('amount'), 2);
        $totalExpense = round($expense->sum('amount'), 2);
        $fmt = fn (?string $d) => $d ? Carbon::parse($d)->format('d M Y') : null;

        return $this->render($request, 'Accounts/Reports/ProfitLoss', 'reports.pdf.profit-loss', [
            'filters'       => ['from' => $from, 'to' => $to],
            'periodLabel'   => match (true) {
                $from && $to => $fmt($from) . ' – ' . $fmt($to),
                (bool) $from => 'From ' . $fmt($from),
                (bool) $to   => 'Up to ' . $fmt($to),
                default      => 'Overall (all time)',
            },
            'incomeGroups'  => $this->groupTotals($income),
            'expenseGroups' => $this->groupTotals($expense),
            'totalIncome'   => $totalIncome,
            'totalExpense'  => $totalExpense,
            'netProfit'     => round($totalIncome - $totalExpense, 2),
        ], 'Profit-and-Loss' . ($from || $to ? '-' . ($from ?? 'start') . '-to-' . ($to ?? 'today') : '-Overall'));
    }

    /** Money received from clients in a period, one row per receipt. */
    private function incomeRows(?string $from, ?string $to): Collection
    {
        return ClientReceipt::with(['client:id,name', 'lead:id,name', 'invoice:id,code,client_id', 'invoice.client:id,name'])
            ->when($from, fn ($q) => $q->whereDate('receipt_date', '>=', $from))
            ->when($to, fn ($q) => $q->whereDate('receipt_date', '<=', $to))
            ->orderBy('receipt_date')
            ->get()
            ->map(fn ($r) => [
                'date'        => $r->receipt_date->toDateString(),
                'code'        => $r->code,
                'party'       => $r->client?->name ?? $r->invoice?->client?->name ?? $r->lead?->name ?? '—',
                'description' => $r->invoice ? "Invoice {$r->invoice->code}" : 'Advance / no invoice',
                'group'       => $r->income_source ?: 'Other',
                'amount'      => (float) $r->amount,
            ])
            ->values();
    }

    /** Money paid out in a period: approved expenses plus payments made to vendors. */
    private function expenseRows(?string $from, ?string $to): Collection
    {
        $expenses = Expense::with(['category:id,name', 'accountHead:id,name', 'project:id,name'])
            ->where('status', 'approved')
            ->when($from, fn ($q) => $q->whereDate('expense_date', '>=', $from))
            ->when($to, fn ($q) => $q->whereDate('expense_date', '<=', $to))
            ->get()
            ->map(fn ($e) => [
                'date'        => $e->expense_date->toDateString(),
                'code'        => $e->code,
                'party'       => $e->project?->name ?? '—',
                'description' => $e->description,
                'group'       => $e->category?->name ?? $e->accountHead?->name ?? 'Uncategorised',
                'amount'      => (float) $e->amount,
            ]);

        $payments = VendorPayment::with(['vendor:id,name', 'project:id,name', 'costHead:id,name', 'purchaseOrder:id,code,project_id', 'purchaseOrder.project:id,name'])
            ->when($from, fn ($q) => $q->whereDate('payment_date', '>=', $from))
            ->when($to, fn ($q) => $q->whereDate('payment_date', '<=', $to))
            ->get()
            ->map(fn ($p) => [
                'date'        => $p->payment_date->toDateString(),
                'code'        => $p->code,
                'party'       => $p->project?->name ?? $p->purchaseOrder?->project?->name ?? '—',
                'description' => trim(($p->vendor?->name ?? 'Vendor') . ($p->purchaseOrder ? " · Purchase {$p->purchaseOrder->code}" : '')),
                'group'       => $p->isDirectCost() ? ($p->costHead?->name ?? 'Vendor work') : 'Vendor Payments (Purchases)',
                'amount'      => (float) $p->amount,
            ]);

        return $expenses->concat($payments)->sortBy('date')->values();
    }

    /** Totals per group, largest first. */
    private function groupTotals(Collection $rows): Collection
    {
        return $rows->groupBy('group')
            ->map(fn ($items, $name) => [
                'name'   => $name,
                'count'  => $items->count(),
                'amount' => round($items->sum('amount'), 2),
            ])
            ->sortByDesc('amount')
            ->values();
    }

    public function export(Request $request, string $type)
    {
        return back()->with('error', 'Export coming soon.');
    }

    private function agingBucket(int $days): string
    {
        if ($days >= 0) return 'current';
        $overdue = abs($days);
        if ($overdue <= 30) return '1-30';
        if ($overdue <= 60) return '31-60';
        if ($overdue <= 90) return '61-90';
        return '90+';
    }

    /**
     * Render either an Inertia page OR a DomPDF download based on ?format=pdf.
     * Keeps each report method free of the branching boilerplate.
     */
    private function render(Request $request, string $inertiaView, string $pdfView, array $data, string $filename)
    {
        if ($request->get('format') === 'pdf') {
            $data += $this->companyData();
            $pdf = Pdf::loadView($pdfView, $data)->setPaper('a4');
            return $pdf->download("{$filename}.pdf");
        }

        return Inertia::render($inertiaView, $data);
    }

    private function companyData(): array
    {
        $logoPath = Setting::get('company_logo');
        $logoSrc = null;
        if ($logoPath) {
            $abs = storage_path('app/public/' . $logoPath);
            if (is_file($abs)) {
                $logoSrc = 'data:image/' . pathinfo($abs, PATHINFO_EXTENSION) . ';base64,' . base64_encode(file_get_contents($abs));
            }
        }

        return [
            'companyName'    => Setting::get('company_name', 'Interior Villa'),
            'companyAddress' => Setting::get('company_address'),
            'companyEmail'   => Setting::get('company_email'),
            'companyPhone'   => Setting::get('company_phone'),
            'companyLogo'    => $logoSrc,
            'generatedAt'    => now()->format('d M Y, h:i A'),
        ];
    }
}
