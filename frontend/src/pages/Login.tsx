import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { useToast } from "../hooks/useToast";

export const Login: React.FC = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email || !password) {
      setError("Please fill in all fields.");
      return;
    }

    setLoading(true);
    try {
      await signIn(email, password);
      addToast("Successfully logged in", "success");
      navigate("/dashboard");
    } catch (err: any) {
      setError(err.response?.data?.detail || "Invalid email or password.");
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
            Access your enterprise knowledge workspace
          </span>
        </div>

        {error && (
          <div className="p-3 bg-danger/10 border border-danger/20 text-xs font-medium text-danger rounded-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input
            id="email"
            label="Email Address"
            type="email"
            placeholder="name@company.com"
            value={email}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEmail(e.target.value)}
            disabled={loading}
            required
          />

          <div className="flex flex-col gap-1.5">
            <Input
              id="password"
              label="Password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPassword(e.target.value)}
              disabled={loading}
              required
            />
            <div className="flex justify-end select-none">
              <span className="text-xs text-text-secondary hover:text-accent cursor-pointer transition-interactive">
                Forgot password?
              </span>
            </div>
          </div>

          <Button type="submit" loading={loading} className="w-full mt-2">
            Login
          </Button>
        </form>

        <div className="text-center text-xs text-text-secondary select-none">
          Don't have a workspace?{" "}
          <Link to="/signup" className="text-accent font-medium hover:underline">
            Sign up
          </Link>
        </div>
      </div>
    </div>
  );
};
export default Login;
