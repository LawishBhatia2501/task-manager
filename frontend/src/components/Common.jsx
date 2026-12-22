import { useEffect, useRef } from 'react';
import { X, CheckCheck } from 'lucide-react';

export const statuses = ['To Do', 'In Progress', 'Done'];
export const priorities = ['High', 'Medium', 'Low'];
export const palette = ['#7765ef', '#f29b51', '#21b598', '#528bec', '#da78a5'];
export const dateLabel = (value) =>
  new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
export const overdue = (task) =>
  task.status !== 'Done' &&
  task.dueDate &&
  task.dueDate.slice(0, 10) < new Date().toISOString().slice(0, 10);

export function Brand() {
  return (
    <div className="brand">
      <img src="/mark.svg" alt="" width="35" />
      TaskFlow
    </div>
  );
}
export function Avatar({ name }) {
  const hue = ([...name].reduce((a, b) => a + b.charCodeAt(0), 0) * 41) % 360;
  return (
    <span
      className="avatar"
      aria-hidden="true"
      style={{ background: 'hsl(' + hue + ' 80% 92%)', color: 'hsl(' + hue + ' 52% 33%)' }}
    >
      {name
        .split(/\s+/)
        .slice(0, 2)
        .map((s) => s[0])
        .join('')
        .toUpperCase()}
    </span>
  );
}
export function Modal({ title, close, children, busy }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <header>
        <h2 id="modal-title">{title}</h2>
        <button className="icon" aria-label="Close" disabled={busy} onClick={close}>
          <X />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function Empty({ title, children }) {
  return (
    <div className="empty">
      <CheckCheck size={32} />
      <h3>{title}</h3>
      {children}
    </div>
  );
}
