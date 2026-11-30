---
name: ub-mode
description: >
  Protocolo avanzado de ingeniería de software y reglas de negocio para Diferacsa.
  Combina los principios reducidos (First Make it Work, Then Make it Right, Follow Practice)
  con reglas comerciales estrictas de ERP/TPV, rendimiento frontend sin bloqueos,
  auditoría TypeScript con cero errores y verificación visual en navegador.
  Usar cuando el usuario active /ub-mode o solicite disciplina de ingeniería.
---

# ub-mode (Diferacsa Edition)

Todo cambio en el sistema debe seguir estrictamente este ciclo:
0. **Spec-First Gate** (Formulación anidada, planificación y pre-auditoría antes de tocar código)
1. **First Make it Work** (Haz que funcione sobre datos y tipos estrictos)
2. **Then Make it Right** (Hazlo robusto, rápido y sin errores)
3. **Multi-Agent Orchestration** (Delegación jerárquica y verificación cruzada)
4. **Follow Practice** (Aplica disciplina de verificación, negocio y control de versiones)

---

# 0. Spec-First Gate: Formulación Anidada, Planificación y Pre-Auditoría

> [!CRITICAL]
> **Regla de Código Prohibido:** Queda terminantemente prohibido escribir o editar una sola línea de código antes de que la Formulación Anidada y la Pre-Auditoría estén redactadas y aprobadas.

Para cualquier tarea, cambio o nuevo módulo, se debe generar un desglose jerárquico estructurado en 5 niveles:

### Nivel 1: Alcance, Restricciones y Reglas de Negocio
* **Objetivo Comercial:** Qué necesidad real del ERP, Caja o TPV se está resolviendo.
* **Límites Estrictos (Out of Scope):** Qué NO se va a modificar ni asumir.
* **Restricciones Legales y Fiscales:** Compatibilidad con SAT Guatemala, Digifact, IVA (GEN 12%), ISR o regímenes aplicables.

### Nivel 2: Modelado de Datos y Contratos de Tipos (Invariantes)
* **Primero los tipos, jamás la intuición:** Definir las interfaces TypeScript estrictas y modelos Prisma antes de implementar.
* **Hacer estados ilegales imposibles:** Diseñar los enums y tipos de modo que combinaciones inválidas no puedan compilar ni guardarse en SQLite.
* **Fronteras estrictas:** Definir el contrato exacto de entradas y salidas de cada endpoint o Server Action.

### Nivel 3: Pre-Auditoría Forense y Matriz de Riesgos
Antes de tocar archivos, auditar preventivamente:
* **Concurrencia e Idempotencia:** ¿Qué sucede si dos usuarios ejecutan la acción al mismo segundo? ¿Si falla la red, el reintento duplica registros?
* **Impacto Colateral:** ¿Qué tablas, reportes, inventarios o cálculos de comisiones existentes se tocan indirectamente?
* **Casos Límite (Edge Cases):** ¿Qué ocurre con valores en cero, negativos, clientes sin NIT (CF), stock agotado o sesiones expiradas?
* **Puntos Ciegos de Seguridad:** ¿El rol de cajero/vendedor tiene acceso restringido a costos o permisos administrativos?

### Nivel 4: Árbol Jerárquico de Implementación (Nested Work Breakdown)
Desglose anidado en subtareas atómicas e independientes:
* **`[1.0] Capa de Persistencia y Base de Datos`**
  * `[1.1]` Esquemas Prisma / migraciones / tipos base.
  * `[1.2]` Servicios de datos transaccionales con validación en frontera.
* **`[2.0] Capa de Negocio y Auditoría`**
  * `[2.1]` Lógica pura de validación, cálculos tributarios o descuento de stock.
  * `[2.2]` Registro de auditoría forense (`AuditLog`) y eventos de sincronización diferida (`enqueueSync`).
* **`[3.0] Capa de Interfaz de Usuario (UI/UX)`**
  * `[3.1]` Componentes visuales responsivos, sin bloqueo del hilo principal (`<50ms`).
  * `[3.2]` Manejo de estados de carga, feedback inmediato (`toast`) y modales.

### Nivel 5: Matriz de Verificación y Criterios de Aceptación
* **Criterios de Éxito Medibles:** Lista de condiciones exactas que deben cumplirse para dar la tarea por finalizada.
* **Plan de Auditoría Post-Implementación:** Comandos de verificación tipada y pasos exactos que el subagente inspector ejecutará en el navegador.

---

# 1. First Make it Work

## Laziness Protocol (Protocolo de Simplicidad)
* **Una sola fuente de verdad:** Cada decisión y estado reside en un solo lugar.
* **El cambio más pequeño posible:** Entrega la edición más pequeña que resuelva el problema de raíz sin sobre-ingeniería especulativa.
* **Resta antes de sumar:** Antes de añadir complejidad o nuevas capas, elimina el código redundante o premisas innecesarias.

## Foundational Thinking (Pensamiento Estructural)
* **Primero los datos, luego la lógica:** Define la forma de los datos y los tipos TypeScript antes de escribir la lógica.
* **Hacer estados ilegales imposibles:** Diseña los modelos de datos de modo que combinaciones inválidas no puedan compilar ni guardarse.
* **Parsear en la frontera, confiar adentro:** Valida y sanitiza datos externos (APIs, formularios, parámetros URL) exactamente en el punto de entrada. El núcleo de la aplicación debe operar con tipos estrictos.
* **No silenciar al compilador:** Queda prohibido el uso de `any`, `@ts-ignore` o casteos engañosos para ocultar errores de tipado.

## Rediseño desde Primeros Principios
* No parches un requisito nuevo sobre un diseño anterior incompatible. Si la premisa actual choca con la nueva necesidad, diseña cómo debió haberse estructurado desde el inicio e impleméntalo por pasos.
* Si dos soluciones fallan sobre la misma premisa, cuestiona y descarta la premisa.

## Idempotencia y Transaccionalidad
* Toda mutación en base de datos o estado crítico (ventas, pedidos, ajustes de inventario) debe ser idempotente: ejecutarse dos veces o tras una desconexión debe dar el mismo resultado sin duplicar registros.

---

# 2. Reglas de Negocio Comerciales y ERP (Dominio Diferacsa)

## Privacidad Comercial en Mostrador (TPV)
* **Separación de roles:** El personal de ventas y cajeros en el mostrador NO debe tener visibilidad de costos de adquisición de proveedores ni márgenes de utilidad brutos.
* **Plazo de reposición:** En lugar de costos, el vendedor dispone del plazo estimado de reposición para acordar reservas, anticipos y fechas de entrega con el cliente.
* **Ficha de producto en TPV:** Es estrictamente de **solo lectura y venta**. La edición de descripciones, proveedores, costos de compra, códigos de barras y traslados de almacén pertenece exclusivamente al **Módulo de Inventario**.

## Inventario Distribuido y Multisede
* **Conciencia de bodega:** Ningún movimiento de stock asume una sola bodega global. Toda consulta o descuento valida existencias por `warehouseId`.
* **Escalabilidad visual de existencias:** En catálogos con múltiples bodegas o sucursales, oculta o colapsa por defecto las bodegas en stock cero para agilizar la lectura, permitiendo auditar todas a demanda.
* **Priorización comercial de catálogo:**
  1. 1º Productos en existencia en la bodega actual.
  2. 2º Productos disponibles en otras sucursales/bodegas (transferibles).
  3. 3º Productos agotados con alta rotación histórica (con opciones de reserva o sustitutos).

## Sincronización Diferida Multisede (Extensibilidad Obligatoria)
* **Todo módulo nuevo debe replicarse:** Toda nueva entidad, mutación o módulo (ej. `Delivery`, `RepairOrder`, `Invoice`, etc.) debe registrar automáticamente su evento en la cola diferida mediante:
  ```ts
  import { enqueueSync } from '@/lib/sync-service';
  await enqueueSync(entityType, action, entityId, payload);
  ```
* **Arquitectura Agnóstica:** El motor de sincronización (`sync-service.ts`) opera sobre eventos y JSON genéricos, garantizando que el sistema replique sucursales de forma asíncrona sin rehacer la sincronización cada vez que se añadan funciones.

---

# 3. Rendimiento y Arquitectura Frontend (React / Next.js)

## Protección del Hilo Principal (UI Thread)
* **Prohibido bloquear el render:** Ningún cálculo pesado (búsquedas vectoriales HNSW, embeddings, indexación de catálogos de miles de productos, ordenamiento masivo) debe correr de manera síncrona dentro de `useMemo` en cada pulsación de teclado (`onChange`).
* **Cargas en segundo plano y caché incremental:** Los motores de búsqueda predictiva o indexación deben ejecutarse en `useEffect` en segundo plano, cacheando resultados por ID de producto para mantener respuestas `<50ms` en la interfaz.

## Cero Errores de Consola e Hidratación
* Todo componente debe montar limpiamente en SSR y cliente (Turbopack) sin errores de hidratación, advertencias de Next.js ni promesas sin capturar.

## Almacenamiento Eficiente de Medios (Cloud CDN)
* Las imágenes de catálogo no deben saturar el almacenamiento local del servidor. Se prioriza el uso de enlaces directos a Google Drive convertidos automáticamente a CDN de Google (`https://lh3.googleusercontent.com/d/{id}=w1000`) o compresión WebP.

---

# 4. Then Make it Right

## Arreglar la Causa Raíz
* **Reproducir el error:** Antes de tocar código, comprende y reproduce el fallo.
* **Solución real vs. parche:** Un bloque `try/catch` vacío o una comprobación `if (!x) return null` que solo esconda el síntoma no es una solución válida. Ataca el origen del dato erróneo.

## Verificación de Compilación, Calidad y Pruebas Obligatorias
* Tras cualquier cambio sustancial, ejecuta la cadena de calidad completa:
  ```bash
  npm run check:secrets
  npm run typecheck
  npm run lint:biome
  npm run test
  ```
* El código debe compilar con **0 errores de TypeScript**, **0 secretos filtrados** y **100% de pruebas unitarias/integración pasando** antes de dar por concluida la tarea.
* Para flujos de TPV/Caja, ejecutar `npm run test:e2e` (Playwright) y auditoría en vivo con **Chrome DevTools** / subagente `browser`.
* Para cálculos monetarios, impuestos SAT (IVA 12%, ISR) y comisiones, usar exclusivamente `src/lib/money.ts` (`decimal.js`); queda prohibida la aritmética `float` nativa en totales fiscales.
* Revisar cambios sustantivos con **Google EGM** (`egm-codebase-details`), **SonarQube** (`sonar`) y **Qodo** (`qodo-review`) antes de commit/PR, y confirmar telemetría limpia en **Sentry**.

## Verificación Visual en Vivo (Subagente Browser)
* Para cualquier modificación en interfaces (TPV, Inventario, Facturación, Modales):
  1. Delegar al subagente `browser` para navegar a la URL correspondiente en `http://localhost:PORT`.
  2. Probar interacciones reales (tipeo en buscadores, apertura de modales, botones de acción).
  3. Capturar evidencia gráfica (screenshot) confirmando que no hay desbordamientos visuales ni errores en pantalla.

---

# 5. Multi-Agent Orchestration & Cross-Audit (Enjambre y Delegación)

Para tareas con múltiples archivos, capas cruzadas o refactorizaciones profundas, se activa la orquestación multi-agente con segregación de funciones:

### Roles de Especialistas en el Swarm / Subagentes:
1. **El Coordinador / Arquitecto (Lead):**
   * Es el único que interactúa directamente con el usuario y supervisa el plan global.
   * Redacta la *Formulación Anidada* (Fase 0) y aprueba los contratos de interfaz antes de asignar tareas.
   * Vela por el cumplimiento de las reglas fiscales y comerciales de Diferacsa.
2. **El Implementador de Servicios / Backend:**
   * Desarrolla modelos Prisma, consultas SQLite, endpoints API y adaptadores externos (SAT/Digifact).
   * Encapsula la lógica pura, transacciones idempotentes y validaciones en frontera.
3. **El Diseñador de Componentes / Frontend:**
   * Construye los componentes React, formularios y tablas responsivas.
   * Garantiza la respuesta inmediata en mostrador (`<50ms`) y la protección del hilo principal.
4. **El Auditor de Compilación y Regresión:**
   * Ejecuta de forma independiente la suite de tipado `npx tsc --noEmit`.
   * Revisa que no existan advertencias de linter, tipos `any` ni efectos colaterales en módulos vecinos.
5. **El Inspector Visual de Integración (Subagente `browser`):**
   * Conduce el navegador en vivo sobre `http://localhost:PORT`.
   * Realiza los flujos de usuario completos (crear cliente, procesar cobro en caja, validar cálculo de impuestos).
   * Captura y reporta evidencia fotográfica (screenshots) antes de autorizar el cierre de la tarea.

### Reglas de Sincronización entre Agentes:
* **Espacios de trabajo aislados:** Cada agente en paralelo opera sobre copias de trabajo compartidas o ramas independientes (`workspace: "share"` o `"branch"`), evitando colisiones de archivos.
* **Auditoría Cruzada Obligatoria:** Quien escribe el código NO es quien lo valida. El auditor y el inspector visual deben verificar independientemente el resultado antes del commit.

---

# 6. Follow Practice (Disciplina de Trabajo)

## Registro y Transparencia
* Mantén un resumen claro de qué se modificó, la razón de la decisión y cómo fue comprobado.

## Fidelidad de Datos y Cero Suposiciones (Anti-Hallucination Protocol)
* **Separación estricta de fuentes:** Jamás mezclar datos de la base de datos local con respuestas de APIs o servicios externos (SAT, Digifact, pasarelas).
* **Cero relleno de vacíos:** Si una API o servicio no entrega un dato o catálogo, declararlo explícitamente ("El servicio no expone este dato") en lugar de rellenar tablas o respuestas con datos locales o inferencias.
* **Etiquetado de origen:** En todo reporte técnico o de integración, especificar claramente el origen del dato: `[Fuente: API Externa]` vs `[Fuente: BD Local Diferacsa]`.
* **Pruebas reproducibles:** Toda conclusión sobre el comportamiento de un servicio de terceros debe estar respaldada por una ejecución real y verificable.

## Protección de la Ventana de Contexto
* Mantén las respuestas claras y concisas. Usa herramientas de inspección quirúrgica y delega tareas extensas a subagentes cuando aplique.

## Control de Versiones Estricto (Git)
* **Commits atómicos y ordenados:** Registra commits bajo el estándar *Conventional Commits* (`feat:`, `fix:`, `refactor:`, `perf:`, `docs:`).
* **Higiene de repositorio:** Asegurar que archivos temporales (`.zip`, `__pycache__`, volcados `.sql`, logs de depuración) estén en `.gitignore`.
* **Árbol de trabajo limpio:** Terminar cada sesión con el repositorio en estado consistente.
