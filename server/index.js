require('dotenv').config();
const express=require('express'); const http=require('http'); const cors=require('cors'); const bcrypt=require('bcryptjs'); const jwt=require('jsonwebtoken'); const {Server}=require('socket.io'); const {PrismaClient}=require('@prisma/client');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const prisma=new PrismaClient(); const app=express(); const server=http.createServer(app);
const uploadDir = path.join(__dirname, 'uploads');

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + '-' + require('crypto').randomUUID();
    cb(null, uniqueName + path.extname(file.originalname).toLowerCase());
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = [
      '.pdf', '.doc', '.docx', '.txt',
      '.png', '.jpg', '.jpeg',
      '.xls', '.xlsx', '.ppt', '.pptx'
    ];

    const ext = path.extname(file.originalname).toLowerCase();

    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('File type not allowed'));
    }
  }
});
const io=new Server(server,{cors:{origin:process.env.CLIENT_ORIGIN||'http://localhost:5173'}});
app.use(cors({origin:process.env.CLIENT_ORIGIN||'http://localhost:5173'})); app.use(express.json());
const tokenFor=u=>jwt.sign({sub:u.id,email:u.email},process.env.JWT_SECRET,{expiresIn:'7d'});
function auth(req,res,next){try{const value=req.headers.authorization||'';if(!value.startsWith('Bearer '))throw Error();req.user=jwt.verify(value.slice(7),process.env.JWT_SECRET);next()}catch{return res.status(401).json({error:'Valid bearer token required'})}}
async function member(req,res,next){const m=await prisma.membership.findUnique({where:{userId_workspaceId:{userId:req.user.sub,workspaceId:req.params.id||req.body.workspaceId}}});if(!m)return res.status(403).json({error:'Workspace access denied'});req.membership=m;next()}
async function taskAccess(req,res,next){const task=await prisma.task.findUnique({where:{id:req.params.id}});if(!task)return res.status(404).json({error:'Task not found'});const m=await prisma.membership.findUnique({where:{userId_workspaceId:{userId:req.user.sub,workspaceId:task.workspaceId}}});if(!m)return res.status(403).json({error:'Workspace access denied'});req.task=task;req.membership=m;next()}
app.post('/api/auth/register',async(req,res)=>{try{const {email,password,name}=req.body;if(!email||!password||!name||password.length<8)return res.status(400).json({error:'Name, email, and password (8+ characters) are required'});const passwordHash=await bcrypt.hash(password,12);const user=await prisma.user.create({data:{email:email.toLowerCase(),name,passwordHash}});return res.status(201).json({token:tokenFor(user),user:{id:user.id,email:user.email,name:user.name}})}catch(e){return res.status(e.code==='P2002'?409:500).json({error:e.code==='P2002'?'Email already registered':'Registration failed'})}});
app.post('/api/auth/login',async(req,res)=>{const user=await prisma.user.findUnique({where:{email:String(req.body.email||'').toLowerCase()}});if(!user||!await bcrypt.compare(req.body.password||'',user.passwordHash))return res.status(401).json({error:'Invalid email or password'});res.json({token:tokenFor(user),user:{id:user.id,email:user.email,name:user.name}})});
app.get('/api/workspaces', auth, async (req, res) => {
  try {
    const workspaces = await prisma.workspace.findMany({
      where: {
        members: {
          some: {
            userId: req.user.sub
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    res.json(workspaces);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not load workspaces' });
  }
});
app.post('/api/workspaces',auth,async(req,res)=>{const ws=await prisma.workspace.create({data:{name:req.body.name||'My workspace',ownerId:req.user.sub,members:{create:{userId:req.user.sub,role:'ADMIN'}}}});res.status(201).json(ws)});
app.get('/api/workspaces', auth, async (req, res) => {
  try {
    const workspaces = await prisma.workspace.findMany({
      where: {
        members: {
          some: {
            userId: req.user.sub
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    res.json(workspaces);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not load workspaces' });
  }
});
app.post('/api/workspaces/:id/invites',auth,member,async(req,res)=>{if(req.membership.role!=='ADMIN')return res.status(403).json({error:'Admin role required'});const user=await prisma.user.findUnique({where:{email:String(req.body.email||'').toLowerCase()}});if(!user)return res.status(404).json({error:'Register this user before inviting'});const m=await prisma.membership.upsert({where:{userId_workspaceId:{userId:user.id,workspaceId:req.params.id}},create:{userId:user.id,workspaceId:req.params.id,role:req.body.role==='ADMIN'?'ADMIN':'MEMBER'},update:{role:req.body.role==='ADMIN'?'ADMIN':'MEMBER'}});res.status(201).json(m)});
app.get('/api/workspaces/:id/tasks',auth,member,async(req,res)=>res.json(await prisma.task.findMany({where:{workspaceId:req.params.id},include:{subtasks:true,comments:{include:{user:{select:{id:true,name:true}}}},},orderBy:[{status:'asc'},{order:'asc'}]})));
app.post('/api/tasks',auth,async(req,res)=>{const {workspaceId,title}=req.body;const m=await prisma.membership.findUnique({where:{userId_workspaceId:{userId:req.user.sub,workspaceId}}});if(!m)return res.status(403).json({error:'Workspace access denied'});const task=await prisma.task.create({data:{workspaceId,title,description:req.body.description||'',status:req.body.status||'PENDING',priority:req.body.priority||'MEDIUM',dueDate:req.body.dueDate?new Date(req.body.dueDate):null,assigneeId:req.body.assigneeId||null,order:req.body.order||0}});io.to(workspaceId).emit('task_created',task);res.status(201).json(task)});
app.put('/api/tasks/:id', auth, taskAccess, async (req, res) => {
  try {
    const data = {};

    for (const key of ['title', 'description', 'status', 'priority', 'order', 'assigneeId']) {
      if (req.body[key] !== undefined) data[key] = req.body[key];
    }

    if (req.body.dueDate !== undefined) {
      data.dueDate = req.body.dueDate ? new Date(req.body.dueDate) : null;
    }

    const task = await prisma.$transaction(async (tx) => {
      // Lock this workspace so simultaneous moves happen one at a time.
      await tx.$queryRaw`
        SELECT "id" FROM "Workspace"
        WHERE "id" = ${req.task.workspaceId}
        FOR UPDATE
      `;

      // Read the latest task data after acquiring the lock.
      const current = await tx.task.findUnique({
        where: { id: req.params.id }
      });

      if (!current) return null;

      const targetStatus = data.status ?? current.status;
      const moving = req.body.status !== undefined || req.body.order !== undefined;

      if (!moving) {
        return tx.task.update({
          where: { id: req.params.id },
          data
        });
      }

      const updated = await tx.task.update({
        where: { id: req.params.id },
        data: { ...data, status: targetStatus }
      });

      // Close the gap in the old column if the task changed columns.
      if (current.status !== targetStatus) {
        const oldTasks = await tx.task.findMany({
          where: {
            workspaceId: current.workspaceId,
            status: current.status
          },
          orderBy: [{ order: 'asc' }, { id: 'asc' }]
        });

        for (let i = 0; i < oldTasks.length; i++) {
          await tx.task.update({
            where: { id: oldTasks[i].id },
            data: { order: i }
          });
        }
      }

      // Rebuild the destination column with unique sequential order values.
      const targetTasks = await tx.task.findMany({
        where: {
          workspaceId: current.workspaceId,
          status: targetStatus,
          NOT: { id: updated.id }
        },
        orderBy: [{ order: 'asc' }, { id: 'asc' }]
      });

      const requestedOrder = Number(data.order ?? targetTasks.length);
      const index = Number.isFinite(requestedOrder)
        ? Math.max(0, Math.min(Math.trunc(requestedOrder), targetTasks.length))
        : targetTasks.length;

      targetTasks.splice(index, 0, updated);

      for (let i = 0; i < targetTasks.length; i++) {
        await tx.task.update({
          where: { id: targetTasks[i].id },
          data: { order: i }
        });
      }

      return tx.task.findUnique({
        where: { id: updated.id }
      });
    });

    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    io.to(task.workspaceId).emit('task_updated', task);
    res.json(task);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not update task' });
  }
});
app.delete('/api/tasks/:id',auth,taskAccess,async(req,res)=>{if(req.membership.role!=='ADMIN'&&req.task.assigneeId&&req.task.assigneeId!==req.user.sub)return res.status(403).json({error:'Cannot delete another member’s task'});await prisma.task.delete({where:{id:req.params.id}});io.to(req.task.workspaceId).emit('task_deleted',{id:req.params.id});res.status(204).end()});
app.post('/api/tasks/:id/subtasks',auth,taskAccess,async(req,res)=>{const item=await prisma.subtask.create({data:{taskId:req.params.id,title:req.body.title}});res.status(201).json(item)});
app.post('/api/tasks/:id/comments',auth,taskAccess,async(req,res)=>{const item=await prisma.comment.create({data:{taskId:req.params.id,userId:req.user.sub,content:req.body.content},include:{user:{select:{id:true,name:true}}}});io.to(req.task.workspaceId).emit('comment_created',item);res.status(201).json(item)});
app.get('/api/workspaces/:id/analytics', auth, member, async (req, res) => {
  try {
    const tasks = await prisma.task.findMany({
      where: { workspaceId: req.params.id },
      select: {
        status: true,
        assigneeId: true,
        createdAt: true,
        updatedAt: true,
        dueDate: true
      }
    });

    const now = new Date();

    // Start of today's date in UTC.
    const todayUtc = new Date(Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate()
    ));

    const completedByDay = {};
    const byAssignee = {};

    for (const task of tasks) {
      if (task.status === 'DONE') {
        const day = task.updatedAt.toISOString().slice(0, 10);
        completedByDay[day] = (completedByDay[day] || 0) + 1;
      }

      const who = task.assigneeId || 'Unassigned';
      byAssignee[who] = (byAssignee[who] || 0) + 1;
    }

    res.json({
      total: tasks.length,
      completed: tasks.filter(t => t.status === 'DONE').length,
      pending: tasks.filter(t => t.status === 'PENDING').length,
      processing: tasks.filter(t => t.status === 'PROCESSING').length,

      // Ignore completed tasks and tasks due today.
      overdue: tasks.filter(t =>
        t.status !== 'DONE' &&
        t.dueDate &&
        t.dueDate < todayUtc
      ).length,

      completedByDay: Object.entries(completedByDay).map(([date, count]) => ({
        date,
        count
      })),

      byAssignee: Object.entries(byAssignee).map(([assignee, count]) => ({
        assignee,
        count
      }))
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not load analytics' });
  }
});
io.use((socket,next)=>{try{const token=socket.handshake.auth?.token;socket.user=jwt.verify(token,process.env.JWT_SECRET);next()}catch{next(new Error('Unauthorized'))}});
io.on('connection',socket=>{socket.on('join_workspace',async id=>{const m=await prisma.membership.findUnique({where:{userId_workspaceId:{userId:socket.user.sub,workspaceId:id}}});if(m)socket.join(id)})});
app.post('/api/workspaces/:id/files', auth, member, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please select a file' });
    }

    const savedFile = await prisma.file.create({
      data: {
        fileName: req.file.originalname,
        storedName: req.file.filename,
        filePath: req.file.filename,
        mimeType: req.file.mimetype,
        size: req.file.size,
        workspaceId: req.params.id,
        uploadedBy: req.user.sub
      }
    });
    res.status(201).json(savedFile);
  } catch (error) {
    if (req.file) {
      fs.unlink(req.file.path, () => {});
    }
    console.error(error);
    res.status(500).json({ error: 'File upload failed' });
  }
});
// Get all files in a workspace
app.get('/api/workspaces/:id/files', auth, member, async (req, res) => {
  try {
    const files = await prisma.file.findMany({
      where: { workspaceId: req.params.id },
      include: {
        uploader: {
          select: { id: true, name: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json(files);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not load files' });
  }
});
// Download a file
app.get('/api/files/:id/download', auth, async (req, res) => {
  try {
    const file = await prisma.file.findUnique({
      where: { id: req.params.id }
    });

    if (!file) {
      return res.status(404).json({ error: 'File not found' });
    }

    const membership = await prisma.membership.findUnique({
      where: {
        userId_workspaceId: {
          userId: req.user.sub,
          workspaceId: file.workspaceId
        }
      }
    });

    if (!membership) {
      return res.status(403).json({ error: 'Workspace access denied' });
    }

    const safeName = path.basename(file.storedName);
    const filePath = path.join(uploadDir, safeName);

    res.download(filePath, file.fileName, error => {
      if (error && !res.headersSent) {
        res.status(404).json({ error: 'File not found on server' });
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Download failed' });
  }
});
app.get('/api/health',(req,res)=>res.json({ok:true}));
const port=process.env.PORT||4000;
server.listen(port,()=>console.log(`Orbit API listening on ${port}`));
