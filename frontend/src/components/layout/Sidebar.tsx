import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { 
  LayoutDashboard, 
  FileText, 
  MessageSquare, 
  Code, 
  Settings, 
  LogOut, 
  ChevronLeft, 
  ChevronRight 
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";

interface SidebarProps {
  isCollapsed: boolean;
  setIsCollapsed: (val: boolean) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isCollapsed, setIsCollapsed }) => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await signOut();
    navigate("/login");
  };

  const navItems = [
    { name: "Dashboard", path: "/dashboard", icon: <LayoutDashboard size={18} /> },
    { name: "Documents", path: "/documents", icon: <FileText size={18} /> },
    { name: "Chat", path: "/chat", icon: <MessageSquare size={18} /> },
    { name: "API Keys", path: "/api", icon: <Code size={18} /> },
    { name: "Settings", path: "/settings", icon: <Settings size={18} /> },
  ];

  // Helper for initials
  const getInitials = () => {
    if (!user?.email) return "U";
    return user.email.substring(0, 2).toUpperCase();
  };

  return (
    <aside
      className={`
        fixed top-0 left-0 bottom-0 z-40 bg-bg-surface border-r border-border-default flex flex-col justify-between
        transition-all duration-200 ease-in-out select-none
        ${isCollapsed ? "w-14" : "w-60"}
      `}
    >
      {/* Top Brand Block */}
      <div className="flex flex-col">
        <div className="h-14 flex items-center justify-between px-4 border-b border-border-default">
          {!isCollapsed && (
            <span className="text-base font-semibold text-text-primary tracking-tight truncate">
              AskSphere
            </span>
          )}
          {isCollapsed && (
            <span className="text-base font-semibold text-accent mx-auto">AS</span>
          )}
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="p-1 rounded-xs hover:bg-bg-hover text-text-secondary hover:text-text-primary transition-interactive cursor-pointer hidden md:block"
            aria-label="Toggle sidebar"
          >
            {isCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>
        </div>

        {/* Nav Links */}
        <nav className="flex flex-col gap-1.5 py-4">
          {navItems.map((item) => (
            <NavLink
              key={item.name}
              to={item.path}
              className={({ isActive }) => `
                flex items-center gap-3 px-4 py-2 text-sm font-medium text-text-secondary hover:text-text-primary hover:bg-bg-hover/50 transition-interactive
                ${isActive ? "border-l-2 border-accent bg-accent-subtle/40 text-text-primary" : "border-l-2 border-transparent"}
                ${isCollapsed ? "justify-center px-0 gap-0 border-l-0" : ""}
              `}
            >
              <span className="shrink-0">{item.icon}</span>
              {!isCollapsed && (
                <span className="transition-opacity duration-150 ease-out opacity-100 truncate">
                  {item.name}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Bottom Profile Block */}
      <div className="flex flex-col border-t border-border-default p-3 bg-bg-elevated/20 gap-2">
        {/* User Card */}
        <div className={`flex items-center gap-3 ${isCollapsed ? "justify-center" : ""}`}>
          <div className="w-8 h-8 rounded-full bg-accent text-white flex items-center justify-center font-semibold text-xs shrink-0 select-none">
            {getInitials()}
          </div>
          {!isCollapsed && (
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-semibold text-text-primary truncate">
                {user?.company_name || "My Workspace"}
              </span>
              <span className="text-[11px] text-text-secondary truncate">
                {user?.email}
              </span>
            </div>
          )}
        </div>

        {/* Logout button */}
        <button
          onClick={handleLogout}
          className={`
            flex items-center gap-3 w-full py-1.5 px-2 text-xs font-medium text-text-secondary hover:text-danger hover:bg-danger/5 rounded-xs transition-interactive cursor-pointer
            ${isCollapsed ? "justify-center p-2" : ""}
          `}
        >
          <LogOut size={14} className="shrink-0" />
          {!isCollapsed && <span>Logout</span>}
        </button>
      </div>
    </aside>
  );
};
export default Sidebar;
