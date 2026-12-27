@php
    $title = 'PROJECT PROFIT & LOSS';
    $subtitle = $project ? $project->name : 'No project selected';
@endphp

@extends('reports.pdf._layout')

@section('content')
    <style>
        table.detail { font-size: 9px; }
        table.detail th { font-size: 8px; padding: 5px; }
        table.detail td { padding: 5px; }
        table.detail .nw { white-space: nowrap; }
    </style>
    @if(!$project)
        <p class="empty">Select a project to generate P&amp;L.</p>
    @else
        @php
            $totalRev = collect($revenue)->sum('amount');
            $totalExp = collect($expenses)->sum('amount');
            $date = fn ($d) => $d ? \Carbon\Carbon::parse($d)->format('d M Y') : '-';
            $due = fn ($row) => max(0, $row['amount'] - $row['paid']);
            $types = ['purchase' => 'Purchase', 'expense' => 'Other expense', 'work' => 'Vendor work'];
        @endphp

        <div class="section-info">
            <strong>{{ $project->name }}</strong>
            @if($project->code) · <span class="pill">{{ $project->code }}</span>@endif
            @if((float) ($project->contract_value ?? 0) > 0)
                · Contract Value: <strong>BDT {{ \App\Support\Taka::format($project->contract_value) }}</strong>
            @endif
        </div>

        {{-- REVENUE --}}
        <h3 style="font-size:12px; margin:12px 0 6px; color:#065f46; text-transform:uppercase; letter-spacing:0.5px;">Revenue</h3>
        <table class="data detail">
            <thead>
                <tr>
                    <th style="width:62px;">Date</th>
                    <th>Invoice</th>
                    <th style="width:62px;">Due date</th>
                    <th>Status</th>
                    <th class="num" style="width:78px;">Amount</th>
                    <th class="num" style="width:78px;">Received</th>
                    <th class="num" style="width:78px;">Due</th>
                </tr>
            </thead>
            <tbody>
                @forelse($revenue as $r)
                    <tr>
                        <td class="nw">{{ $date($r['date']) }}</td>
                        <td class="nw">{{ $r['code'] }}</td>
                        <td class="nw">{{ $date($r['due_date']) }}</td>
                        <td>{{ ucfirst(str_replace('_', ' ', $r['status'])) }}</td>
                        <td class="num" style="color:#059669;">{{ \App\Support\Taka::format($r['amount']) }}</td>
                        <td class="num">{{ \App\Support\Taka::format($r['paid']) }}</td>
                        <td class="num">{{ $due($r) > 0 ? \App\Support\Taka::format($due($r)) : '-' }}</td>
                    </tr>
                @empty
                    <tr><td colspan="7" class="empty">No revenue recorded.</td></tr>
                @endforelse
                <tr class="total-row">
                    <td colspan="4">TOTAL REVENUE</td>
                    <td class="num" style="color:#059669;">{{ \App\Support\Taka::format($totalRev) }}</td>
                    <td class="num">{{ \App\Support\Taka::format(collect($revenue)->sum('paid')) }}</td>
                    <td class="num">{{ \App\Support\Taka::format(collect($revenue)->sum($due)) }}</td>
                </tr>
            </tbody>
        </table>

        {{-- EXPENSES --}}
        <h3 style="font-size:12px; margin:14px 0 6px; color:#991b1b; text-transform:uppercase; letter-spacing:0.5px;">Expenses &amp; Purchases</h3>
        <table class="data detail">
            <thead>
                <tr>
                    <th style="width:62px;">Date</th>
                    <th style="width:74px;">Reference</th>
                    <th style="width:58px;">Type</th>
                    <th style="width:70px;">Vendor</th>
                    <th>Details</th>
                    <th class="num" style="width:68px;">Amount</th>
                    <th class="num" style="width:68px;">Paid</th>
                    <th class="num" style="width:68px;">Due</th>
                </tr>
            </thead>
            <tbody>
                @forelse($expenses as $e)
                    <tr>
                        <td class="nw">{{ $date($e['date']) }}</td>
                        <td class="nw">{{ $e['code'] }}</td>
                        <td>{{ $types[$e['type']] }}</td>
                        <td>{{ ($e['vendor'] ?? null) ?: '-' }}</td>
                        <td>
                            {{ $e['details'] ?: '-' }}
                            @if(!empty($e['note']) && $e['note'] !== $e['details'])
                                <br><span style="color:#6b7280;">{{ $e['note'] }}</span>
                            @endif
                        </td>
                        <td class="num" style="color:#dc2626;">{{ \App\Support\Taka::format($e['amount']) }}</td>
                        <td class="num">{{ \App\Support\Taka::format($e['paid']) }}</td>
                        <td class="num">{{ $due($e) > 0 ? \App\Support\Taka::format($due($e)) : '-' }}</td>
                    </tr>
                @empty
                    <tr><td colspan="8" class="empty">No expenses recorded.</td></tr>
                @endforelse
                <tr class="total-row">
                    <td colspan="5">TOTAL EXPENSES</td>
                    <td class="num" style="color:#dc2626;">{{ \App\Support\Taka::format($totalExp) }}</td>
                    <td class="num">{{ \App\Support\Taka::format(collect($expenses)->sum('paid')) }}</td>
                    <td class="num">{{ \App\Support\Taka::format(collect($expenses)->sum($due)) }}</td>
                </tr>
            </tbody>
        </table>

        {{-- NET --}}
        <div class="summary-box" style="margin-top:14px; background: {{ $profit >= 0 ? '#d1fae5' : '#fee2e2' }}; border-color: {{ $profit >= 0 ? '#059669' : '#dc2626' }};">
            <span class="kv" style="font-size:13px;">
                NET {{ $profit >= 0 ? 'PROFIT' : 'LOSS' }}:
                <strong style="color: {{ $profit >= 0 ? '#065f46' : '#991b1b' }}; font-size:14px;">
                    BDT {{ \App\Support\Taka::format(abs($profit)) }}
                </strong>
            </span>
        </div>
    @endif
@endsection
