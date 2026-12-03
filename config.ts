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
    // Where signed-out users are sent (also used by apiClient on 401).
    loginUrl: string;
    // Where users land after signing in.
    callbackUrl: string;
  };
}

const config: AppConfig = {
  appName: "Feectory",
  appDescription:
    "Your AI growth agent for mobile apps. Feectory researches competitors, finds growth opportunities, and turns them into experiments you can run.",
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
