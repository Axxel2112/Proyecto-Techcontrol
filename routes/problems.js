const express = require('express');
const router = express.Router();
const pool = require('../db');
const authMiddleware = require('../middleware/authMiddleware');


router.post('/', authMiddleware(), async (req, res) => {
    let connection;
    try {
        const { equipmentId, description } = req.body;
        const userId = req.user.id; 

        if (!equipmentId || !description) {
            return res.status(400).json({ message: 'El ID del equipo y la descripción son requeridos.' });
        }

        connection = await pool.getConnection();

        const [empRows] = await connection.query(
            `SELECT e.id_empleado 
             FROM agregar_nuevo_empleado e 
             JOIN usuarios u ON e.email = u.email 
             WHERE u.id_usuario = ?`, 
            [userId]
        );

        if (empRows.length === 0) {
            connection.release();
            return res.status(404).json({ message: 'No se encontró un perfil de empleado asociado a tu usuario.' });
        }
        const realEmployeeId = empRows[0].id_empleado;

        const newProblem = {
            id_equipo: equipmentId,
            id_empleado: realEmployeeId, 
            descripcion: description,
            estado: 'Abierto'
        };

        await connection.beginTransaction();

        const [result] = await connection.query("INSERT INTO problemas SET ?", [newProblem]);
        
        await connection.query("UPDATE agregar_nuevo_equipo SET estado_inicial = 'Reparación' WHERE id_equipo = ?", [equipmentId]);
        
        await connection.commit();
        connection.release();

        const io = req.app.get('socketio');
        if (io) {
            io.emit('newProblemAlert', { 
                message: `Nuevo ticket reportado por ${req.user.name}`,
                report: { ...newProblem, id_problema: result.insertId, reportado_por: req.user.name }
            });
        }

        res.status(201).json({ message: 'Problema reportado exitosamente.', id: result.insertId });

    } catch (error) {
        if (connection) {
            await connection.rollback();
            connection.release();
        }
        console.error("Error en POST /api/problems:", error);
        res.status(500).json({ message: "Error al reportar el problema.", error: error.message });
    }
});

router.get('/', authMiddleware('Administrador'), async (req, res) => {
    try {
        const query = `
            SELECT 
                p.id_problema,
                p.descripcion,
                p.estado,
                p.fecha_reporte,
                e.marca,
                e.modelo,
                e.nro_serie,
                u.nombre_completo AS reportado_por
            FROM 
                problemas p
            JOIN 
                usuarios u ON p.id_empleado = u.id_usuario
            JOIN 
                agregar_nuevo_equipo e ON p.id_equipo = e.id_equipo
            ORDER BY 
                p.fecha_reporte DESC;
        `;
        
        const connection = await pool.getConnection();
        const [rows] = await connection.query(query);
        connection.release();
        
        res.status(200).json(rows);

    } catch (error) {
        console.error("Error en GET /api/problems:", error);
        res.status(500).json({ message: "Error en el servidor.", error: error.message });
    }
});

router.put('/:id', authMiddleware('Administrador'), async (req, res) => {
    try {
        const { id } = req.params;
        const { newStatus, equipmentId } = req.body;

        if (!newStatus) {
            return res.status(400).json({ message: 'El nuevo estado es requerido.' });
        }

        const connection = await pool.getConnection();
        await connection.beginTransaction();

        
        const [result] = await connection.query(
            "UPDATE problemas SET estado = ? WHERE id_problema = ?",
            [newStatus, id]
        );

    
        if (newStatus === 'Resuelto' && equipmentId) {
            await connection.query(
                "UPDATE agregar_nuevo_equipo SET estado_inicial = 'Disponible' WHERE id_equipo = ?",
                [equipmentId]
            );
        }
       
        else if (newStatus === 'En Proceso' && equipmentId) {
             await connection.query(
                "UPDATE agregar_nuevo_equipo SET estado_inicial = 'Reparación' WHERE id_equipo = ?",
                [equipmentId]
            );
        }

        await connection.commit();
        connection.release();

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Ticket no encontrado.' });
        }

        res.status(200).json({ message: 'Estado del ticket actualizado.' });

    } catch (error) {
        await connection.rollback();
        connection.release();
        console.error("Error en PUT /api/problems/:id:", error);
        res.status(500).json({ message: "Error interno del servidor.", error: error.message });
    }
});

router.get('/my/stats', authMiddleware(), async (req, res) => {
    const userId = req.user.id; 

    try {
        const connection = await pool.getConnection();
        const [empRows] = await connection.query(
            'SELECT id_empleado FROM agregar_nuevo_empleado e JOIN usuarios u ON e.email = u.email WHERE u.id_usuario = ?', 
            [userId]
        );
        
        let employeeId = null;
        if (empRows.length > 0) {
            employeeId = empRows[0].id_empleado;
        }
        const [problemRows] = await connection.query(
            "SELECT COUNT(id_problema) as count FROM problemas WHERE estado = 'Abierto'",
        );
        const [assignmentRows] = await connection.query(
            "SELECT COUNT(id_asignacion) as count FROM asignaciones WHERE id_empleado = ? AND estado = 'Asignado'",
            [employeeId]
        );

        connection.release();
        
        res.status(200).json({
            ticketsAbiertos: problemRows[0].count || 0,
            asignacionesActivas: assignmentRows[0].count || 0
        });

    } catch (error) {
        console.error("Error en GET /api/problems/my/stats:", error);
        res.status(500).json({ message: "Error en el servidor.", error: error.message });
    }
});
module.exports = router;