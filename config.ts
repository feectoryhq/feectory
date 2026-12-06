import themes from "daisyui/src/theming/themes";

export interface AppConfig {
  appName: string;
  // Default description for SEO tags (pages can override it).
  appDescription: string;
  // Bare domain: no protocol and no trailing slash.
  domainName: string;
  // Address shown to users who need support.
  supportEmail: string;
  colors: {
    // DaisyUI theme set on <html data-theme>.
    theme: string;
    // Browser theme color and top loading bar color (hex).
    main: string;
  };
  auth: {
    // Where signed-out users are sent.
    loginUrl: string;
    // Where users land after signing in.
    callbackUrl: string;
  };
}

const config: AppConfig = {
  appName: "Feectory",
  appDescription:
    "The open-source, agentic content tool for app marketing. Study high-performing ads and posts from top consumer apps, see why each one works, and turn them into your app's next post.",
  domainName: "feectory.com",
  supportEmail: "contact@feectory.com",
  colors: {
    theme: "light",
    main: themes["light"]["primary"],
  },
  auth: {
    loginUrl: "/signin",
    callbackUrl: "/dashboard",
  },
};

export default config;
