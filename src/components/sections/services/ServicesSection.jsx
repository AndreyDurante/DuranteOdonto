import { useState } from 'react'
import { FEATURED_PROCEDURES, PROCEDURES_CATALOG } from '../../../data/clinicData'
import { Container } from '../../ui/Container'
import { Section } from '../../ui/Section'
import { SectionHeader } from '../../ui/SectionHeader'
import { ArrowRightIcon } from '../../icons/Icons'
import { ServiceCard } from './ServiceCard'
import { EvaluationCtaCard } from './EvaluationCtaCard'
import { CatalogModal } from './CatalogModal'

export function ServicesSection({ onSelectService }) {
  const [catalogOpen, setCatalogOpen] = useState(false)

  const handleEvaluationClick = () => {
    const evalProcedure = PROCEDURES_CATALOG.find(
      (p) => p.id === 'avaliacao-geral',
    )
    onSelectService(evalProcedure ?? PROCEDURES_CATALOG[0])
  }

  return (
    <Section id="servicos" surface="default">
      <Container className="flex flex-col gap-[32px] lg:gap-[48px]">
        <SectionHeader
          kicker="SERVIÇOS"
          title={
            <>
              Especialidades essenciais,
              <br className="hidden sm:inline" /> sem excessos.
            </>
          }
          rightSlot={
            <p className="text-[15px] lg:text-[16px] leading-[24px] lg:leading-[26px] max-w-[380px] text-ink-muted">
              Não exibimos preços no site — solicite avaliação ou orçamento pelo WhatsApp. Catálogo inicial com {PROCEDURES_CATALOG.length} procedimentos.
            </p>
          }
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[16px] lg:gap-[24px]">
          {FEATURED_PROCEDURES.map((service) => (
            <ServiceCard
              key={service.id}
              service={service}
              onSelect={onSelectService}
            />
          ))}
          <EvaluationCtaCard onScheduleEvaluation={handleEvaluationClick} />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-[12px] pt-[4px] lg:pt-[12px]">
          <span className="text-[13px] leading-[16px] text-ink-subtle">
            Exibindo os {FEATURED_PROCEDURES.length} procedimentos mais procurados de um catálogo inicial com {PROCEDURES_CATALOG.length} opções.
          </span>

          <button
            type="button"
            onClick={() => setCatalogOpen(true)}
            className="inline-flex items-center gap-[6px] text-[14px] font-medium leading-[18px] text-accent-deep hover:text-ink transition-colors w-fit cursor-pointer"
          >
            <span>Ver catálogo completo</span>
            <ArrowRightIcon size={15} />
          </button>
        </div>
      </Container>

      <CatalogModal
        isOpen={catalogOpen}
        onClose={() => setCatalogOpen(false)}
        onSelectService={onSelectService}
      />
    </Section>
  )
}
