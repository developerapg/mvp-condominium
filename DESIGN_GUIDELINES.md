# Design Guidelines — Condominium System MVP

Este documento es la fuente de verdad para decisiones de diseño visual e interacción. Actualízalo cuando cambien los lineamientos.

---

## 1. Layout y Estructura

### Contenedor raíz
- `h-screen flex flex-col overflow-hidden` — el viewport queda fijo, nunca hay scroll en el body.
- El área de trabajo (`<main>`) ocupa el 100% del ancho disponible en todo momento.
- No hay sidebar persistente — ver sección **Sidebar / Navegación** abajo.

### Estructura del layout principal
```
AppBanner (h-16, shrink-0)
<main> (flex-1, overflow-y-auto, px-4 sm:px-6, py-4 sm:py-5)
  <Outlet /> (contenido de la página)
AppFooter (shrink-0)
```

### Márgenes del área de trabajo
- Padding horizontal: `px-4 sm:px-6`. Padding vertical: `py-4 sm:py-5`.
- No usar líneas o bordes visibles para delimitar el área central.
- Con sidebar como drawer, **no hay `pl-{n}` para compensar** — el main es siempre full-width.

### Sidebar / Navegación

El sidebar es un **drawer overlay universal** — se comporta igual en desktop y mobile:

- **Oculto por defecto** — el área de trabajo ocupa el 100% del ancho siempre.
- **Apertura**: botón hamburguesa en el banner (siempre visible, sin `sm:hidden`).
- **Cierre**: click en backdrop, o al navegar a cualquier ruta.
- **Estado**: `menuOpen: boolean` (inicialmente `false`).
- **Ancho del drawer**: `w-72`.
- **Backdrop**: `fixed inset-0 z-40 bg-black/40` — sin `sm:hidden`, aplica en todos los tamaños.
- **Clases del `<aside>`**:
  ```
  fixed inset-y-0 left-0 z-50 w-72 flex flex-col bg-white border-r border-slate-200 shadow-xl
  transform transition-transform duration-300
  ${menuOpen ? 'translate-x-0' : '-translate-x-full'}
  ```
- El drawer incluye un botón de cierre (×) en su header.
- Cada `<NavLink>` llama `closeMenu()` en su `onClick`.
- **No hay** botones de colapso/expansión. El drawer es siempre de ancho fijo.

### Drawer lateral de contenido (panel derecho)
- Para paneles de detalle o configuración, usar el componente `<Drawer>` de `src/components/ui/drawer.tsx`.
- Prop `fullWidthOnMobile` para que ocupe todo el ancho en mobile: `w-full sm:{width}`.
- El footer del drawer se pasa como prop `footer`.

---

## 2. Tablas (vista lista)

Todas las vistas que listen múltiples registros deben soportar:

- **Cantidad de filas**: selector con opciones 10 / 25 / 50. Por defecto: 10.
- **Paginación**: controles prev/next con indicador de página actual.
- **Columnas ordenables**: click en encabezado alterna ASC/DESC. Indicar con icono de flecha.
- **Filtro de texto colapsable**: botón para mostrar/ocultar un input que filtra por contenido de cualquier columna visible.
- **Primer columna = ID único**: siempre mostrar el identificador del elemento. Al hacer clic en él, navegar al detalle (`useNavigate`).
- **Sin acciones inline** en la tabla excepto en columna final si aplica (editar, eliminar, etc.).

---

## 3. Cards

### Layout de grilla
- Mobile: 1 columna.
- Tablet (`md`): 2 columnas.
- Desktop (`lg`): 3 columnas máximo.
- Clases: `grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4`.

### Estructura interna de cada card
```
┌─────────────────────────────────────────┐
│ [Título / ID]        [Acción1] [Acción2] │  ← header: justify-between
│ [Subtítulo / metadata]      [Tag estado] │  ← tags a la derecha, debajo de acciones
│ ─────────────────────────────────────── │
│ [Contenido / campos clave]               │
└─────────────────────────────────────────┘
```

- **Botones de acción**: top-right, `rounded-lg`, tamaño `p-1.5` o `p-2`, con icono SVG (`w-4 h-4`). Colores según tipo: azul = ver/editar, rojo = eliminar, verde = aprobar, amber = advertencia.
- **Tags de estado**: diferenciados de botones — usar `rounded-full px-2 py-0.5 text-xs font-medium`. No deben competir por el mismo espacio que los botones.
- **Color de estado en card**: usar `box-shadow` o borde izquierdo (`border-l-4`) con el color del estado. Ejemplos:
  - Verde: `border-l-4 border-green-500` (activo / aprobado / cerrado positivo)
  - Amarillo: `border-l-4 border-yellow-500` (pendiente / en revisión)
  - Rojo: `border-l-4 border-red-500` (rechazado / urgente / vencido SLA)
  - Azul: `border-l-4 border-blue-500` (nuevo / en progreso)
  - Gris: `border-l-4 border-slate-300` (completado / inactivo)

---

## 4. View Switcher (Tabla | Cards)

Todo listado independiente del rol debe ofrecer cambio de visualización:

### Modos disponibles
| Modo | Icono | Descripción |
|------|-------|-------------|
| Tabla | `list` | Vista tabular — oculta en mobile (`hidden sm:flex`) |
| Cards | `grid` | Grilla de tarjetas (1/2/3 columnas según viewport) |

### Vista por defecto según dispositivo
- Mobile (< 640px): **cards** siempre.
- Desktop (≥ 640px): **table** por defecto.
- Usar el hook `useDefaultViewMode()` en `src/hooks/use-default-view-mode.ts` para inicializar el estado.

### Implementación
- Componente `<ViewSwitcher>` en `src/components/ui/view-switcher.tsx`.
- Props: `value`, `onChange`, `modes` (por defecto `['table', 'cards']`).
- Clases activo/inactivo: `bg-blue-600 text-white` vs `text-slate-500 hover:bg-slate-100`.
- El botón de tabla lleva `hidden sm:flex` para ocultarse en mobile.

---

## 5. FAB Button (Floating Action Button)

Patrón para la acción principal de creación en cada página.

- **Visible siempre** — desktop y mobile (no solo mobile).
- Posición: `fixed bottom-24 right-4 sm:bottom-6 sm:right-6 z-30`.
- En mobile (`bottom-24`) deja espacio para el footer fijo.
- En desktop (`sm:bottom-6`) se acerca al borde inferior.
- Tamaño: `w-14 h-14 rounded-full`.
- Color: `bg-blue-600 hover:bg-blue-700`.
- Componente: `<FabButton>` en `src/components/ui/fab-button.tsx`.
- **Las páginas con FAB no tienen botón "Nueva" en el header** — el FAB es la única acción de creación.

---

## 6. Banner y Avatar de Usuario

### AppBanner (`src/components/layout/app-banner.tsx`)

Props:
```ts
interface AppBannerProps {
  onMenuToggle?: () => void   // abre el sidebar drawer
  userName?: string
  isAdmin?: boolean
  onLogout?: () => void
  onReset?: () => void
  onNavigate?: (path: string) => void
}
```

- **Hamburger**: siempre visible (sin `sm:hidden`), llama `onMenuToggle`.
- **Stats** (solo desktop, `hidden sm:flex`):
  - Admin: "X unidades" navega a `/app/core/units`; "X áreas" navega a `/app/admin/areas`.
  - Owner: "X unidades" es texto estático; "X áreas" navega a `/app/areas`.
- **Avatar**: `<UserAvatarMenu>` siempre visible a la derecha.

### UserAvatarMenu (`src/components/layout/user-avatar-menu.tsx`)

- Iniciales del nombre (máx 2) en círculo `w-9 h-9 rounded-full bg-blue-600`.
- Dropdown `absolute right-0 top-11 z-50`, cierre con click fuera o ESC.
- Menú: Perfil, separador (admin), Cambiar edificio (disabled, "Pronto"), Reiniciar data, separador, Cerrar sesión.

---

## 7. Navegación entre módulos relacionados

Cuando un formulario requiere un dato que debe existir en otro módulo:

- Mostrar un link o botón "Crear [entidad]" que:
  - Navega a la vista de creación **o**
  - Abre un modal inline con el formulario mínimo de creación.
- Ejemplo: en "Aprobar usuario" → si no hay unidades, mostrar botón "Crear unidad" que abre modal de `UnitForm`.
- Ejemplo: en "Nueva reserva" → si no hay áreas activas, link a `/app/admin/areas`.

---

## 8. Iconografía

- Usar SVG inline (`stroke="currentColor"`, `fill="none"`, `strokeWidth={2}`, `strokeLinecap="round"`, `strokeLinejoin="round"`).
- Tamaños estándar: `w-4 h-4` (botones inline), `w-5 h-5` (sidebar nav), `w-6 h-6` (iconos en cards).
- Cada acción debe tener un icono reconocible:

| Acción | Icono sugerido |
|--------|---------------|
| Ver detalle | ojo (eye) |
| Editar | lápiz (pencil) |
| Eliminar | papelera (trash) |
| Aprobar | check-circle |
| Rechazar | x-circle |
| Agregar / Nuevo | plus-circle |
| Filtrar | funnel / filter |
| Ordenar | arrows-up-down |
| Cambiar vista tabla | list |
| Cambiar vista cards | view-grid |
| Chat / Mensaje | chat-bubble |
| Adjunto | paper-clip |
| Cerrar ticket | lock-closed |
| Reserva | calendar |
| Área común | map-pin |
| Usuarios | users |
| Edificio | office-building |
| Unidad | home |

---

## 9. Datos de Prueba

### Patrones de IDs
| Entidad | Patrón | Ejemplo |
|---------|--------|---------|
| Building | `bld-{tipo}{n}` | `bld-T1`, `bld-B1` |
| Unit apartment | `apt-{piso}{num}` | `apt-101`, `apt-302` |
| Unit parking | `prk-{n}` | `prk-01` |
| Unit storage | `str-{n}` | `str-01` |
| User admin | `usr-adm{n}` | `usr-adm01` |
| User owner | `usr-own{n}` | `usr-own01` |
| Ownership | `own-{n}` | `own-001` |
| CommonArea | `area-{slug}` | `area-sal`, `area-gym` |
| Reservation | `res-{n}` | `res-001` |
| AreaBlock | `blk-{n}` | `blk-001` |
| PqrTicket | `pqr-{n}` | `pqr-001` |
| PqrMessage | `msg-{n}` | `msg-001` |
| PqrSurvey | `srv-{n}` | `srv-001` |

### Cobertura de escenarios
- Los datos deben cubrir **todos** los estados posibles de cada entidad.
- Las fechas deben ser progresivas — no todas el mismo día. Distribuir eventos en los últimos 3-4 meses.
- Incluir al menos un registro en cada estado "edge": vencido, rechazado, con múltiples rechazos, con survey completada, etc.
- Reservaciones: cubrir PENDING_DEPOSIT, PENDING_APPROVAL, APPROVED, REJECTED, CANCELLED, COMPLETED.
- PQR: cubrir OPEN, IN_REVIEW, PENDING_OWNER, RESOLVED_PENDING_ACCEPTANCE, CLOSED, FORCE_CLOSED.
- Usuarios: incluir al menos uno PENDING para mostrar flujo de aprobación.

---

## 10. Paleta de colores por estado

| Estado | Color Tailwind | Uso |
|--------|---------------|-----|
| Activo / Aprobado | `green-500` | Border-left, badge bg-green-100 text-green-700 |
| Pendiente / En revisión | `yellow-500` | Border-left, badge bg-yellow-100 text-yellow-700 |
| Rechazado / Error | `red-500` | Border-left, badge bg-red-100 text-red-700 |
| En progreso / Nuevo | `blue-500` | Border-left, badge bg-blue-100 text-blue-700 |
| Completado / Inactivo | `slate-400` | Border-left, badge bg-slate-100 text-slate-600 |
| SLA crítico | `red-600` | Badge bg-red-600 text-white |
| SLA en riesgo | `orange-500` | Badge bg-orange-100 text-orange-700 |
| SLA OK | `green-500` | Badge bg-green-100 text-green-700 |

---

## 11. Selector de Franja Horaria (Reservas)

Los slots se muestran como chips en **`flex flex-wrap`** — se distribuyen en filas que se ajustan al ancho disponible. Interacción en dos toques: primero inicio, luego fin.

> **No usar `overflow-x-auto` con chips `shrink-0`** en contenedores hijos de un `grid`. Los hijos de `grid` tienen `min-width: auto` por defecto, lo que impide que el contenedor sea comprimido y causa desbordamiento del viewport. Si se requiere scroll horizontal en algún sub-contenedor, añadir `min-w-0` en la columna del grid y en el card contenedor.

### Estados visuales de cada chip

| Estado | Clases | Condición |
|--------|--------|-----------|
| Disponible | `bg-slate-100 text-slate-700` | Sin restricción |
| Seleccionado (inicio o fin) | `bg-blue-600 text-white` | `slot === startTime \|\| slot === endTime` |
| En rango | `bg-blue-100 text-blue-700` | `slot > startTime && slot < endTime` |
| Bloqueado por mantenimiento | `bg-amber-50 text-amber-400 cursor-not-allowed` | `AreaBlock` cubre el slot, o el slot sería fin de un rango que cruza un bloque |
| Ocupado / Sin cupo | `bg-red-50 text-red-400 cursor-not-allowed` | Reserva existente (EXCLUSIVE) o capacidad llena (SHARED_CAPPED) |

### Lógica de interacción

1. **Sin inicio fijado** — cualquier chip disponible fija el inicio.
2. **Con inicio fijado, sin fin** — cualquier chip disponible posterior al inicio fija el fin; un chip anterior al inicio reemplaza el inicio. Los chips cuyo rango cruzaría un bloque se muestran en ámbar y no son clickeables (`isInvalidEnd`).
3. **Con inicio y fin fijados** — cualquier chip reinicia la selección y fija nuevo inicio.
4. **Toggle de inicio** — hacer click en el chip que ya es `startTime` lo deselecciona y resetea toda la selección (equivalente a "cambiar").

### Controles de reset

- **Botón "cambiar"** — siempre visible junto al estado del rango (tanto con solo inicio como con inicio+fin fijados). Resetea `startTime`, `endTime` y el mensaje de error.
- **Click en chip de inicio** — alternativa directa al botón "cambiar" (toggle).

---

## 12. Estados de Carga — Skeletons

### Componente reutilizable

`src/components/ui/page-skeleton.tsx` expone variantes `table | cards | detail` para estados de carga en páginas de listado o detalle.

### Skeleton inline para tarjetas de métricas (Dashboard)

Cuando una página muestra tarjetas de contadores con forma propia (número grande, borde izquierdo de color, subtítulo), usar un skeleton inline que replique esa forma:

```tsx
<div className="bg-white rounded-xl border border-slate-200 border-l-4 border-l-slate-200 p-5 animate-pulse">
  <div className="flex items-start justify-between mb-3">
    <div className="h-5 w-5 bg-slate-200 rounded" />   {/* icono */}
    <div className="h-4 w-4 bg-slate-100 rounded" />   {/* chevron */}
  </div>
  <div className="h-3 w-28 bg-slate-100 rounded mb-2" />  {/* label */}
  <div className="h-8 w-10 bg-slate-200 rounded mb-2" />  {/* valor */}
  <div className="h-2.5 w-36 bg-slate-100 rounded" />     {/* sub */}
</div>
```

**Regla**: si el skeleton reutilizable (`page-skeleton.tsx`) no coincide con la forma exacta de las tarjetas, usar skeleton inline con `animate-pulse`. No adaptar el componente reutilizable a formas muy específicas de una sola página.

**Cantidad de placeholders**: igualar el número real de tarjetas (`isAdmin ? 6 : 3`) para evitar saltos de layout cuando llegan los datos.

---

## 13. Panel de Administración Inline (Zonas Comunes)

Patrón para formularios complejos en contextos de administración donde el usuario necesita mantener visibilidad del listado mientras edita.

### Cuándo usar cada patrón

| Caso de Uso | Patrón | Razón |
|-------------|--------|-------|
| Editar configuración (14+ campos) | Panel inline sidebar | Escalable, contexto permanente, sticky en desktop |
| Crear nueva entidad (6–11 campos) | Modal `size="lg"` | Acción puntual; el modal refuerza transaccionalidad |
| Operaciones pequeñas (≤ 5 campos) | Modal `size="md"` | Lightweight, no requiere contexto adicional |

### Patrón 1: Panel Inline Sidebar

**Layout** (`src/pages/admin/common-areas-admin-page.tsx`):

```tsx
<div className={`grid gap-6 ${
  configTarget ? 'grid-cols-1 lg:grid-cols-[1fr_420px]' : 'grid-cols-1'
}`}>
  <div className="space-y-4 min-w-0">
    {/* Lista de áreas — siempre visible */}
  </div>
  {configTarget && (
    <div className="bg-white border rounded-xl lg:sticky lg:top-6 lg:max-h-[calc(100vh-112px)] overflow-y-auto">
      {/* Panel de configuración */}
    </div>
  )}
</div>
```

**Comportamiento responsivo**:

| Breakpoint | Grid | Panel |
|-----------|------|-------|
| `< 1024px` | `grid-cols-1` | Debajo de lista, scroll natural |
| `≥ 1024px` | `grid-cols-[1fr_420px]` | Sticky derecho, lista scrollea por debajo |

**Toggle**: click en "Config" del mismo área cierra el panel (toggle). El área activa se destaca con ring azul (`ring-2 ring-blue-500`).

**Interacción**:
1. Admin hace click en "Config" de un área → panel se abre a la derecha
2. Área card queda destacada (ring azul)
3. Admin puede scrollear el panel independientemente de la lista
4. Al guardar o al hacer click en "Config" del mismo área → panel se cierra

### Patrón 2: Modal Ampliado `size="lg"`

**Uso**: acciones de creación con 6–11 campos.

**Especificación CSS** (`src/components/ui/modal.tsx`):
```tsx
size === 'lg'
  ? 'max-w-2xl max-h-[85vh] flex flex-col'  // header/footer fijos, body scrolleable
  : 'max-w-md'                               // default
```

**Backward-compatible**: todos los modales existentes usan `size="md"` implícitamente.
