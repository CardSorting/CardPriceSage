// Navigation Controller - Following MVC Pattern with Clean Architecture
import { useLocation } from "wouter";

export interface NavigationState {
  readonly currentSection: string;
  readonly validSections: readonly string[];
}

export interface NavigationController {
  getCurrentSection(): string;
  navigateToSection(section: string): void;
  isValidSection(section: string): boolean;
}

// Valid sections mapping
const VALID_SECTIONS = [
  'dashboard',
  'products', 
  'collections',
  'transfers',
  'orders',
  'abandoned',
  'gift-cards',
  'campaigns',
  'automation',
  'seo',
  'analytics',
  'reports',
  'general',
  'payments',
  'shipping'
] as const;

export class DashboardNavigationController implements NavigationController {
  private readonly validSections: readonly string[] = VALID_SECTIONS;
  private location: string;
  private setLocation: (path: string) => void;

  constructor(location: string, setLocation: (path: string) => void) {
    this.location = location;
    this.setLocation = setLocation;
  }

  getCurrentSection(): string {
    const pathSegments = this.location.split('/');
    const section = pathSegments[2]; // /manage/section
    return this.isValidSection(section) ? section : 'dashboard';
  }

  navigateToSection(section: string): void {
    if (!this.isValidSection(section)) {
      console.warn(`Invalid section: ${section}, defaulting to dashboard`);
      section = 'dashboard';
    }
    
    const newPath = `/manage/${section}`;
    this.setLocation(newPath);
  }

  isValidSection(section?: string): boolean {
    return section ? this.validSections.includes(section) : false;
  }

  getValidSections(): readonly string[] {
    return this.validSections;
  }
}

// Hook for Navigation Controller
export function useNavigationController(): NavigationController {
  const [location, setLocation] = useLocation();
  return new DashboardNavigationController(location, setLocation);
}