// תוספת של Claude: עלות השכר בשישה חודשים — עמודות בצבע האתר, עם חלונית בריחוף וטבלה לקוראי מסך.
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { CostPoint } from '../api/types';
import { formatMoney, monthLabel } from './format';

const BAR_COLOR = '#8e3dff'; // --violet-600, the theme's accent

export default function CostTrendChart({ points }: { points: CostPoint[] }) {
    const data = points.map((p) => ({ ...p, label: monthLabel(p.month) }));
    return (
        <>
            <div className="chart-box" aria-hidden="true">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data} margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
                        <CartesianGrid vertical={false} stroke="#e7dfd0" />
                        <XAxis dataKey="label" reversed tick={{ fontSize: 12 }} tickLine={false} axisLine={{ stroke: '#e7dfd0' }} />
                        <YAxis orientation="right" width={80} tick={{ fontSize: 12 }} tickLine={false} axisLine={false}
                            tickFormatter={(value: number) => formatMoney(value)} />
                        <Tooltip cursor={{ fill: 'rgba(142, 61, 255, 0.08)' }}
                            formatter={(value) => [formatMoney(Number(value)), 'עלות שכר']} labelStyle={{ fontWeight: 700 }} />
                        <Bar dataKey="total" fill={BAR_COLOR} radius={[4, 4, 0, 0]} maxBarSize={44} />
                    </BarChart>
                </ResponsiveContainer>
            </div>
            <table className="visually-hidden">
                <caption>עלות השכר בשישה החודשים האחרונים</caption>
                <thead><tr><th>חודש</th><th>עלות שכר</th><th>מתוכה שעות נוספות</th></tr></thead>
                <tbody>
                    {data.map((p) => <tr key={p.month}><td>{p.label}</td><td>{formatMoney(p.total)}</td><td>{formatMoney(p.overtimePay)}</td></tr>)}
                </tbody>
            </table>
        </>
    );
}
