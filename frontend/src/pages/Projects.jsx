import { Link } from 'react-router-dom';
import { ArrowUpRight, Folder, Plus } from 'lucide-react';
import { Avatar, Empty } from '../components/Common';

export default function Projects({ projects, createProject, color }) {
  return (
    <>
      <h1>Projects</h1>
      <p>Spaces you manage or share with your team.</p>
      <div className="projects">
        {projects.map((p) => (
          <Link className="panel" key={p.id} to={'/projects/' + p.id}>
            <div className="line">
              <Folder size={27} color={color(p.id)} fill={color(p.id)} />
              <ArrowUpRight />
            </div>
            <h2>{p.name}</h2>
            <small>
              {p.role} · {p.members.length} {p.members.length === 1 ? 'person' : 'people'}
            </small>
            <div className="faces">
              {p.members.slice(0, 5).map((m) => (
                <Avatar key={m.id} name={m.name} />
              ))}
              {p.members.length > 5 && '+' + (p.members.length - 5)}
            </div>
          </Link>
        ))}
      </div>
      {!projects.length && (
        <Empty title="Start your first project">
          <button className="text" onClick={createProject}>
            <Plus />
            New project
          </button>
        </Empty>
      )}
    </>
  );
}
