import { useEffect, useState } from 'react'
import { ApiError } from '../services/apiClient'
import {
  atualizarStatusAgendamentoAdmin,
  entrarAdmin,
  listarAgendamentosAdmin,
  obterSessaoAdmin,
  reatribuirDentistaAgendamentoAdmin,
  sairAdmin,
} from '../services/adminApi'
import { listarDentistasAdmin } from '../services/dentistasApi'
import {
  dataAgendaParaIntervalo,
  dataLocalHoje,
  formatarDataHoraSaoPaulo,
  STATUS_LABELS,
  STATUS_TRANSITIONS,
} from '../services/adminSchedule'

function mensagemDeErro(error, action) {
  if (error instanceof ApiError) {
    if (error.status === 429) return error.message || 'Muitas tentativas. Aguarde alguns minutos e tente novamente.'
    return `${action} (${error.status}): ${error.message}`
  }
  if (error instanceof Error && error.message) return `${action}: ${error.message}`
  return `${action}: não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.`
}

function validarSessao(session) {
  if (typeof session?.admin?.email !== 'string' || !session.admin.email.trim()) {
    throw new Error('O servidor retornou uma resposta de sessão inválida.')
  }
  return session.admin
}

function AppointmentCard({ appointment, dentists, onStatusChange, onDentistChange, changing }) {
  const [selectedDentistId, setSelectedDentistId] = useState(String(appointment.dentistaId?._id ?? appointment.dentistaId ?? ''))
  const allowed = STATUS_TRANSITIONS[appointment.status] ?? []
  const start = new Date(appointment.inicio)
  const end = new Date(appointment.fim)
  const time = `${new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(start)}–${new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(end)}`
  const minutes = appointment.duracaoMin ?? appointment.procedimentoId?.duracaoMin

  return (
    <article className="rounded-xl border border-border bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">{time} · {minutes ? `${minutes} min` : 'Duração indisponível'}</h3>
          <p className="mt-1 text-sm text-ink-muted">{appointment.procedimentoId?.nome ?? 'Procedimento indisponível'}</p>
        </div>
        <span className="rounded-full bg-accent/10 px-3 py-1 text-sm font-semibold text-accent">{STATUS_LABELS[appointment.status] ?? appointment.status}</span>
      </div>
      <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        <div><dt className="text-ink-muted">Paciente</dt><dd className="font-medium">{appointment.paciente?.nome ?? 'Não informado'}</dd></div>
        <div><dt className="text-ink-muted">Telefone</dt><dd className="font-medium">{appointment.paciente?.telefone ?? 'Não informado'}</dd></div>
        <div><dt className="text-ink-muted">E-mail</dt><dd className="font-medium">{appointment.paciente?.email ?? 'Não informado'}</dd></div>
        <div><dt className="text-ink-muted">Dentista</dt><dd className="font-medium">{appointment.dentistaId?.nome ?? 'Dentista indisponível'}</dd></div>
        <div><dt className="text-ink-muted">Data e horário (São Paulo)</dt><dd className="font-medium">{formatarDataHoraSaoPaulo(appointment.inicio)}</dd></div>
        {appointment.observacoes && <div className="sm:col-span-2"><dt className="text-ink-muted">Observações</dt><dd className="font-medium">{appointment.observacoes}</dd></div>}
      </dl>
      {allowed.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border pt-4">
          <span className="mr-1 text-sm text-ink-muted">Atualizar status:</span>
          {allowed.map((status) => (
            <button
              className="rounded-lg border border-border px-3 py-2 text-sm font-semibold hover:border-accent hover:text-accent disabled:cursor-wait disabled:opacity-60"
              type="button"
              key={status}
              disabled={changing}
              onClick={() => onStatusChange(appointment._id, status)}
            >
              {changing ? 'Salvando…' : STATUS_LABELS[status]}
            </button>
          ))}
        </div>
      )}
      {appointment.status === 'pendente' && dentists.length > 0 && (
        <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-border pt-4">
          <label className="text-sm font-medium">Dentista atribuído<select className="mt-1 block rounded-lg border border-border bg-white px-3 py-2" value={selectedDentistId} onChange={(event) => setSelectedDentistId(event.target.value)} disabled={changing}><option value={String(appointment.dentistaId?._id ?? appointment.dentistaId ?? '')}>{appointment.dentistaId?.nome ?? 'Dentista atual'}</option>{dentists.filter((dentist) => dentist.ativo && dentist._id !== String(appointment.dentistaId?._id ?? appointment.dentistaId ?? '')).map((dentist) => <option key={dentist._id} value={dentist._id}>{dentist.nome}</option>)}</select></label>
          <button className="rounded-lg border border-border px-3 py-2 text-sm font-semibold hover:border-accent disabled:opacity-50" type="button" disabled={changing || !selectedDentistId || selectedDentistId === String(appointment.dentistaId?._id ?? appointment.dentistaId ?? '')} onClick={() => onDentistChange(appointment._id, selectedDentistId)}>Alterar dentista</button>
        </div>
      )}
    </article>
  )
}

export function AdminPage() {
  const [admin, setAdmin] = useState(null)
  const [checkingSession, setCheckingSession] = useState(true)
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [view, setView] = useState('agenda')
  const [date, setDate] = useState(dataLocalHoje)
  const [dentistId, setDentistId] = useState('')
  const [dentists, setDentists] = useState([])
  const [dentistsError, setDentistsError] = useState('')
  const [appointments, setAppointments] = useState([])
  const [loadedAppointmentsQuery, setLoadedAppointmentsQuery] = useState('')
  const [appointmentFailure, setAppointmentFailure] = useState(null)
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [changingId, setChangingId] = useState('')
  const [notice, setNotice] = useState('')
  const appointmentsQuery = JSON.stringify([admin?.email, view, date, dentistId, refreshVersion])
  const appointmentsLoading = Boolean(admin && loadedAppointmentsQuery !== appointmentsQuery)
  const appointmentsError = appointmentFailure?.query === appointmentsQuery ? appointmentFailure.message : ''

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
      .finally(() => { if (active) setCheckingSession(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!admin) return undefined
    let active = true
    listarDentistasAdmin()
      .then((items) => { if (active) setDentists(Array.isArray(items) ? items : []) })
      .catch((error) => { if (active) setDentistsError(mensagemDeErro(error, 'Não foi possível carregar os dentistas')) })
    return () => { active = false }
  }, [admin])

  useEffect(() => {
    if (!admin) return undefined
    let active = true
    const options = view === 'pendentes'
      ? { status: 'pendente', dentistaId: dentistId || undefined }
      : { ...dataAgendaParaIntervalo(date), dentistaId: dentistId || undefined }
    listarAgendamentosAdmin(options)
      .then((items) => {
        if (!active) return
        if (!Array.isArray(items)) throw new Error('O servidor retornou uma lista inválida.')
        setAppointments(items)
        setLoadedAppointmentsQuery(appointmentsQuery)
      })
      .catch((error) => {
        if (!active) return
        setAppointmentFailure({ query: appointmentsQuery, message: mensagemDeErro(error, 'Não foi possível carregar os agendamentos') })
        setLoadedAppointmentsQuery(appointmentsQuery)
      })
    return () => { active = false }
  }, [admin, view, date, dentistId, refreshVersion, appointmentsQuery])

  async function handleLogin(event) {
    event.preventDefault()
    setErrorMessage('')
    setSubmitting(true)
    try {
      await entrarAdmin(email, senha)
      const session = validarSessao(await obterSessaoAdmin())
      setAdmin(session)
      setSenha('')
    } catch (error) {
      setAdmin(null)
      setErrorMessage(error instanceof ApiError && error.status === 401
        ? 'E-mail ou senha incorretos. Confira os dados e tente novamente.'
        : mensagemDeErro(error, 'Falha ao entrar ou confirmar a sessão'))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleLogout() {
    setErrorMessage('')
    try {
      await sairAdmin()
      setAdmin(null)
      setAppointments([])
      setEmail('')
      setSenha('')
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setAdmin(null)
        setEmail('')
        setSenha('')
        setErrorMessage('Sua sessão expirou. Entre novamente para continuar.')
      } else setErrorMessage(mensagemDeErro(error, 'Não foi possível encerrar a sessão'))
    }
  }

  async function handleStatusChange(id, status) {
    setChangingId(id)
    setNotice('')
    try {
      await atualizarStatusAgendamentoAdmin(id, status)
      setNotice(`Status atualizado para ${STATUS_LABELS[status]}.`)
      setRefreshVersion((version) => version + 1)
    } catch (error) {
      setAppointmentFailure({ query: appointmentsQuery, message: mensagemDeErro(error, 'Não foi possível atualizar o status') })
    } finally {
      setChangingId('')
    }
  }

  async function handleDentistChange(id, newDentistId) {
    setChangingId(id)
    setNotice('')
    try {
      await reatribuirDentistaAgendamentoAdmin(id, newDentistId)
      setNotice('Dentista atualizado. O agendamento continua pendente.')
      setRefreshVersion((version) => version + 1)
    } catch (error) {
      setAppointmentFailure({ query: appointmentsQuery, message: mensagemDeErro(error, 'Não foi possível alterar o dentista') })
    } finally {
      setChangingId('')
    }
  }

  if (checkingSession) {
    return <main className="grid min-h-screen place-items-center px-6 text-sm text-ink-muted" aria-live="polite">Verificando sessão…</main>
  }

  if (admin) {
    return (
      <main className="min-h-screen bg-surface px-5 py-8 text-ink sm:py-12">
        <section className="mx-auto max-w-5xl">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.16em] text-accent">Durante Odonto</p>
              <h1 className="mt-2 text-3xl font-semibold">Agenda administrativa</h1>
              <p className="mt-2 text-sm text-ink-muted">Sessão autenticada como <strong className="text-ink">{admin.email}</strong>.</p>
            </div>
            <button className="rounded-lg border border-border px-4 py-2 text-sm font-semibold hover:border-accent" type="button" onClick={handleLogout}>Encerrar sessão</button>
          </header>

          <div className="mt-8 flex flex-wrap gap-2 border-b border-border pb-4" role="tablist" aria-label="Visualização da agenda">
            <button className={`rounded-lg px-4 py-2 text-sm font-semibold ${view === 'agenda' ? 'bg-accent text-white' : 'bg-white text-ink'}`} role="tab" aria-selected={view === 'agenda'} type="button" onClick={() => setView('agenda')}>Agenda</button>
            <button className={`rounded-lg px-4 py-2 text-sm font-semibold ${view === 'pendentes' ? 'bg-accent text-white' : 'bg-white text-ink'}`} role="tab" aria-selected={view === 'pendentes'} type="button" onClick={() => setView('pendentes')}>Pendentes</button>
          </div>

          <div className="mt-5 grid gap-4 rounded-xl border border-border bg-surface-elevated p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            {view === 'agenda' && <label className="text-sm font-medium" htmlFor="agenda-date">Data da agenda<input id="agenda-date" className="mt-2 block w-full rounded-lg border border-border bg-white px-3 py-2" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>}
            {view === 'pendentes' && <p className="text-sm font-medium">Solicitações aguardando decisão</p>}
            <label className="text-sm font-medium" htmlFor="agenda-dentist">Filtrar por dentista<select id="agenda-dentist" className="mt-2 block w-full rounded-lg border border-border bg-white px-3 py-2" value={dentistId} onChange={(event) => setDentistId(event.target.value)}><option value="">Todos os dentistas</option>{dentists.map((dentist) => <option key={dentist._id} value={dentist._id}>{dentist.nome}</option>)}</select></label>
            <button className="rounded-lg border border-border px-4 py-2 text-sm font-semibold hover:border-accent" type="button" disabled={appointmentsLoading} onClick={() => setRefreshVersion((version) => version + 1)}>Atualizar agenda</button>
          </div>
          {dentistsError && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900" role="alert">{dentistsError}</p>}
          {notice && <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900" role="status">{notice}</p>}
          {appointmentsError && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">{appointmentsError}</p>}

          <section className="mt-6 space-y-3" aria-live="polite" aria-busy={appointmentsLoading}>
            <h2 className="text-xl font-semibold">{view === 'agenda' ? `Agenda de ${new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'long' }).format(new Date(`${date}T12:00:00-03:00`))}` : 'Agendamentos pendentes'}</h2>
            {appointmentsLoading && <p className="rounded-xl border border-border bg-white p-5 text-sm text-ink-muted" role="status">Carregando agendamentos…</p>}
            {!appointmentsLoading && !appointmentsError && appointments.length === 0 && <p className="rounded-xl border border-border bg-white p-5 text-sm text-ink-muted" role="status">{view === 'agenda' ? 'Não há agendamentos nesta data para o filtro selecionado.' : 'Não há agendamentos pendentes para o filtro selecionado.'}</p>}
            {!appointmentsLoading && appointments.map((appointment) => <AppointmentCard key={appointment._id} appointment={appointment} dentists={dentists} onDentistChange={handleDentistChange} onStatusChange={handleStatusChange} changing={changingId === appointment._id} />)}
          </section>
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
          <label className="block text-sm font-medium" htmlFor="admin-email">E-mail<input className="mt-2 block w-full rounded-lg border border-border bg-white px-3 py-3 text-base outline-none focus:border-accent focus:ring-2 focus:ring-accent/20" id="admin-email" name="email" type="email" autoComplete="username" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <label className="block text-sm font-medium" htmlFor="admin-password">Senha<input className="mt-2 block w-full rounded-lg border border-border bg-white px-3 py-3 text-base outline-none focus:border-accent focus:ring-2 focus:ring-accent/20" id="admin-password" name="senha" type="password" autoComplete="current-password" required value={senha} onChange={(event) => setSenha(event.target.value)} /></label>
          {errorMessage && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">{errorMessage}</p>}
          <button className="w-full rounded-lg bg-accent px-5 py-3 font-semibold text-white hover:bg-accent-deep disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" type="submit" disabled={submitting}>{submitting ? 'Verificando…' : 'Entrar'}</button>
        </form>
      </section>
    </main>
  )
}
