// static/js/utils.js

/**
 * Calculate age based on a given birth date.
 * @param birthDate - The birth date to calculate the age from. Defaults to 2001-09-16.
 * @returns The calculated age.
 */
function calculateAge(birthDate: Date = new Date('2001-09-16')): number {
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();

    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        age--;
    }
    return age;
}

/**
 * Configuration for typing animation.
 */
interface TypingAnimationConfig {
    /** Text to animate. */
    text: string;
    /** Typing speed in ms per character. Default 200. */
    typingSpeed?: number;
    /** Deleting speed in ms per character. Default 100. */
    deletingSpeed?: number;
    /** Pause duration at start/end in ms. Default 1000. */
    pauseDuration?: number;
    /** Element to animate. */
    element: HTMLElement;
    /** Callback when typing completes one full cycle. */
    onCycleComplete?: () => void;
}

/**
 * Starts a typing/deleting animation on an element.
 * @param config - Animation configuration.
 * @returns Cleanup function to stop the animation.
 */
function startTypingAnimation(config: TypingAnimationConfig): () => void {
    const {
        text,
        typingSpeed = 200,
        deletingSpeed = 100,
        pauseDuration = 1000,
        element,
        onCycleComplete,
    } = config;

    const targetElement = element;

    if (!targetElement || !text.length) {
        return () => {};
    }

    let index = 0;
    let direction = 1; // 1 = typing, -1 = deleting
    let animationId: ReturnType<typeof setTimeout> | null = null;
    let isStopped = false;

    function animateText(): void {
        if (isStopped || !targetElement) return;

        if (direction === 1) {
            if (index < text.length) {
                targetElement.textContent = text.substring(0, index + 1);
                index++;
                animationId = setTimeout(animateText, typingSpeed);
            } else {
                direction = -1;
                animationId = setTimeout(animateText, pauseDuration);
                onCycleComplete?.();
            }
        } else {
            if (index > 0) {
                if (deletingSpeed > 0) {
                    targetElement.textContent = text.substring(0, index - 1);
                    index--;
                    animationId = setTimeout(animateText, deletingSpeed);
                }
            } else {
                direction = 1;
                animationId = setTimeout(animateText, pauseDuration);
                onCycleComplete?.();
            }
        }
    }

    animateText();

    // Return cleanup function
    return (): void => {
        isStopped = true;
        if (animationId) clearTimeout(animationId);
    };
}

/**
 * Debounce function execution.
 * @param fn - Function to debounce.
 * @param delay - Delay in ms. Default 300.
 * @returns Debounced function.
 */
function debounce<T extends (...args: unknown[]) => unknown>(
    fn: T,
    delay = 300
): (...args: Parameters<T>) => void {
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    return (...args: Parameters<T>): void => {
        if (timeoutId) clearTimeout(timeoutId);
        timeoutId = setTimeout(() => fn(...args), delay);
    };
}

/**
 * Throttle function execution.
 * @param fn - Function to throttle.
 * @param limit - Minimum interval in ms. Default 300.
 * @returns Throttled function.
 */
function throttle<T extends (...args: unknown[]) => unknown>(
    fn: T,
    limit = 300
): (...args: Parameters<T>) => void {
    let inThrottle = false;
    return (...args: Parameters<T>): void => {
        if (!inThrottle) {
            fn(...args);
            inThrottle = true;
            setTimeout(() => (inThrottle = false), limit);
        }
    };
}

/**
 * Safely parse JSON with fallback.
 * @param json - JSON string to parse.
 * @param fallback - Fallback value if parsing fails.
 * @returns Parsed object or fallback.
 */
function safeJsonParse<T>(json: string | null | undefined, fallback: T): T {
    if (!json) return fallback;
    try {
        return JSON.parse(json) as T;
    } catch {
        return fallback;
    }
}

/**
 * Format number with locale-specific grouping.
 * @param value - Number to format.
 * @param locale - Locale string. Defaults to browser locale.
 * @returns Formatted string.
 */
function formatNumber(value: number, locale?: string): string {
    return value.toLocaleString(locale);
}

/**
 * Format percentage with configurable precision.
 * @param share - Share as decimal (0-1).
 * @param options - Formatting options.
 * @returns Formatted percentage string.
 */
interface PercentageFormatOptions {
    /** Minimum percentage to show decimal (0-100). Default 10. */
    decimalThreshold?: number;
    /** Decimal places when under threshold. Default 1. */
    decimalPlaces?: number;
}

function formatPercentage(share: number, options: PercentageFormatOptions = {}): string {
    const { decimalThreshold = 10, decimalPlaces = 1 } = options;
    const percentage = share * 100;
    if (percentage > 0 && percentage < decimalThreshold) {
        return `${percentage.toFixed(decimalPlaces)}%`;
    }
    return `${Math.round(percentage)}%`;
}

/**
 * Escape HTML entities.
 * @param value - Value to escape.
 * @returns Escaped string.
 */
function escapeHtml(value: unknown): string {
    const entities: Record<string, string> = {
        '&': '&',
        '<': '<',
        '>': '>',
        '"': '"',
        "'": '&' + '#39;',
    };
    return String(value).replace(/[&<>"']/g, (char) => entities[char]);
}

/**
 * Get CSS custom property value.
 * @param property - CSS custom property name (e.g., '--my-color').
 * @param element - Element to read from. Defaults to documentElement.
 * @returns Property value or empty string.
 */
function getCssVar(property: string, element: HTMLElement = document.documentElement): string {
    return getComputedStyle(element).getPropertyValue(property).trim();
}

/**
 * Set CSS custom property value.
 * @param property - CSS custom property name.
 * @param value - Value to set.
 * @param element - Element to set on. Defaults to documentElement.
 */
function setCssVar(property: string, value: string | number, element: HTMLElement = document.documentElement): void {
    element.style.setProperty(property, String(value));
}

/**
 * Check if element is in viewport.
 * @param element - Element to check.
 * @param offset - Offset in pixels. Default 0.
 * @returns True if element is in viewport.
 */
function isInViewport(element: Element, offset = 0): boolean {
    const rect = element.getBoundingClientRect();
    return (
        rect.top >= -offset &&
        rect.left >= -offset &&
        rect.bottom <= (window.innerHeight || document.documentElement.clientHeight) + offset &&
        rect.right <= (window.innerWidth || document.documentElement.clientWidth) + offset
    );
}

/**
 * Smooth scroll to element.
 * @param element - Element to scroll to.
 * @param options - Scroll options.
 */
function scrollToElement(
    element: Element,
    options: ScrollIntoViewOptions = { behavior: 'smooth', block: 'center' }
): void {
    element.scrollIntoView(options);
}

/**
 * Generate unique ID.
 * @param prefix - Optional prefix. Default 'id'.
 * @returns Unique ID string.
 */
function generateId(prefix = 'id'): string {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Deep clone an object.
 * @param obj - Object to clone.
 * @returns Cloned object.
 */
function deepClone<T>(obj: T): T {
    return JSON.parse(JSON.stringify(obj));
}

/**
 * Check if value is empty (null, undefined, empty string, empty array, empty object).
 * @param value - Value to check.
 * @returns True if empty.
 */
function isEmpty(value: unknown): boolean {
    if (value === null || value === undefined) return true;
    if (typeof value === 'string') return value.trim().length === 0;
    if (Array.isArray(value)) return value.length === 0;
    if (typeof value === 'object') return Object.keys(value).length === 0;
    return false;
}

/**
 * Get nested property safely.
 * @param obj - Object to traverse.
 * @param path - Dot-notation path (e.g., 'user.profile.name').
 * @param defaultValue - Default if path not found.
 * @returns Value at path or default.
 */
function getNestedValue<T>(obj: Record<string, unknown>, path: string, defaultValue: T): T {
    const keys = path.split('.');
    let current: unknown = obj;
    for (const key of keys) {
        if (current === null || current === undefined || typeof current !== 'object') {
            return defaultValue;
        }
        current = (current as Record<string, unknown>)[key];
    }
    return (current as T) ?? defaultValue;
}

/**
 * Set nested property safely.
 * @param obj - Object to modify.
 * @param path - Dot-notation path.
 * @param value - Value to set.
 * @returns Modified object.
 */
function setNestedValue(obj: Record<string, unknown>, path: string, value: unknown): Record<string, unknown> {
    const keys = path.split('.');
    const result = deepClone(obj);
    let current: Record<string, unknown> = result;
    for (let i = 0; i < keys.length - 1; i++) {
        const key = keys[i];
        if (!(key in current) || typeof current[key] !== 'object' || current[key] === null) {
            current[key] = {};
        }
        current = current[key] as Record<string, unknown>;
    }
    current[keys[keys.length - 1]] = value;
    return result;
}