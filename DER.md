# Diagrama Entidad-Relación (DER)

El modelo de datos usa PostgreSQL y Sequelize, enfocado en la gestión de **stock del almacén**, **requisiciones FIFO**, **cocina** y **nutrición**. Los únicos roles de acceso al sistema son `admin`/`administrador`, `almacenero`, `cocinero` y `nutricionista`.

## Diagrama principal

```mermaid
erDiagram
    PAIS ||--o{ PROVINCIA : contiene
    PROVINCIA ||--o{ LOCALIDAD : contiene
    PAIS o|--o{ DIRECCION : ubica
    PROVINCIA o|--o{ DIRECCION : ubica
    LOCALIDAD o|--o{ DIRECCION : ubica
    PAIS o|--o{ PERSONA : nacionalidad
    DIRECCION o|--o{ PERSONA : domicilia

    PERSONA ||--o{ USUARIO : tiene
    ROL o|--o{ USUARIO : clasifica
    USUARIO o|--o{ PACIENTE : vincula_opcional

    USUARIO o|--o{ REQUISICION_STOCK : solicita
    USUARIO o|--o{ REQUISICION_STOCK : procesa
    USUARIO o|--o{ MOVIMIENTO_INVENTARIO : registra
    USUARIO o|--o{ INGRESO_ALMACEN : registra

    PROVEEDOR o|--o{ PRODUCTO : suministra
    PROVEEDOR o|--o{ MOVIMIENTO_INVENTARIO : referencia
    PROVEEDOR o|--o{ INGRESO_ALMACEN : entrega

    PRODUCTO ||--o{ MOVIMIENTO_INVENTARIO : modifica
    PRODUCTO ||--o{ INGRESO_ALMACEN_DETALLE : se_incorpora
    INGRESO_ALMACEN ||--o{ INGRESO_ALMACEN_DETALLE : contiene
    PRODUCTO ||--o| STOCK_COCINA : tiene_existencia
    PRODUCTO ||--o{ REQUISICION_STOCK : es_solicitado

    USUARIO ||--o{ RECETA_COCINA : crea
    RECETA_COCINA ||--o{ DETALLE_RECETA_COCINA : contiene
    PRODUCTO ||--o{ DETALLE_RECETA_COCINA : se_utiliza

    MENU ||--o{ MENU_RECETA : incluye
    RECETA_COCINA ||--o{ MENU_RECETA : integra
    PACIENTE ||--o{ PLANIFICACION_DIETA_PACIENTE : recibe
    MENU ||--o{ PLANIFICACION_DIETA_PACIENTE : se_asigna
    USUARIO ||--o{ PLANIFICACION_DIETA_PACIENTE : registra

    PACIENTE ||--o{ HISTORIAL_MEDICO : tiene
    PACIENTE ||--o{ DIETA_PACIENTE : tiene
    MEDICO o|--o{ HISTORIAL_MEDICO : registra
    MEDICO o|--o{ DIETA_PACIENTE : indica
    PATOLOGIA o|--o{ HISTORIAL_MEDICO : clasifica
```

Las conexiones opcionales indican que la fila relacionada puede no existir
(por ejemplo, un paciente puede no tener `usuario_id`). El padrón de pacientes
no concede acceso al sistema: no hay un rol `paciente` habilitado.

## Entidades activas (24 modelos Sequelize)

| Entidad | Tabla SQL | Función |
|---|---|---|
| `Pais`, `Provincia`, `Localidad`, `Direccion` | `paises`, `provincias`, `localidades`, `direcciones` | Datos geográficos y domicilio de personas. |
| `Persona` | `personas` | Datos personales compartidos por los usuarios del sistema. |
| `Rol` | `roles` | Catálogo de roles (`admin`, `administrador`, `almacenero`, `cocinero`, `nutricionista`). |
| `Usuario` | `usuarios` | Cuenta de acceso con contraseña hasheada (`bcryptjs`), rol y vínculo opcional `id_rol`. |
| `Proveedor` | `proveedores` | Empresa que suministra insumos (baja lógica mediante `activo`). |
| `Producto` | `productos` | Artículo de almacén: categoría base, subcategoría en `descripcion`, unidad, lote, vencimiento, precio y stock (`CHECK >= 0`). |
| `MovimientoInventario` | `movimientos_inventario` | Trazabilidad de entradas, salidas y ajustes con responsable, proveedor, costo y vencimiento. |
| `IngresoAlmacen` / `DetalleIngresoAlmacen` | `ingresos_almacen`, `ingresos_almacen_detalles` | Cabecera y detalle de compras/ingresos al almacén (genera también movimiento de entrada). |
| `StockCocina` | `stock_cocina` | Existencia separada y exclusiva de cocina por producto (`CHECK >= 0`). |
| `RequisicionStock` | `requisiciones_stock` | Solicitud de insumos de cocina/nutrición y estado de su despacho por almacén. |
| `RecetaCocina` / `DetalleRecetaCocina` | `recetas_cocina`, `detalles_recetas_cocina` | Preparaciones culinarias con porciones base e ingredientes vinculados a `productos`. |
| `Menu` / `MenuReceta` | `menus`, `menus_recetas` | Menús diarios (índice único por `(fecha, COALESCE(turno, ''))`) y sus recetas. |
| `PlanificacionDietaPaciente` | `planificacion_dieta_paciente` | Asignación de menú, fecha y adaptación clínica a un paciente. |
| `Paciente` | `pacientes` | Padrón de pacientes para asignación de dietas y menús (no requiere cuenta de usuario ni rol `paciente`). |
| `Patologia`, `Medico`, `HistorialMedico`, `DietaPaciente` | `patologias`, `medicos`, `historiales_medicos`, `dietas_pacientes` | Referencia clínica consultada en lectura por Nutrición y Cocina. |

## Flujo de reposición (FIFO)

1. Cocina o Nutrición crea una `requisicion_stock` en estado `PENDIENTE`. (`cocinero_id` almacena el `id_usuario` solicitante para ambos roles).
2. Almacén puede cambiarla a `EN_PROCESO`, `SURTIDO` o `RECHAZADO`.
3. Al marcar `SURTIDO`, el backend ejecuta una transacción:
   - bloquea la requisición y los lotes del producto (`FOR UPDATE`);
   - verifica disponibilidad total entre lotes activos del mismo nombre y categoría base;
   - descuenta `productos.stock_actual` en orden FIFO (`created_at`, luego `id`);
   - registra un `movimiento_inventario` de `salida` por cada lote consumido (`referencia: REQ-{id}`);
   - acredita `stock_cocina` mediante `INSERT ... ON CONFLICT DO UPDATE`.
4. Si una validación falla, se hace rollback sin alterar stock ni crear movimientos.

## Reglas y estados relevantes

- **Roles de usuario (`usuarios.rol`):** `admin`, `administrador` (normalizado a `admin` en JWT), `almacenero`, `cocinero`, `nutricionista`.
- **Categorías de producto (`productos.categoria`):** `medicamento`, `alimento`, `material`, `equipo`. Subcategorías de alimentos (`verduras`, `frutas`, `carnes`, `pollo`, `aguas`, etc.) se normalizan a `alimento` y se conservan en `descripcion`.
- **Requisición:** `PENDIENTE`, `EN_PROCESO`, `SURTIDO`, `RECHAZADO`.
- **Movimiento de inventario:** `entrada`, `salida`, `ajuste`.
- **Menú:** turno `desayuno`, `almuerzo`, `merienda` o `cena`.
- **Planificación:** estado predeterminado `ASIGNADA`.

## Entidades eliminadas respecto a versiones anteriores

Se eliminaron del esquema, los modelos y la API las tablas que no pertenecen al dominio de stock hospitalario: `turnos`, `recetas` y `recetas_detalles` (recetas médicas), `donaciones`, `visitas`, `habitaciones` y `movimientos` (traslados de camas).
