<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Purchase Order {{ $po->code }}</title>
    <style>
        @page { margin: 12mm 10mm 28mm; }
        * { box-sizing: border-box; }
        body { margin: 0; font-family: DejaVu Sans, sans-serif; font-size: 11px; line-height: 1.45; color: #1f2937; }
        .logo { margin-bottom: 36px; }
        .logo img { max-height: 80px; max-width: 240px; display: block; }
        .logo .name { font-size: 17px; font-weight: bold; color: #111827; }
        .hdr { width: 100%; border-collapse: collapse; margin-bottom: 22px; font-size: 13px; line-height: 1.6; }
        .hdr td { vertical-align: top; padding: 0; }
        .hdr .title { text-align: center; font-size: 20px; font-weight: bold; color: #111827; letter-spacing: 0.08em; line-height: 1; white-space: nowrap; }
        .hdr .lbl { margin-top: 14px; color: #6b7280; }
        .hdr .strong { font-weight: bold; color: #111827; }
        .items { width: 100%; border-collapse: collapse; }
        .items th { background: #f9fafb; padding: 8px 10px; text-align: left; color: #374151; border: 1px solid #d1d5db; }
        .items td { padding: 7px 10px; border: 1px solid #e5e7eb; vertical-align: top; }
        .items .text-right { text-align: right; white-space: nowrap; }
        .totals { text-align: right; margin-top: 12px; padding: 0 10px; page-break-inside: avoid; }
        .totals .grand { font-weight: bold; font-size: 13px; color: #111827; margin-top: 6px; border-top: 2px solid #111827; padding-top: 6px; }
        .footer { position: fixed; bottom: -20mm; left: 0; right: 0; text-align: center; padding-top: 8px; border-top: 1px solid #d1d5db; font-size: 10px; color: #4b5563; }
        .footer .addr { font-weight: bold; font-size: 11px; color: #1f2937; }
    </style>
</head>
<body>
    <div class="footer">
        @if(!empty($companyAddress))<div class="addr">{{ $companyAddress }}</div>@endif
        <div>{{ implode(' | ', array_filter([
            $companyName,
            $companyPhones ? 'Cell: ' . $companyPhones : null,
            $companyEmail ? 'Email: ' . $companyEmail : null,
        ])) }}</div>
    </div>

    {{-- Same header layout as the invoice (invoices/public/show) --}}
    <div class="logo">
        @if(!empty($companyLogo))
            <img src="{{ $companyLogo }}" alt="{{ $companyName }}">
        @else
            <div class="name">{{ $companyName }}</div>
        @endif
    </div>

    <table class="hdr">
        <tr>
            <td style="width: 33.33%; padding-right: 12px;">
                <div>PO No: <span class="strong">{{ $po->code }}</span></div>
                <div class="lbl">Vendor</div>
                <div class="strong">{{ $po->vendor->name }}</div>
                @if($po->vendor->phone)<div>{{ $po->vendor->phone }}</div>@endif
                @if($po->vendor->address)<div>{{ $po->vendor->address }}</div>@endif
            </td>
            <td class="title" style="width: 33.33%;">PURCHASE ORDER</td>
            <td style="width: 33.33%; text-align: right; padding-left: 12px;">
                <div>Date: <span class="strong">{{ $po->order_date->format('d M Y') }}</span></div>
                @if($po->project)
                    <div class="lbl">Project</div>
                    <div class="strong">{{ $po->project->name }}</div>
                    <div>{{ $po->project->code }}</div>
                @endif
            </td>
        </tr>
    </table>

    <table class="items">
        <thead>
            <tr>
                <th>#</th>
                <th>Description</th>
                <th>Unit</th>
                <th class="text-right">Qty</th>
                <th class="text-right">Rate</th>
                <th class="text-right">Total</th>
            </tr>
        </thead>
        <tbody>
            @foreach($po->items as $i => $item)
            <tr>
                <td>{{ $i + 1 }}</td>
                <td>{{ $item->description }}</td>
                <td>{{ $item->unit }}</td>
                <td class="text-right">{{ $item->quantity_ordered }}</td>
                <td class="text-right">BDT {{ \App\Support\Taka::format($item->unit_rate) }}</td>
                <td class="text-right">BDT {{ \App\Support\Taka::format($item->total) }}</td>
            </tr>
            @endforeach
        </tbody>
    </table>

    <div class="totals">
        <div>Subtotal: BDT {{ \App\Support\Taka::format($po->subtotal) }}</div>
        @if($po->vat_amount > 0)<div>VAT: BDT {{ \App\Support\Taka::format($po->vat_amount) }}</div>@endif
        @if($po->other_charges > 0)<div>Other Charges: BDT {{ \App\Support\Taka::format($po->other_charges) }}</div>@endif
        <div class="grand">
            Grand Total: BDT {{ \App\Support\Taka::format($po->grand_total) }}
        </div>
    </div>
</body>
</html>
