# Guía general del proyecto

## 1. ¿Qué problema resuelve?

Este sistema web organiza el stock de un hospital y conecta el trabajo de
Administración, Almacén, Cocina y Nutrición. Permite saber qué productos hay,
registrar entradas y salidas, y dejar constancia de quién hizo cada operación.

También coordina la reposición de productos para Cocina y Nutrición. Cuando
Almacén aprueba una solicitud, el sistema descuenta los lotes del almacén y
acredita el stock de Cocina en una sola operación segura.

El padrón de pacientes se usa para planificar menús y dietas. Un paciente no
necesita una cuenta para iniciar sesión ni un rol de acceso al sistema.

## 2. Mapa rápido

El proyecto tiene dos aplicaciones que trabajan juntas:

```text
Navegador
  └── Frontend: páginas HTML, estilos CSS y JavaScript
        └── solicitudes HTTP a la API
              └── Backend: rutas, permisos y reglas del negocio
                    └── Sequelize: modelos y transacciones
                          └── PostgreSQL: datos persistentes
```

| Parte | Responsabilidad | Tecnología |
|---|---|---|
| Frontend (`frontend/`) | Formularios y pantallas para cada área. | HTML, CSS y JavaScript |
| Backend (`backend/`) | API, autenticación, permisos y operaciones del negocio. | Node.js, Express 5 y Sequelize |
| Base de datos | Usuarios, productos, movimientos, menús, pacientes y demás registros. | PostgreSQL |

El frontend y el backend se ejecutan por separado. En desarrollo, el frontend
se sirve en `http://localhost:3000` y la API en `http://localhost:3001`.

## 3. Quién usa el sistema

| Rol | Qué puede hacer principalmente |
|---|---|
| `admin` / `administrador` | Supervisar el sistema, consultar indicadores y gestionar usuarios, personal, roles, personas e inventario. `administrador` se normaliza a `admin` durante la autenticación. |
| `almacenero` | Administrar productos, proveedores, ingresos y movimientos; revisar reportes y atender requisiciones. |
| `cocinero` | Consultar menús y dietas, revisar el stock de Cocina, gestionar la planilla diaria y pedir productos al almacén. |
| `nutricionista` | Crear recetas y menús, planificar dietas por paciente, consultar información clínica de lectura y pedir productos al almacén. |

Los pacientes aparecen en el padrón clínico y no son un rol de inicio de sesión.
La base de datos permite vincular opcionalmente un paciente con un usuario, pero
las funciones de planificación no requieren esa cuenta.

## 4. Qué ocurre al iniciar sesión

1. La persona ingresa sus credenciales en `frontend/src/pages/index.html`.
2. El frontend envía usuario y contraseña a `POST /api/login`.
3. El backend comprueba la contraseña y devuelve un token JWT firmado, con una
   duración de una hora, junto con los datos del usuario.
4. El navegador guarda el token y el perfil en `localStorage` y abre la pantalla
   correspondiente al rol.
5. Las solicitudes a la API incluyen el token en
   `Authorization: Bearer <token>`. El utilitario común del frontend agrega ese
   encabezado automáticamente.
6. El middleware del backend verifica la firma y el vencimiento del token y
   aplica los permisos del rol antes de ejecutar la operación solicitada.

El frontend controla la navegación y la experiencia visual; la autorización
real se valida en el backend. Ocultar un botón en la página no sustituye los
permisos de la API.

## 5. Flujos importantes del negocio

### Registrar un ingreso al almacén

Al recibir productos, Almacén registra el proveedor, los artículos y las
cantidades. `POST /api/ingresos` guarda el ingreso, aumenta el stock de cada
producto y registra el movimiento de tipo `entrada`. Estas escrituras forman
parte de una transacción: si una falla, no queda un ingreso parcial.

### Registrar una salida o un ajuste

Cada movimiento identifica el producto, tipo, cantidad y responsable. El
backend valida la operación y modifica el stock en una transacción. Una salida
no puede superar las existencias disponibles. Si no se especifica responsable,
se usa el usuario autenticado.

### Solicitar y entregar productos (requisición FIFO)

1. Cocina o Nutrición crea una requisición indicando el producto y la cantidad.
   Se registra como `PENDIENTE`.
2. Almacén consulta la cola y puede pasarla a `EN_PROCESO`, `SURTIDO` o
   `RECHAZADO`.
3. Al surtirla, el backend bloquea las filas relevantes para evitar que dos
   operaciones consuman simultáneamente las mismas existencias.
4. La cantidad se descuenta de los lotes disponibles en orden FIFO: primero los
   creados antes y, ante empate, el de menor identificador.
5. Se registra un movimiento de salida por cada lote usado y se acredita la
   cantidad entregada en `stock_cocina`.
6. El cambio de estado, los descuentos, los movimientos y la acreditación se
   confirman juntos. Si falta stock o falla una validación, se revierte todo.

`productos.stock_actual` representa el stock del almacén; `stock_cocina`
representa por separado lo recibido por Cocina.

### Planificar una dieta

Nutrición administra recetas con ingredientes vinculados a productos, organiza
recetas en menús por fecha y turno, y asigna un menú a un paciente para una
fecha. Cocina consulta los menús y la planificación diaria, revisa las dietas y
puede marcar su entrega.

La historia clínica que se consulta desde Nutrición es de lectura; el sistema
mantiene además el padrón y las referencias clínicas necesarias para esa
planificación.

## 6. Datos principales

El backend tiene 24 modelos Sequelize activos. Estas son las entidades y
relaciones más importantes:

- **Acceso y personas:** `Personas`, `Usuarios` y `Roles`. Una cuenta pertenece
  a una persona y tiene un rol de acceso.
- **Almacén:** `Productos`, `Proveedores`, `IngresosAlmacen`,
  `DetalleIngresoAlmacen` y `MovimientosInventario`.
- **Reposición a Cocina:** `RequisicionesStock` registra las solicitudes y
  `StockCocina` conserva las cantidades acreditadas para Cocina.
- **Nutrición y Cocina:** `RecetasCocina`, `DetalleRecetaCocina`, `Menus`,
  `MenuReceta` y `PlanificacionDietaPaciente`.
- **Referencia clínica:** `Pacientes`, `DietasPaciente`, `HistorialMedico`,
  `Medico` y `Patologia`.
- **Ubicación:** `Pais`, `Provincia`, `Localidad` y `Direccion`.

El diagrama con las relaciones está en [DER.md](DER.md); las reglas que debe
cumplir la primera versión están en [REQUISITOS_MVP.md](REQUISITOS_MVP.md).
El detalle técnico de la API está en `backend/README.md` y
`backend/ARQUITECTURA_BACKEND.md` dentro del proyecto completo.

## 7. Reglas que conviene recordar

- Los roles funcionales son administración, almacén, cocina y nutrición. El
  nombre `administrador` se acepta como alias compatible de `admin`.
- Las categorías base de producto son `medicamento`, `alimento`, `material` y
  `equipo`. Una subcategoría alimentaria, como `verduras` o `pollo`, se guarda
  como `alimento`; su detalle se conserva en `descripcion`.
- El stock no puede ser negativo. Las salidas y los surtidos validan la
  disponibilidad dentro de una transacción.
- Las requisiciones usan los estados `PENDIENTE`, `EN_PROCESO`, `SURTIDO` y
  `RECHAZADO`.
- Un menú tiene fecha y turno (`desayuno`, `almuerzo`, `merienda` o `cena`).
  La base evita duplicar la combinación de fecha y turno.
- Las contraseñas se guardan con hash `bcryptjs`; el JWT no reemplaza la
  validación de permisos en cada ruta.

## 8. Dónde buscar el código

### Backend

- `backend/server.js`: inicia Express, configura los middlewares y conecta los
  routers.
- `backend/db.js`: configura la conexión Sequelize con PostgreSQL.
- `backend/middleware/`: autenticación, autorización y formato de errores.
- `backend/routes/`: endpoints agrupados por área funcional.
- `backend/controllers/`: lógica de controladores para Nutrición y
  requisiciones.
- `backend/services/requisicion-stock.service.js`: surtido FIFO transaccional.
- `backend/models/`: definición y asociaciones de los 24 modelos.
- `backend/database/database_schema.sql`: esquema SQL y datos de ejemplo.
- `backend/compat.js`: ajustes de compatibilidad que se aplican al iniciar.
- `backend/test/`: pruebas automáticas.

### Frontend

- `frontend/src/pages/index.html`: inicio de sesión y registro.
- `frontend/src/pages/`: páginas por rol y pantallas de gestión.
- `frontend/src/pages/*.js`: comportamiento de las páginas que necesitan
  interacción con la API.
- `frontend/src/utils/utils.js`: utilidades compartidas, llamadas autenticadas,
  alertas y navegación.
- `frontend/src/api/config.js`: URL pública del backend.
- `frontend/src/estilo.css`: estilos compartidos.

## 9. Ejecutar en desarrollo

Se necesita Node.js 20 o posterior y una instancia de PostgreSQL. Configura
`backend/.env` con una URL de base de datos (`DATABASE_URL`) o con las variables
`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` y `DB_PASSWORD`. Define también
`JWT_SECRET`; si no se define, el backend deriva uno a partir de la conexión a
la base de datos.

En una terminal, inicia el backend:

```powershell
cd backend
npm ci
npm test
npm start
```

En otra terminal, inicia el frontend:

```powershell
cd frontend
npm ci
npm start
```

La API responde en `http://localhost:3001`; `GET /health` sirve para comprobar
que está activa. El frontend se sirve en `http://localhost:3000`. Para
desarrollo local, configura `frontend/src/api/config.js` para que
`window.BACKEND_ORIGIN` apunte a `http://localhost:3001`. Como el frontend es
estático, no lee archivos `.env` en tiempo de ejecución; su configuración no
debe contener secretos.

## 10. Pruebas y despliegue

El backend ejecuta las pruebas con `npm test` (`node --test`). La suite cubre
autenticación, roles, validaciones de inventario, requisiciones FIFO y partes
del esquema. La prueba que necesita PostgreSQL se omite si no se configura
`TEST_DATABASE_URL` con una base de prueba.

El backend está preparado para Render y el frontend para Vercel. El despliegue
necesita que la URL de la API configurada en el frontend corresponda al backend
publicado y que este tenga sus variables de entorno y base de datos configuradas.
