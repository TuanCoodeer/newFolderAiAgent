import React, { useMemo } from 'react';
import { Check, X } from 'lucide-react';

interface PasswordStrengthMeterProps {
  password: string;
}

export const PasswordStrengthMeter: React.FC<PasswordStrengthMeterProps> = ({ password }) => {
  const criteria = useMemo(() => {
    return [
      { id: 'length', label: 'At least 8 characters', met: password.length >= 8 },
      { id: 'lower', label: 'One lowercase letter', met: /[a-z]/.test(password) },
      { id: 'upper', label: 'One uppercase letter', met: /[A-Z]/.test(password) },
      {
        id: 'specialOrNum',
        label: 'One number or special symbol',
        met: /[\d!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password),
      },
    ];
  }, [password]);

  const score = useMemo(() => {
    return criteria.filter((c) => c.met).length;
  }, [criteria]);

  const strengthConfig = useMemo(() => {
    switch (score) {
      case 0:
      case 1:
        return { label: 'Weak', color: '#ef4444', percent: 25 };
      case 2:
        return { label: 'Fair', color: '#f59e0b', percent: 50 };
      case 3:
        return { label: 'Good', color: '#3b82f6', percent: 75 };
      case 4:
        return { label: 'Strong', color: '#10b981', percent: 100 };
      default:
        return { label: 'Too Short', color: '#64748b', percent: 0 };
    }
  }, [score]);

  if (!password) return null;

  return (
    <div style={{ marginTop: '0.6rem', marginBottom: '0.85rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '0.4rem',
          fontSize: '0.78rem',
        }}
      >
        <span style={{ color: 'var(--text-secondary)' }}>Password Strength:</span>
        <span style={{ color: strengthConfig.color, fontWeight: 600 }}>
          {strengthConfig.label}
        </span>
      </div>

      <div
        style={{
          height: '4px',
          width: '100%',
          backgroundColor: 'rgba(255, 255, 255, 0.1)',
          borderRadius: '4px',
          overflow: 'hidden',
          marginBottom: '0.6rem',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${strengthConfig.percent}%`,
            backgroundColor: strengthConfig.color,
            transition: 'all 0.3s ease',
          }}
        />
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '0.35rem',
          fontSize: '0.75rem',
        }}
      >
        {criteria.map((item) => (
          <div
            key={item.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
              color: item.met ? 'var(--success)' : 'var(--text-muted)',
              transition: 'color 0.2s ease',
            }}
          >
            {item.met ? (
              <Check size={13} strokeWidth={3} />
            ) : (
              <X size={13} strokeWidth={2} />
            )}
            <span>{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
