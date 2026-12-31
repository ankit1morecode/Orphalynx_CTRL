// Adapted from Origin UI Tabs (With line), retrieved from 21st.dev catalog entry 422.
import { forwardRef } from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';

export const Tabs = TabsPrimitive.Root;

export const TabsList = forwardRef(function TabsList({ className = '', ...props }, ref) {
  return <TabsPrimitive.List ref={ref} className={`tabs-list ${className}`} {...props} />;
});

export const TabsTrigger = forwardRef(function TabsTrigger({ className = '', ...props }, ref) {
  return <TabsPrimitive.Trigger ref={ref} className={`tabs-trigger ${className}`} {...props} />;
});

export const TabsContent = forwardRef(function TabsContent({ className = '', ...props }, ref) {
  return <TabsPrimitive.Content ref={ref} className={`tabs-content ${className}`} {...props} />;
});
