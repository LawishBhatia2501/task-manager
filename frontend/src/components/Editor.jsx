import { useState } from 'react';
import { Modal, priorities } from './Common';
import projects from '../services/projectService';
import tasks from '../services/taskService';
import { message } from '../utils/api';

export default function Editor({ editor, close, saved, managed, project }) {
  const { type, task, member } = editor;
  const [id, setId] = useState(task?.projectId || project?.id || managed[0]?.id);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const selected = managed.find((p) => p.id === id);
  const [title, action] = {
    task: task ? ['Edit task', 'Save changes'] : ['New task', 'Create task'],
    project: ['New project', 'Create project'],
    member: ['Add team member', 'Add member'],
    delete: ['Delete task?', 'Delete task'],
    remove: ['Remove member?', 'Remove member'],
  }[type];
  async function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setError('');
    setBusy(true);
    try {
      if (type === 'project') {
        const result = await projects.createProject(data.name);
        return saved('Project created', '/projects/' + result.project.id);
      }
      if (type === 'member') {
        await projects.addMember(project.id, data.email);
        return saved('Member added');
      }
      if (type === 'remove') {
        await projects.removeMember(project.id, member.id);
        return saved('Member removed');
      }
      if (type === 'delete') {
        await tasks.deleteTask(task.id);
        return saved('Task deleted');
      }
      data.assigneeId ||= null;
      if (task) await tasks.editTask(task.id, data);
      else await tasks.createTask({ ...data, projectId: id });
      await saved(task ? 'Task updated' : 'Task created');
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  }
  return (
    <Modal title={title} close={close} busy={busy}>
      <form onSubmit={submit}>
        {type === 'project' && (
          <label>
            Project name
            <input name="name" placeholder="e.g. Website redesign" required maxLength={100} />
          </label>
        )}
        {type === 'member' && (
          <div>
            <label>
              Email address
              <input
                name="email"
                type="email"
                required
                aria-describedby="member-help"
                placeholder="teammate@company.com"
              />
            </label>
            <small id="member-help">Use the email of someone with a TaskFlow account.</small>
          </div>
        )}
        {type === 'remove' && (
          <p>{member.name} will lose access to this project. Their tasks will become unassigned.</p>
        )}
        {type === 'delete' && <p>“{task.title}” will be permanently deleted.</p>}
        {type === 'task' && (
          <>
            <label>
              Task title
              <input
                name="title"
                defaultValue={task?.title}
                placeholder="What needs to be done?"
                required
                maxLength={200}
              />
            </label>
            <label>
              Description
              <textarea
                name="description"
                defaultValue={task?.description}
                placeholder="Add context or notes (optional)"
                rows={3}
              />
            </label>
            <label>
              Project
              <select value={id} disabled={!!task} onChange={(e) => setId(e.target.value)}>
                {managed.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Assignee
              <select name="assigneeId" key={id} defaultValue={task?.assignee?.id || ''}>
                <option value="">Unassigned</option>
                {selected?.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} · {m.email}
                  </option>
                ))}
              </select>
            </label>
            <div className="pair">
              <label>
                Priority
                <select name="priority" defaultValue={task?.priority || 'Medium'}>
                  {priorities.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              </label>
              <label>
                Due date
                <input name="dueDate" type="date" defaultValue={task?.dueDate?.slice(0, 10)} />
              </label>
            </div>
          </>
        )}
        {error && <div role="alert">{error}</div>}
        <footer>
          <button type="button" className="outline" disabled={busy} onClick={close}>
            Cancel
          </button>
          <button
            className={'primary ' + (['delete', 'remove'].includes(type) ? 'danger' : '')}
            disabled={busy}
          >
            {busy ? 'Saving…' : action}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
