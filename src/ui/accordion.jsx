// shadcn/ui Accordion, listed at https://dev.21st.dev/@shadcn/components/accordion.
// Adapted to local CSS and the standalone Radix Accordion package. See THIRD-PARTY-NOTICES.md.
import * as AccordionPrimitive from '@radix-ui/react-accordion';
import { ChevronDownIcon } from 'lucide-react';

export function Accordion(props) {
  return <AccordionPrimitive.Root data-slot="accordion" {...props} />;
}

export function AccordionItem({ className = '', ...props }) {
  return <AccordionPrimitive.Item data-slot="accordion-item" className={`accordion-item ${className}`} {...props} />;
}

export function AccordionTrigger({ className = '', children, ...props }) {
  return <AccordionPrimitive.Header className="accordion-heading">
    <AccordionPrimitive.Trigger data-slot="accordion-trigger" className={`accordion-trigger ${className}`} {...props}>
      {children}<ChevronDownIcon size={16} aria-hidden="true" />
    </AccordionPrimitive.Trigger>
  </AccordionPrimitive.Header>;
}

export function AccordionContent({ className = '', children, ...props }) {
  return <AccordionPrimitive.Content data-slot="accordion-content" className="accordion-content" {...props}>
    <div className={`accordion-body ${className}`}>{children}</div>
  </AccordionPrimitive.Content>;
}
