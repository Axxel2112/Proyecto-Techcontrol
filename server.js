const express = require('express');
const cors = require('cors');
require('dotenv').config();
const path = require('path');
const http = require('http'); 
const { Server } = require("socket.io"); 
const authMiddleware = require('./middleware/authMiddleware'); 
const { initPresenceService } = require('./services/Estado-conexion.js'); 


const app = express();
const server = http.createServer(app); 

const io = new Server(server, {
    cors: {
        origin: "*", 
        methods: ["GET", "POST"]
    }
});

app.set('socketio', io);
initPresenceService(io);

const PORT = process.env.PORT || 3000;

app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json()); 

app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use((req, res, next) => {
  console.log(`--> Petición Recibida: ${req.method} en la ruta ${req.url}`);
  next();
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/employees', require('./routes/employees'));
app.use('/api/equipments', require('./routes/equipments'));
app.use('/api/assignments', require('./routes/assignments'));
app.use('/api/problems', require('./routes/problems'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/users', require('./routes/users'));
app.use('/api/activos-internos', require('./routes/activosInternos'));
app.use('/api/asignaciones-internas', require('./routes/asignacionesInternas'));
app.use('/api/check', require('./routes/detector_user'));
app.use('/api/perfil', require('./routes/perfil'));
app.use('/api/settings', require('./routes/settings'));

app.use('/api/movements', authMiddleware(), require('./routes/movements'));

app.get('*', (req, res, next) => {
  if (req.url.startsWith('/api/')) { return next(); }
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

server.listen(PORT, async () => {
  console.log(`----------------------------------------------------`);
  console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
  console.log(`✅ JSON activado correctamente.`);
  console.log(`----------------------------------------------------`);
});