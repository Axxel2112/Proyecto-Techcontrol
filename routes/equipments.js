const express = require('express');
const router = express.Router();
const pool = require('../db');
const authMiddleware = require('../middleware/authMiddleware');
const multer = require('multer');
const path = require('path');

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/'); 
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + path.extname(file.originalname));
    }
});
const upload = multer({ storage: storage });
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

        const [equipRows] = await connection.query(
            `SELECT eq.* FROM agregar_nuevo_equipo eq
             JOIN asignaciones a ON eq.id_equipo = a.id_equipo
             WHERE a.id_empleado = ? AND a.estado = 'Asignado'`,
            [employeeId]
        );
        connection.release();
        
        const equipments = equipRows.map(eq => ({
            ...eq,
            foto_equipo: eq.foto_equipo ? `http://localhost:3000/${eq.foto_equipo}` : null
        }));
        res.status(200).json(equipments);
    } catch (error) {
        console.error("Error en GET /api/equipments/my:", error);
        res.status(500).json({ message: "Error en el servidor.", error: error.message });
    }
});
router.get('/', authMiddleware(), async (req, res) => {
    try {
        const connection = await pool.getConnection();

        const [rows] = await connection.query(`
            SELECT *
            FROM agregar_nuevo_equipo
            ORDER BY fecha_ingreso DESC
        `);

        console.log("DEBUG rows desde DB:", rows);

        const [assignments] = await connection.query(`
            SELECT 
                a.id_equipo, 
                e.nombre_completo
            FROM 
                asignaciones a
            JOIN 
                agregar_nuevo_empleado e ON a.id_empleado = e.id_empleado
            WHERE a.id_asignacion IN (
                SELECT MAX(id_asignacion)
                FROM asignaciones
                GROUP BY id_equipo
            )
        `);

        const assignmentMap = new Map(assignments.map(a => [a.id_equipo, a.nombre_completo]));

        connection.release();

        const equipments = rows.map(eq => ({
            ...eq,
            foto_equipo: eq.foto_equipo ? `http://localhost:3000/${eq.foto_equipo.replace(/\\/g, "/")}` : null,
            asignado_a_tecnico: assignmentMap.get(eq.id_equipo) || null
        }));

        console.log("DEBUG equipos enviados al front:", equipments);

        res.status(200).json(equipments);

    } catch (error) {
        console.error("Error en GET /api/equipments:", error);
        res.status(500).json({ message: "Error en el servidor.", error: error.message });
    }
});


router.get('/:id', authMiddleware(), async (req, res) => {
    try {
        const { id } = req.params;
        const connection = await pool.getConnection();
        const [rows] = await connection.query("SELECT * FROM agregar_nuevo_equipo WHERE id_equipo = ?", [id]);
        connection.release();
        if (rows.length > 0) {
            const equipment = rows[0];
            equipment.foto_equipo = equipment.foto_equipo ? `http://localhost:3000/${equipment.foto_equipo.replace(/\\/g, "/")}` : null;
            res.status(200).json(equipment);
        } else {
            res.status(404).json({ message: "Equipo no encontrado." });
        }
    } catch (error) {
        console.error(`Error en GET /api/equipments/${req.params.id}:`, error);
        res.status(500).json({ message: "Error en el servidor.", error: error.message });
    }
});


router.post('/', authMiddleware('Administrador'), upload.single('photo'), async (req, res) => {
    const connection = await pool.getConnection();

    try {
        
        console.log(req.body);

        const { tipo, marca, modelo, nro_serie, observaciones, cliente_nombre } = req.body;

        const estado = "Sin Asignar"; 
        
        const newEquipment = {
            cliente_nombre,
            tipo,
            marca,
            modelo,
            nro_serie,
            estado, 
            observaciones,
            codigo_equipo: nro_serie,
        };

        const [result] = await connection.query(
            "INSERT INTO agregar_nuevo_equipo SET ?, fecha_ingreso = NOW()", 
            [newEquipment]
        );

        res.json({ message: "Equipo registrado correctamente", id: result.insertId });
        
    } catch (error) {
        console.log(error);
        res.status(500).json({ error: "Error en el servidor" });
    }
});



router.put('/:id', authMiddleware('Administrador'), upload.single('photo'), async (req, res) => {
    try {
        const { id } = req.params;
        const {
  cliente_nombre,
  marca: brand,
  modelo: model,
  nro_serie: serial,
  tipo: type,
  observaciones: observations
} = req.body;

const status = "Sin Asignar"; 

if (!cliente_nombre || !type || !brand || !model || !serial) {
    return res.status(400).json({ message: 'Faltan campos obligatorios.' });
}

        
        const updatedEquipment = {
            cliente_nombre,
            cliente_telefono,
            cliente_email,
            tipo: type,
            marca: brand,
            modelo: model,
            nro_serie: serial,
            observaciones: observations,
            codigo_equipo: serial 
        };
        
        if (req.file) {
            updatedEquipment.foto_equipo = req.file.path.replace(/\\/g, "/");
        }

        const connection = await pool.getConnection();
        const [result] = await connection.query("UPDATE agregar_nuevo_equipo SET ? WHERE id_equipo = ?", [updatedEquipment, id]);
        connection.release();

        if (result.affectedRows > 0) {
            res.status(200).json({ message: "Equipo actualizado exitosamente." });
        } else {
            res.status(404).json({ message: "Equipo no encontrado." });
        }
    } catch (error) {
        console.error(`Error en PUT /api/equipments/${req.params.id}:`, error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Error: El N° de Serie o Código ya existe.' });
        }
        res.status(500).json({ message: "Error interno del servidor.", error: error.message });
    }
});

router.delete('/:id', authMiddleware('Administrador'), async (req, res) => {
    let connection;
    try {
        const { id } = req.params;
        connection = await pool.getConnection();
        await connection.beginTransaction();
        const [activeAssignments] = await connection.query(
            "SELECT id_asignacion FROM asignaciones WHERE id_equipo = ? AND estado = 'Asignado'",
            [id]
        );
        if (activeAssignments.length > 0) {
            await connection.rollback();
            connection.release();
            return res.status(409).json({ message: 'No se puede eliminar: el equipo está asignado a un técnico. Primero debe registrar la devolución.' });
        }
              await connection.query("DELETE FROM asignaciones WHERE id_equipo = ?", [id]);
        
                await connection.query("DELETE FROM problemas WHERE id_equipo = ?", [id]);
        
              await connection.query("DELETE FROM reportes WHERE id_equipo = ?", [id]);
        const [result] = await connection.query("DELETE FROM agregar_nuevo_equipo WHERE id_equipo = ?", [id]);
        
        await connection.commit();
        connection.release();
        
        if (result.affectedRows > 0) {
            res.status(200).json({ message: "Equipo y todo su historial (asignaciones, problemas y reportes) han sido eliminados." });
        } else {
            res.status(404).json({ message: "Equipo no encontrado." });
        }
    } catch (error) {
        if (connection) {
            await connection.rollback();
            connection.release();
        }
        console.error(`Error en DELETE /api/equipments/${req.params.id}:`, error);
           if (error.code === 'ER_ROW_IS_REFERENCED_2') {
             return res.status(409).json({ message: `Error de base de datos: El equipo aún está referenciado en otra tabla (Error: ${error.sqlMessage})` });
        }
        res.status(500).json({ message: "Error interno del servidor al eliminar el equipo.", error: error.message });
    }
});

router.get('/pending', authMiddleware(), async (req, res) => {
    try {
        const connection = await pool.getConnection();
        
        const [rows] = await connection.query(
            `SELECT id_equipo, tipo, marca, modelo, nro_serie, cliente_nombre 
             FROM agregar_nuevo_equipo
             WHERE estado_inicial IN ('Sin Asignar', 'Reparación', 'En Taller', 'Pendiente')
             ORDER BY fecha_ingreso DESC`
        );
        
        connection.release();
        res.status(200).json(rows);
    } catch (error) {
        console.error("Error en GET /api/equipments/pending:", error);
        res.status(500).json({ message: "Error en el servidor.", error: error.message });
    }
});


module.exports = router;