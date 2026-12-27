import { Head, router, useForm } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import PageHeader from '@/Components/PageHeader';
import FormField from '@/Components/FormField';
import SearchSelect from '@/Components/SearchSelect';
import { PlusIcon, TrashIcon } from '@heroicons/react/24/outline';

export default function InvoiceCreate({ clients, leads = [], projects, approvedQuotations = [], incomeSources = [], prefill = {} }) {
    const initialSource = prefill.project_id
        ? 'Project'
        : (prefill.lead_id ? 'Visit Charge' : (incomeSources[0] ?? 'Project'));

    const { data, setData, post, processing, errors } = useForm({
        client_id:    prefill.client_id    ?? '',
        lead_id:      prefill.lead_id      ?? '',
        project_id:   prefill.project_id   ?? '',
        quotation_id: prefill.quotation_id ?? '',
        income_source: initialSource,
        invoice_date: new Date().toISOString().substring(0, 10),
        due_date: '', notes: '', terms: prefill.terms ?? '', status: 'draft',
        vat_pct: prefill.vat_pct != null ? String(prefill.vat_pct) : '0',
        discount_amount: prefill.discount_amount != null ? String(prefill.discount_amount) : '0',
        transportation_amount: prefill.transportation_amount != null ? String(prefill.transportation_amount) : '0',
        supervision_pct: prefill.supervision_pct != null ? String(prefill.supervision_pct) : '0',
        items: prefill.items?.length
            ? prefill.items.map(i => ({ description: i.description ?? '', unit: i.unit ?? '', quantity: i.quantity ?? '1', unit_rate: i.unit_rate ?? '' }))
            : [{ description: '', unit: '', quantity: '1', unit_rate: '' }],
    });

    function onProjectChange(v) {
        setData('project_id', v);
        if (v) setData('income_source', 'Project');
    }
    function onLeadChange(v) {
        setData('lead_id', v);
        if (v && !data.project_id) setData('income_source', 'Visit Charge');
    }

    function addItem() {
        setData('items', [...data.items, { description: '', unit: '', quantity: '1', unit_rate: '' }]);
    }
    function removeItem(i) {
        setData('items', data.items.filter((_, idx) => idx !== i));
    }
    function updateItem(i, field, value) {
        const items = [...data.items];
        items[i] = { ...items[i], [field]: value };
        setData('items', items);
    }

    const subtotal       = data.items.reduce((s, it) => s + (parseFloat(it.quantity) || 0) * (parseFloat(it.unit_rate) || 0), 0);
    const discount       = parseFloat(data.discount_amount || 0);
    const transportation = parseFloat(data.transportation_amount || 0);
    const afterDiscount  = subtotal - discount;
    const vatAmount      = afterDiscount * (parseFloat(data.vat_pct || 0) / 100);
    const supervisionAmount = (afterDiscount + transportation) * (parseFloat(data.supervision_pct || 0) / 100);
    const grandTotal     = afterDiscount + transportation + supervisionAmount + vatAmount;

    function submit(e) {
        e.preventDefault();
        post(route('accounts.invoices.store'));
    }

    return (
        <AppLayout>
            <Head title="New Invoice" />
            <PageHeader title="New Invoice" back={route('accounts.invoices.index')} />
            <div className="p-4 sm:p-6 max-w-4xl">
                {prefill.quotation ? (
                    <div className="mb-4 px-4 py-3 bg-emerald-50 border border-emerald-200 rounded text-sm text-emerald-800 flex items-center gap-2">
                        <span className="font-semibold">Creating from quotation:</span>
                        <span className="font-mono">{prefill.quotation.display_code || prefill.quotation.code}</span>
                        <button type="button"
                            onClick={() => router.get(route('accounts.invoices.create'), {}, { replace: true })}
                            className="text-emerald-700 hover:text-emerald-900 text-xs ml-2 underline">Clear</button>
                        <span className="text-emerald-600 text-xs ml-auto">Line items, VAT % and discount pre-filled — edit as needed.</span>
                    </div>
                ) : approvedQuotations.length > 0 && (
                    <div className="card p-4 mb-4">
                        <FormField label="Pre-fill from approved Quotation" hint="Optional — pulls client, line items, VAT % and discount from the selected quotation.">
                            <SearchSelect className="form-input text-sm" defaultValue=""
                                onChange={e => {
                                    if (e.target.value) {
                                        router.get(route('accounts.invoices.create'), { quotation_id: e.target.value }, { replace: true });
                                    }
                                }}>
                                <option value="">— start from scratch —</option>
                                {approvedQuotations.map(q => (
                                    <option key={q.id} value={q.id}>
                                        {q.display_code || q.code} — {q.party} — {q.subject?.slice(0, 60)}
                                    </option>
                                ))}
                            </SearchSelect>
                        </FormField>
                    </div>
                )}
                <form onSubmit={submit} className="space-y-4">
                    <div className="card p-6">
                        <p className="text-xs text-gray-500 mb-4">
                            Attach the invoice to a <strong>Client</strong> (normal case) <em>or</em> a <strong>Lead</strong>
                            (for visit charges, 3D-only fees, or other small paid services before the lead becomes a client).
                            At least one is required.
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            <FormField label="Client" error={errors.client_id}>
                                <SearchSelect className="form-input" value={data.client_id} onChange={e => setData('client_id', e.target.value)}>
                                    <option value="">— none —</option>
                                    {(clients ?? []).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                </SearchSelect>
                            </FormField>
                            <FormField label="Lead (prospect)" error={errors.lead_id} hint={data.client_id ? 'Optional extra context' : 'Required if no client selected'}>
                                <SearchSelect className="form-input" value={data.lead_id} onChange={e => onLeadChange(e.target.value)}>
                                    <option value="">— none —</option>
                                    {leads.map(l => <option key={l.id} value={l.id}>{l.name}{l.phone ? ` — ${l.phone}` : ''}</option>)}
                                </SearchSelect>
                            </FormField>
                            <FormField label="Project" error={errors.project_id}>
                                <SearchSelect className="form-input" value={data.project_id} onChange={e => onProjectChange(e.target.value)}>
                                    <option value="">— none —</option>
                                    {(projects ?? []).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                </SearchSelect>
                            </FormField>
                            <FormField label="Invoice Date" error={errors.invoice_date} required>
                                <input type="date" className="form-input" value={data.invoice_date} onChange={e => setData('invoice_date', e.target.value)} />
                            </FormField>
                            <FormField label="Due Date" error={errors.due_date} required>
                                <input type="date" className="form-input" value={data.due_date} onChange={e => setData('due_date', e.target.value)} />
                            </FormField>
                        </div>

                        {/* Income source — drives revenue-by-source reports */}
                        <div className="mt-5 pt-4 border-t border-gray-100">
                            <FormField label="Income Source" required error={errors.income_source} hint="Revenue bucket this invoice should appear in">
                                <div className="flex gap-2 flex-wrap">
                                    {incomeSources.map(src => {
                                        const active = data.income_source === src;
                                        return (
                                            <button key={src} type="button"
                                                onClick={() => setData('income_source', src)}
                                                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${active ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-gray-700 border-gray-200 hover:border-primary-300'}`}>
                                                {src}
                                            </button>
                                        );
                                    })}
                                </div>
                            </FormField>
                        </div>
                    </div>

                    <div className="card p-4">
                        <div className="flex items-center justify-between mb-3">
                            <h3 className="font-medium text-sm">Line Items</h3>
                            <button type="button" onClick={addItem} className="btn text-xs flex items-center gap-1">
                                <PlusIcon className="w-3 h-3" /> Add Line
                            </button>
                        </div>
                        <table className="min-w-full text-sm">
                            <thead><tr className="text-xs text-gray-500">
                                <th className="text-left pb-2">Description</th>
                                <th className="text-left pb-2 w-20">Unit</th>
                                <th className="text-left pb-2 w-20">Qty</th>
                                <th className="text-left pb-2 w-28">Unit Rate</th>
                                <th className="text-right pb-2 w-28">Total</th>
                                <th className="w-8"></th>
                            </tr></thead>
                            <tbody>
                                {data.items.map((item, i) => {
                                    const total = (parseFloat(item.quantity) || 0) * (parseFloat(item.unit_rate) || 0);
                                    return (
                                        <tr key={i} className="align-top">
                                            <td className="pr-2 pb-2"><textarea rows={2} className="form-input text-sm leading-snug" value={item.description} onChange={e => updateItem(i, 'description', e.target.value)} /></td>
                                            <td className="pr-2 pb-2"><input className="form-input text-sm" value={item.unit ?? ''} onChange={e => updateItem(i, 'unit', e.target.value)} placeholder="sft" /></td>
                                            <td className="pr-2 pb-2"><input type="number" className="form-input text-sm" value={item.quantity} onChange={e => updateItem(i, 'quantity', e.target.value)} /></td>
                                            <td className="pr-2 pb-2"><input type="number" className="form-input text-sm" value={item.unit_rate} onChange={e => updateItem(i, 'unit_rate', e.target.value)} /></td>
                                            <td className="pb-2 text-right text-gray-600">{total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                            <td className="pb-2">{data.items.length > 1 && <button type="button" onClick={() => removeItem(i)} className="text-gray-300 hover:text-red-500"><TrashIcon className="w-4 h-4" /></button>}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                        <div className="mt-4 text-right text-sm space-y-1 border-t pt-3">
                            <div className="flex justify-end gap-8">
                                <span className="text-gray-500">Subtotal</span>
                                <span>{subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>
                            <div className="flex justify-end gap-4 items-center">
                                <span className="text-gray-500">VAT %</span>
                                <input type="number" className="form-input text-sm w-28 text-right" value={data.vat_pct} onChange={e => setData('vat_pct', e.target.value)} />
                                <span className="w-28 text-right text-gray-700">+ {vatAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>
                            <div className="flex justify-end gap-4 items-center">
                                <span className="text-gray-500">Discount</span>
                                <input type="number" className="form-input text-sm w-28 text-right" value={data.discount_amount} onChange={e => setData('discount_amount', e.target.value)} />
                                <span className="w-28 text-right text-rose-600">{discount > 0 ? `− ${discount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : ''}</span>
                            </div>
                            <div className="flex justify-end gap-4 items-center">
                                <span className="text-gray-500">Transportation</span>
                                <input type="number" className="form-input text-sm w-28 text-right" value={data.transportation_amount} onChange={e => setData('transportation_amount', e.target.value)} />
                                <span className="w-28 text-right text-gray-700">{transportation > 0 ? `+ ${transportation.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : ''}</span>
                            </div>
                            <div className="flex justify-end gap-4 items-center">
                                <span className="text-gray-500">Supervision & Implementation %</span>
                                <input type="number" className="form-input text-sm w-28 text-right" value={data.supervision_pct} onChange={e => setData('supervision_pct', e.target.value)} />
                                <span className="w-28 text-right text-gray-700">{supervisionAmount > 0 ? `+ ${supervisionAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : ''}</span>
                            </div>
                            <div className="flex justify-end gap-8 font-bold text-primary-700 pt-2 border-t">
                                <span>Grand Total</span>
                                <span>BDT {grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>
                        </div>
                    </div>

                    <FormField label="Notes" error={errors.notes}>
                        <textarea className="form-input" rows={2} value={data.notes} onChange={e => setData('notes', e.target.value)} />
                    </FormField>
                    <div className="flex gap-3">
                        <button type="submit" disabled={processing} className="btn btn-primary">{processing ? 'Creating…' : 'Create Invoice'}</button>
                        <a href={route('accounts.invoices.index')} className="btn">Cancel</a>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}
