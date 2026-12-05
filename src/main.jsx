import React, {useMemo, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {io} from 'socket.io-client';
import {useEffect} from 'react';
import {Provider, useDispatch, useSelector} from 'react-redux';
import {configureStore, createSlice, nanoid} from '@reduxjs/toolkit';
import {DragDropContext, Droppable, Draggable} from '@hello-pangea/dnd';
import {Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, PieChart, Pie, Cell} from 'recharts';
import {Activity, ArrowDownUp, Bell, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Command, FileText, Filter, FolderKanban, LayoutDashboard, ListTodo, MoreHorizontal, Plus, Search, Settings, SlidersHorizontal, Sparkles, Users, X, Clock3, Menu} from 'lucide-react';
import './style.css';
const initial=[
 {id:'1',title:'Map the onboarding journey',description:'Document each step from signup to first value. Include friction points and quick wins.',status:'todo',priority:'High',due:'Dec 08',assignee:'Maya Chen',initials:'MC',color:'lavender',tags:['Research','UX'],check:'3/5'},
 {id:'2',title:'Audit competitor experience',description:'Review the first-run experience across our top three competitors.',status:'todo',priority:'Medium',due:'Dec 09',assignee:'Alex Morgan',initials:'AM',color:'peach',tags:['Research'],check:'2/4'},
 {id:'3',title:'Gather user interview notes',description:'Synthesize the six customer interviews from this week.',status:'todo',priority:'Low',due:'Dec 12',assignee:'Jordan Lee',initials:'JL',color:'mint',tags:['Customer'],check:'0/3'},
 {id:'4',title:'Design new welcome screens',description:'Explore a warmer, more confident first impression for new teams.',status:'progress',priority:'High',due:'Dec 06',assignee:'Maya Chen',initials:'MC',color:'lavender',tags:['Design','Mobile'],check:'4/6'},
 {id:'5',title:'Build component library',description:'Set up the foundations for reusable product UI components.',status:'progress',priority:'Medium',due:'Dec 10',assignee:'Sam Rivera',initials:'SR',color:'blue',tags:['Engineering'],check:'6/8'},
 {id:'6',title:'Review analytics events',description:'Validate event names and confirm dashboards have the right signals.',status:'progress',priority:'Low',due:'Dec 11',assignee:'Alex Morgan',initials:'AM',color:'peach',tags:['Analytics'],check:'1/4'},
 {id:'7',title:'Set up project workspace',description:'Create the shared space and invite the core project team.',status:'done',priority:'Medium',due:'Dec 02',assignee:'Jordan Lee',initials:'JL',color:'mint',tags:['Setup'],check:'4/4'},
 {id:'8',title:'Define success metrics',description:'Align on activation, engagement, and retention measures.',status:'done',priority:'High',due:'Dec 03',assignee:'Maya Chen',initials:'MC',color:'lavender',tags:['Strategy'],check:'3/3'},
 {id:'9',title:'Kickoff with the team',description:'Walk through the brief, timeline, and ways of working.',status:'done',priority:'Low',due:'Dec 01',assignee:'Sam Rivera',initials:'SR',color:'blue',tags:['Meeting'],check:'2/2'}
];
const slice=createSlice({
  name:'tasks',
  initialState:JSON.parse(localStorage.getItem('orbit-tasks')||'null')||initial,
  reducers:{
    load(state,action){
      return action.payload;
    },
    save(state,action){
      const i=state.findIndex(x=>x.id===action.payload.id);
      if(i<0)state.unshift(action.payload);
      else state[i]=action.payload;
    },
    remove(state,action){
      return state.filter(x=>x.id!==action.payload);
    },
    move(state,action){
      const {id,status}=action.payload;
      const t=state.find(x=>x.id===id);
      if(t)t.status=status;
    }
  }
});
const store=configureStore({reducer:{tasks:slice.reducer}});store.subscribe(()=>localStorage.setItem('orbit-tasks',JSON.stringify(store.getState().tasks)));
const names=['Maya Chen','Alex Morgan','Jordan Lee','Sam Rivera'];const initials={'Maya Chen':'MC','Alex Morgan':'AM','Jordan Lee':'JL','Sam Rivera':'SR'};

function FilesView() {
  const [files, setFiles] = React.useState([]);
  const [selectedFile, setSelectedFile] = React.useState(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');

  const token = sessionStorage.getItem('orbit-token');
  const workspaceId = sessionStorage.getItem('orbit-workspace');
  const api = import.meta.env.VITE_API_URL || 'http://localhost:4000';

  async function loadFiles() {
    if (!token || !workspaceId) return;

    try {
      const response = await fetch(
        `${api}/api/workspaces/${workspaceId}/files`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (!response.ok) throw new Error('Could not load files');

      setFiles(await response.json());
    } catch (err) {
      setError(err.message);
    }
  }

  React.useEffect(() => {
    loadFiles();
  }, []);

  async function uploadFile() {
    if (!selectedFile) {
      setError('Please select a file first');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);

      const response = await fetch(
        `${api}/api/workspaces/${workspaceId}/files`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: formData
        }
      );

      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Upload failed');

      setSelectedFile(null);
      document.getElementById('workspace-file-input').value = '';
      await loadFiles();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function downloadFile(file) {
    try {
      const response = await fetch(
        `${api}/api/files/${file.id}/download`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (!response.ok) throw new Error('Download failed');

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.fileName;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div style={{ padding: '24px' }}>
      <h3>Workspace Files</h3>
      <p>Upload and download files shared with your workspace.</p>

      <div style={{ margin: '20px 0' }}>
        <input
          id="workspace-file-input"
          type="file"
          onChange={e => setSelectedFile(e.target.files[0])}
        />
        <button
          onClick={uploadFile}
          disabled={loading}
          style={{ marginLeft: '10px' }}
        >
          {loading ? 'Uploading...' : 'Upload File'}
        </button>
      </div>

      {error && <p style={{ color: 'red' }}>{error}</p>}

      <h4>Uploaded Files ({files.length})</h4>

      {files.length === 0 ? (
        <p>No files uploaded yet.</p>
      ) : (
        files.map(file => (
          <div
            key={file.id}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '14px',
              borderBottom: '1px solid #ddd'
            }}
          >
            <div>
              <strong>{file.fileName}</strong>
              <div style={{ fontSize: '12px', color: '#888' }}>
                {(file.size / 1024).toFixed(1)} KB
                {' · '}
                {file.uploader?.name || 'Unknown'}
              </div>
            </div>

            <button onClick={() => downloadFile(file)}>
              Download
            </button>
          </div>
        ))
      )}
    </div>
  );
}

function App(){const tasks=useSelector(s=>s.tasks),dispatch=useDispatch();useEffect(()=>{const token=sessionStorage.getItem('orbit-token');const workspaceId=sessionStorage.getItem('orbit-workspace');if(!token||!workspaceId)return;const socket=io(import.meta.env.VITE_API_URL||'http://localhost:4000',{auth:{token}});socket.on('connect',()=>socket.emit('join_workspace',workspaceId));socket.on('task_created',task=>dispatch(slice.actions.save(task)));socket.on('task_updated',task=>dispatch(slice.actions.save(task)));socket.on('task_deleted',task=>dispatch(slice.actions.remove(task.id)));return()=>socket.disconnect()},[dispatch]);const [tab,setTab]=useState('Board');const [query,setQuery]=useState('');const [filter,setFilter]=useState(false);const [person,setPerson]=useState('All');const [modal,setModal]=useState(null);const [mobile,setMobile]=useState(false);const [toast,setToast]=useState('');const stats={total:tasks.length,done:tasks.filter(t=>t.status==='done').length,active:tasks.filter(t=>t.status==='progress').length};const pct=stats.total?Math.round(stats.done/stats.total*100):0;
 useEffect(() => {
  const token = sessionStorage.getItem('orbit-token');
  const workspaceId = sessionStorage.getItem('orbit-workspace');

  if (!token || !workspaceId) return;

  fetch(`http://localhost:4000/api/workspaces/${workspaceId}/tasks`, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  })
    .then(response => {
      if (!response.ok) throw new Error('Failed to load tasks');
      return response.json();
    })
    .then(data => {
      const convertedTasks = data.map(task => ({
        id: task.id,
        title: task.title,
        description: task.description || '',
        status: {
          PENDING: 'todo',
          PROCESSING: 'progress',
          DONE: 'done'
        }[task.status] || 'todo',
        priority: task.priority.charAt(0) + task.priority.slice(1).toLowerCase(),
        due: task.dueDate
          ? new Date(task.dueDate).toLocaleDateString('en-US', {
              month: 'short',
              day: '2-digit'
            })
          : '',
        assignee: 'Maya Chen',
        initials: 'MC',
        color: 'lavender',
        tags: [],
        check: '0/0',
        subtasks: task.subtasks || [],
        comments: task.comments || []
      }));

      dispatch({ type: 'tasks/load', payload: convertedTasks });
    })
    .catch(error => console.error('Task loading error:', error));
}, [dispatch]);const shown=tasks.filter(t=>(!query||t.title.toLowerCase().includes(query.toLowerCase()))&&(person==='All'||t.assignee===person));
 const notify=m=>{setToast(m);setTimeout(()=>setToast(''),2400)};
 function drag(r){if(!r.destination)return;const id=r.draggableId;const status=r.destination.droppableId;if(id){dispatch(slice.actions.move({id,status}));const token=sessionStorage.getItem('orbit-token');if(token)fetch((import.meta.env.VITE_API_URL||'http://localhost:4000')+'/api/tasks/'+id,{method:'PUT',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({status:({todo:'PENDING',progress:'PROCESSING',done:'DONE'})[status],order:r.destination.index})}).catch(()=>notify('Could not sync task'));notify('Task moved')}}
async function saveTask(t) {
  const token = sessionStorage.getItem('orbit-token');
  const workspaceId = sessionStorage.getItem('orbit-workspace');

  try {
    let response;

    const isDatabaseTask = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t.id || '');

    if (isDatabaseTask) {
      response = await fetch(`http://localhost:4000/api/tasks/${t.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          title: t.title,
          description: t.description,
          status: ({todo:'PENDING',progress:'PROCESSING',done:'DONE'})[t.status],
          priority: t.priority.toUpperCase()
        })
      });
    } else {
      response = await fetch('http://localhost:4000/api/tasks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          title: t.title,
          description: t.description,
          status: ({todo:'PENDING',progress:'PROCESSING',done:'DONE'})[t.status],
          priority: t.priority.toUpperCase(),
          workspaceId
        })
      });
    }

    if (!response.ok) throw new Error('Could not save task');

    const savedTask = await response.json();
    if (!isDatabaseTask) {
        dispatch(slice.actions.remove(t.id));
    }
    dispatch(slice.actions.save({
      ...t,
      ...savedTask,
      status: ({PENDING:'todo',PROCESSING:'progress',DONE:'done'})[savedTask.status] || t.status,
      priority: savedTask.priority.charAt(0) + savedTask.priority.slice(1).toLowerCase()
    }));

    setModal(null);
    notify('Task saved to database');
  } catch (error) {
    console.error(error);
    notify('Task could not be saved');
  }
}
 return <div className="app"><aside className={'sidebar '+(mobile?'open':'')}><div className="brand"><div className="brandmark"><Sparkles size={17}/></div><span>orbit</span><button className="icon-btn collapse"><ChevronLeft size={17}/></button></div><button className="workspace"><div className="workspace-icon">N</div><span><b>Northstar Studio</b><small>Free workspace</small></span><ChevronDown size={15}/></button><div className="nav-label">WORKSPACE</div><nav>{[[LayoutDashboard,'Overview'],[FolderKanban,'Projects'],[ListTodo,'My tasks'],[Users,'Team']].map(([I,n])=><button className={'nav-item '+(n==='Projects'?'selected':'')} onClick={()=>{setTab(n==='Projects'?'Board':n);setMobile(false)}} key={n}><I size={17}/>{n}{n==='My tasks'&&<span className="nav-count">4</span>}</button>)}</nav><div className="nav-label project-label">YOUR PROJECTS <button onClick={()=>notify('Project creation coming soon')}><Plus size={14}/></button></div><div className="project-item active"><i className="project-dot violet"/>Website redesign<span>9</span></div><div className="project-item"><i className="project-dot orange"/>Mobile app launch</div><div className="project-item"><i className="project-dot green"/>Q4 marketing</div><button className="add-project" onClick={()=>notify('Project creation coming soon')}><Plus size={15}/> Add project</button><div className="sidebar-bottom"><div className="upgrade"><div className="upgrade-icon"><Sparkles size={15}/></div><strong>Make room for more</strong><p>Upgrade your workspace for unlimited projects.</p><button onClick={()=>notify('Plan options coming soon')}>Explore plans <span>↗</span></button></div><button className="profile"><div className="avatar avatar-me">MC</div><span><b>Maya Chen</b><small>maya@northstar.co</small></span><MoreHorizontal size={17}/></button></div></aside>
 <main className="main"><header className="topbar"><button className="icon-btn menu-btn" onClick={()=>setMobile(!mobile)}><Menu size={19}/></button><div className="breadcrumbs"><span>Projects</span><ChevronRight size={14}/><strong>Website redesign</strong></div><div className="top-actions"><div className="searchbox"><Search size={15}/><input placeholder="Search anything..." value={query} onChange={e=>setQuery(e.target.value)}/><kbd>⌘ K</kbd></div><button className="icon-btn" onClick={()=>notify('You’re all caught up')}><Bell size={17}/><i className="notification-dot"/></button><button className="help-btn" onClick={()=>notify('Help center opened')}><CircleHelp size={17}/></button><div className="avatar avatar-me top-avatar">MC</div></div></header>
 <div className="content"><div className="project-head"><div><div className="eyebrow"><span className="dot-live"/> PRODUCT TEAM <span className="eyebrow-sep">/</span> 3 MEMBERS</div><h1>Website redesign <button className="icon-btn tiny" onClick={()=>notify('Project options')}><MoreHorizontal size={19}/></button></h1><p className="subtitle">A fresh new home for Northstar. Thoughtful, clear, and unmistakably us.</p><div className="head-meta"><span><CalendarDays size={14}/> Nov 24 – Dec 20, 2025</span><span className="meta-separator"/> <div className="tiny-avatars">{['MC','AM','JL','SR'].map((v,i)=><div key={v} className={'avatar tiny-avatar a'+i}>{v}</div>)}</div><span className="muted">+2</span><button className="invite" onClick={()=>notify('Invite link copied')}>Invite</button></div></div><button className="share-btn" onClick={()=>notify('Project link copied')}><Users size={15}/> Share project</button></div>
 <div className="stats"><div className="stat-card"><div className="stat-top"><span>Total tasks</span><span className="stat-icon lilac"><ListTodo size={16}/></span></div><div className="stat-number">{stats.total}<small> tasks</small></div><div className="stat-foot"><span className="trend">↗ 12%</span><span>vs. last month</span></div></div><div className="stat-card"><div className="stat-top"><span>Completed</span><span className="stat-icon mint-icon"><Check size={16}/></span></div><div className="stat-number">{stats.done}<small> tasks</small></div><div className="stat-foot"><span className="trend">↗ 8%</span><span>vs. last month</span></div></div><div className="stat-card"><div className="stat-top"><span>In progress</span><span className="stat-icon blue-icon"><Activity size={16}/></span></div><div className="stat-number">{stats.active}<small> tasks</small></div><div className="stat-foot"><span className="neutral-trend">— 0%</span><span>vs. last month</span></div></div><div className="stat-card completion-card"><div className="stat-top"><span>Project completion</span><span className="stat-icon peach-icon"><Sparkles size={16}/></span></div><div className="completion-row"><div className="stat-number">{pct}<small>%</small></div><svg className="ring" viewBox="0 0 46 46"><circle cx="23" cy="23" r="18"/><circle className="ring-value" cx="23" cy="23" r="18" style={{strokeDashoffset:113-(113*pct/100)}}/></svg></div><div className="progress-track"><i style={{width:pct+'%'}}/></div><div className="stat-foot"><span>Keep up the great work</span><span>🎉</span></div></div></div>
 <section className="board-panel"><div className="board-toolbar"><div className="tabs">{['Board','List','Timeline','Files'].map(t=><button onClick={()=>setTab(t)} className={tab===t?'active-tab':''} key={t}>{t==='Board'?<FolderKanban size={15}/>:t==='List'?<ListTodo size={15}/>:t==='Timeline'?<Activity size={15}/>:<FileText size={15}/>} {t}</button>)}</div><div className="board-actions"><div className="filter-wrap"><button className={'toolbar-btn '+(filter?'filter-active':'')} onClick={()=>setFilter(!filter)}><Filter size={15}/> Filter{person!=='All'&&<span className="filter-count">1</span>}</button>{filter&&<div className="filter-pop"><b>Assignee</b>{['All',...names].map(n=><button key={n} onClick={()=>{setPerson(n);setFilter(false)}}>{n==='All'?'Everyone':n}{person===n&&<Check size={14}/>}</button>)}</div>}</div><button className="toolbar-btn sort-btn" onClick={()=>notify('Sorted by due date')}><ArrowDownUp size={15}/> Sort</button><div className="toolbar-avatars">{['MC','AM','JL'].map((v,i)=><div key={v} className={'avatar tiny-avatar a'+i}>{v}</div>)}</div><button className="add-task" onClick={()=>setModal({})}><Plus size={16}/> Add task</button></div></div>
 
{tab === 'Board' ? (
  <DragDropContext onDragEnd={drag}>
    <div className="columns">
      {[
        ['todo', 'To do', 'circle'],
        ['progress', 'In progress', 'half'],
        ['done', 'Done', 'check']
      ].map(([status, title, icon]) => (
        <Droppable droppableId={status} key={status}>
          {provided => (
            <div className="column-wrap">
              <div className="column-head">
                <div className={'status-icon ' + icon}>
                  {icon === 'check' ? <Check size={11}/> : null}
                </div>
                <b>{title}</b>
                <span className="column-count">
                  {shown.filter(t => t.status === status).length}
                </span>
                <button className="icon-btn column-menu" onClick={() => notify(title + ' options')}>
                  <MoreHorizontal size={17}/>
                </button>
              </div>

              <div className="column" ref={provided.innerRef} {...provided.droppableProps}>
                {shown.filter(t => t.status === status).map((task, index) => (
                  <Draggable draggableId={task.id} index={index} key={task.id}>
                    {drag => (
                      <article
                        className="task-card"
                        ref={drag.innerRef}
                        {...drag.draggableProps}
                        {...drag.dragHandleProps}
                        onClick={() => setModal(task)}
                      >
                        <div className="task-card-top">
                          <span className={'priority ' + task.priority.toLowerCase()}>
                            <i/> {task.priority}
                          </span>
                          <button className="icon-btn card-more" onClick={e => {
                            e.stopPropagation();
                            setModal(task);
                          }}>
                            <MoreHorizontal size={16}/>
                          </button>
                        </div>
                        <h4>{task.title}</h4>
                        <p>{task.description}</p>
                        <div className="task-tags">
                          {task.tags.map(tag => <span key={tag}>{tag}</span>)}
                        </div>
                        <div className="task-card-foot">
                          <div className={'avatar card-avatar a' + names.indexOf(task.assignee)}>
                            {task.initials}
                          </div>
                          <span className="due"><CalendarDays size={12}/>{task.due}</span>
                          <span className="subtasks"><Check size={12}/>{task.check}</span>
                        </div>
                      </article>
                    )}
                  </Draggable>
                ))}
                {provided.placeholder}
                <button className="column-add" onClick={() => setModal({status})}>
                  <Plus size={15}/> Add task
                </button>
              </div>
            </div>
          )}
        </Droppable>
      ))}
    </div>
  </DragDropContext>
) : tab === 'List' ? (
  <div style={{overflowX: 'auto', padding: '16px'}}>
    <h3>All Tasks</h3>
    <table style={{width: '100%', borderCollapse: 'collapse', textAlign: 'left'}}>
      <thead>
        <tr>
          {['Task Name', 'Status', 'Priority', 'Assignee', 'Due Date'].map(heading => (
            <th key={heading} style={{padding: '14px', borderBottom: '1px solid #ddd'}}>
              {heading}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {shown.map(task => (
          <tr key={task.id} onClick={() => setModal(task)} style={{cursor: 'pointer'}}>
            <td style={{padding: '14px', borderBottom: '1px solid #eee'}}>
              <strong>{task.title}</strong>
              <div style={{fontSize: '12px', color: '#888'}}>{task.description}</div>
            </td>
            <td style={{padding: '14px', borderBottom: '1px solid #eee'}}>
              {({todo: 'To Do', progress: 'In Progress', done: 'Done'})[task.status]}
            </td>
            <td style={{padding: '14px', borderBottom: '1px solid #eee'}}>{task.priority}</td>
            <td style={{padding: '14px', borderBottom: '1px solid #eee'}}>{task.assignee || 'Unassigned'}</td>
            <td style={{padding: '14px', borderBottom: '1px solid #eee'}}>{task.due || 'Not set'}</td>
          </tr>
        ))}
      </tbody>
    </table>
    {shown.length === 0 && <p>No tasks found.</p>}
  </div>
) : tab === 'Timeline' ? (
  <div style={{padding: '20px'}}>
    <h3 style={{marginBottom: '20px'}}>Task Timeline</h3>
    {shown.length === 0 ? (
      <p>No tasks available.</p>
    ) : (
      [...shown]
        .sort((a, b) => new Date(a.due || '2099-12-31') - new Date(b.due || '2099-12-31'))
        .map(task => (
          <div
            key={task.id}
            onClick={() => setModal(task)}
            style={{
              display: 'grid',
              gridTemplateColumns: '120px 1fr',
              gap: '15px',
              padding: '15px',
              marginBottom: '10px',
              borderBottom: '1px solid #ddd',
              cursor: 'pointer'
            }}
          >
            <div><strong>{task.due || 'No due date'}</strong></div>
            <div>
              <strong>{task.title}</strong>
              <div style={{fontSize: '13px', color: '#888', marginTop: '5px'}}>
                {task.status === 'todo' ? 'To Do' :
                 task.status === 'progress' ? 'In Progress' : 'Done'}
                {' · '}
                {task.priority} Priority
                {' · '}
                {task.assignee || 'Unassigned'}
              </div>
            </div>
          </div>
        ))
    )}
  </div>
) : tab === 'Files' ? (
  <FilesView />
) : (
  <div className="empty-view">
    <div className="empty-icon"><SlidersHorizontal size={22}/></div>
    <b>{tab} view</b>
    <p>Your tasks are ready to explore.</p>
    <button onClick={() => setTab('Board')}>Back to board</button>
  </div>
)}

 <div className="board-footer"><span><span className="green-dot"/> All changes saved</span><span>Last updated just now</span></div></section>
 <div className="bottom-row"><div className="activity-card"><div className="card-heading"><div><h3>Task activity</h3><p>A look at your team’s progress over time</p></div><button className="select-period" onClick={()=>notify('Showing the last 7 days')}>Last 7 days <ChevronDown size={14}/></button></div><div className="chart-legend"><span><i/> Tasks completed</span><b>{stats.done}<small> this week</small></b></div><div className="chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={[{day:'Mon',tasks:2},{day:'Tue',tasks:3},{day:'Wed',tasks:2},{day:'Thu',tasks:5},{day:'Fri',tasks:4},{day:'Sat',tasks:6},{day:'Sun',tasks:stats.done}]} margin={{top:8,right:5,left:-25,bottom:0}}><defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#8775e8" stopOpacity={.2}/><stop offset="100%" stopColor="#8775e8" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#f0f1f5" vertical={false}/><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{fill:'#9b9eae',fontSize:11}} dy={9}/><Tooltip/><Area type="monotone" dataKey="tasks" stroke="#8170dd" strokeWidth={2.5} fill="url(#fill)"/></AreaChart></ResponsiveContainer></div></div><div className="team-card"><div className="card-heading"><div><h3>Team workload</h3><p>Tasks by team member</p></div><button className="icon-btn" onClick={()=>notify('Team workload options')}><MoreHorizontal size={18}/></button></div><div className="assignee-chart"><div className="donut"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={names.map(n=>({name:n,value:tasks.filter(t=>t.assignee===n).length}))} dataKey="value" nameKey="name" innerRadius={23} outerRadius={34} paddingAngle={3}>{["#8876e7","#78b59c","#e7a377","#78a0d0"].map((color,i)=><Cell key={i} fill={color}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer></div><div className="assignee-legend">{names.map((n,i)=><span key={n}><i style={{background:["#8876e7","#78b59c","#e7a377","#78a0d0"][i]}}/>{n}<b>{tasks.filter(t=>t.assignee===n).length}</b></span>)}</div></div><div className="team-list">{names.map((n,i)=>{const c=tasks.filter(t=>t.assignee===n&&t.status!=='done').length;return <div className="team-row" key={n}><div className={'avatar team-avatar a'+i}>{initials[n]}</div><span className="team-name">{n}</span><div className="mini-track"><i style={{width:(c*18+15)+'%'}}/></div><b>{c}</b></div>})}</div><button className="view-team" onClick={()=>setTab('Team')}>View team <ChevronRight size={14}/></button></div></div>
 <footer className="footer"><span>© 2025 Orbit Workspace</span><span><button onClick={()=>notify('Help center opened')}>Help center</button><span className="footer-dot">·</span><button onClick={()=>notify('Keyboard shortcuts: ⌘ K to search')}>Keyboard shortcuts</button><span className="footer-dot">·</span><span>Made for good work <span className="heart">♥</span></span></span></footer></div></main>
 {modal&&<TaskModal task={modal.id?modal:null} close={()=>setModal(null)} save={saveTask} remove={async id => {
  const token = sessionStorage.getItem('orbit-token');

  try {
    const response = await fetch(`http://localhost:4000/api/tasks/${id}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    if (!response.ok) throw new Error('Delete failed');

    dispatch(slice.actions.remove(id));
    setModal(null);
    notify('Task deleted from database');
  } catch (error) {
    console.error(error);
    notify('Could not delete task');
  }
}}/>}{toast&&<div className="toast"><Check size={15}/>{toast}</div>}</div>}

function TaskModal({task, close, save, remove, onDetailsUpdate}) {
  const [title, setTitle] = useState(task?.title || '');
  const [description, setDescription] = useState(task?.description || '');
  const [status, setStatus] = useState(task?.status || 'todo');
  const [priority, setPriority] = useState(task?.priority || 'Medium');
  const [assignee, setAssignee] = useState(task?.assignee || names[0]);
  const [due, setDue] = useState(task?.due || 'Dec 12');

  const [subtasks, setSubtasks] = useState(task?.subtasks || []);
  const [comments, setComments] = useState(task?.comments || []);
  const [subtaskTitle, setSubtaskTitle] = useState('');
  const [commentText, setCommentText] = useState('');

  const [detailsError, setDetailsError] = useState('');

  useEffect(() => {
    setSubtasks(task?.subtasks || []);
    setComments(task?.comments || []);
  }, [task?.id]);

  async function addSubtask() {
    if (!subtaskTitle.trim() || !task?.id) return;

    try {
      const response = await fetch(
        `http://localhost:4000/api/tasks/${task.id}/subtasks`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer ' + sessionStorage.getItem('orbit-token')
          },
          body: JSON.stringify({title: subtaskTitle.trim()})
        }
      );

      if (!response.ok) throw new Error('Could not add subtask');

      const item = await response.json();
      const updated = [...subtasks, item];

      setSubtasks(updated);
      onDetailsUpdate({...task, subtasks: updated});
      setSubtaskTitle('');
      setDetailsError('');
    } catch (error) {
      console.error(error);
      setDetailsError('Could not save subtask');
    }
  }

  async function addComment() {
    if (!commentText.trim() || !task?.id) return;

    try {
      const response = await fetch(
        `http://localhost:4000/api/tasks/${task.id}/comments`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer ' + sessionStorage.getItem('orbit-token')
          },
          body: JSON.stringify({content: commentText.trim()})
        }
      );

      if (!response.ok) throw new Error('Could not add comment');

      const item = await response.json();
      const updated = [...comments, item];

      setComments(updated);
      onDetailsUpdate({...task, comments: updated});
      setCommentText('');
      setDetailsError('');
    } catch (error) {
      console.error(error);
      setDetailsError('Could not post comment');
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && close()}>
      <div className="modal">
        <div className="modal-head">
          <div>
            <span className="eyebrow">WEBSITE REDESIGN</span>
            <h2>{task ? 'Edit task' : 'Create a task'}</h2>
          </div>
          <button className="icon-btn" onClick={close}><X size={18}/></button>
        </div>

        <label>
          Task name
          <input autoFocus value={title} onChange={e => setTitle(e.target.value)} placeholder="What needs to get done?"/>
        </label>

        <label>
          Description
          <textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Add a little more detail..." rows="3"/>
        </label>

        <div className="modal-grid">
          <label>
            Status
            <select value={status} onChange={e => setStatus(e.target.value)}>
              <option value="todo">To do</option>
              <option value="progress">In progress</option>
              <option value="done">Done</option>
            </select>
          </label>
          <label>
            Priority
            <select value={priority} onChange={e => setPriority(e.target.value)}>
              <option>Low</option>
              <option>Medium</option>
              <option>High</option>
            </select>
          </label>
        </div>

        <div className="modal-grid">
          <label>
            Assignee
            <select value={assignee} onChange={e => setAssignee(e.target.value)}>
              {names.map(n => <option key={n}>{n}</option>)}
            </select>
          </label>
          <label>
            Due date
            <input value={due} onChange={e => setDue(e.target.value)} placeholder="Dec 12"/>
          </label>
        </div>

        {task && (
          <>
            <hr/>
            <h3>Subtasks</h3>

            {subtasks.map(item => (
              <div key={item.id}>
                {item.isCompleted ? '☑' : '☐'} {item.title}
              </div>
            ))}

            <div className="modal-grid">
              <input
                value={subtaskTitle}
                onChange={e => setSubtaskTitle(e.target.value)}
                placeholder="Enter a subtask"
              />
              <button type="button" onClick={addSubtask}>Add Subtask</button>
            </div>

            <hr/>
            <h3>Comments</h3>

            {comments.map(item => (
              <div key={item.id}>
                <b>{item.user?.name || 'User'}</b>
                <p>{item.content}</p>
                <small>{item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}</small>
              </div>
            ))}

            <label>
              Write a comment
              <textarea
                value={commentText}
                onChange={e => setCommentText(e.target.value)}
                placeholder="Write your comment..."
                rows="2"
              />
            </label>

            <button type="button" onClick={addComment}>Post Comment</button>

            {detailsError && <p>{detailsError}</p>}
          </>
        )}

        <div className="modal-actions">
          {task && <button className="delete-btn" onClick={() => remove(task.id)}>Delete task</button>}
          <span/>
          <button className="cancel-btn" onClick={close}>Cancel</button>
          <button
            className="save-btn"
            disabled={!title.trim()}
            onClick={() => save({
              ...(task || {}),
              id: task?.id || nanoid(),
              title: title.trim(),
              description,
              status,
              priority,
              assignee,
              initials: initials[assignee],
              due,
              color: task?.color || 'lavender',
              tags: task?.tags || ['New'],
              check: task?.check || '0/0'
            })}
          >
            {task ? 'Save changes' : 'Create task'}
          </button>
        </div>
      </div>
    </div>
  );
}

function AuthGate() {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);

  const api = import.meta.env.VITE_API_URL || 'http://localhost:4000';

  useEffect(() => {
    const token = sessionStorage.getItem('orbit-token');
    const workspaceId = sessionStorage.getItem('orbit-workspace');

    if (token && workspaceId) {
      setReady(true);
    }
  }, []);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const endpoint = mode === 'login' ? 'login' : 'register';

      const response = await fetch(`${api}/api/auth/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, name })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Authentication failed');
      }

      sessionStorage.setItem('orbit-token', data.token);

      const workspaceResponse = await fetch(`${api}/api/workspaces`, {
        headers: { Authorization: `Bearer ${data.token}` }
      });

      if (!workspaceResponse.ok) {
        throw new Error('Could not load your workspaces');
      }

      const workspaces = await workspaceResponse.json();
      let workspace = workspaces[0];

      if (!workspace) {
        const createResponse = await fetch(`${api}/api/workspaces`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${data.token}`
          },
          body: JSON.stringify({ name: 'My workspace' })
        });

        if (!createResponse.ok) {
          throw new Error('Could not create your workspace');
        }

        workspace = await createResponse.json();
      }

      sessionStorage.setItem('orbit-workspace', workspace.id);
      setReady(true);
    } catch (err) {
      setError(err.message);
      sessionStorage.removeItem('orbit-token');
      sessionStorage.removeItem('orbit-workspace');
    } finally {
      setLoading(false);
    }
  }

  if (ready) return <App />;

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <div className="auth-brand">
          <div className="brandmark"><Sparkles size={17}/></div>
          <span>orbit</span>
        </div>

        <h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
        <p className="auth-subtitle">
          {mode === 'login'
            ? 'Sign in to continue to your workspace.'
            : 'Get started with your own workspace.'}
        </p>

        {mode === 'signup' && (
          <label>
            Full name
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Enter your name"
              required
            />
          </label>
        )}

        <label>
          Email address
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="Enter your email"
            required
          />
        </label>

        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Enter your password"
            minLength={8}
            required
          />
        </label>

        {error && <p className="auth-error">{error}</p>}

        <button className="auth-submit" disabled={loading}>
          {loading ? 'Please wait...' : mode === 'login' ? 'Login' : 'Sign up'}
        </button>

        <p className="auth-switch">
          {mode === 'login' ? "Don't have an account?" : 'Already have an account?'}
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'signup' : 'login');
              setError('');
            }}
          >
            {mode === 'login' ? 'Sign up' : 'Login'}
          </button>
        </p>
      </form>
    </div>
  );
}

function MountColumns(){return null}
function Root(){return <Provider store={store}><AuthGate/></Provider>};
createRoot(document.getElementById('root')).render(<Root/>);




