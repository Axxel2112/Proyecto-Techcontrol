const express = require('express');
const router = express.Router();
const pool = require('../db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');


const authMiddleware = require('../middleware/authMiddleware');
const { 
    sendWelcomeEmail, 
    sendResetPasswordEmail, 
    sendPasswordChangedNotificationEmail 
} = require('../services/emailService');

const { forceDisconnectUser } = require('../services/Estado-conexion.js'); 

router.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ message: 'Usuario y contraseña son requeridos.' });
        }

        const connection = await pool.getConnection();
        const [rows] = await connection.query('SELECT * FROM usuarios WHERE nombre_usuario = ?', [username]);
        
        if (rows.length === 0) {
            connection.release();
            return res.status(401).json({ message: 'Usuario o contraseña incorrectos.' });
        }

        const user = rows[0];

        const isMatch = await bcrypt.compare(password, user.contrasena);

        if (!isMatch) {
            connection.release();
            return res.status(401).json({ message: 'Usuario o contraseña incorrectos.' });
        }
        
        connection.release();

    
        const payload = {
            id: user.id_usuario,
            role: user.rol,
            name: user.nombre_completo
        };

        const token = jwt.sign(
            payload, 
            process.env.JWT_SECRET, 
            { expiresIn: '8h' }
        );

       
        res.status(200).json({
            message: "Login exitoso",
            token: token,
            user: {
                name: user.nombre_completo,
                email: user.email,
                role: user.rol
            }
        });

    } catch (error) {
        console.error("Error en POST /api/auth/login:", error);
        res.status(500).json({ message: "Error interno del servidor.", error: error.message });
    }
});


router.post('/change-password', authMiddleware(), async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;
        const userId = req.user.id; 

        if (!currentPassword || !newPassword) {
            return res.status(400).json({ message: 'Ambos campos son requeridos.' });
        }

        const connection = await pool.getConnection();
        const [rows] = await connection.query('SELECT contrasena, email, nombre_completo FROM usuarios WHERE id_usuario = ?', [userId]);
        
        if (rows.length === 0) {
            connection.release();
            return res.status(404).json({ message: 'Usuario no encontrado.' });
        }

        const user = rows[0];

       
        const isMatch = await bcrypt.compare(currentPassword, user.contrasena);
        if (!isMatch) {
            connection.release();
            return res.status(401).json({ message: 'La contraseña actual es incorrecta.' });
        }

       
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(newPassword, salt);

   
        await connection.query('UPDATE usuarios SET contrasena = ? WHERE id_usuario = ?', [hashedPassword, userId]);
        connection.release();

        
        try {
            await sendPasswordChangedNotificationEmail(user.email, user.nombre_completo);
        } catch (emailError) {
            console.error('La contraseña se cambió, pero el email de notificación falló:', emailError);
        }

        res.status(200).json({ message: 'Contraseña actualizada exitosamente.' });

    } catch (error) {
        console.error("Error en POST /api/auth/change-password:", error);
        res.status(500).json({ message: "Error interno del servidor.", error: error.message });
    }
});



router.post('/forgot-password', async (req, res) => {
    try {
        const { email } = req.body;
        if (!email) {
            return res.status(400).json({ message: 'El email es requerido.' });
        }

        const connection = await pool.getConnection();
        const [rows] = await connection.query('SELECT * FROM usuarios WHERE email = ?', [email]);
        connection.release();

        if (rows.length === 0) {
            return res.status(200).json({ message: 'Si el email existe, se enviará un enlace de reseteo.' });
        }

        const user = rows[0];

        const payload = { id: user.id_usuario, email: user.email };
        const resetToken = jwt.sign(
            payload, 
            process.env.JWT_SECRET,
            { expiresIn: '15m' }
        );

        const resetLink = `http://localhost:3000/reset-password.html?token=${resetToken}`;
        await sendResetPasswordEmail(user.email, user.nombre_completo, resetLink);

        res.status(200).json({ message: 'Si el email existe, se enviará un enlace de reseteo.' });

    } catch (error) {
        console.error("Error en POST /api/auth/forgot-password:", error);
        res.status(500).json({ message: "Error interno del servidor." });
    }
});



router.post('/reset-password', async (req, res) => {
    try {
        const { token, newPassword } = req.body;
        if (!token || !newPassword) {
            return res.status(400).json({ message: 'El token y la nueva contraseña son requeridos.' });
        }

        let decoded;
        try {
            decoded = jwt.verify(token, process.env.JWT_SECRET);
        } catch (jwtError) {
            return res.status(401).json({ message: 'Token inválido o expirado. Por favor, solicita un nuevo enlace.' });
        }
        
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(newPassword, salt);

        const connection = await pool.getConnection();
        await connection.query('UPDATE usuarios SET contrasena = ? WHERE id_usuario = ?', [hashedPassword, decoded.id]);
        connection.release();

        res.status(200).json({ message: 'Contraseña actualizada exitosamente. Ya puedes iniciar sesión.' });

    } catch (error) {
        console.error("Error en POST /api/auth/reset-password:", error);
        res.status(500).json({ message: "Error interno del servidor." });
    }
});


module.exports = router;