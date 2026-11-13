import React, {useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import Dashboard from './ui';
import Login from './login';
import './admin.css';
function App(){const [state,setState]=useState<'loading'|'login'|'admin'>('loading');useEffect(()=>{fetch('/api/admin/session',{cache:'no-store'}).then(r=>setState(r.ok?'admin':'login')).catch(()=>setState('login'))},[]);if(state==='loading')return <main className="access-message"><h1>Pengelola Lorong 37</h1><p>Memuat…</p></main>;return state==='admin'?<Dashboard displayName="Pengelola" signOut="/api/admin/logout"/>:<Login/>}
createRoot(document.getElementById('root')!).render(<App/>);
