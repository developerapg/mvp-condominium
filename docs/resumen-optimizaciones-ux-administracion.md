# Resumen: Optimizaciones de UX en Administración de Zonas Comunes

**Fecha**: 2026-04-27  
**Sprint**: 2 — Mejoras de Escalabilidad  
**Componente**: Módulo de Administración de Zonas Comunes

---

## Problema Identificado

### Contexto
La interfaz de administración de zonas comunes (`/app/admin/areas`) presentaba un **cuello de botella de usabilidad**:

- El modal de "Configuración" contenía **14–21 campos** organizados en 4 secciones:
  1. Capacidad y depósito (2 campos)
  2. Límites por propietario (4 campos: diario, semanal, mensual, consecutivo)
  3. Horarios operativos (7 bloques, cada uno con 2 inputs time)
  4. Acciones (Cancelar/Guardar)

- **El modal desbordaba la pantalla**, requiriendo scroll agresivo incluso en pantallas medianas
- Los horarios operativos (7 días) eran especialmente problemáticos: ocupaban 40–50% del modal
- **No escalaba**: agregar nuevos campos (ej. reglas automáticas, capacidad temporal) haría el modal aún más inmanejable

### Síntomas
- UX fragmentada: el usuario debe scrollear constantemente para ver el formulario completo
- Errores accidentales: campos fuera del viewport al guardar
- Patrón no reutilizable: cualquier otro formulario complejo tendría el mismo problema

---

## Solución Diseñada

Se implementó un **patrón híbrido** que separa responsabilidades y roles:

### Decisión: Panel Lateral Inline + Modal Ampliado

| Caso de Uso | Patrón | Razón |
|-------------|--------|-------|
| **Editar configuración** (14–21 campos) | Panel inline sidebar | Escalable, sticky en desktop, scrolleable inteligente |
| **Crear nueva zona** (11 campos) | Modal `size="lg"` | Acción puntual, modal refuerza el "flujo nuevo" |
| **Operaciones pequeñas** (bloqueos, campos, reglas) | Modal `size="md"` | Lightweight, no requieren contexto adicional |

### Patrón 1: Panel Inline Sidebar

**Localización**:
- Desktop (`lg:` breakpoint): Lado derecho, sticky, max-h `calc(100vh - 112px)`
- Mobile: Debajo de la lista, scrollea naturalmente

**Estructura Visual**:
```
┌─────────────────────────────────────────────────────────┐
│ Administración de Zonas Comunes                     [+]  │
└─────────────────────────────────────────────────────────┘

┌──────────────────────────────────┐   ┌────────────────┐
│  Lista de Áreas                  │   │ Configuración: │
│                                  │   │ Salón Social   │
│  ┌────────────────────────────┐  │   │                │
│  │ [Salón Social] (ACTIVA)    │  │   │ [Capacidad]    │
│  │ Cap. 50 · Depósito $200k   │  │   │ [Deposito]     │
│  │ [Config] [Reglas] [Campos] │  │   │ [Límites]      │
│  └────────────────────────────┘  │   │                │
│              ↑ Destacada (ring)   │   │ ┌──────────┐   │
│                                  │   │ │ Horarios │   │
│  ┌────────────────────────────┐  │   │ │  (7d)    │   │
│  │ [BBQ] (ACTIVA)             │  │   │ └──────────┘   │
│  │ Cap. 20 · Depósito $100k   │  │   │                │
│  │ [Config] [Reglas] [Campos] │  │   │ [Cancelar]     │
│  └────────────────────────────┘  │   │ [Guardar]      │
│                                  │   │                │
│  ┌────────────────────────────┐  │   └────────────────┘
│  │ [Gimnasio] (ACTIVA)        │  │
│  │ Cap. 10 · Depósito No      │  │
│  │ [Config] [Reglas] [Campos] │  │
│  └────────────────────────────┘  │
│                                  │
│ (scroll → más áreas)             │
└──────────────────────────────────┘
```

**Interacción**:
1. Admin hace click en botón "Config" de un área
2. Panel se abre a la derecha
3. Area card queda destacada (ring azul)
4. Admin scrollea dentro del panel (no dentro de la lista)
5. Al guardar, panel se cierra
6. Hacer click nuevamente en "Config" del mismo area cierra el panel (toggle)

**Ventajas**:
- ✅ **Contexto permanente**: la lista de áreas siempre visible
- ✅ **Scalable**: soporta 30+ campos sin degradación
- ✅ **Familiar**: reutiliza patrón validado en flujo de reservas
- ✅ **Mobile-friendly**: stack vertical, no modal fuerza a viewport pequeño
- ✅ **Sticky desktop**: panel no desaparece al scrollear lista

---

### Patrón 2: Modal Ampliado `size="lg"`

**Uso**: Modal "Nueva Zona" (11 campos: nombre, descripción, capacidad, depósito, aprobación, reservas simultáneas, límites, operación abierta)

**Especificación**:
```css
max-w-2xl           /* ~600px */
max-h-[85vh]        /* 85% del viewport */
flex flex-col        /* Layout vertical*/
overflow-y-auto      /* Solo body scrollea, header/footer sticky */
```

**Ventajas**:
- ✅ Modal más amplio que el estándar (`max-w-md`)
- ✅ Body scrolleable, header/footer fijos
- ✅ Para "acciones puntuales" (crear nueva zona), modal refuerza la transacionalidad
- ✅ Backward-compatible: otros modales siguen siendo `md`

---

## Implementación Técnica

### 1. Componente Modal (`src/components/ui/modal.tsx`)

```typescript
interface ModalProps {
  open: boolean
  title: string
  onClose: () => void
  children: React.ReactNode
  size?: 'md' | 'lg'  // ← Nuevo prop
}

export default function Modal({ open, title, onClose, children, size = 'md' }: ModalProps) {
  // ...
  return (
    <div className={`relative bg-white rounded-2xl shadow-xl w-full ${
      size === 'lg' ? 'max-w-2xl max-h-[85vh] flex flex-col' : 'max-w-md'
    }`}>
      {/* header siempre fijo */}
      <div className={`px-6 py-5 ${size === 'lg' ? 'overflow-y-auto flex-1' : ''}`}>
        {children}
      </div>
    </div>
  )
}
```

**Backward-compatible**: todos los modales existentes usan `size` implícitamente como `'md'`.

### 2. Página de Administración (`src/pages/admin/common-areas-admin-page.tsx`)

#### Layout Grid Condicional

```tsx
<div className={`grid gap-6 ${
  configTarget ? 'grid-cols-1 lg:grid-cols-[1fr_420px]' : 'grid-cols-1'
}`}>
  {/* Lista de áreas */}
  <div className="space-y-4 min-w-0">
    {/* Cada card de área con botón toggle */}
  </div>

  {/* Panel de configuración (condicional) */}
  {configTarget && (
    <div className="bg-white border rounded-xl lg:sticky lg:top-6 lg:max-h-[calc(100vh-112px)]">
      {/* Panel content */}
    </div>
  )}
</div>
```

#### Comportamiento Responsivo

| Breakpoint | Grid | Comportamiento |
|-----------|------|----------------|
| `sm` (`< 768px`) | `grid-cols-1` | Panel aparece debajo de lista, scrollea naturalmente |
| `lg` (`≥ 1024px`) | `grid-cols-[1fr_420px]` | Panel sticky a la derecha, lista scrollea por debajo |

#### Toggle Panel

```tsx
<button
  onClick={() => {
    if (configTarget?.id === area.id) setConfigTarget(null)  // Cerrar
    else handleOpenConfig(area)                              // Abrir
  }}
  className={`${configTarget?.id === area.id ? 'bg-blue-600 text-white' : '...'}`}
>
  Config
</button>
```

#### Estados Renombrados

- `settingsTarget` → `configTarget` (mejor claridad)
- `settingsCapacity` → `configCapacity` (consistencia)
- Eliminado: `expandedArea` (nunca se usaba)

---

## Impacto Funcional

### Vistas del Usuario Admin

#### Antes (Modal)
```
┌──────────────────────────────┐
│ Nueva Zona (Modal md)         │
├──────────────────────────────┤
│ Nombre                        │
│ Descripción                   │
│ Capacidad                     │
│ Depósito                      │
│ Aprobación                    │
│ Límites                       │
│ [SCROLL NECESARIO]            │
│ Horarios (parcial)            │
│ ...más scroll...              │
├──────────────────────────────┤
│ [Cancelar] [Crear]            │
└──────────────────────────────┘
```

#### Después (Modal lg)
```
┌──────────────────────────────┐
│ Nueva Zona (Modal lg)         │
├──────────────────────────────┤
│ Nombre                        │
│ Descripción                   │
│ Capacidad | Depósito          │
│ Aprobación | Simultáneas      │
│ ┌───────────────────────────┐ │
│ │ Límites                   │ │
│ │ - Por día, semana, mes    │ │
│ └───────────────────────────┘ │
│ [SCROLL si es necesario]       │
│ Horarios (más visible)         │
├──────────────────────────────┤
│ [Cancelar] [Crear]            │
└──────────────────────────────┘
```

---

## Resultados Esperados

### Métrica: Reducción de Fricción

| Escenario | Antes | Después | Mejora |
|-----------|-------|---------|--------|
| Editar configuración | Modal lg necesario | Panel sidebar | -1 modal tipo |
| Crear zona | Modal lg necesario | Modal lg mejorado | Headers sticky |
| Operaciones pequeñas | 3 modales md | 3 modales md | Sin cambio |

### Métrica: Escalabilidad

- **14–21 campos**: Panel soporta agregar más sin saturación
- **Preparado para**: reglas automáticas, campos personalizados por área, validaciones condicionales

### Métrica: Experiencia

- ✅ Contexto permanente (lista siempre visible)
- ✅ Toggle intuitivo (click Config abre/cierra)
- ✅ Desktop optimizado (sticky)
- ✅ Mobile optimizado (stack vertical)
- ✅ Patrón familiar (igual a flujo de reservas)

---

## Testing

### Desktop (`lg:` breakpoint, 1024px+)

- [ ] Abrir panel de configuración: side-by-side
- [ ] Scrollear lista mientras panel está abierto: panel permanece sticky
- [ ] Scrollear dentro del panel: solo el contenido del panel scrollea
- [ ] Cerrar panel con botón ×: panel desaparece, grid vuelve a 1 columna
- [ ] Toggle con click en Config del mismo area: cierra el panel

### Mobile (`sm:` breakpoint, < 768px)

- [ ] Panel aparece debajo de la lista
- [ ] Scroll natural en toda la página (lista + panel)
- [ ] Ancho del panel: 100% del viewport
- [ ] Botón cerrar × es táctil (min 44px)
- [ ] Modal "Nueva Zona" se abre centered (no stackeado)

### Modales (Sin cambios)

- [ ] Bloqueo: abre, cierra, guarda
- [ ] Campos: agregar, eliminar, cerrar
- [ ] Reglas: abre placeholder, cierra

---

## Documentación Relacionada

- `docs/modulo2-gestion-zonas-comunes-reservas.md` — Especificación Módulo 2 (actualizada)
- `src/components/ui/modal.tsx` — Componente Modal con prop `size`
- `src/pages/admin/common-areas-admin-page.tsx` — Página de administración (refactorizada)

---

## Próximas Iteraciones

1. **Agregar indicadores visuales**: pequeño badge "Modificado" si hay cambios no guardados
2. **Persistencia local**: draft guardado en sessionStorage mientras se edita
3. **Operaciones en lote**: checkbox para aplicar cambios a múltiples áreas
4. **Comparación**: mostrar "antes/después" en el footer del panel
