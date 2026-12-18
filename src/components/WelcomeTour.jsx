import { useState } from 'react';

export default function WelcomeTour({ name, isParent, onComplete }) {
  const [step, setStep] = useState(0);

  const learnerSteps = [
    { icon: '\ud83d\udc4b', title: 'Welcome to the Academy, ' + name + '!', body: 'This is where you will complete your assignments, track your progress, and earn rewards.' },
    { icon: '\ud83d\udcda', title: 'Work through each section', body: 'Start from Section 1 and work your way down. Each section has questions to answer, resources to explore, and a target date.' },
    { icon: '\ud83d\udcbe', title: 'Your work saves automatically', body: 'As you type, your answers save every few seconds. You can also click Save Draft or press Ctrl+S anytime.' },
    { icon: '\ud83d\udccb', title: 'Check in every day', body: 'The Daily Check-in takes 2 minutes. It tracks your streak and shows Dad and Mom that you are making progress.' },
    { icon: '\ud83c\udfc6', title: 'Earn badges and rewards', body: 'Complete milestones to unlock achievement badges. Your final score determines your reward.' },
  ];

  const parentSteps = [
    { icon: '\ud83d\udc4b', title: 'Welcome, ' + name + '!', body: 'This is your command center for monitoring progress, reviewing work, and evaluating presentations.' },
    { icon: '\ud83d\udccb', title: 'Daily Briefing', body: 'Check the Daily Briefing each day to see what needs your attention: pending reviews, help requests, and student activity.' },
    { icon: '\ud83d\udcac', title: 'Leave feedback', body: 'Review each section and leave per-question comments or section-level feedback. Quick templates make it easy.' },
    { icon: '\ud83d\udcca', title: 'Evaluate presentations', body: 'Score each criterion independently. Your scores stay private until the other parent also submits: blind scoring keeps it fair.' },
    { icon: '\ud83d\udee0\ufe0f', title: 'Create new assignments', body: 'Use the admin panel to create programs from templates, manage users, and preview the student experience.' },
  ];

  const steps = isParent ? parentSteps : learnerSteps;
  const current = steps[step];
  const isLast = step === steps.length - 1;

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(26, 28, 30, 0.85)', zIndex: 10000,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 24, animation: 'fadeIn 0.3s ease'
    }}>
      <div style={{
        background: 'var(--bg)', maxWidth: 440, width: '100%',
        padding: '40px 36px', textAlign: 'center',
        animation: 'fadeUp 0.4s ease'
      }}>
        <div style={{ fontSize: '2.4rem', marginBottom: 16 }}>{current.icon}</div>
        <h2 style={{
          fontFamily: 'var(--font-serif)', fontSize: '1.4rem', fontWeight: 300,
          marginBottom: 12, lineHeight: 1.3
        }}>
          {current.title}
        </h2>
        <p style={{
          fontSize: '0.88rem', fontWeight: 300, color: 'var(--text-mid)',
          lineHeight: 1.7, marginBottom: 28
        }}>
          {current.body}
        </p>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginBottom: 24 }}>
          {steps.map((_, i) => (
            <div key={i} style={{
              width: i === step ? 20 : 6, height: 6,
              background: i === step ? 'var(--text)' : 'var(--accent)',
              borderRadius: 3, transition: 'all 0.3s'
            }} />
          ))}
        </div>

        <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
          {step > 0 && (
            <button onClick={() => setStep(step - 1)}
              style={{
                padding: '12px 28px', fontSize: '0.75rem', fontWeight: 500,
                letterSpacing: 2, textTransform: 'uppercase', cursor: 'pointer',
                background: 'none', border: '1px solid var(--border)',
                color: 'var(--text-mid)', fontFamily: 'var(--font-sans)'
              }}>
              Back
            </button>
          )}
          <button onClick={() => isLast ? onComplete() : setStep(step + 1)}
            className="btn-primary" style={{ padding: '12px 32px' }}>
            {isLast ? 'Get started' : 'Next'}
          </button>
        </div>

        <button onClick={onComplete}
          style={{
            background: 'none', border: 'none', color: 'var(--text-light)',
            fontSize: '0.75rem', cursor: 'pointer', marginTop: 16,
            fontFamily: 'var(--font-sans)'
          }}>
          Skip tour
        </button>
      </div>
    </div>
  );
}
