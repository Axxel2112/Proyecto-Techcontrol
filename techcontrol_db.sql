-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Servidor: 127.0.0.1
-- Tiempo de generación: 13-11-2025 a las 18:18:54
-- Versión del servidor: 10.4.32-MariaDB
-- Versión de PHP: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Base de datos: `techcontrol_db`
--

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `activos_internos`
--

CREATE TABLE `activos_internos` (
  `id_activo` int(11) NOT NULL,
  `tipo` varchar(100) NOT NULL,
  `marca` varchar(100) NOT NULL,
  `modelo` varchar(100) NOT NULL,
  `nro_serie` varchar(50) NOT NULL,
  `estado` enum('Disponible','Asignado','En Reparación','De Baja') DEFAULT 'Disponible',
  `foto_activo` text DEFAULT NULL,
  `observaciones` text DEFAULT NULL,
  `fecha_compra` date DEFAULT NULL,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `activos_internos`
--

INSERT INTO `activos_internos` (`id_activo`, `tipo`, `marca`, `modelo`, `nro_serie`, `estado`, `foto_activo`, `observaciones`, `fecha_compra`, `updated_at`) VALUES
(1, 'laptop', 'apple', '123', '11111111', 'Asignado', NULL, '', '2025-01-09', '2025-11-02 19:40:40');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `agregar_nuevo_empleado`
--

CREATE TABLE `agregar_nuevo_empleado` (
  `id_empleado` int(11) NOT NULL,
  `nombre_completo` varchar(100) NOT NULL,
  `email` varchar(200) NOT NULL,
  `departamento` enum('Departamento uno','Departamento dos') NOT NULL,
  `cargo` varchar(150) NOT NULL,
  `telefono` varchar(15) DEFAULT NULL,
  `fecha_ingreso` date NOT NULL,
  `estado` enum('Activo','Inactivo','Terminado') DEFAULT 'Activo',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `agregar_nuevo_empleado`
--

INSERT INTO `agregar_nuevo_empleado` (`id_empleado`, `nombre_completo`, `email`, `departamento`, `cargo`, `telefono`, `fecha_ingreso`, `estado`, `created_at`, `updated_at`) VALUES
(6, 'Axel', 'axelavelasquez60@gmail.com', 'Departamento uno', 'Tecnico junior', '1111111111', '2025-09-18', 'Activo', '2025-11-02 19:18:42', '2025-11-02 19:18:42');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `agregar_nuevo_equipo`
--

CREATE TABLE `agregar_nuevo_equipo` (
  `id_equipo` int(11) NOT NULL,
  `cliente_nombre` varchar(255) NOT NULL,
  `cliente_telefono` varchar(50) DEFAULT NULL,
  `cliente_email` varchar(100) DEFAULT NULL,
  `codigo_equipo` varchar(50) NOT NULL,
  `tipo` enum('Laptop','PC','Teclado','Mouse','Monitor','Impresora','Telefono') NOT NULL,
  `marca` varchar(100) NOT NULL,
  `modelo` varchar(100) NOT NULL,
  `nro_serie` varchar(50) NOT NULL,
  `estado_inicial` enum('Disponible','Reparación','Sin Asignar','Asignado','Retirado') NOT NULL,
  `foto_equipo` text DEFAULT NULL,
  `observaciones` text DEFAULT NULL,
  `fecha_ingreso` timestamp NOT NULL DEFAULT current_timestamp(),
  `precio_compra` decimal(10,2) DEFAULT NULL,
  `fecha_compra` date DEFAULT NULL,
  `garantia_hasta` date DEFAULT NULL,
  `ubicacion` varchar(200) DEFAULT NULL,
  `created_by` int(11) DEFAULT NULL,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `agregar_nuevo_equipo`
--

INSERT INTO `agregar_nuevo_equipo` (`id_equipo`, `cliente_nombre`, `cliente_telefono`, `cliente_email`, `codigo_equipo`, `tipo`, `marca`, `modelo`, `nro_serie`, `estado_inicial`, `foto_equipo`, `observaciones`, `fecha_ingreso`, `precio_compra`, `fecha_compra`, `garantia_hasta`, `ubicacion`, `created_by`, `updated_at`) VALUES
(11, 'axel', '1111111111', 'aaaaaaa@gmail.com', '123432', 'PC', 'Dell', 'XPS 13', '123432', 'Asignado', NULL, 'presenta fallas en la bateria\r\n', '2025-11-02 18:31:13', NULL, NULL, NULL, NULL, NULL, '2025-11-02 19:39:14'),
(13, 'asdfadf', '123412341234', 'ascdwqefawsd@gmail.com', '1234123412', 'Laptop', 'Dell', '123123', '1234123412', 'Sin Asignar', NULL, 'pantalla rota', '2025-11-04 03:24:22', NULL, NULL, NULL, NULL, NULL, '2025-11-04 03:24:22');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `asignaciones`
--

CREATE TABLE `asignaciones` (
  `id_asignacion` int(11) NOT NULL,
  `id_empleado` int(11) NOT NULL,
  `id_equipo` int(11) NOT NULL,
  `fecha_asignacion` timestamp NOT NULL DEFAULT current_timestamp(),
  `fecha_devolucion` timestamp NULL DEFAULT NULL,
  `estado` enum('Asignado','Devuelto','En Reparación','Perdido','Dañado') NOT NULL DEFAULT 'Asignado',
  `notas` text DEFAULT NULL,
  `asignado_por` int(11) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `asignaciones`
--

INSERT INTO `asignaciones` (`id_asignacion`, `id_empleado`, `id_equipo`, `fecha_asignacion`, `fecha_devolucion`, `estado`, `notas`, `asignado_por`, `created_at`, `updated_at`) VALUES
(6, 6, 11, '2025-11-02 19:39:13', NULL, 'Asignado', '', NULL, '2025-11-02 19:39:13', '2025-11-02 19:39:13');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `asignaciones_internas`
--

CREATE TABLE `asignaciones_internas` (
  `id_asignacion_int` int(11) NOT NULL,
  `id_activo` int(11) NOT NULL,
  `id_empleado` int(11) NOT NULL,
  `fecha_asignacion` timestamp NOT NULL DEFAULT current_timestamp(),
  `fecha_devolucion` timestamp NULL DEFAULT NULL,
  `estado` enum('Asignado','Devuelto') NOT NULL DEFAULT 'Asignado',
  `notas` text DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `asignaciones_internas`
--

INSERT INTO `asignaciones_internas` (`id_asignacion_int`, `id_activo`, `id_empleado`, `fecha_asignacion`, `fecha_devolucion`, `estado`, `notas`) VALUES
(1, 1, 6, '2025-11-02 19:40:40', NULL, 'Asignado', '');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `configuraciones`
--

CREATE TABLE `configuraciones` (
  `id_configuracion` int(11) NOT NULL,
  `nombre_empresa` varchar(100) NOT NULL,
  `logo_empresa` text DEFAULT NULL,
  `color_principal` varchar(20) NOT NULL,
  `color_secundario` varchar(20) NOT NULL,
  `email_empresa` varchar(100) DEFAULT NULL,
  `telefono_empresa` varchar(20) DEFAULT NULL,
  `direccion_empresa` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `configuraciones`
--

INSERT INTO `configuraciones` (`id_configuracion`, `nombre_empresa`, `logo_empresa`, `color_principal`, `color_secundario`, `email_empresa`, `telefono_empresa`, `direccion_empresa`, `created_at`, `updated_at`) VALUES
(1, 'TechControl Solutions', NULL, '#007bff', '#6c757d', 'admin@techcontrol.com', '+1-234-567-8900', NULL, '2025-08-21 18:40:27', '2025-08-21 18:40:27'),
(2, 'TechControl Solutions', NULL, '#007bff', '#6c757d', 'admin@techcontrol.com', '+1-234-567-8900', NULL, '2025-08-21 18:42:10', '2025-08-21 18:42:10');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `historial`
--

CREATE TABLE `historial` (
  `id_historial` int(11) NOT NULL,
  `usuario` varchar(100) NOT NULL,
  `accion` text NOT NULL,
  `tabla_afectada` varchar(50) DEFAULT NULL,
  `registro_id` int(11) DEFAULT NULL,
  `valores_anteriores` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`valores_anteriores`)),
  `valores_nuevos` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`valores_nuevos`)),
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` text DEFAULT NULL,
  `fecha` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `historial`
--

INSERT INTO `historial` (`id_historial`, `usuario`, `accion`, `tabla_afectada`, `registro_id`, `valores_anteriores`, `valores_nuevos`, `ip_address`, `user_agent`, `fecha`) VALUES
(1, 'admin', 'Sistema inicializado', 'configuraciones', 1, NULL, NULL, NULL, NULL, '2025-08-21 18:40:28'),
(2, 'admin', 'Usuarios iniciales creados', 'usuarios', NULL, NULL, NULL, NULL, NULL, '2025-08-21 18:40:28'),
(3, 'admin', 'Empleados de ejemplo agregados', 'agregar_nuevo_empleado', NULL, NULL, NULL, NULL, NULL, '2025-08-21 18:40:28'),
(4, 'admin', 'Equipos de ejemplo agregados', 'agregar_nuevo_equipo', NULL, NULL, NULL, NULL, NULL, '2025-08-21 18:40:28'),
(5, 'admin', 'Asignaciones iniciales creadas', 'asignaciones', NULL, NULL, NULL, NULL, NULL, '2025-08-21 18:40:28');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `problemas`
--

CREATE TABLE `problemas` (
  `id_problema` int(11) NOT NULL,
  `id_equipo` int(11) NOT NULL,
  `id_empleado` int(11) NOT NULL,
  `descripcion` text NOT NULL,
  `estado` enum('Abierto','En Proceso','Resuelto') DEFAULT 'Abierto',
  `fecha_reporte` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `reportes`
--

CREATE TABLE `reportes` (
  `id_reporte` int(11) NOT NULL,
  `id_empleado` int(11) NOT NULL,
  `id_equipo` int(11) NOT NULL,
  `tipo_reporte` enum('Daño','Pérdida','Mantenimiento','Otro') NOT NULL,
  `descripcion` text NOT NULL,
  `estado` enum('Pendiente','En Proceso','Resuelto') DEFAULT 'Pendiente',
  `fecha_reporte` timestamp NOT NULL DEFAULT current_timestamp(),
  `fecha_resolucion` timestamp NULL DEFAULT NULL,
  `resuelto_por` int(11) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `sesiones_usuario`
--

CREATE TABLE `sesiones_usuario` (
  `id_sesion` varchar(128) NOT NULL,
  `id_usuario` int(11) NOT NULL,
  `expires_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `usuarios`
--

CREATE TABLE `usuarios` (
  `id_usuario` int(11) NOT NULL,
  `nombre_usuario` varchar(100) NOT NULL,
  `email` varchar(100) DEFAULT NULL,
  `nombre_completo` varchar(100) DEFAULT NULL,
  `contrasena` varchar(255) NOT NULL,
  `rol` enum('Administrador','Usuario','Viewer') NOT NULL,
  `departamento` varchar(100) DEFAULT NULL,
  `activo` tinyint(1) DEFAULT 1,
  `ultimo_acceso` timestamp NULL DEFAULT NULL,
  `fecha_creacion` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `notify_on_assign` tinyint(1) DEFAULT 1,
  `notify_on_report` tinyint(1) DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `usuarios`
--

INSERT INTO `usuarios` (`id_usuario`, `nombre_usuario`, `email`, `nombre_completo`, `contrasena`, `rol`, `departamento`, `activo`, `ultimo_acceso`, `fecha_creacion`, `updated_at`, `notify_on_assign`, `notify_on_report`) VALUES
(1, 'admin', 'admin@techcontrol.com', 'Administrador del Sistema', '$2a$10$l9PuKvV14mVDqmqqtHWNle1p8DXNSNpB5i3oFbUSaWWuoAF4l6RKa', 'Administrador', 'TI', 1, NULL, '2025-08-21 18:40:27', '2025-10-30 19:27:55', 1, 1),
(12, 'Axel Ariel', 'axelavelasquez60@gmail.com', 'Axel', '$2a$10$STsSDdJ4vz92WfkzooZ7MO9BBcDvqwqtHgSx/qN5FWn4xl2lZg06m', 'Usuario', NULL, 1, NULL, '2025-11-02 19:18:43', '2025-11-02 19:18:43', 1, 1);

--
-- Índices para tablas volcadas
--

--
-- Indices de la tabla `activos_internos`
--
ALTER TABLE `activos_internos`
  ADD PRIMARY KEY (`id_activo`),
  ADD UNIQUE KEY `nro_serie` (`nro_serie`);

--
-- Indices de la tabla `agregar_nuevo_empleado`
--
ALTER TABLE `agregar_nuevo_empleado`
  ADD PRIMARY KEY (`id_empleado`),
  ADD UNIQUE KEY `email` (`email`),
  ADD UNIQUE KEY `telefono` (`telefono`),
  ADD KEY `idx_empleado_email` (`email`),
  ADD KEY `idx_empleado_departamento` (`departamento`);

--
-- Indices de la tabla `agregar_nuevo_equipo`
--
ALTER TABLE `agregar_nuevo_equipo`
  ADD PRIMARY KEY (`id_equipo`),
  ADD UNIQUE KEY `codigo_equipo` (`codigo_equipo`),
  ADD UNIQUE KEY `nro_serie` (`nro_serie`),
  ADD KEY `idx_equipo_codigo` (`codigo_equipo`),
  ADD KEY `idx_equipo_tipo` (`tipo`),
  ADD KEY `idx_equipo_estado` (`estado_inicial`);

--
-- Indices de la tabla `asignaciones`
--
ALTER TABLE `asignaciones`
  ADD PRIMARY KEY (`id_asignacion`),
  ADD KEY `idx_asignacion_empleado` (`id_empleado`),
  ADD KEY `idx_asignacion_equipo` (`id_equipo`),
  ADD KEY `idx_asignacion_estado` (`estado`);

--
-- Indices de la tabla `asignaciones_internas`
--
ALTER TABLE `asignaciones_internas`
  ADD PRIMARY KEY (`id_asignacion_int`),
  ADD KEY `id_activo` (`id_activo`),
  ADD KEY `id_empleado` (`id_empleado`);

--
-- Indices de la tabla `configuraciones`
--
ALTER TABLE `configuraciones`
  ADD PRIMARY KEY (`id_configuracion`);

--
-- Indices de la tabla `historial`
--
ALTER TABLE `historial`
  ADD PRIMARY KEY (`id_historial`),
  ADD KEY `idx_historial_fecha` (`fecha`),
  ADD KEY `idx_historial_usuario` (`usuario`);

--
-- Indices de la tabla `problemas`
--
ALTER TABLE `problemas`
  ADD PRIMARY KEY (`id_problema`),
  ADD KEY `id_equipo` (`id_equipo`),
  ADD KEY `id_empleado` (`id_empleado`);

--
-- Indices de la tabla `reportes`
--
ALTER TABLE `reportes`
  ADD PRIMARY KEY (`id_reporte`),
  ADD KEY `id_empleado` (`id_empleado`),
  ADD KEY `id_equipo` (`id_equipo`);

--
-- Indices de la tabla `sesiones_usuario`
--
ALTER TABLE `sesiones_usuario`
  ADD PRIMARY KEY (`id_sesion`),
  ADD KEY `id_usuario` (`id_usuario`);

--
-- Indices de la tabla `usuarios`
--
ALTER TABLE `usuarios`
  ADD PRIMARY KEY (`id_usuario`),
  ADD UNIQUE KEY `nombre_usuario` (`nombre_usuario`),
  ADD UNIQUE KEY `email` (`email`);

--
-- AUTO_INCREMENT de las tablas volcadas
--

--
-- AUTO_INCREMENT de la tabla `activos_internos`
--
ALTER TABLE `activos_internos`
  MODIFY `id_activo` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT de la tabla `agregar_nuevo_empleado`
--
ALTER TABLE `agregar_nuevo_empleado`
  MODIFY `id_empleado` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=14;

--
-- AUTO_INCREMENT de la tabla `agregar_nuevo_equipo`
--
ALTER TABLE `agregar_nuevo_equipo`
  MODIFY `id_equipo` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=14;

--
-- AUTO_INCREMENT de la tabla `asignaciones`
--
ALTER TABLE `asignaciones`
  MODIFY `id_asignacion` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

--
-- AUTO_INCREMENT de la tabla `asignaciones_internas`
--
ALTER TABLE `asignaciones_internas`
  MODIFY `id_asignacion_int` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT de la tabla `configuraciones`
--
ALTER TABLE `configuraciones`
  MODIFY `id_configuracion` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT de la tabla `historial`
--
ALTER TABLE `historial`
  MODIFY `id_historial` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- AUTO_INCREMENT de la tabla `problemas`
--
ALTER TABLE `problemas`
  MODIFY `id_problema` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `reportes`
--
ALTER TABLE `reportes`
  MODIFY `id_reporte` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT de la tabla `usuarios`
--
ALTER TABLE `usuarios`
  MODIFY `id_usuario` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=14;

--
-- Restricciones para tablas volcadas
--

--
-- Filtros para la tabla `asignaciones`
--
ALTER TABLE `asignaciones`
  ADD CONSTRAINT `asignaciones_ibfk_1` FOREIGN KEY (`id_empleado`) REFERENCES `agregar_nuevo_empleado` (`id_empleado`),
  ADD CONSTRAINT `asignaciones_ibfk_2` FOREIGN KEY (`id_equipo`) REFERENCES `agregar_nuevo_equipo` (`id_equipo`);

--
-- Filtros para la tabla `asignaciones_internas`
--
ALTER TABLE `asignaciones_internas`
  ADD CONSTRAINT `asignaciones_internas_ibfk_1` FOREIGN KEY (`id_activo`) REFERENCES `activos_internos` (`id_activo`),
  ADD CONSTRAINT `asignaciones_internas_ibfk_2` FOREIGN KEY (`id_empleado`) REFERENCES `agregar_nuevo_empleado` (`id_empleado`);

--
-- Filtros para la tabla `problemas`
--
ALTER TABLE `problemas`
  ADD CONSTRAINT `problemas_ibfk_1` FOREIGN KEY (`id_equipo`) REFERENCES `agregar_nuevo_equipo` (`id_equipo`),
  ADD CONSTRAINT `problemas_ibfk_2` FOREIGN KEY (`id_empleado`) REFERENCES `usuarios` (`id_usuario`);

--
-- Filtros para la tabla `reportes`
--
ALTER TABLE `reportes`
  ADD CONSTRAINT `reportes_ibfk_1` FOREIGN KEY (`id_empleado`) REFERENCES `agregar_nuevo_empleado` (`id_empleado`),
  ADD CONSTRAINT `reportes_ibfk_2` FOREIGN KEY (`id_equipo`) REFERENCES `agregar_nuevo_equipo` (`id_equipo`);

--
-- Filtros para la tabla `sesiones_usuario`
--
ALTER TABLE `sesiones_usuario`
  ADD CONSTRAINT `sesiones_usuario_ibfk_1` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`);
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
