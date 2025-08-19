'use client';

import { useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';

type Project = { id: string; name: string; orgId: string };
type Task = { id: string; title: string; status: string; orgId: string; projectId: string };

export default function Dashboard() {
  const [me, setMe] = useState<any>(null);
  const [orgs, setOrgs] = useState<{ id: string; name: string }[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [activeOrgId, setActiveOrgId] = useState<string>('');

  useEffect(() => {
    (async () => {
      const u = await fetch('http://localhost:3001/v1/users/me', { credentials: 'include' }).then(r => r.ok ? r.json() : null);
      setMe(u);
      if (!u) return;
      const o = await fetch('http://localhost:3001/v1/orgs/mine', { credentials: 'include' }).then(r => r.json());
      setOrgs(o);
      if (o?.[0]) setActiveOrgId(o[0].id);
    })();
  }, []);

  useEffect(() => {
    if (!activeOrgId) return;
    (async () => {
      const p = await fetch(`http://localhost:3001/v1/projects?orgId=${activeOrgId}`, { credentials: 'include' }).then(r => r.json());
      setProjects(p);
      const t = await fetch(`http://localhost:3001/v1/tasks?orgId=${activeOrgId}`, { credentials: 'include' }).then(r => r.json());
      setTasks(t);

      const s = io('http://localhost:3001/ws', { withCredentials: true, transports: ['websocket'] });
      s.on('connect', () => s.emit('join_org', activeOrgId));
      s.on('task.created', (task: Task) => setTasks(prev => [task, ...prev]));
      s.on('task.updated', (task: Task) => setTasks(prev => prev.map(t => t.id === task.id ? task : t)));
      setSocket(s);
      return () => { s.close(); };
    })();
  }, [activeOrgId]);

  if (!me) {
    return (
      <main style={{ padding: 32 }}>
        <h2>Not signed in</h2>
        <a href="http://localhost:3001/v1/auth/google">Sign in with Google</a>
      </main>
    );
  }

  return (
    <main style={{ padding: 24 }}>
      <h2>Welcome, {me.name || me.email}</h2>
      <div style={{ margin: '12px 0' }}>
        <label>Org: </label>
        <select value={activeOrgId} onChange={e => setActiveOrgId(e.target.value)}>
          {orgs.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      </div>

      <section>
        <h3>Projects</h3>
        {/* <ul>{projects.map(p => <li key={p.id}>{p.name}</li>)}</ul> */}
        
      </section>

      <section style={{ marginTop: 16 }}>
        <h3>Tasks</h3>
        {/* <ul>{tasks.map(t => <li key={t.id}>{t.title} — {t.status}</li>)}</ul> */}
      </section>
    </main>
  );
}
