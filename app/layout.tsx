import type { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { getSEOTags } from "@/libs/seo";
import ClientLayout from "@/components/LayoutClient";
import config from "@/config";
import { SIDEBAR_INIT_SCRIPT } from "@/libs/dashboard/sidebar";
import "./globals.css";

const font = Inter({
	subsets: ["latin"],
	display: "swap",
});

export const viewport: Viewport = {
	// Tints the browser UI (address bar, tabs) with the theme color.
	themeColor: config.colors.main,
	width: "device-width",
	initialScale: 1,
};

// Default SEO tags for every page; pages override them with their own getSEOTags() call.
export const metadata: Metadata = getSEOTags();

export default function RootLayout({ children }: { children: ReactNode }) {
	return (
		<html
			lang="en"
			data-theme={config.colors.theme}
			className={font.className}
			// The sidebar script below may set data-sidebar before React hydrates.
			suppressHydrationWarning
		>
			<head>
				{/* Runs while the page is parsed, before first paint, so a collapsed
				    dashboard sidebar doesn't flash open. */}
				<script dangerouslySetInnerHTML={{ __html: SIDEBAR_INIT_SCRIPT }} />
			</head>
			<body>
				{/* Client-side wrappers: toasts, tooltips, top loader */}
				<ClientLayout>{children}</ClientLayout>
			</body>
		</html>
	);
}
