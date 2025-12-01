const express = require('express');
const router = express.Router();
const pool = require('../db');

router.get('/email', async (req, res) => {
    const { email } = req.query;
    if (!email) {
        return res.status(400).json({ message: 'Email es requerido.' });
    }
    let connection;
    try {
        connection = await pool.getConnection();
        const [rows] = await connection.query(
            `(SELECT email FROM usuarios WHERE email = ?)
             UNION
             (SELECT email FROM agregar_nuevo_empleado WHERE email = ?)`,
            [email, email]
        );
        connection.release();
        res.json({ exists: rows.length > 0 });
        
    } catch (error) {
        if (connection) connection.release();
        console.error("Error verificando email:", error);
        res.status(500).json({ message: 'Error en el servidor.' });
    }
});

module.exports = router;