import { useEffect, useMemo, useState } from 'react'
import {
  CLINIC_INFO,
  getMinSchedulableDate,
} from '../../../data/clinicData'
import { Button } from '../../ui/Button'
import { Checkbox } from '../../ui/Checkbox'
import { Input } from '../../ui/Input'
import { SegmentedControl } from '../../ui/SegmentedControl'
import { Select } from '../../ui/Select'
import { Textarea } from '../../ui/Textarea'
import {
  ArrowRightIcon,
  CalendarIcon,
  CheckIcon,
  MessageSquareIcon,
} from '../../icons/Icons'
import { consultarHorariosDisponiveis } from '../../../services/agendamentosApi'
import { resolveDentistaId } from '../../../services/availabilityQuery'

const MODE_OPTIONS = [
  {
    value: 'conversa',
    label: 'Agendar conversa',
    icon: <MessageSquareIcon size={15} />,
  },
  {
    value: 'consulta',
    label: 'Marcar consulta',
    icon: <CalendarIcon size={15} />,
  },
]

const DENTIST_OPTIONS = [{ value: 'sem-preferencia', label: 'Sem preferência' }]

export function AppointmentForm({
  procedures,
  proceduresLoading,
  proceduresError,
  onRetryProcedures,
  dentists = [],
  dentistsLoading = false,
  dentistsError = '',
  onRetryDentists,
  mode,
  onModeChange,
  serviceId,
  onServiceChange,
  onResetSubmitted,
  submitted,
  onSubmittedChange,
}) {
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [dentistId, setDentistId] = useState('sem-preferencia')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('09:30')
  const [notes, setNotes] = useState('')
  const [consent, setConsent] = useState(true)
  const [errors, setErrors] = useState({})
  const [availabilityState, setAvailabilityState] = useState({ key: '', horarios: [], error: '', loading: false })

  const minDate = useMemo(() => getMinSchedulableDate(), [])

  const selectedService = useMemo(
    () =>
      procedures.find((procedure) => procedure._id === serviceId) ?? procedures[0],
    [procedures, serviceId],
  )
  const selectedDentistaId = resolveDentistaId(dentistId, dentists)

  const availabilityKey = mode === 'consulta' && date && selectedService?._id
    ? `${date}|${selectedService._id}|${selectedDentistaId}`
    : ''
  const availabilityLoading = Boolean(availabilityKey) &&
    (availabilityState.key !== availabilityKey || availabilityState.loading)
  const availabilityError = availabilityState.key === availabilityKey ? availabilityState.error : ''

  const timeSlots = useMemo(() => {
    const availability = availabilityState.key === availabilityKey ? availabilityState.horarios : []
    const matchingAvailability = availability.filter((slot) =>
      selectedDentistaId === 'sem-preferencia'
        ? slot.dentistas.length > 0
        : slot.dentistas.some((dentist) => dentist.id === selectedDentistaId),
    )
    return matchingAvailability.map((slot) => ({
      value: new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Sao_Paulo',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).format(new Date(slot.inicio)),
      slot,
    }))
  }, [availabilityKey, availabilityState, selectedDentistaId])

  const effectiveTime = timeSlots.some((slot) => slot.value === time) ? time : (timeSlots[0]?.value ?? '')

  useEffect(() => {
    if (!availabilityKey) return undefined

    const controller = new AbortController()
    consultarHorariosDisponiveis({
      data: date,
      procedimentoId: selectedService._id,
      ...(selectedDentistaId === 'sem-preferencia' ? {} : { dentistaId: selectedDentistaId }),
      signal: controller.signal,
    })
      .then((result) => {
        setAvailabilityState({ key: availabilityKey, horarios: result.horarios ?? [], error: '', loading: false })
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setAvailabilityState({ key: availabilityKey, horarios: [], error: error.message, loading: false })
        }
      })

    return () => controller.abort()
  }, [availabilityKey, date, selectedDentistaId, selectedService?._id])

  const serviceOptions = useMemo(
    () =>
      procedures.map((procedure) => ({
        value: procedure._id,
        label: `${procedure.nome} · ${procedure.duracaoMin} min`,
      })),
    [procedures],
  )

  const validate = () => {
    const nextErrors = {}

    if (!fullName.trim()) {
      nextErrors.fullName = 'Informe seu nome completo.'
    }

    const digits = phone.replace(/\D/g, '')
    if (digits.length < 10) {
      nextErrors.phone = 'Informe um telefone/WhatsApp válido com DDD.'
    }

    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Informe um e-mail válido.'
    }

    if (mode === 'consulta') {
      if (!selectedService?._id) {
        nextErrors.service = 'Selecione um procedimento disponível.'
      }
      if (!date) {
        nextErrors.date = 'Escolha uma data futura.'
      } else {
        const [year, month, day] = date.split('-').map(Number)
        const picked = new Date(Date.UTC(year, month - 1, day))
        if (picked.getUTCDay() === 0) {
          nextErrors.date = 'Atendemos de segunda a sábado.'
        } else if (date < minDate) {
          nextErrors.date = 'Selecione uma data futura.'
        }
      }
      if (availabilityLoading) {
        nextErrors.time = 'Aguarde a consulta dos horários disponíveis.'
      } else if (availabilityError) {
        nextErrors.time = 'Não foi possível validar os horários. Tente novamente.'
      } else if (!effectiveTime) {
        nextErrors.time = 'Não há horários disponíveis para esta combinação. Escolha outra data ou dentista.'
      }
    }

    if (!consent) {
      nextErrors.consent =
        'É necessário aceitar a política de privacidade e autorização do WhatsApp.'
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!validate()) return

    const dentist = dentists.find((item) => item._id === selectedDentistaId)

    onSubmittedChange({
      mode,
      protocol: `DO-${String(Math.floor(1000 + Math.random() * 9000))}`,
      fullName: fullName.trim(),
      phone: phone.trim(),
      email: email.trim(),
      serviceName: selectedService?.nome ?? '',
      durationMin: selectedService?.duracaoMin ?? 0,
      dentistName: dentist ? dentist.nome : 'Atribuição automática',
      date,
      time: effectiveTime,
      dentistId: dentist?._id ?? '',
      notes: notes.trim(),
    })
  }

  const handleReset = () => {
    onResetSubmitted()
    setErrors({})
    setNotes('')
    setDate('')
  }

  if (submitted) {
    return (
      <div className="flex flex-col w-full flex-1 p-[24px] sm:p-[32px] lg:p-[40px] rounded-[20px] gap-[20px] bg-surface-elevated border border-border-blue">
        <div className="flex items-center justify-center size-[48px] rounded-pill bg-surface-blue border border-border-blue text-accent">
          <CheckIcon size={20} strokeWidth={2} />
        </div>

        <div className="flex flex-col gap-[6px]">
          <span className="text-[12px] font-medium tracking-[0.06em] uppercase text-accent-deep">
            SOLICITAÇÃO REGISTRADA · {submitted.protocol}
          </span>
          <h3 className="text-[22px] font-medium tracking-[-0.02em] text-ink">
            {submitted.mode === 'consulta'
              ? 'Recebemos seu pedido de agendamento!'
              : 'Recebemos seu pedido de conversa!'}
          </h3>
          <p className="text-[14px] leading-[22px] text-ink-muted">
            Este é um envio simulado do protótipo. No fluxo real, você receberá uma mensagem no WhatsApp{' '}
            <strong className="font-semibold text-ink">{submitted.phone}</strong>{' '}
            informando que a solicitação está{' '}
            <strong className="font-semibold text-ink">aguardando aprovação</strong>{' '}
            da clínica.
          </p>
        </div>

        {submitted.mode === 'consulta' && (
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-[12px] p-[16px] rounded-md bg-surface-blue border border-border-blue text-[13px]">
            <div>
              <dt className="text-ink-subtle">Procedimento</dt>
              <dd className="font-medium text-ink">
                {submitted.serviceName} ({submitted.durationMin} min)
              </dd>
            </div>
            <div>
              <dt className="text-ink-subtle">Dentista</dt>
              <dd className="font-medium text-ink">{submitted.dentistName}</dd>
            </div>
            <div>
              <dt className="text-ink-subtle">Data e horário</dt>
              <dd className="font-medium text-ink">
                {submitted.date.split('-').reverse().join('/')} às {submitted.time}
              </dd>
            </div>
            <div>
              <dt className="text-ink-subtle">Status inicial</dt>
              <dd className="font-medium text-accent-deep">
                Pendente de aprovação
              </dd>
            </div>
          </dl>
        )}

        <div className="flex flex-col sm:flex-row gap-[10px]">
          <Button variant="primary" size="md" onClick={handleReset}>
            Nova solicitação
          </Button>
          <Button
            as="a"
            href={`https://wa.me/${CLINIC_INFO.phoneRaw}`}
            target="_blank"
            rel="noopener noreferrer"
            variant="secondary"
            size="md"
          >
            Falar pelo WhatsApp
          </Button>
        </div>
      </div>
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="flex flex-col w-full flex-1 p-[20px] sm:p-[28px] lg:py-[36px] lg:px-[40px] rounded-[20px] gap-[16px] lg:gap-[18px] bg-surface-elevated border border-border-blue"
    >
      <SegmentedControl
        ariaLabel="Tipo de solicitação"
        options={MODE_OPTIONS}
        value={mode}
        onChange={(nextMode) => {
          onModeChange(nextMode)
          setErrors({})
        }}
      />

      <div className="flex flex-col sm:flex-row gap-[14px] w-full">
        <Input
          id="nome-completo"
          label="Nome completo"
          placeholder="Seu nome"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          error={errors.fullName}
        />
        <Input
          id="telefone-whatsapp"
          label="Telefone (WhatsApp)"
          type="tel"
          placeholder="(11) 90000-0000"
          required
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          error={errors.phone}
        />
      </div>

      <Input
        id="email-opcional"
        label="E-mail (opcional)"
        type="email"
        placeholder="voce@exemplo.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={errors.email}
      />

      {mode === 'consulta' && (
        <>
          <div className="flex flex-col sm:flex-row gap-[14px] w-full">
            <Select
              id="servico-desejado"
              label="Serviço desejado"
              options={serviceOptions}
              value={selectedService?._id ?? ''}
              onChange={(e) => onServiceChange(e.target.value)}
              error={errors.service}
              disabled={proceduresLoading || procedures.length === 0}
            />
            <Select
              id="dentista-opcional"
              label="Dentista (opcional)"
              options={[
                DENTIST_OPTIONS[0],
                ...dentists.map((dentist) => ({
                  value: dentist._id,
                  label: `${dentist.nome}${dentist.especialidades?.length ? ` (${dentist.especialidades.join(', ')})` : ''}`,
                })),
              ]}
              value={selectedDentistaId}
              onChange={(e) => setDentistId(e.target.value)}
              disabled={dentistsLoading}
            />
          </div>

          {dentistsLoading && <p role="status" className="text-[13px] text-ink-muted">Carregando dentistas disponíveis...</p>}
          {!dentistsLoading && dentistsError && (
            <div role="alert" className="flex flex-col items-start gap-[8px] text-[13px] text-ink-muted">
              <p>Não foi possível carregar os dentistas: {dentistsError}</p>
              <button type="button" onClick={onRetryDentists} className="cursor-pointer font-medium text-accent-deep underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">Tentar novamente</button>
            </div>
          )}
          {!dentistsLoading && !dentistsError && dentists.length === 0 && (
            <p role="status" className="text-[13px] text-ink-muted">Nenhum dentista está disponível; mantenha “Sem preferência” para atribuição automática.</p>
          )}

          <div className="flex flex-col sm:flex-row gap-[14px] w-full">
            <Input
              id="data-preferida"
              label="Data preferida"
              type="date"
              min={minDate}
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              error={errors.date}
            />
            <Select
              id="horario-preferido"
              label="Horário (intervalos de 30 min)"
              value={effectiveTime}
              onChange={(e) => setTime(e.target.value)}
              disabled={!date || availabilityLoading || timeSlots.length === 0}
              error={errors.time}
              options={timeSlots.map(({ value }) => ({ value, label: value }))}
            />
          </div>

          {availabilityLoading && <p role="status" className="text-[13px] text-ink-muted">Buscando horários disponíveis...</p>}
          {!availabilityLoading && availabilityError && (
            <p role="alert" className="text-[13px] text-ink-muted">Não foi possível consultar os horários: {availabilityError}</p>
          )}
          {!availabilityLoading && !availabilityError && date && selectedService && timeSlots.length === 0 && (
            <p role="status" className="text-[13px] text-ink-muted">Nenhum horário disponível nesta data. Escolha outra data ou dentista.</p>
          )}

          {proceduresLoading && (
            <p role="status" className="text-[13px] text-ink-muted">
              Carregando procedimentos disponíveis...
            </p>
          )}
          {!proceduresLoading && proceduresError && (
            <div role="alert" className="flex flex-col items-start gap-[8px] text-[13px] text-ink-muted">
              <p>Não foi possível carregar os procedimentos: {proceduresError}</p>
              <button
                type="button"
                onClick={onRetryProcedures}
                className="cursor-pointer font-medium text-accent-deep underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                Tentar novamente
              </button>
            </div>
          )}
          {!proceduresLoading && !proceduresError && procedures.length === 0 && (
            <p role="status" className="text-[13px] text-ink-muted">
              Nenhum procedimento está disponível para agendamento no momento.
            </p>
          )}
        </>
      )}

      <Textarea
        id="observacoes"
        label={
          mode === 'consulta'
            ? 'Observações (opcional)'
            : 'Como podemos ajudar?'
        }
        placeholder={
          mode === 'consulta'
            ? 'Alguma dúvida ou preferência para o atendimento?'
            : 'Conte brevemente sua dúvida ou procedimento de interesse.'
        }
        rows={mode === 'consulta' ? 2 : 4}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />

      <Checkbox
        id="consentimento-privacidade"
        checked={consent}
        onChange={(e) => setConsent(e.target.checked)}
        error={errors.consent}
        label="Aceito a política de privacidade e autorizo receber atualizações sobre este agendamento pelo WhatsApp."
      />

      <div className="flex flex-col items-center w-full gap-[8px] pt-[2px]">
        <Button type="submit" variant="primary" size="block">
          <span>
            {mode === 'consulta' ? 'Solicitar agendamento' : 'Enviar mensagem'}
          </span>
          <ArrowRightIcon size={16} />
        </Button>

        <span className="text-[12px] leading-[16px] text-ink-subtle text-center">
          {mode === 'consulta'
            ? 'Solicitação pendente de aprovação da clínica · acompanhamento pelo WhatsApp.'
            : 'Retornamos pelo WhatsApp informado · acompanhamento sem compromisso.'}
        </span>
      </div>
    </form>
  )
}
