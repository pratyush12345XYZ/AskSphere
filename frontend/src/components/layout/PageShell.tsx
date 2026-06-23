import React, { useState } from "react";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

interface PageShellProps {
  children: React.ReactNode;
}

export const PageShell: React.FC<PageShellProps> = ({ children }) => {
  const [isCollapsed, setIsCollapsed] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-bg-base text-text-primary">
      {/* Mobile Topbar */}
      <Topbar />

      {/* Desktop Sidebar */}
      <div className="hidden md:block">
        <Sidebar isCollapsed={isCollapsed} setIsCollapsed={setIsCollapsed} />
      </div>

      {/* Main Content wrapper */}
      <main
        className={`
          flex-1 flex flex-col min-w-0 transition-all duration-200 ease-in-out
          pt-14 md:pt-0 /* Mobile topbar spacing */
          ${isCollapsed ? "md:pl-14" : "md:pl-60"}
        `}
      >
        <div className="p-5 md:p-8 max-w-none w-full flex-1 flex flex-col">
          <div className="page-fade-enter flex-1 flex flex-col">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
};
export default PageShell;
