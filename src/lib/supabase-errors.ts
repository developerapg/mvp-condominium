import type { PostgrestError, AuthError } from '@supabase/supabase-js'

/**
 * Mapa de códigos de error de Postgres a mensajes en español.
 * Códigos estándar PostgreSQL: https://www.postgresql.org/docs/current/errcodes-appendix.html
 * Códigos PostgREST (PGRST): https://docs.postgrest.org/en/stable/references/errors.html
 */
const PG_ERROR_MAP: Record<string, string> = {
  // Integridad de datos
  '23505': 'Ya existe un registro con esos datos.',
  '23503': 'No se puede completar la operación: hay datos relacionados que lo impiden.',
  '23502': 'Faltan campos obligatorios.',
  '23514': 'Los datos no cumplen con las reglas de validación.',

  // Permisos (RLS)
  '42501': 'No tienes permiso para realizar esta acción.',

  // PostgREST
  'PGRST116': 'Registro no encontrado.',
  'PGRST204': 'No se encontraron resultados.',

  // Funciones / triggers
  'P0001': 'Operación rechazada por el servidor.',
}

/**
 * Convierte un error de PostgREST a un Error de JavaScript con
 * mensaje legible en español.
 */
export function mapSupabaseError(error: PostgrestError): Error {
  const message =
    PG_ERROR_MAP[error.code ?? ''] ??
    PG_ERROR_MAP[error.hint ?? ''] ??
    error.message ??
    'Error inesperado. Intenta nuevamente.'
  return new Error(message)
}

/**
 * Convierte un error de Supabase Auth a un Error con mensaje en español.
 */
export function mapAuthError(error: AuthError): Error {
  const msg = error.message.toLowerCase()

  if (msg.includes('invalid login credentials') || msg.includes('invalid email or password')) {
    return new Error('Credenciales incorrectas. Verifica tu correo y contraseña.')
  }
  if (msg.includes('email already') || msg.includes('already registered')) {
    return new Error('Ya existe una cuenta con este correo electrónico.')
  }
  if (msg.includes('email not confirmed')) {
    return new Error('Debes confirmar tu correo electrónico antes de iniciar sesión.')
  }
  if (msg.includes('too many requests')) {
    return new Error('Demasiados intentos. Espera unos minutos e intenta nuevamente.')
  }
  if (msg.includes('user not found')) {
    return new Error('No existe una cuenta con ese correo electrónico.')
  }

  return new Error(error.message ?? 'Error de autenticación inesperado.')
}
