import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuthContext } from "../contexts/AuthContext";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const { updatePassword } = useAuthContext();
  const navigate = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    if (password.length < 6) return toast.error("Password must be at least 6 characters");
    if (password !== confirmPassword) return toast.error("Passwords do not match");

    setLoading(true);
    try {
      const { error } = await updatePassword(password);
      if (error) throw error;
      toast.success("Password updated! You're signed in.");
      navigate("/dashboard");
    } catch (err) {
      toast.error(err.message || "Could not update password. The reset link may have expired.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-gray-50">
      <div className="w-full max-w-[420px] mb-6 text-center">
        <div className="flex items-center justify-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-2xl bg-teal-400 flex items-center justify-center">
            <i className="ti ti-shield-heart text-2xl text-white"></i>
          </div>
          <div className="font-display font-black text-2xl text-gray-900 tracking-tight">
            Health<span className="text-teal-400">Mate</span>
          </div>
        </div>
        <h2 className="text-2xl font-bold text-gray-900">Set a new password</h2>
        <p className="text-gray-500 text-sm mt-1">Choose a new password for your account</p>
      </div>

      <form onSubmit={submit} className="w-full max-w-[420px] border border-gray-100 rounded-2xl bg-white p-6 space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">New Password</label>
          <input type="password" className="field" value={password} onChange={e => setPassword(e.target.value)}
            placeholder="••••••••" autoComplete="new-password" required />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">Confirm New Password</label>
          <input type="password" className="field" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)}
            placeholder="••••••••" autoComplete="new-password" required />
        </div>
        <button type="submit" disabled={loading} className="btn-primary w-full justify-center py-3 text-sm !rounded-xl">
          {loading
            ? <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
            : "Update Password"}
        </button>
      </form>
    </div>
  );
}
