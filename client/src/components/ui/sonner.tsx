import { useTheme } from "next-themes";
import { Toaster as Sonner, ToasterProps } from "sonner";

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--success-bg": "var(--primary-soft)",
          "--success-border": "var(--primary-border)",
          "--success-text": "var(--primary-hover)",
          "--info-bg": "var(--primary-soft)",
          "--info-border": "var(--primary-border)",
          "--info-text": "var(--primary-hover)",
          "--warning-bg": "var(--primary-soft)",
          "--warning-border": "var(--primary-border)",
          "--warning-text": "var(--primary-hover)",
          "--error-bg": "var(--primary-soft)",
          "--error-border": "var(--primary-border)",
          "--error-text": "var(--primary-hover)",
        } as React.CSSProperties
      }
      {...props}
    />
  );
};

export { Toaster };
