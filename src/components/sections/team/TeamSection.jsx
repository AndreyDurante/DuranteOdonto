import { useState } from 'react'
import { TEAM_MEMBERS } from '../../../data/clinicData'
import { Container } from '../../ui/Container'
import { Section } from '../../ui/Section'
import { SectionHeader } from '../../ui/SectionHeader'
import { ChevronLeftIcon, ChevronRightIcon } from '../../icons/Icons'
import { DentistCard } from './DentistCard'

export function TeamSection() {
  const [activeIndex, setActiveIndex] = useState(0)
  const total = TEAM_MEMBERS.length

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + total) % total)
  }

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % total)
  }

  // Rotate array on desktop so carousel arrows smoothly cycle the spotlight
  const orderedMembers = [
    ...TEAM_MEMBERS.slice(activeIndex),
    ...TEAM_MEMBERS.slice(0, activeIndex),
  ]

  return (
    <Section id="equipe" surface="default">
      <Container className="flex flex-col gap-[32px] lg:gap-[48px]">
        <SectionHeader
          kicker="EQUIPE"
          title="Dentistas experientes em diversas frentes."
          subtitle="Profissionais com agendas próprias e atendimento coordenado — escolha seu dentista no agendamento ou deixe a atribuição automática."
          rightSlot={
            <div className="hidden lg:flex items-center gap-[10px] pb-[4px]">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Profissional anterior"
                className="flex items-center justify-center rounded-pill size-[42px] bg-surface-elevated border border-border text-ink-subtle hover:border-border-blue hover:text-accent-deep transition-colors cursor-pointer"
              >
                <ChevronLeftIcon size={16} />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Próximo profissional"
                className="flex items-center justify-center rounded-pill size-[42px] bg-surface-blue border border-border-blue text-accent-deep hover:bg-surface-blue-strong transition-colors cursor-pointer"
              >
                <ChevronRightIcon size={16} />
              </button>
            </div>
          }
        />

        {/* Desktop shows all 3 cards ordered by carousel rotation; mobile stacks cleanly */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[16px] lg:gap-[24px]">
          {orderedMembers.map((member, idx) => (
            <DentistCard
              key={member.id}
              member={member}
              isHighlighted={idx === 0 && activeIndex !== 0}
            />
          ))}
        </div>

        <div className="hidden lg:flex items-center justify-center gap-[8px]" role="tablist" aria-label="Indicadores do carrossel da equipe">
          {TEAM_MEMBERS.map((member, idx) => {
            const isActive = idx === activeIndex
            return (
              <button
                key={member.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Destacar ${member.name}`}
                onClick={() => setActiveIndex(idx)}
                className={`h-[6px] rounded-pill transition-all cursor-pointer ${
                  isActive ? 'w-[24px] bg-accent' : 'w-[6px] bg-border-blue hover:bg-accent-soft'
                }`}
              />
            )
          })}
        </div>
      </Container>
    </Section>
  )
}
