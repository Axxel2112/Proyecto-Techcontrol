// Archivo: proyecto-tech/routes/settings.js (NUEVO)

const express = require('express');
const router = express.Router();
const pool = require('../db');
const authMiddleware = require('../middleware/authMiddleware');
const isAdmin = authMiddleware('Administrador');

router.get('/general', authMiddleware(), async (req, res) => {
    try {
        const connection = await pool.getConnection();
        const [rows] = await connection.query("SELECT * FROM configuraciones WHERE id_configuracion = 1");
        connection.release();

        if (rows.length > 0) {
            res.json(rows[0]);
        } else {

            res.json({ 
                nombre_empresa: 'TechControl', 
                email_empresa: '', 
                telefono_empresa: '', 
                direccion_empresa: '' 
            });
        }
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Error al cargar configuración." });
    }
});


router.put('/general', isAdmin, async (req, res) => {
    try {
        const { nombre_empresa, email_empresa, telefono_empresa, direccion_empresa } = req.body;
        
        const connection = await pool.getConnection();
        const query = `
            INSERT INTO configuraciones (id_configuracion, nombre_empresa, email_empresa, telefono_empresa, direccion_empresa)
            VALUES (1, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
            nombre_empresa = VALUES(nombre_empresa),
            email_empresa = VALUES(email_empresa),
            telefono_empresa = VALUES(telefono_empresa),
            direccion_empresa = VALUES(direccion_empresa)
        `;
        
        await connection.query(query, [nombre_empresa, email_empresa, telefono_empresa, direccion_empresa]);
        await connection.query(
            "INSERT INTO historial (usuario, accion, tabla_afectada, fecha) VALUES (?, ?, ?, NOW())",
            [req.user.name, 'Actualización de datos de empresa', 'configuraciones']
        );

        connection.release();
        res.json({ message: "Datos de la empresa actualizados correctamente." });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Error al guardar configuración." });
    }
});

router.get('/audit-logs', isAdmin, async (req, res) => {
    try {
        const connection = await pool.getConnection();
        const [logs] = await connection.query(`
            SELECT id_historial, usuario, accion, fecha 
            FROM historial 
            ORDER BY fecha DESC 
            LIMIT 50
        `);
        connection.release();
        res.json(logs);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Error al cargar logs de auditoría." });
    }
});


router.get('/backup', isAdmin, async (req, res) => {
    try {
        const connection = await pool.getConnection();
        
        const [equipos] = await connection.query("SELECT * FROM agregar_nuevo_equipo");
        const [empleados] = await connection.query("SELECT * FROM agregar_nuevo_empleado");
        const [asignaciones] = await connection.query("SELECT * FROM asignaciones");
        const [usuarios] = await connection.query("SELECT id_usuario, nombre_usuario, email, rol, activo FROM usuarios");
        
        connection.release();

        const backupData = {
            fecha: new Date(),
            generado_por: req.user.name,
            sistema: "TechControl",
            datos: {
                equipos,
                empleados,
                asignaciones,
                usuarios
            }
        };
        const json = JSON.stringify(backupData, null, 2);
        const filename = `Respaldo_TechControl_${Date.now()}.json`;

        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.setHeader('Content-Type', 'application/json');
        res.send(json);

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Error al generar el archivo de respaldo." });
    }
});

module.exports = router;