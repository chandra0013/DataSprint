import { ArrowLeft, Bot } from "lucide-react";
import { Button } from "./ui/button";

export function Header({ onBack }: { onBack?: () => void }) {
  return (
    <header className="absolute top-0 z-50 w-full bg-background/50 backdrop-blur-sm">
      <div className="container flex h-16 max-w-screen-2xl items-center px-4">
        {onBack && (
           <Button variant="ghost" size="icon" className="mr-4" onClick={onBack}>
              <ArrowLeft />
           </Button>
        )}
        <div className="flex items-center gap-2">
          <Bot className="h-8 w-8 text-primary" />
          <h1 className="text-2xl font-bold font-headline text-foreground">
            Fle-w
          </h1>
        </div>
        <div className="flex flex-1 items-center justify-end space-x-2">
          {/* Kept for potential future use, but hidden in main app view */}
        </div>
      </div>
    </header>
  );
}
