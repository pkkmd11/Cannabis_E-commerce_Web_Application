import { useState } from "react";
import { ExtractedSidebar } from "./_ExtractedSidebar";
import "./_group.css";

function ExistingDashboard() {
  return (
    <div className="mx-auto w-full max-w-7xl">
      <h1 className="mb-6 text-center text-2xl font-bold">Dashboard</h1>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        {["Total Products", "Active Products", "Categories", "Orders"].map(
          (label, index) => (
            <div
              key={label}
              className="flex min-h-28 items-center gap-4 rounded-xl border bg-white p-6 shadow-sm"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
                {["◈", "✓", "⌘", "↗"][index]}
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className="text-2xl font-bold">{[24, 21, 7, 0][index]}</p>
              </div>
            </div>
          ),
        )}
      </div>
      <div className="mt-6 min-h-56 rounded-xl border bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold">Recent products</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Existing admin content sits in this main area.
        </p>
      </div>
    </div>
  );
}

export function Current() {
  const [activeSection, setActiveSection] = useState("dashboard");
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-[#f7f8f7] text-[#171b18]">
      <ExtractedSidebar
        activeSection={activeSection}
        onSectionChange={setActiveSection}
        onLogout={() => undefined}
        isOpen={open}
        onToggle={() => setOpen((value) => !value)}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <main className="min-w-0 flex-1 p-6 lg:p-8">
          <ExistingDashboard />
        </main>
        <footer className="mt-auto bg-gray-900 px-4 py-6 text-center text-sm text-white">
          © 2026 DeeDoZeeYo. All Rights Reserved.
        </footer>
      </div>
    </div>
  );
}
