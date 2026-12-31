// Adapted from the shadcn Dropdown Menu retrieved from 21st.dev catalog entry 997.
import { forwardRef } from 'react';
import * as DropdownMenuPrimitive from '@radix-ui/react-dropdown-menu';

export const DropdownMenu = DropdownMenuPrimitive.Root;
export const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger;
export const DropdownMenuLabel = DropdownMenuPrimitive.Label;
export const DropdownMenuSeparator = DropdownMenuPrimitive.Separator;

export const DropdownMenuContent = forwardRef(function DropdownMenuContent({ className, sideOffset = 4, ...props }, ref) {
  return <DropdownMenuPrimitive.Portal>
    <DropdownMenuPrimitive.Content ref={ref} sideOffset={sideOffset} className={className} {...props} />
  </DropdownMenuPrimitive.Portal>;
});

export const DropdownMenuItem = forwardRef(function DropdownMenuItem({ className = '', ...props }, ref) {
  return <DropdownMenuPrimitive.Item ref={ref} className={`dropdown-item ${className}`} {...props} />;
});
