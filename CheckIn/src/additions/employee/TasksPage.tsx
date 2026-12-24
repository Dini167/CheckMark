// תוספת של Claude: המשימות שלי — רשימה ליום, תכנון לפי הזמן שנשאר, והעברה למחר
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import MyInput from '../../components/common/MyInput';
import { formatDate } from '../../utils/formatDate';
import { formatMinutes } from '../../utils/formatMinutes';
import { carryOverTask, createTask, deleteTask, getTaskPlan, getTasks, updateTask } from '../api/teamToolsApi';
import type { Task, TaskPriority, TaskStatus } from '../api/types';
import { errorMessage } from '../shared/format';
import { TASK_PRIORITY_LABELS, TASK_STATUS_LABELS } from '../shared/labels';

interface TaskFormValues {
    title: string;
    estimatedMinutes: number;
    priority: TaskPriority;
}

export default function TasksPage() {
    const [today] = useState(() => formatDate(new Date()));
    const queryClient = useQueryClient();
    const tasks = useQuery({ queryKey: ['tasks', today], queryFn: () => getTasks(today) });
    const plan = useQuery({ queryKey: ['taskPlan', today], queryFn: () => getTaskPlan(today) });
    const [actionError, setActionError] = useState<string | null>(null);
    const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm<TaskFormValues>({
        defaultValues: { title: '', estimatedMinutes: 30, priority: 'MEDIUM' },
    });

    const refresh = () => Promise.all([
        queryClient.invalidateQueries({ queryKey: ['tasks'] }),
        queryClient.invalidateQueries({ queryKey: ['taskPlan'] }),
    ]);

    async function run(action: () => Promise<unknown>) {
        setActionError(null);
        try {
            await action();
            await refresh();
        } catch (err) {
            setActionError(errorMessage(err));
        }
    }

    async function add(values: TaskFormValues) {
        try {
            await createTask({ ...values, taskDate: today });
            reset();
            await refresh();
        } catch (err) {
            setError('root', { message: errorMessage(err) });
        }
    }

    const suggested = new Set(plan.data?.suggestedToMove ?? []);

    return (
        <div className="page">
            <h1 className="page-title">המשימות שלי להיום</h1>

            {plan.data && (
                <p className={`alert ${plan.data.overloaded ? 'alert-warning' : 'alert-success'} py-2`} role="status">{plan.data.message}</p>
            )}

            <form className="panel" onSubmit={handleSubmit(add)} noValidate>
                <h2 className="section-title">משימה חדשה</h2>
                <MyInput label="מה צריך לעשות" type="text" maxLength={120} {...register('title', { required: 'יש להזין כותרת' })} error={errors.title?.message} />
                <div className="row">
                    <div className="col-sm-6">
                        <MyInput label="זמן משוער (בדקות)" type="number" min={5} max={720} step={5}
                            {...register('estimatedMinutes', { valueAsNumber: true, min: { value: 5, message: 'לפחות 5 דקות' }, max: { value: 720, message: 'עד 12 שעות' } })}
                            error={errors.estimatedMinutes?.message} />
                    </div>
                    <div className="col-sm-6 mb-3">
                        <label className="form-label" htmlFor="task-priority">עדיפות</label>
                        <select id="task-priority" className="form-select" {...register('priority')}>
                            {Object.entries(TASK_PRIORITY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                    </div>
                </div>
                {errors.root && <p className="alert alert-danger py-2">{errors.root.message}</p>}
                <button className="btn btn-primary" type="submit" disabled={isSubmitting}>הוספה</button>
            </form>

            {actionError && <p className="alert alert-danger py-2">{actionError}</p>}
            {tasks.isLoading && <p className="loading">טוען...</p>}
            {tasks.data && tasks.data.length === 0 && <p className="empty-state">אין משימות להיום</p>}
            {tasks.data && tasks.data.length > 0 && (
                <table className="table align-middle data-table">
                    <thead>
                        <tr><th>משימה</th><th>עדיפות</th><th>זמן</th><th>סטטוס</th><th>פעולות</th></tr>
                    </thead>
                    <tbody>
                        {tasks.data.map((task: Task) => (
                            <tr key={task.id}>
                                <td>
                                    {task.title}
                                    {suggested.has(task.id) && <span className="badge-soft is-pending ms-2">מומלץ להעביר למחר</span>}
                                    {task.carriedOverCount > 0 && <small className="text-muted d-block">הועברה {task.carriedOverCount} פעמים</small>}
                                </td>
                                <td>{TASK_PRIORITY_LABELS[task.priority]}</td>
                                <td>{formatMinutes(task.estimatedMinutes)}</td>
                                <td>
                                    <label className="visually-hidden" htmlFor={`task-status-${task.id}`}>סטטוס של {task.title}</label>
                                    <select id={`task-status-${task.id}`} className="form-select form-select-sm" value={task.status}
                                        onChange={(e) => run(() => updateTask(task.id, { status: e.target.value as TaskStatus }))}>
                                        {Object.entries(TASK_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                                    </select>
                                </td>
                                <td>
                                    {task.status !== 'DONE' && (
                                        <button className="btn btn-outline-primary btn-sm row-action" type="button" onClick={() => run(() => carryOverTask(task.id))}>למחר</button>
                                    )}
                                    <button className="btn btn-outline-danger btn-sm row-action" type="button" onClick={() => run(() => deleteTask(task.id))}>מחיקה</button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </div>
    );
}
