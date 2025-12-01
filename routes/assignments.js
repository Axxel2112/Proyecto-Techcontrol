const express = require('express');
const router = express.Router();
const pool = require('../db');
const authMiddleware = require('../middleware/authMiddleware')
router.get('/', authMiddleware(), async (req, res) => {
    try {
        const query = `
            SELECT 
                a.id_asignacion, a.fecha_asignacion, a.fecha_devolucion, a.estado, a.notas,
                e.id_empleado,  -- <-- AÑADIDO
                e.nombre_completo AS empleado_nombre,
                eq.id_equipo,   -- <-- AÑADIDO
                eq.tipo AS equipo_tipo,     -- <-- AÑADIDO
                eq.marca AS equipo_marca,
                eq.modelo AS equipo_modelo
            FROM 
                asignaciones a
            JOIN 
                agregar_nuevo_empleado e ON a.id_empleado = e.id_empleado
            JOIN 
                agregar_nuevo_equipo eq ON a.id_equipo = eq.id_equipo
            ORDER BY 
                a.fecha_asignacion DESC;
        `;
        const connection = await pool.getConnection();
        const [rows] = await connection.query(query);
        connection.release();
        res.status(200).json(rows);
    } catch (error) {
        console.error("Error en GET /api/assignments:", error);
        res.status(500).json({ message: "Error en el servidor.", error: error.message });
    }
});

router.get('/', (req, res) => {
    const query = `
        SELECT * FROM equipments 
        WHERE type = 'client' 
        AND status != 'Entregado'  -- <--- ESTA ES LA CLAVE
        ORDER BY entry_date DESC
    `;

    db.query(query, (err, results) => {
        if (err) {
            console.error("Error obteniendo equipos:", err);
            return res.status(500).json({ message: "Error del servidor" });
        }
        res.json(results);
    });
});

router.post('/', authMiddleware(), async (req, res) => {
    let connection;
    try {
        const { id_empleado, id_equipo, notas } = req.body;
        
        if (!id_empleado || !id_equipo) {
            return res.status(400).json({ message: "Empleado y Equipo son requeridos." });
        }

        const newAssignment = {
            id_empleado,
            id_equipo,
            notas,
            estado: 'Asignado'
        };
        
        connection = await pool.getConnection();
        await connection.beginTransaction(); 
        
        const [result] = await connection.query("INSERT INTO asignaciones SET ?", [newAssignment]);
        
        await connection.query("UPDATE agregar_nuevo_equipo SET estado_inicial = 'Asignado' WHERE id_equipo = ?", [id_equipo]);
        
        await connection.commit(); 
        connection.release();
        
        res.status(201).json({ id: result.insertId, ...newAssignment });
        
    } catch (error) {
        if (connection) {
            await connection.rollback(); 
            connection.release();
        }
        console.error("Error en POST /api/assignments:", error);
        res.status(500).json({ message: "Error al crear la asignación.", error: error.message });
    }

    router.post('/return', (req, res) => {
    const { equipment_id, assignment_id, return_date, notes } = req.body;

    if (!equipment_id || !assignment_id) {
        return res.status(400).json({ message: "Faltan datos (ID de equipo o ID de asignación)" });
    }

    const queryCloseAssignment = `UPDATE assignments SET return_date = ?, notes = ? WHERE id = ?`;
    const fechaDevolucion = return_date || new Date();

    db.query(queryCloseAssignment, [fechaDevolucion, notes, assignment_id], (err, result) => {
        if (err) {
            console.error("Error al registrar devolución:", err);
            return res.status(500).json({ message: "Error al cerrar la asignación en el historial" });
        }
        const queryFreeEquipment = `UPDATE equipments SET status = 'Disponible' WHERE id = ?`;

        db.query(queryFreeEquipment, [equipment_id], (errUpdate, resultUpdate) => {
            if (errUpdate) {
                console.error("Error al liberar el equipo:", errUpdate);
                return res.status(500).json({ message: "Devolución guardada, pero el equipo no cambió de estado." });
            }

            res.status(200).json({ 
                message: "Equipo devuelto exitosamente y marcado como Disponible.",
            });
        });
    });
});
});

router.put('/return/:id_asignacion', authMiddleware(), async (req, res) => {
    let connection; 
    try {
        const { id_asignacion } = req.params;
        const { id_equipo } = req.body;

       console.log(`[RETURN DEBUG] Asignación ID: ${id_asignacion}`);
console.log(`[RETURN DEBUG] Equipo ID recibido: ${id_equipo}`);

        if (!id_equipo) {
             return res.status(400).json({ message: "El ID del equipo es requerido para la devolución." });
        }
        
        connection = await pool.getConnection(); 
        await connection.beginTransaction();
        const [assignRows] = await connection.query(
            "SELECT id_equipo FROM asignaciones WHERE id_asignacion = ? AND estado = 'Asignado'",
            [id_asignacion]
        );

        if (assignRows.length === 0) {
            await connection.rollback();
            connection.release();
            return res.status(404).json({ message: "Asignación no encontrada o ya ha sido devuelta." });
        }
        
        await connection.query(
            "UPDATE asignaciones SET estado = 'Devuelto', fecha_devolucion = CURRENT_TIMESTAMP WHERE id_asignacion = ?", 
            [id_asignacion]
        );
    
      await connection.query(
    "UPDATE agregar_nuevo_equipo SET estado = 'Reparado' WHERE id_equipo = ?", 
    [id_equipo] 

);
        
        await connection.commit();
        connection.release();
        
        res.status(200).json({ message: "Equipo devuelto exitosamente. Estado final: Reparado" });
    } catch (error) {
        if (connection) { 
            await connection.rollback();
            connection.release();
        }
        console.error("Error en PUT /api/assignments/return:", error);
        res.status(500).json({ message: "Error al procesar la devolución.", error: error.message });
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
        
         if (empRows.length === 0) {
            connection.release();
            return res.json({ reparacionesEsteMes: 0, promedioDias: 0 });
        }
        const employeeId = empRows[0].id_empleado;

            const [completedRows] = await connection.query(
            `SELECT COUNT(id_asignacion) as count 
             FROM asignaciones 
             WHERE id_empleado = ? AND estado = 'Devuelto' AND MONTH(fecha_devolucion) = MONTH(CURDATE()) AND YEAR(fecha_devolucion) = YEAR(CURDATE())`,
            [employeeId]
        );

        const [avgTimeRows] = await connection.query(
            `SELECT AVG(DATEDIFF(fecha_devolucion, fecha_asignacion)) as avg_days 
             FROM asignaciones 
             WHERE id_empleado = ? AND estado = 'Devuelto'`,
            [employeeId]
        );
        connection.release();
        
        res.status(200).json({
            reparacionesEsteMes: completedRows[0].count || 0,
            promedioDias: parseFloat(avgTimeRows[0].avg_days || 0).toFixed(1)
        });
    } catch (error) {
        console.error("Error en GET /api/assignments/my/stats:", error);
        res.status(500).json({ message: "Error en el servidor.", error: error.message });
    }

    router.get('/active', (req, res) => {
    const query = `
        SELECT 
            a.id AS assignment_id,
            e.brand, 
            e.model, 
            e.serial_number, 
            u.name AS user_name,
            a.assignment_date
        FROM assignments a
        JOIN equipments e ON a.equipment_id = e.id
        JOIN users u ON a.user_id = u.id
        WHERE a.return_date IS NULL  -- <--- ESTA ES LA LÍNEA MÁGICA
    `;

    db.query(query, (err, results) => {
        if (err) {
            console.error("Error al obtener asignaciones activas:", err);
            return res.status(500).json({ message: "Error al cargar la lista" });
        }
        res.json(results);
    });
});

});
router.put('/complete/:id_equipo', authMiddleware(), async (req, res) => {
    let connection;
    try {
        const { id_equipo } = req.params;
        const userId = req.user.id; 

        if (!id_equipo) {
             return res.status(400).json({ message: "El ID del equipo es requerido." });
        }

        connection = await pool.getConnection();
        
        await connection.beginTransaction();
        const [empRows] = await connection.query(
            'SELECT id_empleado FROM agregar_nuevo_empleado e JOIN usuarios u ON e.email = u.email WHERE u.id_usuario = ?', 
            [userId]
        );
        if (empRows.length === 0) {
            await connection.rollback();
             connection.release();
            return res.status(404).json({ message: 'Técnico no encontrado.' });
        }
        const employeeId = empRows[0].id_empleado;
        const [assignRows] = await connection.query(
            "SELECT id_asignacion FROM asignaciones WHERE id_equipo = ? AND id_empleado = ? AND estado = 'Asignado'",
            [id_equipo, employeeId]
        );

        if (assignRows.length === 0) {
            await connection.rollback();
            connection.release();
            return res.status(404).json({ message: 'No se encontró una asignación activa para este equipo.' });
        }
         const assignmentId = assignRows[0].id_asignacion;
        await connection.query(
            "UPDATE asignaciones SET estado = 'Devuelto', fecha_devolucion = CURRENT_TIMESTAMP WHERE id_asignacion = ?", 
            [assignmentId]
        );

        await connection.query(
            "UPDATE agregar_nuevo_equipo SET estado_inicial = 'Disponible' WHERE id_equipo = ?", 
            [id_equipo]
        );
        
        await connection.commit();
        connection.release();
        
        res.status(200).json({ message: "Reparación finalizada y marcada como devuelta." });

    } catch (error) {
        if (connection) await connection.rollback();
        if (connection) connection.release();
        console.error("Error en PUT /api/assignments/complete:", error);
        res.status(500).json({ message: "Error al procesar la finalización.", error: error.message });
    }
});

router.put('/transfer/:id_asignacion', authMiddleware(), async (req, res) => {
    let connection;
    try {
        const { id_asignacion } = req.params;
        const { newEmployeeId, notas } = req.body;

        if (!newEmployeeId || !id_asignacion) {
            return res.status(400).json({ message: "La asignación y el nuevo empleado son requeridos." });
        }
        
        connection = await pool.getConnection();
        
        const [result] = await connection.query(
            "UPDATE asignaciones SET id_empleado = ?, notas = ? WHERE id_asignacion = ?", 
            [newEmployeeId, notas, id_asignacion]
        );
        
        connection.release();

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "Asignación no encontrada o ya devuelta." });
        }
        
        res.status(200).json({ message: "Asignación transferida exitosamente." });

    } catch (error) {
        if (connection) connection.release();
        console.error("Error en PUT /api/assignments/transfer:", error);
        res.status(500).json({ message: "Error al procesar la transferencia.", error: error.message });
    }
});

router.put('/entregar/:id', (req, res) => {
    const equipmentId = req.params.id;
    const { notes } = req.body;

    if (!equipmentId) {
        return res.status(400).json({ message: "Falta el ID del equipo" });
    }

    const query = `
        UPDATE equipments 
        SET 
            status = 'Entregado', 
            exit_date = NOW()  -- Marca la fecha/hora exacta de salida automáticamente
        WHERE id = ?
    `;

    db.query(query, [equipmentId], (err, result) => {
        if (err) {
            console.error("Error al entregar equipo:", err);
            return res.status(500).json({ message: "Error al procesar la entrega" });
        }
        res.json({ 
            message: "Equipo entregado correctamente. El sistema actualizó el estado.",
            equipmentId: equipmentId
        });
    });
});

module.exports = router;