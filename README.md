# Sistema de gestión de stock hospitalario

Aplicación para administrar el stock de un hospital y coordinar las tareas de
Administración, Almacén, Cocina y Nutrición. Este repositorio contiene el
frontend y la documentación general del sistema; el backend se desarrolla y
despliega por separado.

## Funcionalidades

- Inicio de sesión con JWT y control de permisos según el rol.
- Gestión de productos, proveedores, ingresos, movimientos y reportes de stock.
- Solicitudes de reposición entre Cocina/Nutrición y Almacén con despacho FIFO.
- Stock de almacén y de Cocina registrado por separado.
- Recetas culinarias, menús por fecha y turno, y planificación de dietas por
  paciente.
- Panel de administración con indicadores y accesos a la gestión.

Los pacientes son registros de referencia para dietas y menús. No son un rol de
usuario y no necesitan una cuenta para iniciar sesión.

## Roles

| Rol | Responsabilidad principal |
|---|---|
| `admin` / `administrador` | Administración y supervisión general. `administrador` es un alias compatible de `admin`. |
| `almacenero` | Inventario, ingresos, movimientos, reportes y requisiciones. |
| `cocinero` | Menús, planilla diaria, stock de Cocina y solicitudes. |
| `nutricionista` | Recetas, menús, dietas, pacientes y solicitudes. |

## Ejecutar el frontend

Requiere Node.js 20 o posterior. Desde la raíz de este repositorio:

```powershell
npm ci
npm start
```

Abre `http://localhost:3000`. El sitio es estático y no requiere un paso de
compilación.

El origen de la API está definido en `src/api/config.js` mediante
`window.BACKEND_ORIGIN`. Para desarrollo local, cambia ese valor a
`http://localhost:3001` y ejecuta el backend local en ese puerto. El frontend
no carga variables `.env` en tiempo de ejecución; no guardes claves ni otros
secretos en su configuración.

## Backend y datos

La API complementaria usa Node.js, Express 5, Sequelize y PostgreSQL. En el
entorno de desarrollo completo está en `backend/`; configura allí
`.env` con los datos de conexión (`DATABASE_URL` o `DB_HOST`,
`DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) y `JWT_SECRET`.

Desde la raíz común del checkout completo, inicia el backend en una terminal
separada:

```powershell
cd backend
npm ci
npm test
npm start
```

La API escucha en `http://localhost:3001`; `GET /health` comprueba su estado.
La prueba del esquema que requiere una base PostgreSQL se habilita con
`TEST_DATABASE_URL` apuntando a una base de prueba.

## Documentación

- [PROYECTO.md](PROYECTO.md): guía para entender el sistema y seguir sus flujos.
- [DER.md](DER.md): diagrama y descripción de las entidades y relaciones.
- [REQUISITOS_MVP.md](REQUISITOS_MVP.md): alcance, requisitos y aceptación del MVP.

En el checkout completo del proyecto, el backend incluye además
`backend/README.md` y `backend/ARQUITECTURA_BACKEND.md`.
