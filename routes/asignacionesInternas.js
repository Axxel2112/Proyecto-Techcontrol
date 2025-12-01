const express = require('express');
const router = express.Router();
const pool = require('../db');
const authMiddleware = require('../middleware/authMiddleware');

const isAdmin = authMiddleware('Administrador');

router.get('/', isAdmin, async (req, res) => {
    try {
        const query = `
            SELECT 
                a.id_asignacion_int, a.fecha_asignacion, a.fecha_devolucion, a.estado, a.notas,
                a.id_empleado,
                a.id_activo,
                e.nombre_completo AS empleado_nombre,
                act.marca AS activo_marca,
                act.modelo AS activo_modelo,
                act.tipo AS activo_tipo
            FROM 
                asignaciones_internas a
            JOIN 
                agregar_nuevo_empleado e ON a.id_empleado = e.id_empleado
            JOIN 
                activos_internos act ON a.id_activo = act.id_activo
            ORDER BY 
                a.fecha_asignacion DESC;
        `;
        const connection = await pool.getConnection();
        const [rows] = await connection.query(query);
        connection.release();
        res.status(200).json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Error en el servidor.", error: error.message });
    }
});

router.post('/', isAdmin, async (req, res) => {
    let connection;
    try {
        const { id_empleado, id_activo, notas } = req.body;
        
        if (!id_empleado || !id_activo) {
            return res.status(400).json({ message: "Empleado y Activo son requeridos." });
        }

        const newAssignment = {
            id_empleado,
            id_activo,
            notas,
            estado: 'Asignado'
        };
        
        connection = await pool.getConnection();
        await connection.beginTransaction(); 
        
        const [result] = await connection.query("INSERT INTO asignaciones_internas SET ?", [newAssignment]);
        
        await connection.query("UPDATE activos_internos SET estado = 'Asignado' WHERE id_activo = ?", [id_activo]);
        
        await connection.commit(); 
        res.status(201).json({ id: result.insertId, ...newAssignment });
        
    } catch (error) {
        if (connection) await connection.rollback(); 
        console.error(error);
        res.status(500).json({ message: "Error al crear la asignación.", error: error.message });
    
    } finally {
        if (connection) connection.release();
    }
});

router.put('/return/:id_asignacion', isAdmin, async (req, res) => {
    let connection;
    try {
        const { id_asignacion } = req.params;
        const { estado_activo, id_activo } = req.body;

        if (!estado_activo || !id_activo) {
             return res.status(400).json({ message: "El nuevo estado del activo y el ID del activo son requeridos." });
        }
        
        connection = await pool.getConnection();
        await connection.beginTransaction();
        await connection.query(
            "UPDATE asignaciones_internas SET estado = 'Devuelto', fecha_devolucion = CURRENT_TIMESTAMP WHERE id_asignacion_int = ?", 
            [id_asignacion]
        );
        
        await connection.query(
            "UPDATE activos_internos SET estado = ? WHERE id_activo = ?", 
            [estado_activo, id_activo]
        );
        
        await connection.commit();
        res.status(200).json({ message: "Activo devuelto exitosamente." });

    } catch (error) {
        if (connection) await connection.rollback();
        console.error(error);
        res.status(500).json({ message: "Error al procesar la devolución.", error: error.message });
    } finally {
        if (connection) connection.release();
    }
});

module.exports = router;