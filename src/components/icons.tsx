import { cn } from "@/lib/utils";
import { Truck } from "lucide-react";
import type { SVGProps } from "react";

export function Logo(props: SVGProps<SVGSVGElement>) {
  return (
    <div className="flex items-center gap-2">
      <div className="bg-primary text-primary-foreground p-2 rounded-md">
        <Truck className={cn("h-6 w-6", props.className)} {...props} />
      </div>
      <h1 className="text-2xl font-bold font-headline text-primary">
        FleetFlow Optimizer
      </h1>
    </div>
  );
}
