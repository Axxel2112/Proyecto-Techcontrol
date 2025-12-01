
const jwt = require('jsonwebtoken');
const pool = require('../db');

module.exports = function(role) {
    return async function(req, res, next) {
        const authHeader = req.header('Authorization');
        if (!authHeader) {
            return res.status(401).json({ message: 'No hay token, permiso denegado.' });
        }
        
        const token = authHeader.split(' ')[1];
        if (!token) {
            return res.status(401).json({ message: 'Formato de token inválido.' });
        }

        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            
            req.user = decoded; 
            if (role && req.user.role !== role) {
                return res.status(403).json({ message: 'No tienes permiso para este recurso.' });
            }

            next();

        } catch (error) {
            console.error("Error de autenticación:", error.message);
            res.status(401).json({ message: 'Token no es válido.' });
        }
    };
};