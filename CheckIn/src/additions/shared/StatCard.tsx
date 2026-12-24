// תוספת של Claude
export default function StatCard({ label, value, note, warning = false }: { label: string; value: string | number; note?: string; warning?: boolean }) {
    return (
        <div className={`stat-card${warning ? ' is-warning' : ''}`}>
            <p className="stat-label">{label}</p>
            <p className="stat-value">{value}</p>
            {note && <p className="stat-note">{note}</p>}
        </div>
    );
}
