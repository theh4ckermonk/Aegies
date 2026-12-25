'use client';

import React, { useState } from 'react';
import { Eye, EyeOff, Fingerprint, Lock, AlertTriangle, User, BadgeCheck, Building2 } from 'lucide-react';
import Image from 'next/image';
import toast from 'react-hot-toast';

export default function SignPage() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [badgeNumber, setBadgeNumber] = useState('');
  const [department, setDepartment] = useState('Cyber Forensics Unit');
  const [email, setEmail] = useState('marcus.wright@ciip.gov');
  const [password, setPassword] = useState('admin123');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (mode === 'signup') {
      if (!fullName.trim() || !email.trim() || !password) {
        toast.error('Please fill in Full Name, Email / Badge ID, and Password.');
        return;
      }
      if (password !== confirmPassword) {
        toast.error('Passwords do not match.');
        return;
      }
      setLoading(true);
      try {
        const usersRaw = localStorage.getItem('ciip_registered_users');
        const users = usersRaw ? JSON.parse(usersRaw) : [];
        const newUser = {
          full_name: fullName.trim(),
          email: email.trim(),
          badge_number: badgeNumber.trim() || `AG-${Math.floor(1000 + Math.random() * 9000)}`,
          department: department.trim() || 'Cyber Forensics Unit',
          role: 'investigator',
        };
        users.push({ ...newUser, password });
        localStorage.setItem('ciip_registered_users', JSON.stringify(users));
        localStorage.setItem('ciip_current_user', JSON.stringify(newUser));
        toast.success(`Account created for ${newUser.full_name}`);
      } catch {
        // ignore storage errors
      }
      setTimeout(() => {
        window.location.href = '/dashboard';
      }, 900);
      return;
    }

    setLoading(true);
    setTimeout(() => {
      window.location.href = '/dashboard';
    }, 900);
  };

  return (
    <div className="min-h-screen bg-[#090a0d] flex items-center justify-center py-8 px-4">
      {/* Auth Card */}
      <div className="w-full max-w-md">
        <div className="flex items-center gap-2 justify-center mb-4">
          <AlertTriangle className="w-3.5 h-3.5 text-[#eab308]" />
          <span className="text-[11px] font-mono text-[#9ca3af] tracking-wide uppercase">
            Authorized Personnel Only — Access Monitored
          </span>
        </div>

        <div className="bg-[#0f1116] border border-[#1f232d] rounded-md p-7">
          {/* Logo */}
          <div className="flex items-center gap-3 mb-6 pb-5 border-b border-[#1f232d]">
            <div className="w-10 h-10 rounded-md overflow-hidden border border-[#2d3342] flex-shrink-0">
              <Image src="/logo.jpg" alt="Aegis Logo" width={40} height={40} className="object-cover w-full h-full" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-white leading-tight">AEGIS</h1>
              <p className="text-[11px] font-mono text-[#6b7280] uppercase tracking-wider">
                Digital Forensics Platform
              </p>
            </div>
          </div>

          {/* Mode Toggle */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#090a0d] border border-[#1f232d] rounded-md mb-6">
            <button
              type="button"
              onClick={() => setMode('signin')}
              className={`py-1.5 text-xs font-medium rounded transition-colors ${
                mode === 'signin'
                  ? 'bg-[#161922] text-white border border-[#2d3342]'
                  : 'text-[#6b7280] hover:text-[#ededef]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setEmail('');
                setPassword('');
              }}
              className={`py-2 text-xs font-semibold rounded-md transition-all ${
                mode === 'signup'
                  ? 'bg-gradient-to-r from-cyan-400 to-sky-500 text-slate-950 shadow'
                  : 'text-cyber-muted hover:text-white'
              }`}
            >
              Sign Up
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-cyber-muted mb-1.5 uppercase tracking-wider">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-cyber-muted" />
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="cyber-input pl-10"
                      placeholder="Officer Full Name"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-cyber-muted mb-1.5 uppercase tracking-wider">
                      Badge ID
                    </label>
                    <div className="relative">
                      <BadgeCheck className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-cyber-muted" />
                      <input
                        type="text"
                        value={badgeNumber}
                        onChange={(e) => setBadgeNumber(e.target.value)}
                        className="cyber-input pl-10"
                        placeholder="AG-4021"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-cyber-muted mb-1.5 uppercase tracking-wider">
                      Unit / Dept
                    </label>
                    <div className="relative">
                      <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-cyber-muted" />
                      <input
                        type="text"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        className="cyber-input pl-10"
                        placeholder="Cyber Unit"
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-cyber-muted mb-1.5 uppercase tracking-wider">
                Email / Badge ID
              </label>
              <div className="relative">
                <Fingerprint className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-cyber-muted" />
                <input
                  type="text"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="cyber-input pl-10"
                  placeholder="agent@ciip.gov"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-cyber-muted mb-1.5 uppercase tracking-wider">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-cyber-muted" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="cyber-input pl-10 pr-10"
                  placeholder="Enter password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-cyber-muted hover:text-cyber-text transition-colors z-10"
                >
                  {showPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-cyber-muted mb-1.5 uppercase tracking-wider">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-cyber-muted" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="cyber-input pl-10"
                    placeholder="Re-enter password"
                  />
                </div>
              </div>
            )}

            {mode === 'signin' && (
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="w-3.5 h-3.5 rounded border-cyber-border bg-cyber-surface text-cyber-accent focus:ring-cyber-accent/30"
                  />
                  <span className="text-xs text-cyber-muted">Remember this device</span>
                </label>
                <a href="#" className="text-xs text-cyber-accent hover:text-cyber-accent-glow transition-colors">
                  Forgot password?
                </a>
              </div>
            )}

            <button type="submit" disabled={loading} className="cyber-btn-primary w-full py-3 text-sm">
              {loading ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                  {mode === 'signup' ? 'Creating Account...' : 'Authenticating...'}
                </div>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  {mode === 'signup' ? 'Create Account & Sign In' : 'Secure Sign In'}
                </>
              )}
            </button>
          </form>

          {/* Footer */}
          <div className="mt-6 pt-5 border-t border-white/[0.06]">
            <p className="text-center text-[10px] text-cyber-muted leading-relaxed">
              This system is restricted to authorized law enforcement and<br />
              investigation personnel. Unauthorized access is prohibited<br />
              and subject to prosecution under applicable laws.
            </p>
          </div>
        </div>

        <p className="text-center text-[10px] text-cyber-muted mt-4">
          Aegis Sandbox AI v2.1.0 · Encrypted Connection · TLS 1.3
        </p>
      </div>
    </div>
  );
}
