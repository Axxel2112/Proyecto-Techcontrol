const express = require('express');
const router = express.Router();
const pool = require('../db');
const bcrypt = require('bcryptjs');
const { sendWelcomeEmail } = require('../services/emailService');
const authMiddleware = require('../middleware/authMiddleware');

router.get('/', authMiddleware(), async (req, res) => {
  try {
    const connection = await pool.getConnection();
    
    const query = `
        SELECT 
            emp.*, 
            u.id_usuario,
            COUNT(DISTINCT a.id_asignacion) AS equipos_asignados_count
        FROM 
            agregar_nuevo_empleado emp
        LEFT JOIN 
            usuarios u ON emp.email = u.email
        LEFT JOIN 
            asignaciones a ON emp.id_empleado = a.id_empleado AND a.estado = 'Asignado'
        
        -- ¡AQUÍ ESTÁ LA CORRECCIÓN! --
        -- Agrupamos solo por la llave primaria del empleado.
        GROUP BY
            emp.id_empleado 
        -- FIN DE LA CORRECCIÓN --

        ORDER BY 
            emp.nombre_completo;
    `;
    
    const [rows] = await connection.query(query);
    connection.release();
    res.status(200).json(rows);

  } catch (error) {
    console.error("Error en GET /api/employees:", error);
    res.status(500).json({ message: "Error en el servidor.", error: error.message });
  }
});
router.get('/:id', authMiddleware(), async (req, res) => {
  try {
    const { id } = req.params;
    const connection = await pool.getConnection();
    const [rows] = await connection.query("SELECT * FROM agregar_nuevo_empleado WHERE id_empleado = ?", [id]);
    connection.release();
    if (rows.length > 0) {
      res.status(200).json(rows[0]);
    } else {
      res.status(404).json({ message: "Empleado no encontrado." });
    }
  } catch (error) {
    console.error(`Error en GET /api/employees/${req.params.id}:`, error);
    res.status(500).json({ message: "Error en el servidor.", error: error.message });
  }
});
router.post('/', authMiddleware('Administrador'), async (req, res) => {
    let connection;
    try {
        connection = await pool.getConnection();
        await connection.beginTransaction();

        const { 
            nombre_completo, email, departamento, cargo, telefono, fecha_ingreso,
            username, password, role 
        } = req.body;

        if (!nombre_completo || !email || !departamento || !cargo || !fecha_ingreso || !username || !password || !role) {
            throw new Error("Faltan campos obligatorios para crear el empleado y su usuario.");
        }

        const employeeData = {
            nombre_completo, email, departamento, cargo, telefono, fecha_ingreso, estado: 'Activo'
        };
        await connection.query("INSERT INTO agregar_nuevo_empleado SET ?", [employeeData]);

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);
        const userData = {
            nombre_usuario: username,
            email: email,
            nombre_completo: nombre_completo,
            contrasena: hashedPassword,
            rol: role
        };
        const [userResult] = await connection.query("INSERT INTO usuarios SET ?", [userData]);
        
        try {
            await sendWelcomeEmail(email, nombre_completo, username, password);
        } catch (emailError) {
            console.error('El usuario se creó, pero el email de bienvenida falló:', emailError);
        }

        await connection.commit();
        res.status(201).json({ message: 'Empleado y usuario creados exitosamente', id: userResult.insertId });

    } catch (error) {
        if (connection) await connection.rollback();
        console.error("Error en POST /api/employees (transacción):", error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Error: El email, teléfono o nombre de usuario ya existe.' });
        }
        res.status(500).json({ message: error.message || "Error al crear el empleado." });
    } finally {
        if (connection) connection.release();
    }
});

router.put('/:id', authMiddleware('Administrador'), async (req, res) => {
    try {
        const { id } = req.params;
        const { nombre_completo, email, departamento, cargo, telefono, fecha_ingreso, estado } = req.body;

        if (!nombre_completo || !email || !departamento || !cargo || !fecha_ingreso) {
            return res.status(400).json({ message: "Faltan campos obligatorios." });
        }
        const updatedEmployee = {
            nombre_completo, email, departamento, cargo, telefono, fecha_ingreso, estado
        };
        const connection = await pool.getConnection();
        const [result] = await connection.query("UPDATE agregar_nuevo_empleado SET ? WHERE id_empleado = ?", [updatedEmployee, id]);
        connection.release();

        if (result.affectedRows > 0) {
             res.status(200).json({ message: "Empleado actualizado exitosamente." });
        } else {
             res.status(404).json({ message: "Empleado no encontrado." });
        }
    } catch (error) {
        console.error(`Error en PUT /api/employees/${req.params.id}:`, error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Error: El email o teléfono ya existe.' });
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
        const [empRows] = await connection.query("SELECT email FROM agregar_nuevo_empleado WHERE id_empleado = ?", [id]);
        
        if (empRows.length === 0) {
            await connection.rollback();
            connection.release();
            return res.status(404).json({ message: "Empleado no encontrado." });
        }
        const employeeEmail = empRows[0].email;

        await connection.query("DELETE FROM problemas WHERE id_empleado = ?", [id]);
        await connection.query("DELETE FROM reportes WHERE id_empleado = ?", [id]);
        await connection.query("DELETE FROM asignaciones WHERE id_empleado = ?", [id]);
        await connection.query("DELETE FROM asignaciones_internas WHERE id_empleado = ?", [id]);
        await connection.query("DELETE FROM agregar_nuevo_empleado WHERE id_empleado = ?", [id]);
        if (employeeEmail) {
            await connection.query("DELETE FROM usuarios WHERE email = ?", [employeeEmail]);
        }

        await connection.commit();
        connection.release();

        res.status(200).json({ message: "Empleado y todo su historial asociado han sido eliminados." });

    } catch (error) {
        if (connection) await connection.rollback();
        if (connection) connection.release();

        console.error(`Error en DELETE /api/employees/${req.params.id}:`, error);
        
        if (error.code === 'ER_ROW_IS_REFERENCED_2') {
             return res.status(409).json({ message: 'Error de BD: El empleado aún tiene referencias (quizás en "sesiones_usuario"). Contacte al admin.' });
        }
        res.status(500).json({ message: "Error al eliminar el empleado.", error: error.message });
    }
});

module.exports = router;