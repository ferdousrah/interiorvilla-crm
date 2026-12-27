@php
    $title = 'INCOME VS EXPENSE';
    $subtitle = 'Year ' . $year . ' · Cash basis';
@endphp

@extends('reports.pdf._layout')

@section('content')
    <table class="data">
        <thead>
            <tr>
                <th>Month</th>
                <th class="num" style="width:130px;">Income</th>
                <th class="num" style="width:130px;">Expense</th>
                <th class="num" style="width:130px;">Net</th>
            </tr>
        </thead>
        <tbody>
            @foreach($months as $m)
                <tr>
                    <td>{{ $m['label'] }} {{ $year }}</td>
                    <td class="num">{{ \App\Support\Taka::format($m['income']) }}</td>
                    <td class="num">{{ \App\Support\Taka::format($m['expense']) }}</td>
                    <td class="num">{{ \App\Support\Taka::format($m['net']) }}</td>
                </tr>
            @endforeach
            <tr class="total-row">
                <td>TOTAL</td>
                <td class="num">{{ \App\Support\Taka::format($totals['income']) }}</td>
                <td class="num">{{ \App\Support\Taka::format($totals['expense']) }}</td>
                <td class="num">{{ \App\Support\Taka::format($totals['net']) }}</td>
            </tr>
        </tbody>
    </table>
@endsection
