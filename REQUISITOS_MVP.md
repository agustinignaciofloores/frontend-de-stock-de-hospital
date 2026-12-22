# Requisitos Funcionales y MVP

## Alcance general

Sistema enfocado en la **gestión de stock hospitalario** y la coordinación operativa entre **Administración**, **Almacén**, **Cocina** y **Nutrición**. Los únicos roles de acceso son `admin`/`administrador`, `almacenero`, `cocinero` y `nutricionista`. Los pacientes existen únicamente como padrón de referencia para asignar menús y dietas.

## Requisitos de inventario y almacén

| ID | Requisito | Evidencia actual | Estado |
|---|---|---|---|
| INV-01 | Consultar inventario y catálogo con categoría, subcategoría, unidad, lote, proveedor, vencimiento y stock. | `GET /api/inventario` y `GET /api/productos`. | Implementado. |
| INV-02 | Crear, editar y eliminar productos/lotes normalizando subcategorías de alimentos al `CHECK` de PostgreSQL. | `/api/inventario`, `/api/productos` y `normalizarCategoriaProducto()` con test unitario. | Implementado y probado. |
| INV-03 | Registrar entradas y salidas con cantidad positiva y responsable (por defecto el usuario autenticado). | `POST /api/inventario/movimiento` y `POST /api/inventario`. | Implementado y probado. |
| INV-04 | Impedir salidas superiores al stock disponible y rechazar tipos inválidos. | Validación + bloqueo `FOR UPDATE` en transacción Sequelize. | Implementado y probado. |
| INV-05 | Registrar ingresos documentados actualizando stock y creando el movimiento de entrada con gasto total. | `POST /api/ingresos` transaccional. | Implementado. |
| INV-06 | Consultar movimientos, reportes de gasto y alertas de stock crítico. | `/api/almacen/movimientos`, `/api/reportes/almacen`, `almacenero.html` y `dashboard.html`. | Implementado. |
| INV-07 | Gestionar proveedores (baja lógica). | CRUD `/api/proveedores`. | Implementado. |
| INV-08 | Mostrar KPIs globales de stock, requisiciones pendientes y personal activo en el panel admin. | `dashboard.html` y `dashboard.js`. | Implementado. |

## Requisitos de requisiciones (Almacén ↔ Cocina / Nutrición)

| ID | Requisito | Evidencia actual | Estado |
|---|---|---|---|
| REQ-01 | Crear requisiciones desde Cocina o Nutrición. | `POST /api/requisiciones` limitado a `cocinero`, `nutricionista` y `admin`. | Implementado. |
| REQ-02 | Listar solicitudes propias (cocina/nutrición) o cola completa (almacén/admin). | `GET /api/requisiciones`. | Implementado. |
| REQ-03 | Separar stock de almacén y stock de cocina. | `productos.stock_actual` y `stock_cocina`. | Implementado. |
| REQ-04 | Cambiar estado de una requisición desde Almacén. | `PATCH /api/requisiciones/:id/estado`. | Implementado. |
| REQ-05 | Surtir lotes en orden FIFO y acreditar stock de cocina en una sola transacción. | `services/requisicion-stock.service.js` con bloqueo de filas y movimientos de salida. | Implementado y probado con mocks. |
| REQ-06 | Gestionar estados `PENDIENTE`, `EN_PROCESO`, `SURTIDO` y `RECHAZADO`. | Restricción SQL y modelo Sequelize. | Implementado. |

## Requisitos de nutrición y cocina

| ID | Requisito | Evidencia actual | Estado |
|---|---|---|---|
| NUT-01 | Gestionar recetas culinarias y sus ingredientes vinculados a productos. | CRUD `/api/nutricionista/recetas` y `/detalles`. | Implementado y probado. |
| NUT-02 | Gestionar menús diarios por fecha y turno (`desayuno`, `almuerzo`, `merienda`, `cena`). | CRUD `/api/nutricionista/menus` y `/api/menus`. | Implementado. |
| NUT-03 | Asignar y quitar recetas en un menú con porciones y momento. | `/api/nutricionista/menus/:id/recetas`. | Implementado. |
| NUT-04 | Gestionar el padrón de pacientes para dietas sin exigir cuenta ni rol `paciente`. | `/api/pacientes`, `/api/pacientes/buscar` y `/api/nutricionista/pacientes`. | Implementado y probado. |
| NUT-05 | Planificar menús por paciente/fecha y consultar historia clínica en lectura. | `/api/nutricionista/planificaciones` y `/historia-clinica`. | Implementado. |
| NUT-06 | Consultar desde Cocina la planilla diaria, menús, dietas y marcar entregas. | `GET /api/cocina/planificacion`, `/menus`, `/dietas` y `POST /dietas/:id/entregada`. | Implementado. |

## Requisitos transversales y de seguridad

| ID | Requisito | Estado |
|---|---|---|
| AUTH-01 | Registro público restringido a los roles operativos (`almacenero`, `cocinero`, `nutricionista`) con `bcryptjs` en transacción completa. | Implementado. |
| AUTH-02 | Login con migración automática de contraseñas heredadas en texto plano a bcrypt y emisión de JWT HS256 (1 h). | Implementado y probado. |
| AUTH-03 | Exigir `Authorization: Bearer <token>` en todas las rutas `/api` excepto login y registro. | Implementado y probado. |
| AUTH-04 | Autorizar únicamente los 4 roles (`admin`/`administrador`, `almacenero`, `cocinero`, `nutricionista`) y denegar rutas no declaradas. | Implementado y probado. |
| AUTH-05 | Rechazar asignación de roles ajenos al dominio de stock en `/api/personal` y `/api/usuarios`. | Implementado y probado. |
| DATA-01 | Persistir en PostgreSQL con `CHECK (stock_actual >= 0)` y `CHECK` de roles unificado. | Implementado en `database_schema.sql` y `compat.js`. |
| API-01 | Respuestas de error JSON normalizadas y ocultamiento de detalles internos en HTTP `500`. | Implementado y probado. |
| UI-01 | Sidebar unificado sin enlaces rotos ni páginas heredadas (`movimientos` de camas, `patologías` inexistente). | Implementado. |

## Criterios de aceptación del MVP

1. Un usuario habilitado puede iniciar sesión, recibir un JWT válido y ser redirigido únicamente a la vista de su rol.
2. Almacén/Admin puede crear productos (incluyendo subcategorías de alimentos), proveedores, ingresos y movimientos sin errores de `CHECK`.
3. Una salida o un surtido nunca deja stock negativo ni modifica registros si falla alguna validación.
4. Cocina y Nutrición pueden solicitar insumos; Almacén procesa y surte en orden FIFO acreditando `stock_cocina`.
5. Nutrición puede administrar recetas, menús y planificaciones usando el padrón de pacientes sin cuentas `paciente`.
6. El panel de administración refleja KPIs reales de inventario, gasto, stock crítico, requisiciones pendientes y personal activo.

## Verificación actual y pendientes

- **Verificado localmente:** ejecución de `npm test` en `backend/`: `26` pruebas aprobadas, `0` fallidas y `1` prueba de integración SQL omitida porque no se configuró `TEST_DATABASE_URL`.
- **Pendiente con base real / despliegue:**
  - Ejecutar `database_schema.sql` (o definir `TEST_DATABASE_URL`) contra una base PostgreSQL de prueba; la prueba de integración del esquema no se ejecutó en la última verificación.
  - Verificar si la base de producción contiene usuarios con roles heredados (`paciente`, `doctor`, etc.) antes de aplicar el `CHECK usuarios_rol_check` de `compat.js`.
  - Validar el despliegue end-to-end en Render y Vercel con una cuenta de cada uno de los 4 roles.
