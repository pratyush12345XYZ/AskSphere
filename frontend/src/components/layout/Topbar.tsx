import React, { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { Menu, X, LogOut, LayoutDashboard, FileText, MessageSquare, Code, Settings } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";

export const Topbar: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    setIsOpen(false);
    await signOut();
    navigate("/login");
  };

  const navItems = [
    { name: "Dashboard", path: "/dashboard", icon: <LayoutDashboard size={16} /> },
    { name: "Documents", path: "/documents", icon: <FileText size={16} /> },
    { name: "Chat", path: "/chat", icon: <MessageSquare size={16} /> },
    { name: "API Keys", path: "/api", icon: <Code size={16} /> },
    { name: "Settings", path: "/settings", icon: <Settings size={16} /> },
  ];

  return (
    <>
      {/* Top Header bar */}
      <header className="fixed top-0 left-0 right-0 h-14 bg-bg-surface border-b border-border-default flex items-center justify-between px-4 z-30 md:hidden">
        <span className="text-base font-semibold text-text-primary tracking-tight">
          AskSphere
        </span>
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="p-1 rounded-xs hover:bg-bg-hover text-text-secondary hover:text-text-primary transition-interactive cursor-pointer"
          aria-label="Toggle menu"
        >
          {isOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </header>

      {/* Drawer overlay for mobile */}
      {isOpen && (
        <div 
          className="fixed inset-0 z-20 bg-black/60 md:hidden page-fade-enter"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="absolute top-14 left-0 right-0 bg-bg-surface border-b border-border-default p-4 flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Nav items */}
            <nav className="flex flex-col gap-1.5">
              {navItems.map((item) => (
                <NavLink
                  key={item.name}
                  to={item.path}
                  onClick={() => setIsOpen(false)}
                  className={({ isActive }) => `
                    flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-xs text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-interactive
                    ${isActive ? "bg-accent-subtle/50 text-text-primary border-l-2 border-accent" : ""}
                  `}
                >
                  {item.icon}
                  <span>{item.name}</span>
                </NavLink>
              ))}
            </nav>

            {/* User credentials and Logout */}
            <div className="border-t border-border-default pt-3 mt-1 flex flex-col gap-3">
              <div className="flex flex-col">
                <span className="text-xs font-semibold text-text-primary">
                  {user?.company_name || "My Workspace"}
                </span>
                <span className="text-[11px] text-text-secondary truncate">
                  {user?.email}
                </span>
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-3 py-1.5 px-3 text-xs font-medium text-text-secondary hover:text-danger hover:bg-danger/5 rounded-xs transition-interactive cursor-pointer"
              >
                <LogOut size={14} />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
export default Topbar;
