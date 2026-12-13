import React, { useState } from 'react'
import LandingPage from './components/LandingPage.jsx'
import VerificationStudio from './components/VerificationStudio.jsx'
import MochiVoiceDock from './components/MochiVoiceDock.jsx'

export default function App() {
  const [view, setView] = useState('landing')
  const [initialSample, setInitialSample] = useState(null)
  const [activeModuleData, setActiveModuleData] = useState(null)
  const [voiceAction, setVoiceAction] = useState(null)

  const handleSampleLaunch = (sampleName) => {
    setInitialSample(sampleName)
    setView('studio')
  }

  const handleVoiceCommand = (action) => {
    if (action.type === 'select_sample') {
      setInitialSample(action.sample)
      setView('studio')
    }
    setVoiceAction({ ...action, ts: Date.now() })
  }

  return (
    <>
      {view === 'studio' ? (
        <VerificationStudio
          initialSample={initialSample}
          voiceAction={voiceAction}
          onModuleChange={setActiveModuleData}
          onBackToLanding={() => setView('landing')}
        />
      ) : (
        <LandingPage
          onLaunchStudio={() => setView('studio')}
          onSelectSampleLaunch={handleSampleLaunch}
        />
      )}
      <MochiVoiceDock moduleData={activeModuleData} onCommandAction={handleVoiceCommand} />
    </>
  )
}
