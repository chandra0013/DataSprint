import { Bot } from "lucide-react";
import { Button } from "./ui/button";

export function Header() {
  return (
    <header className="absolute top-0 z-50 w-full bg-background/50 backdrop-blur-sm">
      <div className="container flex h-16 max-w-screen-2xl items-center px-4">
        <div className="flex items-center gap-2">
          <Bot className="h-8 w-8 text-primary" />
          <h1 className="text-2xl font-bold font-headline text-foreground">
            Fle-w
          </h1>
        </div>
        <div className="flex flex-1 items-center justify-end space-x-2">
          <nav className="flex items-center gap-6 text-sm text-muted-foreground">
            <a href="#" className="transition-colors hover:text-foreground">Features</a>
            <a href="#" className="transition-colors hover:text-foreground">About</a>
            <a href="#" className="transition-colors hover:text-foreground">Contact</a>
            <Button variant="outline" size="sm">
              Developer Login
            </Button>
          </nav>
        </div>
      </div>
    </header>
  );
}
