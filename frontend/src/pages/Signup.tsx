import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { useToast } from "../hooks/useToast";

export const Signup: React.FC = () => {
  const [companyName, setCompanyName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { signUp } = useAuth();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Form validations
    if (!companyName || !email || !password || !confirmPassword) {
      setError("Please fill in all fields.");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      await signUp(email, password, companyName);
      addToast("Workspace and account created successfully", "success");
      navigate("/dashboard");
    } catch (err: any) {
      setError(err.response?.data?.detail || "Registration failed. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg-base px-4">
      <div className="w-full max-w-[400px] p-8 bg-bg-surface border border-border-default rounded-lg flex flex-col gap-6">
        <div className="flex flex-col text-center gap-1.5 select-none">
          <Link to="/" className="text-xl font-bold tracking-tight text-text-primary">
            AskSphere
          </Link>
          <span className="text-xs text-text-secondary">
            Create your secure organizational knowledge base
          </span>
        </div>

        {error && (
          <div className="p-3 bg-danger/10 border border-danger/20 text-xs font-medium text-danger rounded-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input
            id="companyName"
            label="Company / Org Name"
            placeholder="Acme Corporation"
            value={companyName}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCompanyName(e.target.value)}
            disabled={loading}
            required
          />

          <Input
            id="email"
            label="Work Email Address"
            type="email"
            placeholder="you@acme.com"
            value={email}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEmail(e.target.value)}
            disabled={loading}
            required
          />

          <Input
            id="password"
            label="Password"
            type="password"
            placeholder="At least 6 characters"
            value={password}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPassword(e.target.value)}
            disabled={loading}
            required
          />

          <Input
            id="confirmPassword"
            label="Confirm Password"
            type="password"
            placeholder="Re-enter password"
            value={confirmPassword}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setConfirmPassword(e.target.value)}
            disabled={loading}
            required
          />

          <Button type="submit" loading={loading} className="w-full mt-2">
            Create Workspace
          </Button>
        </form>

        <div className="text-center text-xs text-text-secondary select-none">
          Already have a workspace?{" "}
          <Link to="/login" className="text-accent font-medium hover:underline">
            Login
          </Link>
        </div>
      </div>
    </div>
  );
};
export default Signup;
