import {
  CalendarDays,
  ChevronDown,
  Flag,
  Pencil,
  Trash2,
  UserRound,
  Circle,
  CircleCheck,
  CircleDashed,
  CircleDot,
} from 'lucide-react';
import { Avatar, dateLabel, overdue, statuses } from './Common';
import { Link } from 'react-router-dom';

const icons = [CircleDashed, CircleDot, CircleCheck];
export function Status({ task, canUpdate, update, busy }) {
  const index = statuses.indexOf(task.status);
  const Icon = icons[index] || Circle;
  return (
    <span className={'status s' + index}>
      <Icon />
      {task.status}
      {canUpdate && (
        <>
          <ChevronDown />
          <select
            aria-label={'Status for ' + task.title}
            value={task.status}
            disabled={busy}
            onChange={(e) => update(task, e.target.value)}
          >
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </>
      )}
    </span>
  );
}
export default function Task({
  task,
  projects,
  user,
  update,
  busy,
  open,
  compact = false,
  board = false,
}) {
  const admin = projects.find((p) => p.id === task.projectId)?.role === 'Admin';
  const canUpdate = admin || user.id === task.assignee?.id;
  const assigned = task.assignee?.name;
  return (
    <article className={'task ' + (compact ? 'short' : board ? 'card' : 'row')}>
      <div className="identity">
        <h3>{task.title}</h3>
        {!compact && task.description && <p>{task.description}</p>}
        <Link to={'/projects/' + task.projectId}>{task.project.name}</Link>
      </div>
      <span className={'priority ' + task.priority}>
        <Flag />
        {task.priority}
      </span>
      <span className={'due ' + (overdue(task) ? 'late' : '')}>
        <CalendarDays />
        {task.dueDate ? dateLabel(task.dueDate) : 'No date'}
      </span>
      {!compact && (
        <span className="person" title={assigned || 'Unassigned'}>
          {assigned ? <Avatar name={assigned} /> : <UserRound />}
          <span>{assigned || 'Unassigned'}</span>
        </span>
      )}
      <Status {...{ task, canUpdate, update, busy }} />
      {!compact && (
        <div className="actions">
          {admin && (
            <>
              <button
                className="icon"
                title="Edit task"
                aria-label={'Edit ' + task.title}
                onClick={() => open({ type: 'task', task })}
              >
                <Pencil />
              </button>
              <button
                className="icon"
                title="Delete task"
                aria-label={'Delete ' + task.title}
                onClick={() => open({ type: 'delete', task })}
              >
                <Trash2 />
              </button>
            </>
          )}
        </div>
      )}
    </article>
  );
}
