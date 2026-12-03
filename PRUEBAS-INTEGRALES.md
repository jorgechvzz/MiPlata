# Pruebas integrales locales (etapa 4)

Fecha: 3 de diciembre de 2026. Entorno: local (React en 5173, Express en 3000, PostgreSQL local, Firebase proyecto miplata-576ad).

## Resultados

| Bloque | Prueba | Resultado |
|---|---|---|
| Registro | Alta con correo nuevo, correo de verificación en español | OK |
| Registro | Cuenta sin verificar bloqueada en `/` y `/transactions` | OK |
| Registro | Reenvío de verificación con cuenta regresiva | OK |
| Registro | Verificación desde el enlace y entrada automática | OK (tras corrección 2) |
| Sesión | Login correcto e incorrecto | OK |
| Sesión | Persistencia al recargar y al reabrir el navegador | OK |
| Sesión | Cierre de sesión y redirección a /login | OK |
| Sesión | Sesión cerrada en otra pestaña | OK |
| Sesión | Token vencido (`TOKEN_EXPIRED`) con token real | OK (API) |
| Sesión | Aviso «Tu sesión expiró» en login | Pendiente (requiere revocar sesión en Firebase) |
| Cuentas | Vinculación de cuenta antigua por correo verificado | OK |
| Cuentas | Perfil pendiente (`/complete-profile`) | OK |
| Aislamiento | Lista de B sin movimientos de A | OK |
| Aislamiento | PUT y DELETE de un movimiento ajeno: 403 y sin cambios | OK |
| Finanzas | Crear, editar y borrar gasto | OK (base de datos) |
| Finanzas | Categoría de tipo incorrecto: 400 | OK |
| Presupuestos | Creación, progreso y alerta de superado | OK |
| Ahorro | Meta mensual, una por mes | OK |
| Reportes | Rangos 2/3/6/12 y personalizado; cifras contra la base | OK |
| Exportación | CSV con cabecera, tildes y montos | OK |
| Exportación | PDF con nombre MiPlata y cifras consistentes | OK |
| Rutas | Recarga en /reports y /budgets; app servida desde :3000 | OK |

## Correcciones durante las pruebas

1. **Validación de `categoryId`:** se exigía UUID y rechazaba las categorías de la semilla (`seed-comida`). Se cambió a texto con límite de largo; la existencia se valida en el servicio (404). Pruebas: 160 aprobadas.
2. **Token desactualizado tras verificar el correo:** `apiFetch` solo renovaba ante 401. Ahora también ante 403 `EMAIL_NOT_VERIFIED`.
3. **Registro sin perfil:** si falla el perfil, la app pide completarlo en `/complete-profile`.
4. **Inconsistencia de la guía:** decía 162 pruebas; el número correcto tras los cambios es 160.

## Observaciones para después

- Las cuentas antiguas conservan `password_hash` en PostgreSQL. Decidir antes de migrar a Neon (sección 8.6).
- `npm audit` reporta 13 vulnerabilidades en el frontend. Revisar sin usar `audit fix` a ciegas.
- La app muestra «Setiembre» en el PDF (locale es-PE). Unificar con la pantalla si se desea.
- Las importes salen de la API como texto (`"1500"`) y las pruebas comparan con `Number`. Revisar el contrato.