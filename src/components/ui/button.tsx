import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-[12px] text-sm font-medium transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CFF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0A0B] disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
  {
    variants: {
      variant: {
        default:
          'bg-[#7C5CFF] text-[#F5F5F7] hover:bg-[#6B4AEF] hover:-translate-y-[1px] shadow-sm shadow-[#7C5CFF]/20',
        secondary:
          'bg-[#1A1A1D] text-[#F5F5F7] border border-white/10 hover:bg-[#232327] hover:-translate-y-[1px]',
        ghost:
          'bg-transparent text-[#A1A1A6] hover:text-[#F5F5F7] hover:bg-white/[0.06]',
        outline:
          'border border-white/12 bg-transparent text-[#F5F5F7] hover:bg-white/[0.05] hover:-translate-y-[1px]',
        destructive:
          'bg-[#FF453A]/15 text-[#FF453A] border border-[#FF453A]/25 hover:bg-[#FF453A]/25',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-9 px-3 text-xs rounded-[8px]',
        lg: 'h-11 px-6 text-sm',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  ),
);
Button.displayName = 'Button';
