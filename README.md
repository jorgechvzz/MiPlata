# MiPlata

Plataforma web de finanzas personales: registra ingresos y gastos, define presupuestos y metas de ahorro, y revisa tus finanzas en un dashboard y en reportes exportables a CSV y PDF.

**Demo:** https://miplata-cr17.onrender.com

> **Aviso:** el plan gratuito de Render apaga el servicio tras 15 minutos sin tráfico. La primera visita puede tardar hasta un minuto en cargar.
>
> **Aviso sobre correos:** los correos de verificación y recuperación los envía Firebase desde una dirección fija. Pueden llegar a la carpeta de spam.

## Cómo probarla

Regístrate con tu propio correo. La cuenta empieza vacía: agrega tus primeros ingresos y gastos desde la sección *Movimientos*. Verifica tu correo para entrar al dashboard.

Tu cuenta es tuya: no compartas tu contraseña y no uses la de otra persona.

## Funcionalidades

- Movimientos: crear, editar, filtrar por tipo y mes, y eliminar.
- Dashboard: resumen de ingresos, gastos y balance, gráficos de gastos por categoría y de evolución por semana o mes, alertas de presupuesto y sugerencias automáticas.
- Presupuestos mensuales por categoría.
- Meta de ahorro mensual con seguimiento de progreso.
- Reportes: historial mensual, meta frente a ahorro real, y rangos de 2, 3, 6 y 12 meses, o un año completo.
- Exportación a CSV y PDF desde el navegador.
- Autenticación con verificación de correo y recuperación de contraseña.
- Diseño responsive, con barra lateral en móvil.

## Stack

- **Frontend:** React 19, Vite, Tailwind CSS, react-router-dom, recharts, jsPDF
- **Backend:** Node.js, Express 5 (ES Modules), compression
- **Base de datos:** PostgreSQL (Neon en producción), con Prisma 7 y el adaptador `pg`
- **Autenticación:** Firebase Authentication (solo autenticación; el backend verifica los tokens con `firebase-admin`)
- **Pruebas:** Vitest y Supertest (160 pruebas automáticas)

## Arquitectura

```
Usuario ─▶ Render (un servicio web)
            ├─ Express: /api/*           (API REST, verificación de token, Prisma)
            └─ Express: frontend/dist    (React compilado)
                 │                │
                 ▼                ▼
           Neon (PostgreSQL)   Firebase Authentication
```

El frontend y la API se sirven desde el mismo origen, así que no necesitan CORS.

## Ejecutarla en local

Requisitos: Node.js 20 o superior y PostgreSQL 17 o superior.

**Backend**

1. Crea `backend/.env` con `DATABASE_URL` (apuntando a tu base local) y `FIREBASE_PROJECT_ID`.
2. Desde `backend/`, aplica las migraciones con `npx prisma migrate dev`, carga las categorías con `npm run seed` e inicia el servidor con `npm run dev` (puerto 3000).

**Frontend**

1. Crea `frontend/.env.local` con las variables `VITE_FIREBASE_*` de tu proyecto de Firebase.
2. Desde `frontend/`, ejecuta `npm install` y luego `npm run dev` (puerto 5173).

El archivo `.env` nunca se sube al repositorio.

## Pruebas

Desde `backend/`:

```bash
npm run test:db:migrate   # aplica migraciones a la base de pruebas
npm test                  # 160 pruebas
```

Las pruebas usan un Firebase simulado y una base de datos separada (`finanzas_test`).

## Despliegue

El servicio se despliega en Render como un solo Web Service. El build compila el frontend y el backend; el backend sirve la aplicación compilada. Las variables de entorno se configuran en el panel de Render, nunca en el repositorio.

## Documentación

- `PRUEBAS-INTEGRALES.md`: resultados de las pruebas manuales de la aplicación.

## Capturas

### Acceso
![Acceso](docs/capturas/login.png)

### Dashboard
![Dashboard](docs/capturas/dashboard.png)

### Movimientos
![Movimientos](docs/capturas/movimientos.png)

### Presupuestos y meta de ahorro
![Presupuestos](docs/capturas/presupuestos.png)

### Reportes
![Reportes](docs/capturas/reportes.png)