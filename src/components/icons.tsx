import { cn } from "@/lib/utils";
import { Bot } from "lucide-react";
import type { SVGProps } from "react";

export function Logo(props: SVGProps<SVGSVGElement>) {
  return (
    <div className="flex items-center gap-2">
      <div className="bg-primary text-primary-foreground p-2 rounded-md">
        <Bot className={cn("h-6 w-6", props.className)} {...props} />
      </div>
      <h1 className="text-2xl font-bold font-headline text-primary">
        Fle-w
      </h1>
    </div>
  );
}
