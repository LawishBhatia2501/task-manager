import { Link } from 'react-router-dom';
import { ArrowRight, ListChecks, CircleCheck, Clock3, CalendarClock, Plus } from 'lucide-react';
import { Avatar, Empty, statuses } from '../components/Common';
import Task from '../components/Task';

export default function Dashboard(props) {
  const { user, metrics, tasks, projects, create, managed } = props;
  const {
    totalTasks: total,
    tasksByStatus: counts,
    tasksByAssignee: people,
    overdueTasks: late,
  } = metrics;
  const done = counts.Done;
  const open = total - done;
  const soon = tasks
    .filter((t) => t.status !== 'Done')
    .sort((a, b) => (a.dueDate || 'z').localeCompare(b.dueDate || 'z'))
    .slice(0, 5);
  const hour = new Date().getHours();
  const percent = (n) => (total ? (100 * n) / total : 0);
  const stats = [
    ['Total tasks', total, ListChecks, 'all'],
    ['In progress', counts['In Progress'], Clock3, 'In Progress'],
    ['Completed', done, CircleCheck, 'Done'],
    ['Overdue', late, CalendarClock, 'overdue'],
  ];
  return (
    <>
      <section className="hero">
        <div>
          <h1>
            Good {hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}, {user.name.split(' ')[0]}
            !
          </h1>
          <p>
            {!projects.length ? (
              'Create your first project to get started.'
            ) : !total ? (
              'No tasks yet. Your workspace is ready.'
            ) : open ? (
              <>
                {open} open {open === 1 ? 'task' : 'tasks'} across {projects.length}{' '}
                {projects.length === 1 ? 'project' : 'projects'}.
              </>
            ) : (
              'All caught up. Every task is complete.'
            )}
          </p>
        </div>
      </section>
      <div className="stats">
        {stats.map(([label, value, Icon, filter], i) => (
          <Link
            key={label}
            className={'panel stat tone' + i}
            to={'/tasks?status=' + encodeURIComponent(filter)}
          >
            <span className="tile">
              <Icon />
            </span>
            <div>
              <small>{label}</small>
              <strong>{value}</strong>
            </div>
          </Link>
        ))}
      </div>
      <div className="overview">
        <section className="panel">
          <header>
            <h2>Up next</h2>
            <Link className="text" to="/tasks">
              View all <ArrowRight />
            </Link>
          </header>
          {soon.length ? (
            <>
              <div className="task short labels">
                <span>Task</span>
                <span>Priority</span>
                <span>Due date</span>
                <span>Status</span>
              </div>
              {soon.map((t) => (
                <Task {...props} key={t.id} task={t} compact />
              ))}
            </>
          ) : (
            <Empty title={total ? 'All tasks complete' : 'No upcoming tasks'}>
              <button className="text" onClick={create}>
                <Plus />
                {managed.length ? 'New task' : 'New project'}
              </button>
            </Empty>
          )}
        </section>
        <section className="panel summary">
          <header>
            <h2>Task progress</h2>
          </header>
          <div
            className="ring"
            style={{
              background: total
                ? 'conic-gradient(#5b52e8 ' +
                  percent(done) +
                  '%, #f6ab49 0 ' +
                  percent(done + counts['In Progress']) +
                  '%, #e7e9f4 0)'
                : '#e7e9f4',
            }}
          >
            <div>
              <strong>{Math.round(percent(done))}%</strong>
              <small>Completed</small>
            </div>
          </div>
          {[...statuses].reverse().map((s, i) => (
            <div key={s} className="legend">
              <i style={{ background: ['#5b52e8', '#f6ab49', '#e7e9f4'][i] }} />
              {s}
              <b>{counts[s]}</b>
            </div>
          ))}
        </section>
      </div>
      {total > 0 && (
        <section className="panel workload">
          <header>
            <h2>Workload</h2>
            <small>Tasks by assignee</small>
          </header>
          <div>
            {Object.entries(people).map(([id, { name, count }]) => (
              <div key={id}>
                <Avatar name={name} />
                <span>{name}</span>
                <progress max={total} value={count} />
                <b>{count}</b>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
