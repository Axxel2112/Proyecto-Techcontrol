
const onlineUsers = new Map();

const disconnectTimers = new Map();

function initPresenceService(io) {
    
    io.on('connection', (socket) => {

        socket.on('userLoggedIn', (data) => {
            const { userId } = data;
            if (!userId) return;
            if (disconnectTimers.has(userId)) {
                clearTimeout(disconnectTimers.get(userId));
                disconnectTimers.delete(userId);
        
            }
            
        
            let userSockets = onlineUsers.get(userId) || new Set();
            
            
            const isFirstConnection = userSockets.size === 0;
            
            userSockets.add(socket.id);
            onlineUsers.set(userId, userSockets);

            
            if (isFirstConnection) {
                console.log(`✅ Usuario ${userId} se ha identificado.`);
                broadcastPresence(io);
            }
        });

        socket.on('disconnect', () => {
            let userIdToDisconnect = null;

            for (let [userId, userSockets] of onlineUsers.entries()) {
                if (userSockets.has(socket.id)) {
                    userIdToDisconnect = userId;
                    userSockets.delete(socket.id);
                    break;
                }
            }
            
            if (userIdToDisconnect) {
                const remainingSockets = onlineUsers.get(userIdToDisconnect);
                
                if (remainingSockets.size === 0) {
                
                    const timer = setTimeout(() => {
                
                        const socketsNow = onlineUsers.get(userIdToDisconnect);
                        
                        if (socketsNow && socketsNow.size === 0) {
                        
                            onlineUsers.delete(userIdToDisconnect);
                            disconnectTimers.delete(userIdToDisconnect);
                            
                         -
                            console.log(`❌ Usuario ${userIdToDisconnect} desconectado (Cierre de sesión real).`);
                            broadcastPresence(io);
                        }
                    }, 3000);

                    disconnectTimers.set(userIdToDisconnect, timer);
                }
            }
        });
    });
}

function broadcastPresence(io) {
    const onlineUserIds = Array.from(onlineUsers.keys());
    console.log("Usuarios en línea (actualizado):", onlineUserIds);
    io.emit('presenceUpdate', onlineUserIds);
}

function forceDisconnectUser(io, userId) {
    if (onlineUsers.has(userId)) {
        const userSockets = onlineUsers.get(userId);
        
        userSockets.forEach(socketId => {
            const socket = io.sockets.sockets.get(socketId);
            if (socket) socket.disconnect(true);
        });
        
        onlineUsers.delete(userId);
        
        if (disconnectTimers.has(userId)) {
            clearTimeout(disconnectTimers.get(userId));
            disconnectTimers.delete(userId);
        }
        
        console.log(`❌ Usuario ${userId} desconectado (Forzado).`);
        broadcastPresence(io);
    }
}

module.exports = { 
    initPresenceService, 
    forceDisconnectUser 
};