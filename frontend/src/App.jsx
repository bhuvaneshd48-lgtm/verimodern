import React, { useState } from 'react'
import LandingPage from './components/LandingPage.jsx'
import VerificationStudio from './components/VerificationStudio.jsx'

export default function App() {
  const [view, setView] = useState('landing')
  const [initialSample, setInitialSample] = useState(null)

  const handleSampleLaunch = (sampleName) => {
    setInitialSample(sampleName)
    setView('studio')
  }

  return view === 'studio' ? (
    <VerificationStudio
      initialSample={initialSample}
      onBackToLanding={() => setView('landing')}
    />
  ) : (
    <LandingPage
      onLaunchStudio={() => setView('studio')}
      onSelectSampleLaunch={handleSampleLaunch}
    />
  )
}
