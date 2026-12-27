import { Head, useForm } from '@inertiajs/react';
import { useState } from 'react';
import AppLayout from '@/Layouts/AppLayout';
import PageHeader from '@/Components/PageHeader';
import FormField from '@/Components/FormField';
import VendorCategoryManager from '@/Components/VendorCategoryManager';
import SearchSelect from '@/Components/SearchSelect';
import { Cog6ToothIcon } from '@heroicons/react/24/outline';

const TYPES = [
    { value: 'supplier',      label: 'Supplier' },
    { value: 'subcontractor', label: 'Subcontractor' },
    { value: 'both',          label: 'Both' },
];

export default function VendorEdit({ vendor, categories = [] }) {
    const [catManagerOpen, setCatManagerOpen] = useState(false);
    const { data, setData, put, processing, errors } = useForm({
        name: vendor.name,
        type: vendor.type ?? 'supplier',
        phone: vendor.phone,
        email: vendor.email ?? '',
        address: vendor.address ?? '',
        category: vendor.category ?? 'other',
        contact_person: vendor.contact_person ?? '',
        bank_name: vendor.bank_name ?? '',
        bank_account: vendor.bank_account ?? '',
        bank_routing: vendor.bank_routing ?? '',
        opening_balance: vendor.opening_balance ?? '',
        notes: vendor.notes ?? '',
        is_active: vendor.is_active,
    });
    function submit(e) {
        e.preventDefault();
        put(route('procurement.vendors.update', vendor.id));
    }
    return (
        <AppLayout>
            <Head title={`Edit ${vendor.name}`} />
            <PageHeader title={`Edit: ${vendor.name}`} back={route('procurement.vendors.show', vendor.id)} />
            <div className="p-4 sm:p-6 max-w-2xl mx-auto">
                <form onSubmit={submit} className="card p-6 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <FormField label="Name" error={errors.name} required>
                            <input className="form-input" value={data.name} onChange={e => setData('name', e.target.value)} />
                        </FormField>
                        <FormField label="Type" error={errors.type} required>
                            <SearchSelect className="form-input" value={data.type} onChange={e => setData('type', e.target.value)}>
                                {TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                            </SearchSelect>
                        </FormField>
                        <FormField label="Phone" error={errors.phone} required>
                            <input className="form-input" value={data.phone} onChange={e => setData('phone', e.target.value)} />
                        </FormField>
                        <FormField label="Email" error={errors.email}>
                            <input type="email" className="form-input" value={data.email} onChange={e => setData('email', e.target.value)} />
                        </FormField>
                        <FormField label="Contact Person" error={errors.contact_person}>
                            <input className="form-input" value={data.contact_person} onChange={e => setData('contact_person', e.target.value)} />
                        </FormField>
                        <FormField label="Category" error={errors.category}>
                            <div className="flex gap-2">
                                <SearchSelect className="form-input flex-1" value={data.category} onChange={e => setData('category', e.target.value)}>
                                    {!categories.some(c => c.name === data.category) && data.category && (
                                        <option value={data.category} className="capitalize">{data.category}</option>
                                    )}
                                    {categories.map(c => <option key={c.id} value={c.name} className="capitalize">{c.name}</option>)}
                                </SearchSelect>
                                <button type="button" onClick={() => setCatManagerOpen(true)}
                                    className="btn px-2.5" title="Manage categories">
                                    <Cog6ToothIcon className="w-4 h-4" />
                                </button>
                            </div>
                        </FormField>
                        <FormField label="Bank Name" error={errors.bank_name}>
                            <input className="form-input" value={data.bank_name} onChange={e => setData('bank_name', e.target.value)} />
                        </FormField>
                        <FormField label="Bank Account" error={errors.bank_account}>
                            <input className="form-input" value={data.bank_account} onChange={e => setData('bank_account', e.target.value)} />
                        </FormField>
                        <FormField label="Bank Routing" error={errors.bank_routing}>
                            <input className="form-input" value={data.bank_routing} onChange={e => setData('bank_routing', e.target.value)} />
                        </FormField>
                        <FormField label="Opening Balance (BDT)" error={errors.opening_balance}>
                            <input type="number" min="0" step="0.01" className="form-input"
                                value={data.opening_balance} onChange={e => setData('opening_balance', e.target.value)} />
                        </FormField>
                    </div>
                    <FormField label="Address" error={errors.address}>
                        <textarea className="form-input" rows={2} value={data.address} onChange={e => setData('address', e.target.value)} />
                    </FormField>
                    <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={data.is_active} onChange={e => setData('is_active', e.target.checked)} className="rounded" />
                        Active
                    </label>
                    <div className="flex gap-3 pt-2">
                        <button type="submit" disabled={processing} className="btn btn-primary">{processing ? 'Saving…' : 'Update Vendor'}</button>
                        <a href={route('procurement.vendors.show', vendor.id)} className="btn">Cancel</a>
                    </div>
                </form>
            </div>
            <VendorCategoryManager open={catManagerOpen} onClose={() => setCatManagerOpen(false)} categories={categories} />
        </AppLayout>
    );
}
