import React, { useState, useEffect } from 'react';
import { portalService } from '../../api/portalService';
import type { PortalUser } from '../../types';

interface PortalLoginProps {
    onLoginSuccess: (user: PortalUser) => void;
    onSwitchToAdminLogin?: () => void;
}

export const PortalLogin: React.FC<PortalLoginProps> = ({ onLoginSuccess, onSwitchToAdminLogin }) => {
    const [step, setStep] = useState<'email' | 'otp'>('email');
    const [email, setEmail] = useState('');
    const [otpCode, setOtpCode] = useState('');
    const [devOtp, setDevOtp] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [infoMsg, setInfoMsg] = useState<string | null>(null);
    const [countdown, setCountdown] = useState(0);

    useEffect(() => {
        let timer: any;
        if (countdown > 0) {
            timer = setTimeout(() => setCountdown(countdown - 1), 1000);
        }
        return () => clearTimeout(timer);
    }, [countdown]);

    const handleSendOtp = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        setError(null);
        setInfoMsg(null);

        if (!email.trim() || !email.includes('@')) {
            setError('Please enter a valid work email address.');
            return;
        }

        setIsLoading(true);
        try {
            const res = await portalService.requestOtp(email.trim());
            setStep('otp');
            setCountdown(60);
            if (res.devCode) {
                setDevOtp(res.devCode);
                setInfoMsg(`Passcode generated: ${res.devCode}`);
            } else {
                setInfoMsg(`A 6-digit verification code has been dispatched to ${email}.`);
            }
        } catch (err: any) {
            setError(err.message || 'Failed to send verification code. Please check your connection.');
        } finally {
            setIsLoading(false);
        }
    };

    const handleVerifyOtp = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (!otpCode.trim() || otpCode.trim().length !== 6) {
            setError('Please enter the full 6-digit passcode.');
            return;
        }

        setIsLoading(true);
        try {
            const user = await portalService.verifyOtp(email.trim(), otpCode.trim());
            onLoginSuccess(user);
        } catch (err: any) {
            setError(err.message || 'Invalid or expired verification passcode.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="d-flex align-items-center justify-content-center min-vh-100 bg-dark text-white p-3"
            style={{
                background: 'radial-gradient(circle at 50% 20%, #1e293b 0%, #0f172a 100%)',
                minHeight: '100vh'
            }}>
            <div className="card shadow-lg border-secondary bg-dark text-white" style={{ maxWidth: '440px', width: '100%', borderRadius: '16px', overflow: 'hidden' }}>
                <div className="card-header border-bottom border-secondary text-center py-4" style={{ background: 'rgba(30, 41, 59, 0.7)' }}>
                    <div className="d-inline-flex p-3 rounded-circle bg-primary bg-opacity-25 text-primary mb-3">
                        <span style={{ fontSize: '2rem' }}>🎫</span>
                    </div>
                    <h3 className="h4 fw-bold mb-1">IT Support Portal</h3>
                    <p className="text-secondary small mb-0">Passwordless Sign-In via Email Passcode (OTP)</p>
                </div>

                <div className="card-body p-4">
                    {error && (
                        <div className="alert alert-danger py-2 px-3 small d-flex align-items-center mb-3" role="alert">
                            <span className="me-2">⚠️</span>
                            <div>{error}</div>
                        </div>
                    )}

                    {infoMsg && (
                        <div className="alert alert-info py-2 px-3 small d-flex align-items-center mb-3" role="alert">
                            <span className="me-2">ℹ️</span>
                            <div>{infoMsg}</div>
                        </div>
                    )}

                    {step === 'email' ? (
                        <form onSubmit={handleSendOtp}>
                            <div className="mb-3">
                                <label className="form-label small text-secondary fw-semibold">WORK EMAIL ADDRESS</label>
                                <div className="input-group">
                                    <span className="input-group-text bg-dark border-secondary text-secondary">✉️</span>
                                    <input
                                        type="email"
                                        className="form-control bg-dark border-secondary text-white"
                                        placeholder="name@company.com"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        autoFocus
                                        required
                                    />
                                </div>
                                <div className="form-text text-secondary small">
                                    No password required. We'll send a 6-digit one-time code.
                                </div>
                            </div>

                            <button
                                type="submit"
                                className="btn btn-primary w-100 py-2 fw-semibold d-flex align-items-center justify-content-center shadow-sm"
                                disabled={isLoading}
                            >
                                {isLoading ? (
                                    <>
                                        <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                                        Sending Code...
                                    </>
                                ) : (
                                    <>
                                        <span className="me-2">🚀</span>
                                        Send Verification Code
                                    </>
                                )}
                            </button>

                            <div className="mt-3 text-center">
                                <button
                                    type="button"
                                    className="btn btn-link btn-sm text-secondary text-decoration-none"
                                    onClick={() => {
                                        setEmail('john.doe@company.com');
                                    }}
                                >
                                    Quick Fill: john.doe@company.com
                                </button>
                            </div>
                        </form>
                    ) : (
                        <form onSubmit={handleVerifyOtp}>
                            {devOtp && (
                                <div className="alert alert-warning py-2 px-3 small d-flex justify-content-between align-items-center mb-3 border-warning bg-warning bg-opacity-10 text-warning rounded-3 shadow-sm">
                                    <div>
                                        <span className="me-2">🔑</span>
                                        <span>Your Passcode:</span>
                                        <strong className="ms-2 fs-5 text-white bg-dark border border-warning px-2 py-0 rounded font-monospace">{devOtp}</strong>
                                    </div>
                                    <button
                                        type="button"
                                        className="btn btn-warning btn-sm py-1 px-3 fw-bold shadow-sm"
                                        onClick={() => setOtpCode(devOtp)}
                                    >
                                        Auto-Fill
                                    </button>
                                </div>
                            )}

                            <div className="mb-3 text-center">
                                <label className="form-label small text-secondary fw-semibold">ENTER 6-DIGIT PASSCODE</label>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    pattern="[0-9]*"
                                    maxLength={6}
                                    className="form-control form-control-lg bg-dark border-primary text-center text-white fw-bold tracking-widest letter-spacing-lg"
                                    placeholder="••••••"
                                    style={{ letterSpacing: '8px', fontSize: '1.75rem' }}
                                    value={otpCode}
                                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                                    autoFocus
                                    required
                                />
                                <div className="form-text text-secondary small mt-2">
                                    Sent to <strong className="text-white">{email}</strong>
                                </div>
                            </div>

                            <button
                                type="submit"
                                className="btn btn-success w-100 py-2 fw-semibold d-flex align-items-center justify-content-center shadow-sm mb-3"
                                disabled={isLoading || otpCode.length !== 6}
                            >
                                {isLoading ? (
                                    <>
                                        <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                                        Verifying...
                                    </>
                                ) : (
                                    <>
                                        <span className="me-2">🔓</span>
                                        Verify &amp; Enter Support Portal
                                    </>
                                )}
                            </button>

                            <div className="d-flex justify-content-between align-items-center pt-2 border-top border-secondary small">
                                <button
                                    type="button"
                                    className="btn btn-link btn-sm text-secondary p-0 text-decoration-none"
                                    onClick={() => {
                                        setStep('email');
                                        setOtpCode('');
                                        setError(null);
                                    }}
                                >
                                    ← Change Email
                                </button>

                                {countdown > 0 ? (
                                    <span className="text-secondary">Resend in {countdown}s</span>
                                ) : (
                                    <button
                                        type="button"
                                        className="btn btn-link btn-sm text-primary p-0 text-decoration-none"
                                        onClick={() => handleSendOtp()}
                                        disabled={isLoading}
                                    >
                                        Resend Code
                                    </button>
                                )}
                            </div>
                        </form>
                    )}
                </div>

                {onSwitchToAdminLogin && (
                    <div className="card-footer border-top border-secondary text-center py-3 bg-dark bg-opacity-50">
                        <span className="small text-secondary me-1">IT Administrator or Staff?</span>
                        <button
                            type="button"
                            className="btn btn-link btn-sm text-info p-0 text-decoration-none fw-semibold"
                            onClick={onSwitchToAdminLogin}
                        >
                            Sign In with Password →
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};
