import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { List, Columns3, Search, UserPlus, UserMinus } from 'lucide-react';
import { Avatar, Empty, overdue, statuses } from '../components/Common';
import Task from '../components/Task';

function Team({ project, open }) {
  const admin = project.role === 'Admin';
  return (
    <section className="panel team">
      <header>
        <h2>Team · {project.members.length}</h2>
        {admin && (
          <button className="text" onClick={() => open({ type: 'member' })}>
            <UserPlus />
            Add member
          </button>
        )}
      </header>
      {project.members.map((m) => (
        <div key={m.id} className="profile">
          <Avatar name={m.name} />
          <div>
            <b>{m.name}</b>
            <small>{m.email}</small>
          </div>
          {m.id === project.adminId ? (
            <small>Admin</small>
          ) : (
            admin && (
              <button
                className="icon"
                title="Remove member"
                aria-label={'Remove ' + m.name}
                onClick={() => open({ type: 'remove', member: m })}
              >
                <UserMinus />
              </button>
            )
          )}
        </div>
      ))}
    </section>
  );
}
export default function Tasks(props) {
  const { tasks, project, open, create, managed } = props;
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || 'all';
  const [board, setBoard] = useState(false);
  const [search, setSearch] = useState('');
  const filtered = tasks.filter(
    (t) =>
      (status === 'all' || t.status === status || (status === 'overdue' && overdue(t))) &&
      [t.title, t.description, t.assignee?.name, t.project.name]
        .join(' ')
        .toLowerCase()
        .includes(search.trim().toLowerCase())
  );
  return (
    <>
      <h1>{project?.name || 'My tasks'}</h1>
      <p>
        {project
          ? project.role + ' · ' + project.members.length + ' on the team'
          : 'Your assignments and tasks in projects you manage.'}
      </p>
      <div className="tools">
        <div className="field">
          <Search />
          <input
            aria-label="Search tasks"
            type="search"
            placeholder="Search tasks…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => setParams({ status: e.target.value })}
        >
          <option value="all">All statuses</option>
          {statuses.map((s) => (
            <option key={s}>{s}</option>
          ))}
          <option value="overdue">Overdue</option>
        </select>
        <div className="toggle">
          {[
            [false, List, 'List'],
            [true, Columns3, 'Board'],
          ].map(([value, Icon, label]) => (
            <button key={label} aria-pressed={board === value} onClick={() => setBoard(value)}>
              <Icon />
              {label}
            </button>
          ))}
        </div>
      </div>
      {!filtered.length ? (
        <section className="panel">
          <Empty title={tasks.length ? 'No matching tasks' : 'No tasks yet'}>
            {tasks.length ? (
              <button
                className="text"
                onClick={() => {
                  setSearch('');
                  setParams({});
                }}
              >
                Clear filters
              </button>
            ) : (
              project?.role !== 'Member' && (
                <button className="text" onClick={create}>
                  {managed.length ? 'Create a task' : 'Create a project'}
                </button>
              )
            )}
          </Empty>
        </section>
      ) : board ? (
        <div className="board">
          {statuses.map((s) => {
            const group = filtered.filter((t) => t.status === s);
            return (
              <section key={s}>
                <h3>
                  {s} · {group.length}
                </h3>
                {group.map((t) => (
                  <Task {...props} board task={t} key={t.id} />
                ))}
              </section>
            );
          })}
        </div>
      ) : (
        <section className="panel">
          <div className="task row labels">
            {['Task', 'Priority', 'Due date', 'Assignee', 'Status', ''].map((s) => (
              <span key={s}>{s}</span>
            ))}
          </div>
          {filtered.map((t) => (
            <Task {...props} task={t} key={t.id} />
          ))}
        </section>
      )}
      {project && <Team {...props} />}
    </>
  );
}
