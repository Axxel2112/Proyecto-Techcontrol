const express = require('express');
const router = express.Router();
const pool = require('../db');
const authMiddleware = require('../middleware/authMiddleware');
const isAdmin = authMiddleware('Administrador');

router.get('/', authMiddleware(), async (req, res) => {
    try {
        const connection = await pool.getConnection();
        
      
        const [rows] = await connection.query("SELECT * FROM activos_internos ORDER BY tipo, marca");
        
        connection.release();
        res.status(200).json(rows);
    } catch (error) {
        console.error("Error en GET /api/activos-internos:", error);
        res.status(500).json({ message: "Error en el servidor.", error: error.message });
    }
})
router.get('/:id', authMiddleware(), async (req, res) => {
    try {
        const { id } = req.params;
        const connection = await pool.getConnection();
        const [rows] = await connection.query("SELECT * FROM activos_internos WHERE id_activo = ?", [id]);
        connection.release();
        if (rows.length > 0) {
            res.status(200).json(rows[0]);
        } else {
            res.status(404).json({ message: "Activo no encontrado." });
        }
    } catch (error) {
        console.error(`Error en GET /api/activos-internos/${id}:`, error);
        res.status(500).json({ message: "Error en el servidor.", error: error.message });
    }
});

router.post('/', isAdmin, async (req, res) => {
    try {
        const { tipo, marca, modelo, nro_serie, fecha_compra, observaciones } = req.body;
        
        if (!tipo || !marca || !modelo || !nro_serie) {
             return res.status(400).json({ message: 'Faltan campos obligatorios.' });
        }
        
        const newAsset = {
            tipo, marca, modelo, nro_serie, 
            estado: 'Disponible', 
            fecha_compra: fecha_compra || null, 
            observaciones
        };

        const connection = await pool.getConnection();
        const [result] = await connection.query("INSERT INTO activos_internos SET ?", [newAsset]);
        connection.release();
        
        res.status(201).json({ id: result.insertId, ...newAsset });
    } catch (error) {
        console.error("Error en POST /api/activos-internos:", error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Error: El N° de Serie ya existe.' });
        }
        res.status(500).json({ message: "Error al crear el activo.", error: error.message });
    }
});
router.put('/:id', isAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const { tipo, marca, modelo, nro_serie, estado, fecha_compra, observaciones } = req.body;
        
        if (!tipo || !marca || !modelo || !nro_serie || !estado) {
             return res.status(400).json({ message: 'Faltan campos obligatorios.' });
        }

        const updatedAsset = {
            tipo, marca, modelo, nro_serie, estado, 
            fecha_compra: fecha_compra || null,
            observaciones
        };

        const connection = await pool.getConnection();
        const [result] = await connection.query("UPDATE activos_internos SET ? WHERE id_activo = ?", [updatedAsset, id]);
        connection.release();

        if (result.affectedRows > 0) {
            res.status(200).json({ message: "Activo actualizado exitosamente." });
        } else {
            res.status(404).json({ message: "Activo no encontrado." });
        }
    } catch (error) {
        console.error(`Error en PUT /api/activos-internos/${id}:`, error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Error: El N° de Serie ya existe.' });
        }
        res.status(500).json({ message: "Error interno del servidor.", error: error.message });
    }
});

router.delete('/:id', isAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const connection = await pool.getConnection();
        const [result] = await connection.query("DELETE FROM activos_internos WHERE id_activo = ?", [id]);
        connection.release();
        
        if (result.affectedRows > 0) {
            res.status(200).json({ message: "Activo eliminado exitosamente." });
        } else {
            res.status(404).json({ message: "Activo no encontrado." });
        }
    } catch (error) {
        console.error(`Error en DELETE /api/activos-internos/${id}:`, error);
        if (error.code === 'ER_ROW_IS_REFERENCED_2') {
             return res.status(409).json({ message: 'No se puede eliminar: el activo está en un registro de asignaciones.' });
        }
        res.status(500).json({ message: "Error al eliminar el activo.", error: error.message });
    }
});

module.exports = router;