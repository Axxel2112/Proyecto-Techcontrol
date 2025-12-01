const express = require('express');
const router = express.Router();
const pool = require('../db');
const authMiddleware = require('../middleware/authMiddleware');
const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');

router.get('/equipment-pdf', authMiddleware('Administrador'), async (req, res) => {
    try {
        const connection = await pool.getConnection();
        const [equipments] = await connection.query('SELECT * FROM agregar_nuevo_equipo ORDER BY tipo, marca, modelo');
        connection.release();

        const doc = new PDFDocument({ margin: 30, layout: 'landscape', size: 'A4' });
        const filename = `Inventario_Equipos_${new Date().toLocaleDateString('es-ES').replace(/\//g, '-')}.pdf`;

        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.setHeader('Content-Type', 'application/pdf');
        doc.pipe(res);

        doc.fontSize(18).font('Helvetica-Bold').text('Inventario Completo de Equipos', { align: 'center' });
        doc.moveDown();


        const tableTop = 100;
        const colX = [30, 100, 250, 350, 450, 550, 650];
        
        doc.fontSize(10).font('Helvetica-Bold');
        doc.text('Tipo', colX[0], tableTop);
        doc.text('Marca / Modelo', colX[1], tableTop);
        doc.text('N° Serie', colX[2], tableTop);
        doc.text('Cliente', colX[3], tableTop);
        doc.text('Estado', colX[4], tableTop);
        doc.text('Fecha Ingreso', colX[5], tableTop);
        
        doc.moveTo(30, tableTop + 15).lineTo(800, tableTop + 15).stroke();

        let y = tableTop + 25;
        doc.font('Helvetica').fontSize(9);

        equipments.forEach(eq => {
            if (y > 550) { 
                doc.addPage({ layout: 'landscape', margin: 30 });
                y = 50;
            }
            doc.text(eq.tipo, colX[0], y, { width: 60 });
            doc.text(`${eq.marca} ${eq.modelo}`, colX[1], y, { width: 140 });
            doc.text(eq.nro_serie, colX[2], y, { width: 90 });
            doc.text(eq.cliente_nombre || '-', colX[3], y, { width: 90 });
            doc.text(eq.estado_inicial, colX[4], y, { width: 90 });
            doc.text(new Date(eq.fecha_ingreso).toLocaleDateString('es-ES'), colX[5], y);
            y += 20;
        });
        doc.end();
    } catch (error) {
        console.error("Error PDF Equipos:", error);
        res.status(500).json({ message: "Error al generar PDF." });
    }
});

router.get('/all-inventory-excel', authMiddleware('Administrador'), async (req, res) => {
    try {
        const connection = await pool.getConnection();
        const [equipments] = await connection.query('SELECT * FROM agregar_nuevo_equipo ORDER BY marca, modelo');
        connection.release();

        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Inventario');
        
        worksheet.columns = [
            { header: 'Cliente', key: 'cliente_nombre', width: 30 },
            { header: 'Tipo', key: 'tipo', width: 15 },
            { header: 'Marca', key: 'marca', width: 20 },
            { header: 'Modelo', key: 'modelo', width: 25 },
            { header: 'N° Serie', key: 'nro_serie', width: 25 },
            { header: 'Estado', key: 'estado_inicial', width: 15 },
            { header: 'Fecha Ingreso', key: 'fecha_ingreso', width: 15 }
        ];

        equipments.forEach(eq => {
            worksheet.addRow({
                ...eq,
                fecha_ingreso: new Date(eq.fecha_ingreso)
            });
        });

        res.setHeader('Content-Disposition', `attachment; filename="Inventario.xlsx"`);
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        await workbook.xlsx.write(res);
        res.end();
    } catch (error) {
        console.error("Error Excel Equipos:", error);
        res.status(500).json({ message: "Error al generar Excel." });
    }
});

router.get('/employees-pdf', authMiddleware('Administrador'), async (req, res) => {
    try {
        const connection = await pool.getConnection();
        const [employees] = await connection.query(`
            SELECT e.*, COUNT(a.id_asignacion) AS equipos_asignados
            FROM agregar_nuevo_empleado e
            LEFT JOIN asignaciones a ON e.id_empleado = a.id_empleado AND a.estado = 'Asignado'
            GROUP BY e.id_empleado ORDER BY e.nombre_completo
        `);
        connection.release();

        const doc = new PDFDocument({ margin: 40 });
        res.setHeader('Content-Disposition', `attachment; filename="Reporte_Empleados.pdf"`);
        res.setHeader('Content-Type', 'application/pdf');
        doc.pipe(res);

        doc.fontSize(18).text('Reporte de Empleados', { align: 'center' });
        doc.moveDown();

        employees.forEach(emp => {
            doc.fontSize(12).font('Helvetica-Bold').text(emp.nombre_completo);
            doc.font('Helvetica').fontSize(10);
            doc.text(`Email: ${emp.email} - Depto: ${emp.departamento}`);
            doc.text(`Equipos Asignados: ${emp.equipos_asignados}`);
            doc.moveDown(0.5);
        });
        doc.end();
    } catch (error) {
        res.status(500).json({ message: "Error PDF Empleados" });
    }
});

router.get('/employees-excel', authMiddleware('Administrador'), async (req, res) => {
    try {
        const connection = await pool.getConnection();
        const [employees] = await connection.query(`SELECT * FROM agregar_nuevo_empleado`);
        connection.release();

        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Empleados');
        
        worksheet.columns = [
            { header: 'Nombre', key: 'nombre_completo', width: 30 },
            { header: 'Email', key: 'email', width: 30 },
            { header: 'Departamento', key: 'departamento', width: 20 },
            { header: 'Cargo', key: 'cargo', width: 20 }
        ];

        employees.forEach(e => worksheet.addRow(e));

        res.setHeader('Content-Disposition', `attachment; filename="Empleados.xlsx"`);
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        await workbook.xlsx.write(res);
        res.end();
    } catch (error) {
        res.status(500).json({ message: "Error Excel Empleados" });
    }
});

router.get('/assignments-pdf', authMiddleware('Administrador'), async (req, res) => {
    try {
        const connection = await pool.getConnection();
        const [rows] = await connection.query(`
            SELECT a.fecha_asignacion, e.nombre_completo, eq.marca, eq.modelo, a.estado 
            FROM asignaciones a
            JOIN agregar_nuevo_empleado e ON a.id_empleado = e.id_empleado
            JOIN agregar_nuevo_equipo eq ON a.id_equipo = eq.id_equipo
            ORDER BY a.fecha_asignacion DESC
        `);
        connection.release();

        const doc = new PDFDocument({ margin: 40 });
        res.setHeader('Content-Disposition', `attachment; filename="Reporte_Asignaciones.pdf"`);
        res.setHeader('Content-Type', 'application/pdf');
        doc.pipe(res);

        doc.fontSize(18).text('Historial de Asignaciones', { align: 'center' });
        doc.moveDown();

        rows.forEach(r => {
            doc.fontSize(10).text(`${new Date(r.fecha_asignacion).toLocaleDateString()} - ${r.nombre_completo} recibió ${r.marca} ${r.modelo} (${r.estado})`);
            doc.moveDown(0.5);
        });
        doc.end();
    } catch (error) {
        res.status(500).json({ message: "Error PDF Asignaciones" });
    }
});

router.get('/assignments-excel', authMiddleware('Administrador'), async (req, res) => {
    try {
        const connection = await pool.getConnection();
        const [rows] = await connection.query(`
            SELECT a.fecha_asignacion, e.nombre_completo, eq.marca, eq.modelo, a.estado 
            FROM asignaciones a
            JOIN agregar_nuevo_empleado e ON a.id_empleado = e.id_empleado
            JOIN agregar_nuevo_equipo eq ON a.id_equipo = eq.id_equipo
        `);
        connection.release();

        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Asignaciones');
        worksheet.columns = [
            { header: 'Fecha', key: 'fecha_asignacion', width: 15 },
            { header: 'Empleado', key: 'nombre_completo', width: 30 },
            { header: 'Equipo', key: 'marca', width: 30 },
            { header: 'Estado', key: 'estado', width: 15 }
        ];

        rows.forEach(r => worksheet.addRow(r));

        res.setHeader('Content-Disposition', `attachment; filename="Asignaciones.xlsx"`);
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        await workbook.xlsx.write(res);
        res.end();
    } catch (error) {
        res.status(500).json({ message: "Error Excel Asignaciones" });
    }
});

router.get('/statistics-pdf', authMiddleware('Administrador'), async (req, res) => {
    try {
        const connection = await pool.getConnection();
        
        const [statusCounts] = await connection.query("SELECT estado_inicial, COUNT(*) as total FROM agregar_nuevo_equipo GROUP BY estado_inicial");
        const [typeCounts] = await connection.query("SELECT tipo, COUNT(*) as total FROM agregar_nuevo_equipo GROUP BY tipo");
        
        connection.release();

        const doc = new PDFDocument({ margin: 50 });
        res.setHeader('Content-Disposition', `attachment; filename="Reporte_Estadistico.pdf"`);
        res.setHeader('Content-Type', 'application/pdf');
        doc.pipe(res);

        doc.fontSize(20).text('Reporte Estadístico', { align: 'center' });
        doc.moveDown();

        doc.fontSize(14).font('Helvetica-Bold').text('Por Estado:');
        doc.font('Helvetica').fontSize(12);
        statusCounts.forEach(s => doc.text(`• ${s.estado_inicial}: ${s.total}`));
        doc.moveDown();

        doc.fontSize(14).font('Helvetica-Bold').text('Por Tipo:');
        doc.font('Helvetica').fontSize(12);
        typeCounts.forEach(t => doc.text(`• ${t.tipo}: ${t.total}`));

        doc.end();
    } catch (error) {
        console.error("Error PDF Estadísticas:", error);
        res.status(500).json({ message: "Error al generar PDF estadísticas." });
    }
});

router.get('/statistics-excel', authMiddleware('Administrador'), async (req, res) => {
    try {
        const connection = await pool.getConnection();
        const [statusCounts] = await connection.query("SELECT estado_inicial, COUNT(*) as total FROM agregar_nuevo_equipo GROUP BY estado_inicial");
        connection.release();

        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Estadisticas');
        
        worksheet.columns = [
            { header: 'Estado', key: 'estado_inicial', width: 20 },
            { header: 'Total', key: 'total', width: 10 }
        ];

        statusCounts.forEach(s => worksheet.addRow(s));

        res.setHeader('Content-Disposition', `attachment; filename="Estadisticas.xlsx"`);
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        await workbook.xlsx.write(res);
        res.end();
    } catch (error) {
        res.status(500).json({ message: "Error Excel Estadísticas" });
    }
});

router.get('/my-history-pdf', authMiddleware(), async (req, res) => {
    const userId = req.user.id;
    try {
        const connection = await pool.getConnection();
        const [userRows] = await connection.query('SELECT email FROM usuarios WHERE id_usuario = ?', [userId]);
        if (userRows.length === 0) { connection.release(); return res.status(404).json({ message: 'Usuario no encontrado.' }); }
        const email = userRows[0].email;

        const [empRows] = await connection.query('SELECT id_empleado, nombre_completo FROM agregar_nuevo_empleado WHERE email = ?', [email]);
        if (empRows.length === 0) { connection.release(); return res.status(404).json({ message: 'Datos no encontrados.' }); }
        
        const employeeId = empRows[0].id_empleado;
        const employeeName = empRows[0].nombre_completo;

        const [reparaciones] = await connection.query(
            `SELECT eq.marca, eq.modelo, a.fecha_devolucion
             FROM asignaciones a
             JOIN agregar_nuevo_equipo eq ON a.id_equipo = eq.id_equipo
             WHERE a.id_empleado = ? AND a.estado = 'Devuelto'`,
            [employeeId]
        );
        connection.release();

        const doc = new PDFDocument({ margin: 50 });
        res.setHeader('Content-Disposition', `attachment; filename="Historial_Personal.pdf"`);
        res.setHeader('Content-Type', 'application/pdf');
        doc.pipe(res);

        doc.fontSize(18).text(`Historial de ${employeeName}`, { align: 'center' });
        doc.moveDown();
        
        if (reparaciones.length > 0) {
            reparaciones.forEach(r => {
                doc.fontSize(12).text(`• ${r.marca} ${r.modelo} (Finalizado: ${new Date(r.fecha_devolucion).toLocaleDateString()})`);
            });
        } else {
            doc.text("Sin reparaciones finalizadas.");
        }
        doc.end();

    } catch (error) {
        console.error("Error PDF Historial:", error);
        res.status(500).json({ message: "Error al generar historial." });
    }
});

module.exports = router;