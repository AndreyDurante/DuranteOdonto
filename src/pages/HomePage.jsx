import { useState } from 'react'
import { PROCEDURES_CATALOG } from '../data/clinicData'
import { Header } from '../components/layout/Header'
import { Footer } from '../components/layout/Footer'
import { HeroSection } from '../components/sections/hero/HeroSection'
import { ProceduresSection } from '../components/sections/procedures/ProceduresSection'
import { TeamSection } from '../components/sections/team/TeamSection'
import { TestimonialsSection } from '../components/sections/testimonials/TestimonialsSection'
import { ServicesSection } from '../components/sections/services/ServicesSection'
import { ContactSection } from '../components/sections/contact/ContactSection'

export function HomePage() {
  const [formMode, setFormMode] = useState('consulta')
  const [selectedServiceId, setSelectedServiceId] = useState(
    PROCEDURES_CATALOG[0].id,
  )
  const [submittedRequest, setSubmittedRequest] = useState(null)

  const scrollToContact = () => {
    const target = document.getElementById('contato')
    if (target) {
      target.scrollIntoView({ behavior: 'smooth' })
    }
  }

  const handleSelectService = (service) => {
    setFormMode('consulta')
    if (service?.id) {
      setSelectedServiceId(service.id)
    }
    setSubmittedRequest(null)
    scrollToContact()
  }

  return (
    <div className="min-h-screen flex flex-col bg-surface text-ink">
      <Header onScheduleClick={scrollToContact} />

      <main className="flex-1 flex flex-col w-full">
        <HeroSection onScheduleClick={scrollToContact} />
        <ProceduresSection onScheduleClick={scrollToContact} />
        <TeamSection />
        <TestimonialsSection />
        <ServicesSection onSelectService={handleSelectService} />
        <ContactSection
          mode={formMode}
          onModeChange={setFormMode}
          serviceId={selectedServiceId}
          onServiceChange={setSelectedServiceId}
          submitted={submittedRequest}
          onSubmittedChange={setSubmittedRequest}
          onResetSubmitted={() => setSubmittedRequest(null)}
        />
      </main>

      <Footer />
    </div>
  )
}
