import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuthContext } from "../contexts/AuthContext";

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.874 2.684-6.615z"/>
      <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"/>
      <path fill="#FBBC05" d="M3.964 10.706A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.706V4.962H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.038l3.007-2.332z"/>
      <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.962L3.964 7.294C4.672 5.167 6.656 3.58 9 3.58z"/>
    </svg>
  );
}

export default function AuthPage() {
  const [mode, setMode] = useState("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const { signIn, signUp, signInWithGoogle, resetPasswordForEmail } = useAuthContext();
  const navigate = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) return toast.error("Email and password are required");

    if (mode === "sign-up" && password !== confirmPassword) {
      return toast.error("Passwords do not match");
    }
    if (mode === "sign-up" && password.length < 6) {
      return toast.error("Password must be at least 6 characters");
    }

    setLoading(true);
    try {
      if (mode === "sign-in") {
        const { error } = await signIn({ email: email.trim(), password });
        if (error) throw error;
        navigate("/dashboard");
      } else {
        const { data, error } = await signUp({ email: email.trim(), password });
        if (error) throw error;
        if (data.session) {
          navigate("/dashboard");
        } else {
          toast.success("Account created! Check your email to confirm, then sign in.");
          setMode("sign-in");
        }
      }
    } catch (err) {
      toast.error(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    try {
      const { error } = await signInWithGoogle();
      if (error) throw error;
      // On success the browser is redirected to Google — no further action here.
    } catch (err) {
      toast.error(err.message || "Google sign-in failed");
      setGoogleLoading(false);
    }
  };

  const forgotPassword = async () => {
    if (!email.trim()) return toast.error("Enter your email first, then click Forgot password");
    try {
      const { error } = await resetPasswordForEmail(email.trim());
      if (error) throw error;
      toast.success("Password reset email sent — check your inbox.");
    } catch (err) {
      toast.error(err.message || "Could not send reset email");
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left hero panel */}
      <div className="hidden lg:flex flex-col justify-between w-[52%] grad-hero p-12 text-white relative overflow-hidden">
        {/* decorative circles */}
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-white/5"></div>
        <div className="absolute -bottom-32 -right-20 w-[500px] h-[500px] rounded-full bg-white/5"></div>
        <div className="absolute top-1/2 right-0 w-64 h-64 rounded-full bg-teal-400/10 -translate-y-1/2"></div>

        {/* Logo */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center">
            <i className="ti ti-shield-heart text-2xl text-white"></i>
          </div>
          <div>
            <div className="font-display font-black text-2xl tracking-tight">
              Health<span className="text-teal-200">Mate</span>
            </div>
            <div className="text-white/60 text-xs">Sehat ka Smart Dost</div>
          </div>
        </div>

        {/* Hero copy */}
        <div className="relative z-10">
          <div className="inline-flex items-center gap-2 bg-white/15 rounded-full px-4 py-1.5 text-sm font-medium text-white/90 mb-6">
            <i className="bx bx-sparkles text-teal-200"></i>
            AI-Powered Health Management
          </div>
          <h1 className="font-display font-black text-5xl leading-tight mb-5">
            Apni Sehat<br/>
            <span className="text-teal-200">Smart Tarike</span><br/>
            Se Manage Karein
          </h1>
          <p className="text-white/70 text-lg leading-relaxed mb-10 max-w-md">
            Upload medical reports, get instant AI analysis in English & Roman Urdu, track vitals, find nearest hospitals, and stay prepared for emergencies.
          </p>

          {/* Feature bullets */}
          <div className="grid grid-cols-2 gap-4">
            {[
              { icon:"ti ti-brain",           label:"AI Report Analysis",     sub:"Instant insights" },
              { icon:"bx bx-shield-quarter",  label:"100% Secure & Private",  sub:"Your data only" },
              { icon:"ti ti-building-hospital",label:"Hospital Locator",       sub:"Pakistan-wide" },
              { icon:"bx bx-pulse",            label:"Vitals Tracking",        sub:"With AI advice" },
            ].map((f,i) => (
              <div key={i} className="flex items-start gap-3 bg-white/10 rounded-2xl p-4">
                <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
                  <i className={`${f.icon} text-xl text-white`}></i>
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">{f.label}</div>
                  <div className="text-xs text-white/55 mt-0.5">{f.sub}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom trust */}
        <div className="relative z-10 flex items-center gap-6 text-white/50 text-xs">
          <span className="flex items-center gap-1.5"><i className="ti ti-lock text-teal-300"></i> End-to-end encrypted</span>
          <span className="flex items-center gap-1.5"><i className="ti ti-shield-check text-teal-300"></i> HIPAA-inspired privacy</span>
          <span className="flex items-center gap-1.5"><i className="bx bx-globe text-teal-300"></i> Made for Pakistan</span>
        </div>
      </div>

      {/* Right auth panel */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 bg-gray-50 min-h-screen">
        {/* Mobile logo */}
        <div className="lg:hidden flex items-center gap-3 mb-8">
          <div className="w-10 h-10 rounded-2xl bg-teal-400 flex items-center justify-center">
            <i className="ti ti-shield-heart text-2xl text-white"></i>
          </div>
          <div>
            <div className="font-display font-black text-2xl text-gray-900 tracking-tight">
              Health<span className="text-teal-400">Mate</span>
            </div>
            <div className="text-gray-400 text-xs">Sehat ka Smart Dost</div>
          </div>
        </div>

        {/* Welcome text */}
        <div className="w-full max-w-[420px] mb-6 text-center">
          <h2 className="text-2xl font-bold text-gray-900">
            {mode === "sign-in" ? "Welcome back! 👋" : "Create your account 🌟"}
          </h2>
          <p className="text-gray-500 text-sm mt-1">
            {mode === "sign-in"
              ? "Sign in to access your personal health vault"
              : "Join HealthMate — your AI health companion"}
          </p>
        </div>

        {/* Toggle tabs */}
        <div className="w-full max-w-[420px] mb-6">
          <div className="flex bg-gray-100 rounded-xl p-1">
            {["sign-in","sign-up"].map(m => (
              <button key={m} type="button" onClick={() => setMode(m)}
                className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all duration-200 ${
                  mode === m ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"
                }`}>
                {m === "sign-in" ? "Sign In" : "Sign Up"}
              </button>
            ))}
          </div>
        </div>

        {/* Custom auth form */}
        <form onSubmit={submit} className="w-full max-w-[420px] animate-scale-in border border-gray-100 rounded-2xl bg-white p-6 space-y-4">
          <button type="button" onClick={handleGoogleSignIn} disabled={googleLoading}
            className="w-full flex items-center justify-center gap-3 border border-gray-200 rounded-xl py-3 text-sm font-semibold text-gray-700 bg-white hover:bg-gray-50 transition-all disabled:opacity-60">
            {googleLoading
              ? <div className="w-4 h-4 border-2 border-gray-300 border-t-gray-500 rounded-full animate-spin" />
              : <GoogleIcon />}
            Continue with Google
          </button>

          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-gray-100" />
            <span className="text-xs text-gray-400">or continue with email</span>
            <div className="flex-1 h-px bg-gray-100" />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Email</label>
            <input type="email" className="field" value={email} onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com" autoComplete="email" required />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Password</label>
            <input type="password" className="field" value={password} onChange={e => setPassword(e.target.value)}
              placeholder="••••••••" autoComplete={mode === "sign-in" ? "current-password" : "new-password"} required />
          </div>
          {mode === "sign-up" && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Confirm Password</label>
              <input type="password" className="field" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)}
                placeholder="••••••••" autoComplete="new-password" required />
            </div>
          )}

          {mode === "sign-in" && (
            <button type="button" onClick={forgotPassword} className="text-xs text-teal-600 font-semibold hover:text-teal-800">
              Forgot password?
            </button>
          )}

          <button type="submit" disabled={loading} className="btn-primary w-full justify-center py-3 text-sm !rounded-xl">
            {loading
              ? <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              : mode === "sign-in" ? "Sign In" : "Create Account"}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-gray-400">
          <i className="ti ti-lock text-teal-400 mr-1"></i>
          Your data is private and encrypted
        </p>
      </div>
    </div>
  );
}
