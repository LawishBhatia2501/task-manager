import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
  useMatch,
  NavLink,
  Link,
  useNavigate,
} from 'react-router-dom';
import { useEffect, useState, useCallback, useRef } from 'react';
import {
  LayoutDashboard,
  SquareCheckBig,
  FolderKanban,
  Plus,
  LogOut,
  CalendarDays,
  PanelLeft,
  ChevronRight,
  X,
  Menu,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Avatar, Brand, palette } from './components/Common';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Projects from './pages/Projects';
import Tasks from './pages/Tasks';
import Editor from './components/Editor';
import projectService from './services/projectService';
import taskService from './services/taskService';
import dashboardService from './services/dashboardService';
import { message } from './utils/api';

const sections = [
  ['/dashboard', 'Dashboard', LayoutDashboard],
  ['/tasks', 'My tasks', SquareCheckBig],
  ['/projects', 'Projects', FolderKanban],
];

function Workspace() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const projectId = useMatch('/projects/:id')?.params.id;
  const section = sections.find(([url]) => pathname === url || (url === '/projects' && projectId));
  const [collapsed, collapse] = useState(false);
  const [menu, setMenu] = useState(false);
  const [editor, open] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const sequence = useRef(0);

  const load = useCallback(async () => {
    const id = ++sequence.current;
    setError('');
    try {
      const [{ projects }, { tasks }, metrics] = await Promise.all([
        projectService.getProjects(),
        taskService.getTasks(projectId),
        pathname === '/dashboard' ? dashboardService.getMetrics() : null,
      ]);
      if (sequence.current === id) setData({ projects, tasks, metrics, pathname });
    } catch (err) {
      if (sequence.current === id) {
        if ([403, 404].includes(err.response?.status)) setData(null);
        setError(message(err));
      }
    }
  }, [pathname, projectId]);
  useEffect(() => {
    setMenu(false);
    open(null);
    setData(null);
    load();
    const refresh = () => {
      if (!document.querySelector('dialog[open]')) load();
    };
    window.addEventListener('focus', refresh);
    return () => {
      sequence.current++;
      window.removeEventListener('focus', refresh);
    };
  }, [load]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 3000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    const close = (e) => {
      if (e.key === 'Escape') setMenu(false);
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, []);
  if (!section) return <Navigate to="/dashboard" replace />;
  const projects = data?.projects || [];
  const project = projects.find((p) => p.id === projectId);
  const managed = projects.filter((p) => p.role === 'Admin');
  const createProject = () => open({ type: 'project' });
  const create = () => (managed.length ? open({ type: 'task' }) : createProject());
  const color = (id) => palette[projects.findIndex((p) => p.id === id) % palette.length] || palette[0];
  async function saved(text, to) {
    open(null);
    setNotice(text);
    if (to) navigate(to);
    else await load();
  }
  async function update(task, status) {
    setBusy(true);
    try {
      await taskService.updateTaskStatus(task.id, status);
      await saved('Task moved to ' + status);
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }
  const props = {
    ...data,
    projects,
    user,
    project,
    managed,
    create,
    createProject,
    open,
    update,
    busy,
    color,
  };
  const addProject = pathname === '/projects' || !managed.length;
  return (
    <div className={'shell' + (collapsed ? ' compact' : '') + (menu ? ' expanded' : '')}>
      {menu && <button aria-label="Close menu" className="scrim" onClick={() => setMenu(false)} />}
      <aside>
        <div className="line">
          <Brand />
          <button className="mobile icon" aria-label="Close navigation" onClick={() => setMenu(false)}>
            <X />
          </button>
        </div>
        <nav onClick={() => setMenu(false)}>
          <div className="eyebrow">Workspace</div>
          {sections.map(([url, title, Icon]) => (
            <NavLink key={url} to={url} end>
              <Icon />
              {title}
            </NavLink>
          ))}
          <div className="eyebrow line">
            Projects
            <button className="icon" aria-label="Create project" onClick={createProject}>
              <Plus />
            </button>
          </div>
          {projects.map((p) => (
            <NavLink
              className={({ isActive }) => 'projectLink' + (isActive ? ' active' : '')}
              key={p.id}
              to={'/projects/' + p.id}
            >
              <i style={{ background: color(p.id) }} />
              <span>{p.name}</span>
            </NavLink>
          ))}
          {!projects.length && (
            <button className="text" onClick={createProject}>
              <Plus />
              Add project
            </button>
          )}
        </nav>
        <div className="profile">
          <Avatar name={user.name} />
          <div>
            <b>{user.name}</b>
            <small>{user.email}</small>
          </div>
          <button className="icon" aria-label="Sign out" title="Sign out" onClick={logout}>
            <LogOut />
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header className="top">
          <button
            aria-label="Toggle sidebar"
            className="desktop icon"
            onClick={() => collapse(!collapsed)}
          >
            <PanelLeft />
          </button>
          <button aria-label="Open navigation" className="mobile icon" onClick={() => setMenu(true)}>
            <Menu />
          </button>
          <div className="crumb">
            <Link to={section[0]}>{section[1]}</Link>
            {project && (
              <>
                <ChevronRight />
                <b>{project.name}</b>
              </>
            )}
          </div>
          <span className="date">
            <CalendarDays />
            {new Date().toLocaleDateString('en-US', {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })}
          </span>
          {project?.role !== 'Member' && (
            <button className="primary" onClick={addProject ? createProject : create}>
              <Plus />
              {addProject ? 'New project' : 'New task'}
            </button>
          )}
        </header>
        <main className="content">
          {error && (
            <div role="alert">
              {error} <button onClick={load}>Retry</button>
            </div>
          )}
          {data?.pathname === pathname ? (
            projectId && !project ? (
              <p>
                Project unavailable. <Link to="/projects">See your projects</Link>
              </p>
            ) : pathname === '/dashboard' ? (
              <Dashboard {...props} />
            ) : pathname === '/projects' ? (
              <Projects {...props} />
            ) : (
              <Tasks key={pathname} {...props} />
            )
          ) : (
            !error && (
              <div className="empty" role="status">
                Loading workspace…
              </div>
            )
          )}
        </main>
      </div>
      {editor && <Editor {...props} editor={editor} saved={saved} close={() => open(null)} />}
      {notice && (
        <div role="status" className="notice">
          {notice}
        </div>
      )}
    </div>
  );
}

function Session() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route
        path="/login"
        element={user ? <Navigate replace to="/dashboard" /> : <Auth key="login" />}
      />
      <Route
        path="/register"
        element={user ? <Navigate replace to="/dashboard" /> : <Auth key="register" register />}
      />
      <Route path="*" element={user ? <Workspace /> : <Navigate replace to="/login" />} />
    </Routes>
  );
}
export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Session />
      </BrowserRouter>
    </AuthProvider>
  );
}
