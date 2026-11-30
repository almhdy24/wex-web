import { Laptop, Smartphone, Plug, Mouse, Keyboard, Headphones, Speaker, BatteryCharging, Usb, Briefcase, ShieldCheck, Webcam, Router, Monitor, Printer, Cable, Package } from 'lucide-react';

export const CATEGORY_CARDS = [
  { type: 'laptop', label: 'حواسيب', icon: Laptop },
  { type: 'phone', label: 'هواتف', icon: Smartphone },
  { type: 'accessory', label: 'ملحقات', icon: Plug },
];

const BY_ICON = {
  mouse: Mouse, keyboard: Keyboard, headphones: Headphones, speaker: Speaker, power_bank: BatteryCharging,
  charger: Plug, cable: Cable, storage: Usb, bag: Briefcase, case: Smartphone, shield: ShieldCheck,
  webcam: Webcam, router: Router, monitor: Monitor, printer: Printer, other: Package,
};

/** Line icon for a product type (by its icon name, then its key). */
export const typeIcon = (t) => BY_ICON[t?.icon] || BY_ICON[t?.key] || Package;
