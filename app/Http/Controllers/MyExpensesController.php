<?php

namespace App\Http\Controllers;

use App\Models\AccountHead;
use App\Models\Expense;
use App\Models\ExpenseCategory;
use App\Models\Project;
use App\Models\User;
use App\Services\CodeGeneratorService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * "My Expenses" — submission portal for Site Engineers (and any user who
 * incurs project-level expenses). Entries land as status=pending and wait for
 * an accountant to approve them before hitting the general ledger.
 */
class MyExpensesController extends Controller
{
    public function __construct(private CodeGeneratorService $codeGenerator) {}

    public function index(Request $request): Response
    {
        $user = auth()->user();

        $query = Expense::with(['category', 'project', 'approvedBy'])
            ->where('submitted_by', $user->id)
            ->when($request->status, fn($q, $s) => $q->where('status', $s))
            ->when($request->project_id, fn($q, $p) => $q->where('project_id', $p))
            ->when($request->search, fn($q, $s) => $q->where(fn($q) => $q
                ->where('code', 'like', "%{$s}%")
                ->orWhere('description', 'like', "%{$s}%")
                ->orWhere('reference', 'like', "%{$s}%")))
            ->when($request->expense_category_id, fn($q, $c) => $q->where('expense_category_id', $c))
            ->when($request->from, fn($q, $d) => $q->whereDate('expense_date', '>=', $d))
            ->when($request->to, fn($q, $d) => $q->whereDate('expense_date', '<=', $d))
            ->orderByRaw("FIELD(status, 'pending', 'rejected', 'approved')")
            ->orderByDesc('expense_date');

        $expenses = $query->paginate(25)->withQueryString();

        $counts = Expense::where('submitted_by', $user->id)
            ->selectRaw('status, COUNT(*) as n')
            ->groupBy('status')
            ->pluck('n', 'status');

        return Inertia::render('MyExpenses/Index', [
            'expenses' => $expenses,
            'filters'  => $request->only(['search', 'status', 'project_id', 'expense_category_id', 'from', 'to']),
            // Every project they have expenses on, including finished ones
            'filterProjects' => Project::whereIn('id', Expense::where('submitted_by', $user->id)->select('project_id'))->orderBy('name')->get(['id', 'name']),
            'counts'   => [
                'pending'  => (int) ($counts['pending']  ?? 0),
                'approved' => (int) ($counts['approved'] ?? 0),
                'rejected' => (int) ($counts['rejected'] ?? 0),
                'total'    => (int) $counts->sum(),
            ],
            'myProjects' => $this->chargeableProjects($user)
                ->select('id', 'name', 'code')
                ->orderBy('name')
                ->get(),
            'anyProject' => $this->canChargeAnyProject($user),
            'expenseCategories' => ExpenseCategory::where('is_active', true)
                ->orderBy('sort_order')->orderBy('name')
                ->get(['id', 'name']),
            'expenseHeads' => AccountHead::whereHas('group', fn ($q) => $q->where('type', 'expense'))
                ->where('is_active', true)
                ->select('id', 'name', 'code')
                ->orderBy('code')
                ->get(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $user = auth()->user();

        $validated = $request->validate([
            'project_id'          => 'required|uuid|exists:projects,id',
            'account_head_id'     => 'required|uuid|exists:account_heads,id',
            'expense_category_id' => 'nullable|uuid|exists:expense_categories,id',
            'amount'              => 'required|numeric|min:0.01',
            'expense_date'        => 'required|date',
            'description'         => 'required|string|max:250',
            'reference'           => 'nullable|string|max:150',
            'receipt_path'        => 'nullable|string',
        ]);

        if (!$this->chargeableProjects($user)->whereKey($validated['project_id'])->exists()) {
            return back()->withErrors(['project_id' => $this->canChargeAnyProject($user)
                ? 'Expenses can only be submitted for active projects.'
                : 'You can only submit expenses for active projects where you are the assigned Site Engineer.'])->withInput();
        }

        // paid_from defaults to Cash in Hand (account code 1001). Accountant can
        // reassign during approval if needed.
        $defaultPaidFrom = AccountHead::where('code', '1001')->value('id')
            ?? AccountHead::whereHas('group', fn ($q) => $q->where('type', 'asset'))->value('id');

        Expense::create(array_merge($validated, [
            'code'         => $this->codeGenerator->generate('EXP', 'expenses'),
            'paid_from'    => $defaultPaidFrom,
            'created_by'   => $user->id,
            'submitted_by' => $user->id,
            'status'       => 'pending',
        ]));

        return back()->with('success', 'Expense submitted for approval.');
    }

    /** Admin and accounts may charge any active project, others only the ones they are Site Engineer on. */
    private function chargeableProjects(User $user): Builder
    {
        return Project::whereNotIn('status', ['completed', 'cancelled'])
            ->when(!$this->canChargeAnyProject($user), fn ($q) => $q->where('site_engineer_id', $user->id));
    }

    private function canChargeAnyProject(User $user): bool
    {
        return $user->hasAnyRole(['admin', 'accounts']) || $user->can('approve.expenses');
    }
}
