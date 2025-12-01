const express = require('express');
const router = express.Router();
const pool = require('../db');
const authMiddleware = require('../middleware/authMiddleware');

router.get('/my', authMiddleware(), async (req, res) => {
    const userId = req.user.id; 

    try {
        const connection = await pool.getConnection();

        const [userRows] = await connection.query('SELECT email FROM usuarios WHERE id_usuario = ?', [userId]);
        if (userRows.length === 0) {
            connection.release();
            return res.status(404).json({ message: 'Usuario no encontrado.' });
        }
        const email = userRows[0].email;

        const [empRows] = await connection.query('SELECT id_empleado FROM agregar_nuevo_empleado WHERE email = ?', [email]);
        if (empRows.length === 0) {
            connection.release();
            return res.json([]);
        }
        const employeeId = empRows[0].id_empleado;
        const query = `
            SELECT 
                a.id_asignacion AS id,
                a.fecha_asignacion AS date,
                CASE 
                    WHEN a.estado = 'Asignado' THEN 'assignment'
                    WHEN a.estado = 'Devuelto' THEN 'return'
                    ELSE 'maintenance'
                END AS type,
                e.nombre_completo AS employeeName,
                eq.marca,
                eq.modelo,
                a.notas AS observations,
                'Sistema' AS performedBy
            FROM 
                asignaciones a
            JOIN 
                agregar_nuevo_empleado e ON a.id_empleado = e.id_empleado
            JOIN 
                agregar_nuevo_equipo eq ON a.id_equipo = eq.id_equipo
            WHERE 
                a.id_empleado = ?
            ORDER BY 
                a.fecha_asignacion DESC;
        `;
        
        const [movementRows] = await connection.query(query, [employeeId]);
        connection.release();
        
        res.status(200).json(movementRows);

    } catch (error) {
        console.error("Error en GET /api/movements/my:", error);
        res.status(500).json({ message: "Error en el servidor.", error: error.message });
    }
});
router.get('/', async (req, res) => {
    try {
        const query = `
            SELECT 
                a.id_asignacion AS id,
                a.fecha_asignacion AS date,
                CASE 
                    WHEN a.estado = 'Asignado' THEN 'assignment'
                    WHEN a.estado = 'Devuelto' THEN 'return'
                    ELSE 'maintenance'
                END AS type,
                e.nombre_completo AS employeeName,
                eq.marca,
                eq.modelo,
                a.notas AS observations,
                'Sistema' AS performedBy
            FROM 
                asignaciones a
            LEFT JOIN 
                agregar_nuevo_empleado e ON a.id_empleado = e.id_empleado
            LEFT JOIN 
                agregar_nuevo_equipo eq ON a.id_equipo = eq.id_equipo
            ORDER BY 
                a.fecha_asignacion DESC;
        `;
        
        const connection = await pool.getConnection();
        const [rows] = await connection.query(query);
        connection.release();
        res.status(200).json(rows);
    } catch (error) {
        console.error("Error en GET /api/movements:", error);
        res.status(500).json({ message: "Error en el servidor.", error: error.message });
    }
});

module.exports = router;