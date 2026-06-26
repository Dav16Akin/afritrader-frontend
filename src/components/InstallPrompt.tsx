import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallPrompt() {
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    // Check if already installed / running standalone
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      ("standalone" in window.navigator && (window.navigator as { standalone?: boolean }).standalone === true);
    setIsStandalone(standalone);

    // iOS detection
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    setIsIos(ios);

    const handler = (e: Event) => {
      e.preventDefault();
      setPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  // Check localStorage for previous dismissal
  useEffect(() => {
    if (localStorage.getItem("pwa-install-dismissed") === "true") {
      setDismissed(true);
    }
  }, []);

  const handleInstall = async () => {
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === "accepted") {
      setPrompt(null);
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    localStorage.setItem("pwa-install-dismissed", "true");
  };

  if (isStandalone || dismissed) return null;

  // iOS: show manual instructions
  if (isIos && !prompt) {
    return (
      <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-sm">
        <div className="bg-card border border-border rounded-2xl shadow-lg p-4 flex items-start gap-3">
          <img src="/icon/icon-192.png" alt="Afritrader" className="w-10 h-10 rounded-xl shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm">Install Afritrader</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Tap <strong>Share</strong> then <strong>Add to Home Screen</strong> to install.
            </p>
          </div>
          <button onClick={handleDismiss} className="text-muted-foreground hover:text-foreground cursor-pointer shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  if (!prompt) return null;

  return (
    <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-sm">
      <div className="bg-card border border-border rounded-2xl shadow-lg p-4 flex items-center gap-3">
        <img src="/icon/icon-192.png" alt="Afritrader" className="w-10 h-10 rounded-xl shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm">Install Afritrader</p>
          <p className="text-xs text-muted-foreground mt-0.5">Add to your home screen for quick access</p>
        </div>
        <Button size="sm" onClick={handleInstall} className="cursor-pointer shrink-0 gap-1.5">
          <Download className="w-3.5 h-3.5" />
          Install
        </Button>
        <button onClick={handleDismiss} className="text-muted-foreground hover:text-foreground cursor-pointer shrink-0">
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
