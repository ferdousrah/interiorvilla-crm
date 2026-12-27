/** Shared building blocks for the report pages, so every report reads the same way. */
import { formatBDT } from '@/utils/formatters';

const TONES = { profit: 'text-emerald-700', loss: 'text-red-600', neutral: 'text-gray-900' };
const PRINT_COLOR = { printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' };

export const sumBy = (rows, key = 'amount') => rows.reduce((total, row) => total + (parseFloat(row[key]) || 0), 0);
export const percent = (part, whole) => `${((part / whole) * 100).toFixed(1)}%`;

/**
 * Top card: what the report is about, its headline figure, and supporting stats.
 *
 * headline: { label, amount, note?, tone?, icon? }
 * stats:    [{ label, amount | text, note?, tone? }]
 */
export function ReportSummary({ title, subtitle, badge, children, headline, stats = [] }) {
    const tone = TONES[headline?.tone] ?? TONES.neutral;
    const Icon = headline?.icon;

    return (
        <section className="card overflow-hidden">
            <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-semibold text-gray-900 break-words">{title}</h2>
                        {badge}
                    </div>
                    {subtitle && <p className="text-sm text-gray-500 mt-1">{subtitle}</p>}
                    {children}
                </div>
                {headline && (
                    <div className="sm:text-right flex-shrink-0">
                        <p className={`flex items-center sm:justify-end gap-1.5 text-sm font-medium ${headline.tone ? tone : 'text-gray-500'}`}>
                            {Icon && <Icon className="w-4 h-4" />} {headline.label}
                        </p>
                        <p className={`text-3xl font-bold mt-1 tabular-nums ${tone}`}>{formatBDT(headline.amount)}</p>
                        {headline.note && <p className="text-sm text-gray-500 mt-1">{headline.note}</p>}
                    </div>
                )}
            </div>
            {stats.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 border-t border-gray-100 divide-y sm:divide-y-0 sm:divide-x divide-gray-100">
                    {stats.map(s => (
                        <div key={s.label} className="px-5 py-4">
                            <p className="text-sm text-gray-500">{s.label}</p>
                            <p className={`text-lg font-semibold mt-0.5 tabular-nums ${TONES[s.tone] ?? TONES.neutral}`}>{s.text ?? formatBDT(s.amount)}</p>
                            {s.note && <p className="text-xs text-gray-500 mt-0.5">{s.note}</p>}
                        </div>
                    ))}
                </div>
            )}
        </section>
    );
}

/** One bar split into parts, each labelled below. parts: [{ key, label, color, amount }] */
export function ShareBar({ title, parts, children }) {
    const shown = parts.filter(p => p.amount > 0);
    const whole = sumBy(shown);
    if (whole <= 0) return null;

    return (
        <section className="card p-5">
            <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
            <div className="flex gap-0.5 h-4 mt-4 rounded overflow-hidden" aria-hidden="true" style={PRINT_COLOR}>
                {shown.map(p => (
                    <div key={p.key} title={`${p.label}: ${formatBDT(p.amount)} (${percent(p.amount, whole)})`}
                        className="h-full hover:opacity-80 transition-opacity"
                        style={{ flex: `${p.amount} 0 0`, minWidth: 4, backgroundColor: p.color }} />
                ))}
            </div>
            <ul className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
                {shown.map(p => (
                    <li key={p.key} className="flex items-start gap-2">
                        <span className="w-2.5 h-2.5 rounded-sm mt-1.5 flex-shrink-0" style={{ backgroundColor: p.color, ...PRINT_COLOR }} />
                        <div>
                            <p className="text-sm text-gray-600">{p.label} <span className="text-gray-500">{percent(p.amount, whole)}</span></p>
                            <p className="text-sm font-medium tabular-nums text-gray-900">{formatBDT(p.amount)}</p>
                        </div>
                    </li>
                ))}
            </ul>
            {children}
        </section>
    );
}

/** A row's share of the total, as a thin bar with its percentage. */
export function ShareMeter({ amount, total, color }) {
    const share = total > 0 ? (amount / total) * 100 : 0;
    return (
        <div className="flex items-center gap-2 min-w-[7rem]">
            <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden" style={PRINT_COLOR}>
                <div className="h-full rounded-full" style={{ width: `${share}%`, backgroundColor: color, ...PRINT_COLOR }} />
            </div>
            <span className="text-xs text-gray-600 tabular-nums w-12 text-right">{share.toFixed(1)}%</span>
        </div>
    );
}

/**
 * columns: [{ label, cell: row => node, align?: 'right', className?, total?: node, print?: false }]
 * A totals row appears when any column has `total` and there are rows.
 */
export function ReportTable({ title, count, columns, rows, rowKey = (_, i) => i, emptyText }) {
    const side = c => `${c.align === 'right' ? 'text-right tabular-nums whitespace-nowrap' : 'text-left'} ${c.print === false ? 'print:hidden' : ''}`;
    const hasTotals = rows.length > 0 && columns.some(c => c.total !== undefined);

    return (
        <section className="card overflow-hidden">
            <div className="px-5 py-4 flex items-baseline justify-between gap-3 border-b border-gray-100">
                <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
                {rows.length > 0 && <span className="text-xs text-gray-500">{count ?? `${rows.length} ${rows.length === 1 ? 'entry' : 'entries'}`}</span>}
            </div>
            {rows.length === 0 ? (
                <p className="px-5 py-12 text-center text-sm text-gray-500">{emptyText}</p>
            ) : (
                <div className="overflow-x-auto">
                    <table className="min-w-full">
                        <thead>
                            <tr className="border-b border-gray-100">
                                {columns.map((c, i) => <th key={i} scope="col" className={`px-3 first:pl-5 last:pr-5 py-3 text-xs print:px-1.5 print:text-[10px] font-medium text-gray-500 ${side(c)}`}>{c.label}</th>)}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {rows.map((row, r) => (
                                <tr key={rowKey(row, r)} className="hover:bg-gray-50">
                                    {columns.map((c, i) => <td key={i} className={`px-3 first:pl-5 last:pr-5 py-3 text-sm print:px-1.5 print:py-1.5 print:text-[11px] print:leading-tight text-gray-900 ${side(c)} ${c.className ?? ''}`}>{c.cell(row)}</td>)}
                                </tr>
                            ))}
                        </tbody>
                        {hasTotals && (
                            <tfoot>
                                <tr className="bg-gray-50 border-t border-gray-100">
                                    {columns.map((c, i) => <td key={i} className={`px-3 first:pl-5 last:pr-5 py-3 text-sm print:px-1.5 print:py-1.5 print:text-[11px] print:leading-tight font-semibold text-gray-900 ${side(c)}`}>{i === 0 ? 'Total' : c.total}</td>)}
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>
            )}
        </section>
    );
}

export function ReportEmpty({ icon: Icon, title, text }) {
    return (
        <div className="card px-6 py-16 text-center">
            <Icon className="w-10 h-10 text-gray-300 mx-auto" />
            <p className="text-sm font-medium text-gray-900 mt-3">{title}</p>
            <p className="text-sm text-gray-500 mt-1">{text}</p>
        </div>
    );
}
