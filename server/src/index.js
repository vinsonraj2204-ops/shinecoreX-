import { createServer } from 'http'
import { Server as SocketIOServer } from 'socket.io'
import app from './app.js'
import { attachSocketIO } from './realEstate.js'

const port = Number(process.env.PORT || 4000)
const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

const httpServer = createServer(app)
const io = new SocketIOServer(httpServer, {
  cors: {
    origin: allowedOrigins,
    credentials: true,
  },
  transports: ['websocket', 'polling'],
})

// All authenticated CRM staff join the 'crm-staff' room for broadcast notifications.
const CRM_STAFF_SECRET = process.env.CRM_STAFF_SOCKET_SECRET || process.env.JWT_SECRET || ''
io.on('connection', (socket) => {
  const token = socket.handshake.auth?.token || socket.handshake.query?.token || ''
  if (token && token === CRM_STAFF_SECRET) {
    socket.join('crm-staff')
    console.info(`[socket.io] Staff socket connected: ${socket.id}`)
  }
  socket.on('disconnect', () => {
    console.info(`[socket.io] Socket disconnected: ${socket.id}`)
  })
})

attachSocketIO(io)

httpServer.listen(port, () => {
  console.log(`shinecoreX API + Socket.IO listening on port ${port}`)
})
