import { Button } from "./ui/button";

export function Header() {
  return (
    <header className="absolute top-0 z-50 w-full">
      <div className="container flex h-16 max-w-screen-xl items-center">
        <div className="flex flex-1 items-center justify-end space-x-2">
          <nav className="flex items-center gap-6 text-sm text-primary-foreground/80">
            <a href="#" className="transition-colors hover:text-primary-foreground">Features</a>
            <a href="#" className="transition-colors hover:text-primary-foreground">About</a>
            <a href="#" className="transition-colors hover:text-primary-foreground">Contact</a>
            <Button variant="outline" size="sm" className="bg-transparent text-primary-foreground border-primary-foreground/50 hover:bg-primary-foreground/10 hover:text-primary-foreground">
              Developer Login
            </Button>
          </nav>
        </div>
      </div>
    </header>
  );
}
