"use client";

import type { ReactNode } from "react";
import NextTopLoader from "nextjs-toploader";
import { Toaster } from "react-hot-toast";
import { Tooltip } from "react-tooltip";
import config from "@/config";

// Client-only wrappers used by the root layout.
const ClientLayout = ({ children }: { children: ReactNode }) => {
  return (
    <>
      {/* Progress bar at the top during navigation */}
      <NextTopLoader color={config.colors.main} showSpinner={false} />

      {children}

      {/* Messages shown with toast() */}
      <Toaster
        toastOptions={{
          duration: 3000,
        }}
      />

      {/* Tooltips for elements with data-tooltip-id="tooltip" and data-tooltip-content */}
      <Tooltip
        id="tooltip"
        className="z-[60] opacity-100! max-w-sm shadow-lg"
      />
    </>
  );
};

export default ClientLayout;
