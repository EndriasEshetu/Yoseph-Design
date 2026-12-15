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
          "--success-bg": "var(--status-success-soft)",
          "--success-border": "var(--status-success-border)",
          "--success-text": "var(--status-success-foreground)",
          "--info-bg": "var(--primary-soft)",
          "--info-border": "var(--primary-border)",
          "--info-text": "var(--primary-hover)",
          "--warning-bg": "var(--status-warning-soft)",
          "--warning-border": "var(--status-warning-border)",
          "--warning-text": "var(--status-warning-foreground)",
          "--error-bg": "var(--status-error-soft)",
          "--error-border": "var(--status-error-border)",
          "--error-text": "var(--status-error-foreground)",
        } as React.CSSProperties
      }
      {...props}
    />
  );
};

export { Toaster };
