const express = require('express');
const router = express.Router();
const pool = require('../db');
const bcrypt = require('bcryptjs');
const { sendWelcomeEmail } = require('../services/emailService');
const authMiddleware = require('../middleware/authMiddleware');
const isAdmin = authMiddleware('Administrador');

router.get('/', isAdmin, async (req, res) => {
    try {
        const connection = await pool.getConnection();
        const [rows] = await connection.query("SELECT id_usuario, nombre_usuario, email, nombre_completo, rol FROM usuarios");
        connection.release();
        res.status(200).json(rows);
    } catch (error) {
        console.error("Error en GET /api/users:", error);
        res.status(500).json({ message: "Error en el servidor.", error: error.message });
    }
});

router.get('/:id', isAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const connection = await pool.getConnection();
        const [rows] = await connection.query("SELECT id_usuario, nombre_usuario, email, nombre_completo, rol FROM usuarios WHERE id_usuario = ?", [id]);
        connection.release();
        
        if (rows.length > 0) {
            res.status(200).json(rows[0]);
        } else {
            res.status(404).json({ message: "Usuario no encontrado." });
        }
    } catch (error) {
        console.error(`Error en GET /api/users/${req.params.id}:`, error);
        res.status(500).json({ message: "Error en el servidor.", error: error.message });
    }
});

router.post('/', isAdmin, async (req, res) => {
    try {
        const { username, email, password, role } = req.body;
        const name = req.body.name || username; 

        if (!username || !email || !password || !name || !role) {
            return res.status(400).json({ message: 'Todos los campos son requeridos.' });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const newUser = {
            nombre_usuario: username,
            email: email,
            nombre_completo: name,
            contrasena: hashedPassword,
            rol: role
        };

        const connection = await pool.getConnection();
        const [result] = await connection.query("INSERT INTO usuarios SET ?", [newUser]);
        connection.release();

        try {
            await sendWelcomeEmail(email, name, username, password);
        } catch (emailError) {
            console.error('El usuario se creó, pero el email de bienvenida falló:', emailError);
        }

        res.status(201).json({ message: 'Usuario creado exitosamente', id: result.insertId });
    } catch (error) {
        console.error("Error en POST /api/users:", error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Error: El nombre de usuario o email ya existe.' });
        }
        res.status(500).json({ message: "Error al crear el usuario.", error: error.message });
    }
});

router.put('/:id', isAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const { username, email, role } = req.body;
        const name = req.body.name || username;

        if (!username || !email || !name || !role) {
            return res.status(400).json({ message: 'Todos los campos son requeridos.' });
        }

        const updatedUser = {
            nombre_usuario: username,
            email: email,
            nombre_completo: name,
            rol: role
        };

        const connection = await pool.getConnection();
        const [result] = await connection.query("UPDATE usuarios SET ? WHERE id_usuario = ?", [updatedUser, id]);
        connection.release();

        if (result.affectedRows > 0) {
            res.status(200).json({ message: "Usuario actualizado exitosamente." });
        } else {
            res.status(404).json({ message: "Usuario no encontrado." });
        }
    } catch (error) {
        console.error(`Error en PUT /api/users/${req.params.id}:`, error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Error: El nombre de usuario o email ya existe.' });
        }
        res.status(500).json({ message: "Error interno del servidor.", error: error.message });
    }
});

router.delete('/:id', isAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        
        if (id == req.user.id) {
            return res.status(400).json({ message: 'No puedes eliminar tu propia cuenta.' });
        }
        
        const connection = await pool.getConnection();
        const [result] = await connection.query("DELETE FROM usuarios WHERE id_usuario = ?", [id]);
        connection.release();
        
        if (result.affectedRows > 0) {
            res.status(200).json({ message: "Usuario eliminado exitosamente." });
        } else {
            res.status(404).json({ message: "Usuario no encontrado." });
        }
    } catch (error) {
        console.error(`Error en DELETE /api/users/${req.params.id}:`, error);
        res.status(500).json({ message: "Error al eliminar el usuario.", error: error.message });
    }
});

module.exports = router;