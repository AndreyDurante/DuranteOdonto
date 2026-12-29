import { useEffect, useState } from 'react'
import { ApiError } from '../services/apiClient'
import { entrarAdmin, obterSessaoAdmin, sairAdmin } from '../services/adminApi'

function mensagemDeErro(error, action) {
  if (error instanceof ApiError) {
    if (error.status === 429) return error.message || 'Muitas tentativas. Aguarde alguns minutos e tente novamente.'
    return `${action}: ${error.message}`
  }
  if (error instanceof Error && error.message) return `${action}: ${error.message}`
  return 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.'
}

function validarSessao(session) {
  if (typeof session?.admin?.email !== 'string' || !session.admin.email.trim()) {
    throw new Error('O servidor retornou uma resposta de sessão inválida.')
  }
  return session.admin
}

export function AdminPage() {
  const [admin, setAdmin] = useState(null)
  const [checkingSession, setCheckingSession] = useState(true)
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let active = true
    obterSessaoAdmin()
      .then((session) => {
        const authenticatedAdmin = validarSessao(session)
        if (active) setAdmin(authenticatedAdmin)
      })
      .catch((error) => {
        if (!active) return
        setAdmin(null)
        if (!(error instanceof ApiError && error.status === 401)) {
          setErrorMessage(mensagemDeErro(error, 'Não foi possível confirmar a sessão'))
        }
      })
      .finally(() => {
        if (active) setCheckingSession(false)
      })

    return () => { active = false }
  }, [])

  async function handleLogin(event) {
    event.preventDefault()
    setErrorMessage('')
    setSubmitting(true)
    try {
      await entrarAdmin(email, senha)
    } catch (error) {
      setAdmin(null)
      setErrorMessage(error instanceof ApiError && error.status === 401
        ? 'E-mail ou senha incorretos. Confira os dados e tente novamente.'
        : mensagemDeErro(error, 'Falha ao entrar'))
      setSubmitting(false)
      return
    }

    try {
      const session = validarSessao(await obterSessaoAdmin())
      setAdmin(session)
      setSenha('')
    } catch (error) {
      setAdmin(null)
      setErrorMessage(mensagemDeErro(error, 'Login recebido, mas a sessão não foi confirmada'))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleLogout() {
    setErrorMessage('')
    try {
      await sairAdmin()
      setAdmin(null)
      setEmail('')
      setSenha('')
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setAdmin(null)
        setEmail('')
        setSenha('')
        setErrorMessage('Sua sessão expirou. Entre novamente para continuar.')
      } else {
        setErrorMessage(mensagemDeErro(error, 'Não foi possível encerrar a sessão'))
      }
    }
  }

  if (checkingSession) {
    return <main className="grid min-h-screen place-items-center px-6 text-sm text-ink-muted" aria-live="polite">Verificando sessão…</main>
  }

  if (admin) {
    return (
      <main className="min-h-screen bg-surface px-5 py-12 text-ink">
        <section className="mx-auto max-w-3xl rounded-2xl border border-border bg-surface-elevated p-8 shadow-sm">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-accent">Durante Odonto</p>
          <h1 className="mt-3 text-3xl font-semibold">Área administrativa</h1>
          <p className="mt-3 text-ink-muted">Sessão autenticada como <strong className="text-ink">{admin.email}</strong>.</p>
          <p className="mt-6 text-sm text-ink-muted">Sua sessão é validada pelo servidor e será restaurada enquanto o cookie de autenticação estiver válido.</p>
          {errorMessage && <p className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">{errorMessage}</p>}
          <button className="mt-8 rounded-lg bg-accent px-5 py-3 font-semibold text-white hover:bg-accent-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" type="button" onClick={handleLogout}>Encerrar sessão</button>
        </section>
      </main>
    )
  }

  return (
    <main className="grid min-h-screen place-items-center bg-surface px-5 py-12 text-ink">
      <section className="w-full max-w-md rounded-2xl border border-border bg-surface-elevated p-8 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-accent">Durante Odonto</p>
        <h1 className="mt-3 text-3xl font-semibold">Acesso administrativo</h1>
        <p className="mt-2 text-sm text-ink-muted">Entre com as credenciais de administrador.</p>
        <form className="mt-8 space-y-5" onSubmit={handleLogin}>
          <label className="block text-sm font-medium" htmlFor="admin-email">
            E-mail
            <input className="mt-2 block w-full rounded-lg border border-border bg-white px-3 py-3 text-base outline-none focus:border-accent focus:ring-2 focus:ring-accent/20" id="admin-email" name="email" type="email" autoComplete="username" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          <label className="block text-sm font-medium" htmlFor="admin-password">
            Senha
            <input className="mt-2 block w-full rounded-lg border border-border bg-white px-3 py-3 text-base outline-none focus:border-accent focus:ring-2 focus:ring-accent/20" id="admin-password" name="senha" type="password" autoComplete="current-password" required value={senha} onChange={(event) => setSenha(event.target.value)} />
          </label>
          {errorMessage && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">{errorMessage}</p>}
          <button className="w-full rounded-lg bg-accent px-5 py-3 font-semibold text-white hover:bg-accent-deep disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" type="submit" disabled={submitting}>
            {submitting ? 'Verificando…' : 'Entrar'}
          </button>
        </form>
      </section>
    </main>
  )
}
