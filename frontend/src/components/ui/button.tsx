import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-full border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-go text-on-go hover:bg-[color-mix(in_oklab,var(--go),var(--ink)_16%)]",
        outline: "border-ink/20 bg-transparent hover:border-ink/50 hover:bg-well aria-expanded:bg-well",
        secondary: "bg-well text-ink hover:bg-groove aria-expanded:bg-groove",
        soft: "bg-tint text-tint-ink hover:bg-[color-mix(in_oklab,var(--tint),var(--main)_18%)]",
        /* Lies on the grey page. */
        card: "bg-sheet text-ink shadow-card hover:bg-[color-mix(in_oklab,var(--sheet),var(--ink)_5%)] aria-expanded:bg-[color-mix(in_oklab,var(--sheet),var(--ink)_5%)]",
        ink: "bg-ink text-sheet hover:bg-ink/85",
        ghost: "hover:bg-well aria-expanded:bg-well",
        destructive: "bg-warn-soft text-warn-ink hover:bg-[color-mix(in_oklab,var(--warn-soft),var(--warn)_16%)]",
        link: "h-auto! rounded-sm p-0! text-tint-ink underline underline-offset-4 decoration-main/40 hover:decoration-main",
      },
      size: {
        default: "h-11 gap-2 px-5",
        xs: "h-7 gap-1 px-3 text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "h-9 gap-1.5 px-4 text-[0.8125rem] [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-12 gap-2 px-6 text-[0.95rem]",
        icon: "size-11",
        "icon-xs": "size-7 [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm": "size-9",
        "icon-lg": "size-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
