import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { register as registerUser } from '@/services/auth.service'

const schema = z
  .object({
    name: z.string().min(3, 'Mínimo 3 caracteres'),
    document_number: z
      .string()
      .min(6, 'Mínimo 6 dígitos')
      .max(12, 'Máximo 12 dígitos')
      .regex(/^\d+$/, 'Solo números'),
    phone: z
      .string()
      .min(10, 'Mínimo 10 dígitos')
      .max(13, 'Máximo 13 dígitos')
      .regex(/^\d+$/, 'Solo números'),
    email: z.string().email('Email inválido'),
    password: z.string().min(6, 'Mínimo 6 caracteres'),
    confirm_password: z.string(),
    self_declared_type: z.enum(['OWNER', 'TENANT', 'RESIDENT']),
    reason: z.string().min(20, 'Describe brevemente tu situación (mínimo 20 caracteres)'),
  })
  .refine((d) => d.password === d.confirm_password, {
    message: 'Las contraseñas no coinciden',
    path: ['confirm_password'],
  })

type FormData = z.infer<typeof schema>

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1">{label}</label>
      {children}
      {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
    </div>
  )
}

const inputClass = 'w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent'

export default function RegisterPage() {
  const navigate = useNavigate()
  const [serverError, setServerError] = useState('')
  const [success, setSuccess] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { self_declared_type: 'OWNER' },
  })

  async function onSubmit(data: FormData) {
    setServerError('')
    try {
      await registerUser({
        name: data.name,
        email: data.email,
        password: data.password,
        phone: data.phone,
        document_number: data.document_number,
        self_declared_type: data.self_declared_type,
        reason: data.reason,
      })
      setSuccess(true)
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Error al registrar')
    }
  }

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-linear-to-br from-blue-50 to-slate-100 p-4">
        <div className="w-full max-w-sm bg-white rounded-2xl shadow-lg p-8 text-center">
          <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-7 h-7 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-xl font-semibold text-slate-800 mb-2">Solicitud enviada</h2>
          <p className="text-slate-500 text-sm mb-6">
            Tu solicitud fue recibida. El administrador revisará tu información y activará tu cuenta. Recibirás acceso una vez aprobado.
          </p>
          <button
            onClick={() => navigate('/login')}
            className="w-full py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
          >
            Volver al inicio de sesión
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-linear-to-br from-blue-50 to-slate-100 p-4">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-lg p-8">
        <div className="text-center mb-7">
          <h1 className="text-2xl font-bold text-blue-600">Condominium</h1>
          <p className="text-slate-500 text-sm mt-1">Solicitud de acceso al sistema</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Identidad */}
          <Field label="Nombre completo" error={errors.name?.message}>
            <input {...register('name')} placeholder="Ej. Carlos Ruiz Molina" className={inputClass} />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Cédula" error={errors.document_number?.message}>
              <input {...register('document_number')} placeholder="1000000001" className={inputClass} />
            </Field>
            <Field label="Teléfono" error={errors.phone?.message}>
              <input {...register('phone')} placeholder="3001234567" className={inputClass} />
            </Field>
          </div>

          {/* Credenciales */}
          <Field label="Correo electrónico" error={errors.email?.message}>
            <input {...register('email')} type="email" autoComplete="email" placeholder="correo@ejemplo.com" className={inputClass} />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Contraseña" error={errors.password?.message}>
              <input {...register('password')} type="password" placeholder="••••••••" className={inputClass} />
            </Field>
            <Field label="Confirmar" error={errors.confirm_password?.message}>
              <input {...register('confirm_password')} type="password" placeholder="••••••••" className={inputClass} />
            </Field>
          </div>

          {/* Relación con el conjunto */}
          <div className="border-t border-slate-100 pt-4">
            <Field label="¿Cuál es tu relación con el conjunto?" error={errors.self_declared_type?.message}>
              <div className="grid grid-cols-3 gap-2 mt-1">
                {([
                  { value: 'OWNER', label: 'Propietario', sub: 'Apareces en escrituras' },
                  { value: 'TENANT', label: 'Arrendatario', sub: 'Contrato de arriendo' },
                  { value: 'RESIDENT', label: 'Residente', sub: 'Familiar u otro' },
                ] as const).map((opt) => (
                  <label key={opt.value} className="relative cursor-pointer">
                    <input {...register('self_declared_type')} type="radio" value={opt.value} className="peer sr-only" />
                    <div className="border-2 border-slate-200 peer-checked:border-blue-500 peer-checked:bg-blue-50 rounded-lg p-3 text-center transition-colors">
                      <p className="text-sm font-medium text-slate-700 peer-checked:text-blue-700">{opt.label}</p>
                      <p className="text-xs text-slate-400 mt-0.5 leading-tight">{opt.sub}</p>
                    </div>
                  </label>
                ))}
              </div>
            </Field>
          </div>

          <Field label="Motivo de la solicitud *" error={errors.reason?.message}>
            <textarea
              {...register('reason')}
              rows={3}
              placeholder="Explica brevemente por qué necesitas acceso: indica el apartamento, tu relación con él y desde cuándo..."
              className={`${inputClass} resize-none`}
            />
            <p className="text-xs text-slate-400 mt-1">Esta información ayuda al administrador a verificar tu identidad.</p>
          </Field>

          {serverError && (
            <p className="text-red-500 text-sm text-center bg-red-50 rounded-lg py-2 px-3">{serverError}</p>
          )}

          <div className="pt-1 space-y-3">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isSubmitting ? 'Enviando solicitud...' : 'Enviar solicitud de registro'}
            </button>
            <p className="text-center text-sm text-slate-500">
              ¿Ya tienes cuenta?{' '}
              <Link to="/login" className="text-blue-600 hover:underline font-medium">Inicia sesión</Link>
            </p>
          </div>
        </form>
      </div>
    </div>
  )
}
