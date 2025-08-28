import { Button } from "./ui/button";

export function Header() {
  return (
    <header className="absolute top-0 z-50 w-full">
      <div className="container flex h-16 max-w-screen-xl items-center">
        <div className="flex flex-1 items-center justify-end space-x-2">
          <nav className="flex items-center gap-6 text-sm text-white/80">
            <a href="#" className="transition-colors hover:text-white">Features</a>
            <a href="#" className="transition-colors hover:text-white">About</a>
            <a href="#" className="transition-colors hover:text-white">Contact</a>
            <Button variant="outline" size="sm" className="bg-transparent text-white border-white/50 hover:bg-white/10 hover:text-white">
              Developer Login
            </Button>
          </nav>
        </div>
      </div>
    </header>
  );
}
