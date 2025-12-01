const express = require('express');
const router = express.Router();
const pool = require('../db');
const authMiddleware = require('../middleware/authMiddleware');

async function getEmployeeAndUserIds(userIdFromToken, connection) {
    const [userRows] = await connection.query('SELECT email FROM usuarios WHERE id_usuario = ?', [userIdFromToken]);
    if (userRows.length === 0) throw new Error('Usuario no encontrado');
    
    const email = userRows[0].email;

    const [empRows] = await connection.query('SELECT id_empleado FROM agregar_nuevo_empleado WHERE email = ?', [email]);
    if (empRows.length === 0) throw new Error('Datos de empleado no encontrados');

    return { userId: userIdFromToken, employeeId: empRows[0].id_empleado, userEmail: email };
}

router.get('/', authMiddleware(), async (req, res) => {
    let connection;
    try {
        connection = await pool.getConnection();
    
        const { userId, employeeId } = await getEmployeeAndUserIds(req.user.id, connection);

        const [empData] = await connection.query('SELECT telefono FROM agregar_nuevo_empleado WHERE id_empleado = ?', [employeeId]);
        
        const [userData] = await connection.query(
            'SELECT nombre_completo, email, notify_on_assign, notify_on_report FROM usuarios WHERE id_usuario = ?', 
            [userId]
        );

        connection.release();
        
        res.status(200).json({
            telefono: empData[0]?.telefono || '',
            notify_on_assign: userData[0]?.notify_on_assign,
            notify_on_report: userData[0]?.notify_on_report,
            nombre_completo: userData[0]?.nombre_completo || '',
            email: userData[0]?.email || ''
        });

    } catch (error) {
        if (connection) connection.release();
        console.error("Error en GET /api/perfil:", error);
        res.status(500).json({ message: "Error al cargar el perfil.", error: error.message });
    }
});
router.put('/contact', authMiddleware(), async (req, res) => {
    let connection;
    try {
        const { telefono } = req.body;
        
        connection = await pool.getConnection();
        const { employeeId } = await getEmployeeAndUserIds(req.user.id, connection);
        
        await connection.query('UPDATE agregar_nuevo_empleado SET telefono = ? WHERE id_empleado = ?', [telefono, employeeId]);
        
        connection.release();
        res.status(200).json({ message: 'Teléfono actualizado exitosamente.' });

    } catch (error) {
        if (connection) connection.release();
        console.error("Error en PUT /api/perfil/contact:", error);
        res.status(500).json({ message: "Error al actualizar el teléfono.", error: error.message });
    }
});

router.put('/notifications', authMiddleware(), async (req, res) => {
    let connection;
    try {
        const notifyOnAssign = req.body.notifyOnAssign === 'on' || req.body.notifyOnAssign === true;
        const notifyOnReport = req.body.notifyOnReport === 'on' || req.body.notifyOnReport === true;

        connection = await pool.getConnection();
        const { userId } = await getEmployeeAndUserIds(req.user.id, connection);

        await connection.query(
            'UPDATE usuarios SET notify_on_assign = ?, notify_on_report = ? WHERE id_usuario = ?', 
            [notifyOnAssign, notifyOnReport, userId]
        );
        
        connection.release();
        res.status(200).json({ message: 'Preferencias de notificación actualizadas.' });

    } catch (error) {
        if (connection) connection.release();
        console.error("Error en PUT /api/perfil/notifications:", error);
        res.status(500).json({ message: "Error al actualizar preferencias.", error: error.message });
    }
});

module.exports = router;